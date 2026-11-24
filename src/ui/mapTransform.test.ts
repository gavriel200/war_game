import { describe, expect, it } from 'vitest';
import {
  clampCenter,
  fitScale,
  type MapTransform,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from './mapTransform';

const view = (): MapTransform => ({ cx: 0, cz: 0, scale: 4, width: 800, height: 600 });

describe('map transform', () => {
  it('maps world to screen and back (x right, z down)', () => {
    const t = view();
    expect(worldToScreen(t, { x: 10, z: -5 })).toEqual({ x: 440, y: 280 });
    expect(screenToWorld(t, 440, 280)).toEqual({ x: 10, z: -5 });
  });

  it('fits the whole map with a margin', () => {
    const t = view();
    expect(fitScale(t, 80, 1)).toBeCloseTo(600 / 160);
  });

  it('zooms about the cursor: the point under it stays put', () => {
    const t = view();
    t.scale = 8;
    const before = screenToWorld(t, 600, 150);
    zoomAt(t, 600, 150, 1.5, 1, 40, 80);
    const after = screenToWorld(t, 600, 150);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.z).toBeCloseTo(before.z);
    expect(t.scale).toBeCloseTo(12);
  });

  it('keeps the scale within limits and the map in view', () => {
    const t = view();
    zoomAt(t, 400, 300, 100, 2, 20, 80);
    expect(t.scale).toBe(20);
    panBy(t, -100000, 0, 80);
    // At 20 px/m the view is 40 m wide: its center stops 20 m inside the edge.
    expect(t.cx).toBeCloseTo(60);
    t.scale = 2;
    clampCenter(t, 80);
    expect(t.cx).toBe(0);
  });
});
