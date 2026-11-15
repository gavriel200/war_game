/**
 * Builds starting worlds. Placement uses the world's seeded RNG, so the same
 * seed always produces the same map.
 */
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, STONE_AREAS } from './config';
import { rngInt, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import { type Massif, terrainSlope, waterDepth } from './terrain';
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
 * Stone areas: a few open-field clusters around the base (away from forests
 * and each other), plus clusters at the foot of the nearest mountains.
 * Rejection sampling only (no trig in the sim).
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

  // Areas at the foot of the mountains nearest the base.
  const massifs = [...world.terrain.massifs].sort((a, b) => distanceSq(a, base) - distanceSq(b, base));
  const footCenters: Vec2[] = [];
  for (const m of massifs.slice(0, STONE_AREAS.mountainFootCount)) {
    const foot = mountainFoot(world, m, base);
    if (foot) footCenters.push(foot);
  }

  for (const center of centers) placeDeposits(world, center, spread, depositsPerArea);
  for (const center of footCenters)
    placeDeposits(world, center, STONE_AREAS.mountainFootSpread, depositsPerArea);
  return [...centers, ...footCenters];
}

function placeDeposits(world: World, center: Vec2, spread: number, perArea: readonly [number, number]): void {
  const minSpacing = RESOURCE_NODE_DEFS.stoneDeposit.radius * 2.6;
  const want = rngInt(world.rng, perArea[0], perArea[1] + 1);
  const placed: Vec2[] = [];
  for (let attempt = 0; attempt < want * 40 && placed.length < want; attempt++) {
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

/**
 * The foot of a mountain on the side facing `toward`: walking outward from
 * the peak (within a fan of directions), the first gentle, dry spot.
 * Vector math only (no trig in the sim).
 */
function mountainFoot(world: World, m: Massif, toward: Vec2): Vec2 | null {
  const dx = toward.x - m.x;
  const dz = toward.z - m.z;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const dir = { x: dx / len, z: dz / len };
  const perp = { x: -dir.z, z: dir.x };
  for (const s of [0, 0.35, -0.35, 0.7, -0.7]) {
    const vx = dir.x + perp.x * s;
    const vz = dir.z + perp.z * s;
    const vl = Math.sqrt(vx * vx + vz * vz);
    for (let k = 0.55; k <= 1.3; k += 0.05) {
      const p = { x: m.x + (vx / vl) * m.radius * k, z: m.z + (vz / vl) * m.radius * k };
      if (goodGround(world, p) && Math.abs(p.x) < 66 && Math.abs(p.z) < 66) return p;
    }
  }
  return null;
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
