import { describe, expect, it } from 'vitest';
import { footprintOf } from '../sim/buildings';
import { footprintDistance } from '../sim/footprint';
import { createTestWorld } from '../sim/testUtils';
import { spawnBuilding } from '../sim/world';
import { COTTAGE_STYLES } from './catalog/cottages';
import { TownLife } from './townLife';
import { streetDistSq } from './townStreets';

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

  it('packs a close town tighter and fuller than a spread one', () => {
    const spread = new TownLife(style);
    const close = new TownLife(COTTAGE_STYLES.find((v) => v.id === 'hamlet-close-town')!);
    spread.update(town(), null);
    close.update(town(), null);
    expect(close.spots.length).toBeGreaterThan(spread.spots.length);
    const gap = (l: TownLife) =>
      Math.min(
        ...l.spots.flatMap((a, i) => l.spots.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z))),
      );
    expect(gap(close)).toBeLessThan(gap(spread));
  });

  it('improves houses a tier at a time, in scaffolding first', () => {
    const world = town();
    const life = new TownLife(style);
    life.update(world, null);
    const n = life.spots.length;
    const tiers = () => life.spots.slice(0, n).reduce((sum, h) => sum + h.tier, 0);
    const before = tiers();
    world.buildings.forEach((b) => {
      if (b.kind === 'townHall') b.level = 5;
    });
    // A few game seconds: an improvement starts but the tier holds while it's in scaffolding.
    world.tick += 20 * 10;
    life.update(world, null);
    expect(tiers()).toBe(before);
    world.tick += 20 * 20;
    life.update(world, null);
    expect(tiers()).toBeGreaterThan(before);
  });

  it.each(['street-town', 'web-town'])(
    '%s puts every house beside one of its streets, the same each time',
    (id) => {
      const streetStyle = COTTAGE_STYLES.find((c) => c.id === id)!;
      const run = () => {
        const world = town();
        const life = new TownLife(streetStyle);
        for (let t = 0; t < 400; t++) {
          world.tick += 20;
          life.update(world, null);
        }
        return life;
      };
      const life = run();
      expect(life.spots.length).toBeGreaterThan(8);
      const streets = life.streetsOf(0);
      expect(streets.length).toBeGreaterThan(2);
      for (const h of life.spots) expect(streetDistSq(streets, h.x, h.z)).toBeLessThan(3.2 * 3.2);
      expect(run().spots.map((h) => `${h.x.toFixed(2)},${h.z.toFixed(2)}`)).toEqual(
        life.spots.map((h) => `${h.x.toFixed(2)},${h.z.toFixed(2)}`),
      );
    },
  );

  it('lays a new street town a stretch at a time, houses only on laid streets, capped by the hall', () => {
    const world = town();
    const life = new TownLife(COTTAGE_STYLES.find((c) => c.id === 'hamlet-growing-streets')!);
    const laidLength = () =>
      (life as unknown as { plans: Map<number, { laid: number[] }> }).plans
        .get(0)!
        .laid.reduce((a, b) => a + b, 0);
    life.update(world, null);
    const early = laidLength();
    for (let t = 0; t < 300; t++) {
      world.tick += 20;
      life.update(world, null);
    }
    expect(laidLength()).toBeGreaterThan(early);
    // Hall III: at most 26 houses.
    expect(life.spots.length).toBeGreaterThan(4);
    expect(life.spots.length).toBeLessThanOrEqual(26);
    const streets = life.streetsOf(0);
    for (const h of life.spots) expect(streetDistSq(streets, h.x, h.z)).toBeLessThan(3 * 3);
  });
});
