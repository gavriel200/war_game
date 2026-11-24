/**
 * Frame-rate readout for the Dev tab's FPS meter: average fps and the worst
 * frame over the last half second. A plain average hides hitches (one 80 ms
 * frame among fifty 16 ms ones still reads "57 fps"), so the slowest frame is
 * shown next to it.
 */

export interface FrameReport {
  fps: number;
  /** Mean frame time (ms). */
  avgMs: number;
  /** Slowest single frame in the window (ms). */
  worstMs: number;
}

/** Collects frame times; `add` returns a fresh report each time a window closes. */
export class FrameStats {
  private frames = 0;
  private total = 0;
  private worst = 0;

  constructor(private readonly window = 0.5) {}

  /** Adds one frame of `dt` seconds; a report once the window is full, else null. */
  add(dt: number): FrameReport | null {
    this.frames++;
    this.total += dt;
    if (dt > this.worst) this.worst = dt;
    if (this.total < this.window) return null;
    const report = {
      fps: this.frames / this.total,
      avgMs: (this.total / this.frames) * 1000,
      worstMs: this.worst * 1000,
    };
    this.frames = 0;
    this.total = 0;
    this.worst = 0;
    return report;
  }
}

/** "58 fps · 17 ms · worst 31 ms". */
export function formatFrameReport(r: FrameReport): string {
  return `${Math.round(r.fps)} fps · ${r.avgMs.toFixed(0)} ms · worst ${r.worstMs.toFixed(0)} ms`;
}
