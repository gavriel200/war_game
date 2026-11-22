import { describe, expect, it } from 'vitest';
import { createStartingScenario } from '../scenario';
import {
  lodgeSpot,
  nearestForest,
  roadEnds,
  roadLine,
  storeSpot,
  townWall,
  trenchLines,
} from './townPlanner';
import { removeResourceNode } from '../world';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);

describe('town planner', () => {
  const world = createStartingScenario(1);
  const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall')!;

  it('puts a store for a far grove on the town edge toward it, not out in the woods', () => {
    const grove = { x: 32, z: -28 };
    const spot = storeSpot(world, 0, hall, grove)!;
    expect(spot).toBeDefined();
    expect(dist(spot, hall.pos)).toBeLessThanOrEqual(24);
    // Toward the grove: closer to it than the hall is.
    expect(dist(spot, grove)).toBeLessThan(dist(hall.pos, grove));
  });

  it("puts the Forester's Lodge at the edge of the nearest forest", () => {
    const spot = lodgeSpot(world, 0, hall)!;
    const trees = nearestForest(world, hall.pos, 45);
    const c = trees.reduce((a, t) => ({ x: a.x + t.pos.x / trees.length, z: a.z + t.pos.z / trees.length }), {
      x: 0,
      z: 0,
    });
    // Within its working ring (9 m) of the forest's middle, covering a good part of it.
    expect(dist(spot, c)).toBeLessThanOrEqual(9);
    const near = trees.filter((t) => dist(t.pos, spot) <= 9).length;
    expect(near / trees.length).toBeGreaterThan(0.35);
  });

  it('lays a road from the hall to a building along the walking route, in a few corners', () => {
    const store = [...world.buildings.values()].find((b) => b.kind === 'storehouse')!;
    const [a, b] = roadEnds(world, hall, store);
    const line = roadLine(world, a, b);
    expect(line).toBeDefined();
    expect(line!.length).toBeLessThanOrEqual(8);
  });

  it('plans a wall round the town with gates north and south, and trenches toward the enemy', () => {
    // As by hall III: the groves and rocks right by the hall are worked out.
    const cleared = createStartingScenario(1);
    for (const n of [...cleared.nodes.values()])
      if (dist(n.pos, hall.pos) < 20) removeResourceNode(cleared, n);
    const wall = townWall(cleared, 0, hall)!;
    expect(wall).toBeDefined();
    expect(wall.minX).toBeLessThan(hall.pos.x - 3);
    expect(wall.maxZ).toBeGreaterThan(hall.pos.z + 4);
    expect(wall.gates).toHaveLength(2);
    const lines = trenchLines(wall, { x: 60, z: -60 });
    // East side (the enemy is east) and the south side in two halves.
    expect(lines[0]![0]!.x).toBeGreaterThan(wall.maxX);
    expect(lines[1]![0]!.z).toBeLessThan(wall.minZ);
  });
});
