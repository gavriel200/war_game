/**
 * Placement helpers shared by the scenarios: the player's base, forests and
 * stone deposits, each on suitable ground. All randomness comes from the
 * world's seeded RNG.
 */
import { PLAYER_DEFAULT_STANCE } from './stances';
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, STONE_AREAS } from './config';
import { rngInt, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import type { ResourceNodeKind } from './types';
import { terrainHeight, terrainSlope, waterDepth } from './terrain';
import { addPlayer, spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

/** Max slope for placing resources (keeps them off banks and cliffs). */
const MAX_PLACEMENT_SLOPE = 0.45;

export const PLAYER_COLOR = 0x3a6fd8;

export type DepositKind = Extract<ResourceNodeKind, 'stoneDeposit' | 'goldDeposit'>;

/** How a game begins: a town to found from nothing, or one already settled (tests, bots, scenarios). */
export type StartKind = 'founding' | 'settled';

/**
 * The player and their start at the base center. Settled: the town hall built, a Wood Store beside
 * it, three workers in front. Founding (user, 2026-12-26: "start with only one worker and nothing,
 * then build the main base: chop wood and bring it straight to the base building"): one worker and
 * no hall: the player chooses where the town stands (user, 2026-12-26: "it should make the player
 * do it so he can choose the place") and places the hall there (sim/founding.ts); a scout looks
 * around first.
 */
export function spawnBase(world: World, color = PLAYER_COLOR, start: StartKind = 'settled'): void {
  const player = addPlayer(world, 'Player', color);
  player.defaultStance = PLAYER_DEFAULT_STANCE;
  const hallPos = world.terrain.baseCenter;
  if (start === 'founding') {
    spawnUnit(world, 'worker', player.id, { x: hallPos.x, z: hallPos.z });
    // A scout to look around first (user, 2026-12-26: "start with one worker and one scout to see
    // more of the surroundings so you could better choose the place").
    spawnUnit(world, 'scout', player.id, { x: hallPos.x + 1.6, z: hallPos.z });
    return;
  }
  spawnBuilding(world, 'townHall', player.id, hallPos);
  // A finished Wood Store beside the hall: the hall keeps nothing itself.
  // Far enough east to leave a lane past the hall's growing room (its wing and tower later).
  const store = spawnBuilding(world, 'storehouse', player.id, { x: hallPos.x + 8.2, z: hallPos.z - 1 });
  store.accepts = ['wood'];
  const front = hallPos.z + BUILDING_DEFS.townHall.radius + 2.5;
  for (const x of [-1.4, 0, 1.4]) {
    spawnUnit(world, 'worker', player.id, { x: hallPos.x + x, z: front });
  }
}

/** Ground where resources may sit: dry and not too steep. */
export function goodGround(world: World, p: Vec2): boolean {
  return (
    terrainSlope(world.terrain, p.x, p.z) < MAX_PLACEMENT_SLOPE && waterDepth(world.terrain, p.x, p.z) === 0
  );
}

/**
 * A spot a deposit (stone, gold) can sit on: near-flat, dry, and level across
 * its footprint (so the model never floats over a drop or sinks into a bank).
 */
export function goodDepositSpot(world: World, p: Vec2, kind: DepositKind = 'stoneDeposit'): boolean {
  const t = world.terrain;
  if (terrainSlope(t, p.x, p.z) > STONE_AREAS.maxDepositSlope || waterDepth(t, p.x, p.z) > 0) return false;
  const r = RESOURCE_NODE_DEFS[kind].radius;
  const hs = [
    terrainHeight(t, p.x, p.z),
    terrainHeight(t, p.x + r, p.z),
    terrainHeight(t, p.x - r, p.z),
    terrainHeight(t, p.x, p.z + r),
    terrainHeight(t, p.x, p.z - r),
  ];
  return Math.max(...hs) - Math.min(...hs) <= STONE_AREAS.maxFootprintRise;
}

/** A cluster of deposits within `spread` of `center`, kept apart from each other. */
export function placeDeposits(
  world: World,
  kind: DepositKind,
  center: Vec2,
  spread: number,
  perArea: readonly [number, number],
): void {
  const minSpacing = RESOURCE_NODE_DEFS[kind].radius * 2.6;
  const want = rngInt(world.rng, perArea[0], perArea[1] + 1);
  const placed: Vec2[] = [];
  for (let attempt = 0; attempt < want * 40 && placed.length < want; attempt++) {
    const p = {
      x: center.x + rngRange(world.rng, -spread, spread),
      z: center.z + rngRange(world.rng, -spread, spread),
    };
    if (distanceSq(p, center) > spread * spread) continue;
    if (placed.some((q) => distanceSq(p, q) < minSpacing * minSpacing)) continue;
    if (!goodDepositSpot(world, p, kind)) continue;
    placed.push(p);
    spawnResourceNode(world, kind, p);
  }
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
