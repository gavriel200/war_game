/**
 * Fixed-timestep loop: the simulation advances in exact TICK_SECONDS steps,
 * while rendering runs at display rate and interpolates between ticks.
 */
import { TICK_SECONDS } from '../sim/config';

/** Prevents a "spiral of death" after a long stall (e.g. a background tab). */
const MAX_TICKS_PER_FRAME = 40;
const MAX_FRAME_SECONDS = 0.25;

export const GAME_SPEEDS = [0.5, 1, 2, 4, 8] as const;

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
    while (this.accumulator >= TICK_SECONDS && ticks < MAX_TICKS_PER_FRAME) {
      this.tick();
      this.accumulator -= TICK_SECONDS;
      ticks++;
    }
    if (ticks === MAX_TICKS_PER_FRAME) this.accumulator = 0;
    this.lastSimMs = performance.now() - simStart;

    this.frame(this.accumulator / TICK_SECONDS, dt);
    this.frameId = requestAnimationFrame(this.loop);
  };
}
