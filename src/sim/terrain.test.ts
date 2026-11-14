import { describe, expect, it } from 'vitest';
import {
  createTerrainSpec,
  fordFactor,
  riverCenterZ,
  terrainHeight,
  WADE_DEPTH,
  waterDepth,
} from './terrain';

const spec = createTerrainSpec(1);

describe('terrain features', () => {
  it('is deterministic', () => {
    expect(createTerrainSpec(1)).toEqual(createTerrainSpec(1));
    expect(terrainHeight(spec, 13.7, -21.2)).toBe(terrainHeight(createTerrainSpec(1), 13.7, -21.2));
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
    for (const fx of spec.river.fords) {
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
