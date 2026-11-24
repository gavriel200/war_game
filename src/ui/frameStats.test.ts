import { describe, expect, it } from 'vitest';
import { FrameStats, formatFrameReport } from './frameStats';

describe('FrameStats', () => {
  it('reports once the window fills: average fps and the worst frame', () => {
    const stats = new FrameStats(0.5);
    // 29 smooth frames and one hitch: 29 × 1/60 + 0.08 ≈ 0.563 s.
    for (let i = 0; i < 29; i++) expect(stats.add(1 / 60)).toBeNull();
    const report = stats.add(0.08);
    expect(report).not.toBeNull();
    expect(report?.fps).toBeCloseTo(30 / 0.5633, 1);
    expect(report?.worstMs).toBeCloseTo(80);
  });

  it('starts a fresh window after each report', () => {
    const stats = new FrameStats(0.1);
    stats.add(0.2);
    const next = stats.add(0.1);
    expect(next?.worstMs).toBeCloseTo(100);
    expect(next?.fps).toBeCloseTo(10);
  });

  it('formats a compact line', () => {
    expect(formatFrameReport({ fps: 58.4, avgMs: 17.1, worstMs: 31.2 })).toBe('58 fps · 17 ms · worst 31 ms');
  });
});
