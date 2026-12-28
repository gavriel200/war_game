import { describe, expect, it } from 'vitest';
import { extraCost, placementCost } from './buildings';
import { createTestWorld } from './testUtils';
import { spawnBuilding } from './world';

describe('building costs', () => {
  it('each Safe House after the first costs 30 gold more (BuildingDef.costEach)', () => {
    const world = createTestWorld();
    expect(placementCost(world, 0, 'safeHouse')).toEqual({ wood: 220 });
    spawnBuilding(world, 'safeHouse', 0, { x: 10, z: 10 }, true);
    expect(extraCost(world, 0, 'safeHouse')).toEqual({ gold: 30 });
    spawnBuilding(world, 'safeHouse', 0, { x: 20, z: 10 }, true);
    expect(placementCost(world, 0, 'safeHouse')).toEqual({ wood: 220, gold: 60 });
    // Other towns' houses don't count.
    expect(extraCost(world, 1, 'safeHouse')).toEqual({});
  });
});
