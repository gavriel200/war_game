import { describe, expect, it } from 'vitest';
import { createStartingScenario } from '../scenario';
import {
  covered,
  forestsNear,
  insideWall,
  lodgeSpot,
  OUTPOST_COVER,
  outposts,
  outpostTowerSpot,
  roadEnds,
  roadLine,
  storeSpot,
  towerSpots,
  townWall,
  trenchLines,
} from './townPlanner';
import { removeResourceNode, spawnBuilding } from '../world';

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

  it("puts the Forester's Lodge by the biggest forest near the town, its ring over the trees", () => {
    const spot = lodgeSpot(world, 0, hall)!;
    expect(spot).toBeDefined();
    const forest = forestsNear(world, hall.pos, 60)[0]!;
    const near = forest.filter((t) => dist(t.pos, spot) <= 9).length;
    expect(near).toBeGreaterThanOrEqual(4);
  });

  it('never falls back to a lodge spot away from trees', () => {
    const bare = createStartingScenario(1);
    for (const n of [...bare.nodes.values()]) if (n.kind === 'tree') removeResourceNode(bare, n);
    expect(lodgeSpot(bare, 0, hall)).toBeUndefined();
  });

  it('spreads watchtowers beside the gates, apart from each other', () => {
    const cleared = createStartingScenario(1);
    for (const n of [...cleared.nodes.values()])
      if (dist(n.pos, hall.pos) < 20) removeResourceNode(cleared, n);
    const wall = townWall(cleared, 0, hall)!;
    const threat = { x: 60, z: -60 };
    const spots = towerSpots(cleared, 0, wall, threat);
    expect(spots.length).toBeGreaterThanOrEqual(2);
    // The first beside the gate toward the enemy (south).
    const south = wall.gates.find((g) => g.z === wall.minZ)!;
    expect(dist(spots[0]!, south)).toBeLessThan(5);
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) expect(dist(spots[i]!, spots[j]!)).toBeGreaterThanOrEqual(8);
    // A second call that knows the first tower doesn't pick its spot again.
    const again = towerSpots(cleared, 0, wall, threat, [spots[0]!]);
    expect(dist(again[0]!, spots[0]!)).toBeGreaterThanOrEqual(8);
    // Room to grow: the wall leaves space round the buildings, and the test for inside works.
    expect(insideWall(wall, 'storehouse', hall.pos)).toBe(true);
    expect(insideWall(wall, 'storehouse', { x: wall.maxX + 1, z: hall.pos.z })).toBe(false);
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

  it('sees buildings outside the wall as outposts and puts a tower beside each, toward the enemy', () => {
    // As by hall III: the groves and rocks right by the hall are worked out.
    const w = createStartingScenario(1);
    const h = [...w.buildings.values()].find((b) => b.kind === 'townHall')!;
    for (const n of [...w.nodes.values()]) if (dist(n.pos, h.pos) < 30) removeResourceNode(w, n);
    const wall = townWall(w, 0, h)!;
    const out = spawnBuilding(w, 'storehouse', 0, { x: wall.maxX + 10, z: (wall.minZ + wall.maxZ) / 2 });
    const mine = [...w.buildings.values()].filter((b) => b.owner === 0);
    expect(outposts(wall, mine).map((b) => b.id)).toContain(out.id);
    expect(outposts(wall, mine).map((b) => b.id)).not.toContain(h.id);
    expect(covered(out, mine)).toBe(false);
    const threat = { x: out.pos.x + 40, z: out.pos.z };
    const spot = outpostTowerSpot(w, 0, out, threat)!;
    expect(spot).toBeDefined();
    expect(dist(spot, out.pos)).toBeLessThanOrEqual(OUTPOST_COVER);
    expect(dist(spot, threat)).toBeLessThan(dist(out.pos, threat));
    spawnBuilding(w, 'watchtower', 0, spot);
    expect(covered(out, [...w.buildings.values()])).toBe(true);
  });
});
