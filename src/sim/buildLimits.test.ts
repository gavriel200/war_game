import { describe, expect, it } from 'vitest';
import { mayStartAnother } from './buildLimits';
import { createTestWorld } from './testUtils';
import { spawnBuilding } from './world';

describe('build limits when placing', () => {
  it('a town hall site already founds the town: no second hall', () => {
    const world = createTestWorld();
    for (const b of [...world.buildings.values()]) world.buildings.delete(b.id);
    expect(mayStartAnother(world, 0, 'townHall')).toBe(true);
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 }, false);
    expect(mayStartAnother(world, 0, 'townHall')).toBe(false);
  });

  it('a limited building counts its sites: one Safe House per hall level', () => {
    const world = createTestWorld();
    if (![...world.buildings.values()].some((b) => b.kind === 'townHall' && b.owner === 0))
      spawnBuilding(world, 'townHall', 0, { x: -20, z: 0 });
    expect(mayStartAnother(world, 0, 'safeHouse')).toBe(true);
    spawnBuilding(world, 'safeHouse', 0, { x: 20, z: 0 }, false);
    expect(mayStartAnother(world, 0, 'safeHouse')).toBe(false);
    // Other buildings are not limited.
    expect(mayStartAnother(world, 0, 'storehouse')).toBe(true);
  });
});
