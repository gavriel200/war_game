import { describe, expect, it } from 'vitest';
import { footprintOf } from '../sim/buildings';
import { footprintDistance } from '../sim/footprint';
import { createTestWorld } from '../sim/testUtils';
import { spawnBuilding } from '../sim/world';
import { COTTAGE_STYLES } from './catalog/cottages';
import { TownLife } from './townLife';

function town() {
  const world = createTestWorld(3);
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  hall.level = 3;
  for (const [x, z] of [
    [12, 0],
    [-12, 0],
    [0, 12],
    [0, -12],
  ] as const) {
    const store = spawnBuilding(world, 'storehouse', 0, { x, z });
    store.level = 2;
  }
  return world;
}

describe('town life (cosmetic houses)', () => {
  const style = COTTAGE_STYLES[0]!;

  it('a town seen for the first time already has the houses its size earns', () => {
    const world = town();
    const life = new TownLife(style);
    life.update(world, null);
    expect(life.spots.length).toBeGreaterThan(3);
    // Hall III: houses up to tier 2, some a step behind.
    expect(Math.max(...life.spots.map((h) => h.tier))).toBe(2);
  });

  it('never stands on a building, and stays inside the town walls', () => {
    const world = town();
    // A square wall of 20 m around the town.
    const c = [
      { x: -20, z: -20 },
      { x: 20, z: -20 },
      { x: 20, z: 20 },
      { x: -20, z: 20 },
    ];
    for (let i = 0; i < 4; i++)
      world.structures.push({ kind: 'fence', owner: 0, from: c[i]!, to: c[(i + 1) % 4]! });
    const life = new TownLife(style);
    life.update(world, null);
    expect(life.spots.length).toBeGreaterThan(0);
    for (const h of life.spots) {
      for (const b of world.buildings.values())
        expect(footprintDistance(footprintOf(b), b.pos, h)).toBeGreaterThanOrEqual(1.8);
      expect(Math.abs(h.x)).toBeLessThan(20);
      expect(Math.abs(h.z)).toBeLessThan(20);
    }
  });

  it('mixes house shapes and grows out from the hall (nearest spots first)', () => {
    const world = town();
    const life = new TownLife(style);
    life.update(world, null);
    expect(new Set(life.spots.map((h) => h.shape)).size).toBeGreaterThan(1);
    const dist = life.spots.map((h) => Math.hypot(h.x, h.z));
    const firstHalf = dist.slice(0, Math.ceil(dist.length / 2));
    const secondHalf = dist.slice(Math.ceil(dist.length / 2));
    const mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
    expect(mean(firstHalf)).toBeLessThanOrEqual(mean(secondHalf));
  });

  it('is the same every time for the same world', () => {
    const a = new TownLife(style);
    const b = new TownLife(style);
    a.update(town(), null);
    b.update(town(), null);
    expect(a.spots.map((h) => [h.x, h.z])).toEqual(b.spots.map((h) => [h.x, h.z]));
  });
});
