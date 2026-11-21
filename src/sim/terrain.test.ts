import { describe, expect, it } from 'vitest';
import { NAV } from './config';
import {
  createTerrainSpec,
  fordFactor,
  riverCenterZ,
  terrainHeight,
  WADE_DEPTH,
  waterDepth,
} from './terrain';

const spec = createTerrainSpec(1, 'frontier');

describe('frontier terrain', () => {
  it('is deterministic', () => {
    expect(createTerrainSpec(1, 'frontier')).toEqual(spec);
    expect(terrainHeight(spec, 13.7, -21.2)).toBe(
      terrainHeight(createTerrainSpec(1, 'frontier'), 13.7, -21.2),
    );
  });

  it('has three tall mountain massifs well away from the base', () => {
    expect(spec.massifs).toHaveLength(3);
    for (const m of spec.massifs) {
      expect(Math.hypot(m.x, m.z)).toBeGreaterThan(40);
      expect(terrainHeight(spec, m.x, m.z)).toBeGreaterThan(12);
    }
  });

  it('has a river that is deep between fords and wadeable at the fords', () => {
    let deepFound = 0;
    for (let x = -60; x <= 60; x += 2) {
      if (fordFactor(spec, x) > 0) continue;
      if (waterDepth(spec, x, riverCenterZ(spec, x)) > WADE_DEPTH + 0.5) deepFound++;
    }
    expect(deepFound).toBeGreaterThan(30);
    for (const fx of spec.river!.fords) {
      const depth = waterDepth(spec, fx, riverCenterZ(spec, fx));
      expect(depth, `ford at ${fx.toFixed(1)}`).toBeGreaterThan(0);
      expect(depth, `ford at ${fx.toFixed(1)}`).toBeLessThan(WADE_DEPTH);
    }
  });

  it('keeps the river and its valley away from the base', () => {
    for (let x = -30; x <= 30; x += 3) expect(Math.abs(riverCenterZ(spec, x))).toBeGreaterThan(30);
    expect(waterDepth(spec, 0, 0)).toBe(0);
  });
});

describe('starter terrain', () => {
  const starter = createTerrainSpec(1, 'starter');

  it('is a small map without mountains or a river (room for a walled town)', () => {
    expect(starter.playableHalfSize).toBeLessThanOrEqual(60);
    expect(starter.massifs).toHaveLength(0);
    expect(starter.river).toBeNull();
  });

  it('is dry and gentle everywhere inside the playable area', () => {
    // The ridge round the map starts rising just inside its last few meters.
    const h = starter.playableHalfSize - 8;
    for (let x = -h; x <= h; x += 2) {
      for (let z = -h; z <= h; z += 2) {
        expect(waterDepth(starter, x, z)).toBe(0);
        // Walkable everywhere: terraces can be steep-ish, never cliffs (NAV.maxSlope).
        const slope =
          Math.hypot(
            terrainHeight(starter, x + 1, z) - terrainHeight(starter, x - 1, z),
            terrainHeight(starter, x, z + 1) - terrainHeight(starter, x, z - 1),
          ) / 2;
        expect(slope, `${x},${z}`).toBeLessThan(NAV.maxSlope);
      }
    }
  });
});
