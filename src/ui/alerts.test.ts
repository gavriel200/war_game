import { describe, expect, it } from 'vitest';
import { ALERT_SECONDS, AlertTracker, edgeArrow } from './alerts';

describe('AlertTracker', () => {
  it('gathers nearby hits into one spot and keeps distant ones apart', () => {
    const t = new AlertTracker();
    t.report({ x: 0, z: 0 }, 1);
    t.report({ x: 5, z: 3 }, 2);
    t.report({ x: 100, z: 0 }, 3);
    expect(t.alerts).toHaveLength(2);
    expect(t.latest()?.pos).toEqual({ x: 100, z: 0 });
    const near = t.alerts.find((a) => a.pos.x === 5);
    expect(near?.hits).toBe(2);
  });

  it('keeps the worst kind when hits merge', () => {
    const t = new AlertTracker();
    t.report({ x: 0, z: 0 }, 1, 'breach');
    t.report({ x: 1, z: 0 }, 2, 'attack');
    expect(t.latest()?.kind).toBe('breach');
  });

  it('forgets a spot once the fighting there stops', () => {
    const t = new AlertTracker();
    t.report({ x: 0, z: 0 }, 1);
    t.update(1 + ALERT_SECONDS - 0.1);
    expect(t.alerts).toHaveLength(1);
    t.update(1 + ALERT_SECONDS + 0.1);
    expect(t.alerts).toHaveLength(0);
  });

  it('puts the latest hit first', () => {
    const t = new AlertTracker();
    t.report({ x: 0, z: 0 }, 1);
    t.report({ x: 100, z: 0 }, 2);
    t.report({ x: 1, z: 0 }, 3);
    expect(t.latest()?.pos).toEqual({ x: 1, z: 0 });
  });
});

describe('edgeArrow', () => {
  it('is null for points on screen', () => {
    expect(edgeArrow(500, 300, 1000, 600, 40)).toBeNull();
  });

  it('clamps an off-screen point to the inset edge toward it', () => {
    const right = edgeArrow(3000, 300, 1000, 600, 40);
    expect(right?.x).toBeCloseTo(960);
    expect(right?.y).toBeCloseTo(300);
    expect(right?.angle).toBeCloseTo(0);
    const up = edgeArrow(500, -2000, 1000, 600, 40);
    expect(up?.y).toBeCloseTo(40);
    expect(up?.angle).toBeCloseTo(-Math.PI / 2);
  });
});
