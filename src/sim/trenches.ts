/**
 * How trenches move units. The trench's own cells are its floor, walked
 * almost normally (a trench is also a sunken corridor); a band just outside
 * them on both sides is the dug wall, climbed slowly (`NavGrid.climbFactor`,
 * a layer of its own so worn paths or roads there don't erase it). Pathfinding weighs the climb
 * against walking around or along the floor, so units pick sensible
 * routes: across at a short crossing, through the trench to its far end,
 * or around it. A trench's open ends (not joined to another stretch) are
 * ramps: walked in and out without climbing.
 *
 * Research can make the walls harder to climb (`playerStat` trenchClimb:
 * Staked Trenches puts sharpened stakes on the banks). Costs are written
 * into the nav grid when a trench is finished and again after research.
 */
import { BUILDING_DEFS, SURFACES } from './config';
import { polylineCells } from './ground';
import { playerStat } from './tech';
import { distanceSq, type Vec2 } from './core/vec2';
import type { PlayerId, Structure } from './types';
import type { World } from './world';

const TRENCH_CODE = SURFACES.indexOf('trench');

/** Whether `p` is an open end of a trench: no other trench stretch starts or ends there. */
export function isOpenEnd(world: World, s: Structure, p: Vec2): boolean {
  for (const o of world.structures) {
    if (o === s || o.kind !== 'trench') continue;
    if (distanceSq(o.from, p) < 0.0025 || distanceSq(o.to, p) < 0.0025) return false;
  }
  return true;
}

/** Marks one finished trench segment's walls (the band around it that isn't floor), then its ramps. */
function applySegment(world: World, s: Structure): void {
  const line = BUILDING_DEFS.trench.line;
  if (!line?.wall) return;
  const climb = line.wall.cost * playerStat(world, s.owner, 'trenchClimb');
  for (const k of polylineCells(world.nav, [s.from, s.to], line.width + 2 * line.wall.band)) {
    const floor = world.ground.surface[k] === TRENCH_CODE;
    world.nav.climbFactor[k] = floor ? 1 : Math.max(world.nav.climbFactor[k] ?? 1, climb);
  }
  // Open ends slope up: no climbing on the ramp's way out.
  const len = Math.sqrt(distanceSq(s.from, s.to));
  if (len <= 0) return;
  const ux = (s.to.x - s.from.x) / len;
  const uz = (s.to.z - s.from.z) / len;
  for (const [end, sign] of [
    [s.from, -1],
    [s.to, 1],
  ] as const) {
    if (!isOpenEnd(world, s, end)) continue;
    const out = { x: end.x + ux * sign * line.wall.ramp, z: end.z + uz * sign * line.wall.ramp };
    for (const k of polylineCells(world.nav, [end, out], line.width)) world.nav.climbFactor[k] = 1;
  }
}

/** Writes the costs for the trench segments just finished (`from` = their first index in world.structures). */
export function applyTrenchCosts(world: World, from = 0): void {
  for (let i = from; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s?.kind === 'trench') applySegment(world, s);
  }
}

/** Re-writes a player's trench costs (after research changed how hard they are to climb). */
export function refreshTrenchCosts(world: World, owner: PlayerId): void {
  // Walls only ever get harder to climb, so writing the larger value is enough.
  for (const s of world.structures) if (s.kind === 'trench' && s.owner === owner) applySegment(world, s);
}
