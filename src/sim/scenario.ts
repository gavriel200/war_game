/**
 * Builds starting worlds. Placement uses the world's seeded RNG, so the same
 * seed always produces the same map.
 */
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, STONE_AREAS } from './config';
import { rngInt, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import { terrainSlope, waterDepth } from './terrain';
import { addPlayer, createWorld, spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

/** Max slope for placing resources (keeps them off banks and cliffs). */
const MAX_PLACEMENT_SLOPE = 0.45;

export const PLAYER_COLOR = 0x3a6fd8;

const FORESTS: readonly { center: Vec2; radius: number; count: number }[] = [
  { center: { x: 20, z: -15 }, radius: 9, count: 38 },
  { center: { x: -22, z: 14 }, radius: 5.5, count: 14 },
];

export function createStartingScenario(seed = 1): World {
  const world = createWorld(seed);
  const player = addPlayer(world, 'Player', PLAYER_COLOR);

  const hallPos = world.terrain.baseCenter;
  spawnBuilding(world, 'townHall', player.id, hallPos);

  const front = hallPos.z + BUILDING_DEFS.townHall.radius + 2.5;
  for (const x of [-1.4, 0, 1.4]) {
    spawnUnit(world, 'worker', player.id, { x: hallPos.x + x, z: front });
  }

  for (const f of FORESTS) spawnForest(world, f.center, f.radius, f.count);
  spawnStoneAreas(world, FORESTS);

  return world;
}

/** Ground where resources may sit: dry and not too steep. */
function goodGround(world: World, p: Vec2): boolean {
  return (
    terrainSlope(world.terrain, p.x, p.z) < MAX_PLACEMENT_SLOPE && waterDepth(world.terrain, p.x, p.z) === 0
  );
}

/**
 * A few clusters of stone deposits around the base, away from the forests
 * and from each other. Rejection sampling only (no trig in the sim).
 */
export function spawnStoneAreas(world: World, forests: readonly { center: Vec2; radius: number }[]): Vec2[] {
  const {
    count,
    depositsPerArea,
    minDistanceFromBase: minD,
    maxDistanceFromBase: maxD,
    spread,
  } = STONE_AREAS;
  const base = world.terrain.baseCenter;
  const centers: Vec2[] = [];

  for (let attempt = 0; attempt < 400 && centers.length < count; attempt++) {
    const c = { x: base.x + rngRange(world.rng, -maxD, maxD), z: base.z + rngRange(world.rng, -maxD, maxD) };
    const d2 = distanceSq(c, base);
    if (d2 < minD * minD || d2 > maxD * maxD) continue;
    if (forests.some((f) => distanceSq(c, f.center) < (f.radius + spread + 4) ** 2)) continue;
    if (centers.some((o) => distanceSq(c, o) < (spread * 3) ** 2)) continue;
    if (!goodGround(world, c)) continue;
    centers.push(c);
  }

  const minSpacing = RESOURCE_NODE_DEFS.stoneDeposit.radius * 2.6;
  for (const center of centers) {
    const want = rngInt(world.rng, depositsPerArea[0], depositsPerArea[1] + 1);
    const placed: Vec2[] = [];
    for (let attempt = 0; attempt < want * 30 && placed.length < want; attempt++) {
      const p = {
        x: center.x + rngRange(world.rng, -spread, spread),
        z: center.z + rngRange(world.rng, -spread, spread),
      };
      if (distanceSq(p, center) > spread * spread) continue;
      if (placed.some((q) => distanceSq(p, q) < minSpacing * minSpacing)) continue;
      if (!goodGround(world, p)) continue;
      placed.push(p);
      spawnResourceNode(world, 'stoneDeposit', p);
    }
  }
  return centers;
}

/**
 * Scatters up to `count` trees inside a circle using rejection sampling, so
 * trees keep a minimum spacing and never overlap the start area.
 */
export function spawnForest(world: World, center: Vec2, radius: number, count: number): void {
  const minSpacing = RESOURCE_NODE_DEFS.tree.radius * 3.6;
  const keepClear = BUILDING_DEFS.townHall.radius + 6;
  const placed: Vec2[] = [];

  for (let attempt = 0; attempt < count * 30 && placed.length < count; attempt++) {
    const p = {
      x: center.x + rngRange(world.rng, -radius, radius),
      z: center.z + rngRange(world.rng, -radius, radius),
    };
    if (distanceSq(p, center) > radius * radius) continue;
    if (distanceSq(p, world.terrain.baseCenter) < keepClear * keepClear) continue;
    if (placed.some((q) => distanceSq(p, q) < minSpacing * minSpacing)) continue;
    if (!goodGround(world, p)) continue;
    placed.push(p);
    spawnResourceNode(world, 'tree', p);
  }
}
