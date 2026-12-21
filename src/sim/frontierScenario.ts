/**
 * The frontier map: the big map with three mountain massifs, a river with
 * fords, two forests and stone areas (some at the mountains' feet). Not the
 * game's start map right now (see scenario.ts); kept for the Design Lab, the
 * navigation tests and `?map=frontier`.
 */
import { RESOURCE_NODE_DEFS, STONE_AREAS } from './config';
import { rngInt, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import {
  goodDepositSpot,
  goodGround,
  PLAYER_COLOR,
  placeDeposits,
  spawnBase,
  spawnForest,
} from './placement';
import { type Massif, terrainHeight } from './terrain';
import { createWorld, spawnResourceNode, type World } from './world';

const FORESTS: readonly { center: Vec2; radius: number; count: number }[] = [
  { center: { x: 20, z: -15 }, radius: 9, count: 38 },
  { center: { x: -22, z: 14 }, radius: 5.5, count: 14 },
];

export function createFrontierScenario(seed = 1, color = PLAYER_COLOR): World {
  const world = createWorld(seed, 'frontier');
  spawnBase(world, color);
  for (const f of FORESTS) spawnForest(world, f.center, f.radius, f.count);
  spawnStoneAreas(world, FORESTS);

  return world;
}

/** True when the ground rises behind `p` (toward the peak, against `out`): the deposit backs onto the slope. */
function backsOntoSlope(world: World, p: Vec2, out: Vec2): boolean {
  const d = STONE_AREAS.footBackDistance;
  const behind = terrainHeight(world.terrain, p.x - out.x * d, p.z - out.z * d);
  return behind - terrainHeight(world.terrain, p.x, p.z) >= STONE_AREAS.footBackRise;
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
  const feet: Foot[] = [];
  for (const m of massifs.slice(0, STONE_AREAS.mountainFootCount)) {
    const foot = mountainFoot(world, m, base);
    if (foot) feet.push(foot);
  }

  for (const center of centers) placeDeposits(world, 'stoneDeposit', center, spread, depositsPerArea);
  for (const foot of feet) placeFootDeposits(world, foot, depositsPerArea);
  return [...centers, ...feet.map((f) => f.center)];
}

/** Where a mountain's slope meets the flat: a point and the unit direction away from the peak. */
interface Foot {
  center: Vec2;
  out: Vec2;
}

/**
 * Deposits along a mountain's foot: spread sideways along the foot line, each
 * on level ground with the slope rising right behind it, so the rock reads as
 * having tumbled off the mountain. Falls back to plain level ground if the
 * foot is too irregular to fill.
 */
function placeFootDeposits(world: World, foot: Foot, perArea: readonly [number, number]): void {
  const minSpacing = RESOURCE_NODE_DEFS.stoneDeposit.radius * 2.6;
  const want = rngInt(world.rng, perArea[0], perArea[1] + 1);
  const along = { x: -foot.out.z, z: foot.out.x };
  const spread = STONE_AREAS.mountainFootSpread;
  const placed: Vec2[] = [];
  for (let attempt = 0; attempt < want * 60 && placed.length < want; attempt++) {
    const s = rngRange(world.rng, -spread, spread);
    const t = rngRange(world.rng, -1.5, 2);
    const p = {
      x: foot.center.x + along.x * s + foot.out.x * t,
      z: foot.center.z + along.z * s + foot.out.z * t,
    };
    if (placed.some((q) => distanceSq(p, q) < minSpacing * minSpacing)) continue;
    if (!goodDepositSpot(world, p)) continue;
    // Strict for the first two thirds of the attempts, then any level spot.
    if (attempt < want * 40 && !backsOntoSlope(world, p, foot.out)) continue;
    placed.push(p);
    spawnResourceNode(world, 'stoneDeposit', p);
  }
}

/**
 * The foot of a mountain on the side facing `toward`: walking outward from
 * the peak (within a fan of directions), the first level spot with the slope
 * rising behind it (else the first gentle, dry spot).
 * Vector math only (no trig in the sim).
 */
function mountainFoot(world: World, m: Massif, toward: Vec2): Foot | null {
  const dx = toward.x - m.x;
  const dz = toward.z - m.z;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const dir = { x: dx / len, z: dz / len };
  const perp = { x: -dir.z, z: dir.x };
  for (const s of [0, 0.35, -0.35, 0.7, -0.7]) {
    const vx = dir.x + perp.x * s;
    const vz = dir.z + perp.z * s;
    const vl = Math.sqrt(vx * vx + vz * vz);
    const out = { x: vx / vl, z: vz / vl };
    for (let k = 0.55; k <= 1.3; k += 0.05) {
      const p = { x: m.x + out.x * m.radius * k, z: m.z + out.z * m.radius * k };
      if (Math.abs(p.x) >= 66 || Math.abs(p.z) >= 66) continue;
      if (goodDepositSpot(world, p) && backsOntoSlope(world, p, out)) return { center: p, out };
    }
  }
  for (const s of [0, 0.35, -0.35]) {
    const vx = dir.x + perp.x * s;
    const vz = dir.z + perp.z * s;
    const vl = Math.sqrt(vx * vx + vz * vz);
    const out = { x: vx / vl, z: vz / vl };
    for (let k = 0.55; k <= 1.3; k += 0.05) {
      const p = { x: m.x + out.x * m.radius * k, z: m.z + out.z * m.radius * k };
      if (goodGround(world, p) && Math.abs(p.x) < 66 && Math.abs(p.z) < 66) return { center: p, out };
    }
  }
  return null;
}
