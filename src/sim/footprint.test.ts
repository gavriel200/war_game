import { describe, expect, it } from 'vitest';
import {
  circleFootprint,
  type Footprint,
  footprintBoundingRadius,
  footprintDistance,
  pushOutOfFootprint,
  standPoint,
} from './footprint';

const at = { x: 10, z: -5 };
const box: Footprint = [{ shape: 'rect', minX: -2, maxX: 2, minZ: -1, maxZ: 1 }];
const lShape: Footprint = [...box, { shape: 'rect', minX: 2, maxX: 4, minZ: -1, maxZ: 3 }];

describe('footprints', () => {
  it('measure signed distance to circles and rectangles', () => {
    expect(footprintDistance(circleFootprint(1), at, { x: 13, z: -5 })).toBeCloseTo(2);
    expect(footprintDistance(circleFootprint(1), at, at)).toBeCloseTo(-1);
    expect(footprintDistance(box, at, { x: 15, z: -5 })).toBeCloseTo(3);
    expect(footprintDistance(box, at, { x: 15, z: 0 })).toBeCloseTo(5); // corner (3, 4) away
    expect(footprintDistance(box, at, { x: 10.5, z: -5 })).toBeCloseTo(-1); // 1 m to the z sides
  });

  it('take the nearest part of a multi-part footprint', () => {
    expect(footprintDistance(lShape, at, { x: 13, z: -3 })).toBeCloseTo(-1);
    expect(footprintDistance(lShape, at, { x: 10, z: -3 })).toBeCloseTo(1);
  });

  it('push points out to a clearance, through the nearest side', () => {
    const p = { x: 10.5, z: -4.6 };
    expect(pushOutOfFootprint(box, at, p, 0.35)).toBe(true);
    expect(p.x).toBeCloseTo(10.5);
    expect(p.z).toBeCloseTo(-3.65);
    const q = { x: 20, z: 0 };
    expect(pushOutOfFootprint(box, at, q, 0.35)).toBe(false);
    expect(q).toEqual({ x: 20, z: 0 });
  });

  it('settle points pushed between two parts', () => {
    const p = { x: 12.1, z: -4.2 }; // inside the joint of the L
    pushOutOfFootprint(lShape, at, p, 0.35);
    expect(footprintDistance(lShape, at, p)).toBeGreaterThan(0.35 - 1e-9);
  });

  it('pick a stand point on the side the unit comes from', () => {
    const s = standPoint(box, at, { x: 10, z: 5 }, 0.5);
    expect(s.x).toBeCloseTo(10);
    expect(s.z).toBeCloseTo(-3.5);
    const t = standPoint(circleFootprint(1), at, { x: 0, z: -5 }, 0.5);
    expect(t.x).toBeCloseTo(8.5);
    expect(t.z).toBeCloseTo(-5);
  });

  it('bound every part', () => {
    expect(footprintBoundingRadius(lShape)).toBeCloseTo(5);
    expect(footprintBoundingRadius([{ shape: 'circle', x: 1, z: 0, r: 0.5 }])).toBeCloseTo(1.5);
  });
});
