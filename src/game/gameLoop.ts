/**
 * Fixed-timestep loop: the simulation advances in exact TICK_SECONDS steps,
 * while rendering runs at display rate and interpolates between ticks.
 */
import { TICK_SECONDS } from '../sim/config';

/** Longest real frame the loop accounts for (a background tab, a debugger pause). */
const MAX_FRAME_SECONDS = 0.25;
/**
 * Milliseconds of simulation per frame at most. A tick count cap let one
 * slow frame queue dozens of ticks for the next (which then stalled too);
 * with a time budget a heavy moment turns into slow motion instead.
 */
const SIM_BUDGET_MS = 12;
/** Backlog kept for later frames, in real seconds of play: the rest is dropped. */
const MAX_BACKLOG_SECONDS = 0.5;

export const GAME_SPEEDS = [0.5, 1, 2, 4, 8, 16] as const;

export class GameLoop {
  paused = false;
  private speedIndex = 1;
  private accumulator = 0;
  private lastTime = 0;
  private frameId = 0;
  /** Milliseconds spent in simulation ticks during the last frame. */
  lastSimMs = 0;

  constructor(
    private readonly tick: () => void,
    private readonly frame: (alpha: number, dtSeconds: number) => void,
  ) {}

  get speed(): number {
    return GAME_SPEEDS[this.speedIndex] ?? 1;
  }

  /** Game seconds per real second actually achieved (below `speed` when the sim can't keep up). */
  effectiveSpeed = 1;

  get speedIndexValue(): number {
    return this.speedIndex;
  }

  setSpeedIndex(index: number): void {
    this.speedIndex = Math.max(0, Math.min(GAME_SPEEDS.length - 1, index));
  }

  faster(): void {
    this.speedIndex = Math.min(GAME_SPEEDS.length - 1, this.speedIndex + 1);
  }

  slower(): void {
    this.speedIndex = Math.max(0, this.speedIndex - 1);
  }

  start(): void {
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.loop);
  }

  stop(): void {
    cancelAnimationFrame(this.frameId);
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(MAX_FRAME_SECONDS, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.paused) this.accumulator += dt * this.speed;

    const simStart = performance.now();
    let ticks = 0;
    while (this.accumulator >= TICK_SECONDS) {
      this.tick();
      this.accumulator -= TICK_SECONDS;
      ticks++;
      if (performance.now() - simStart > SIM_BUDGET_MS) break;
    }
    this.accumulator = Math.min(this.accumulator, MAX_BACKLOG_SECONDS * this.speed);
    this.lastSimMs = performance.now() - simStart;
    if (!this.paused && dt > 0) {
      const achieved = (ticks * TICK_SECONDS) / dt;
      this.effectiveSpeed += (achieved - this.effectiveSpeed) * 0.05;
    }

    this.frame(Math.min(1, this.accumulator / TICK_SECONDS), dt);
    this.frameId = requestAnimationFrame(this.loop);
  };
}
