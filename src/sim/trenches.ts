/**
 * How trenches move units. The trench's own cells are its floor, walked
 * almost normally (a trench is also a sunken corridor); a band just outside
 * them on both sides is the dug wall, climbed slowly (`NavGrid.climbFactor`,
 * a layer of its own so worn paths or roads there don't erase it). Pathfinding weighs the climb
 * against walking around or along the floor, so units pick sensible
 * routes: across at a short crossing, through the trench to its far end,
 * or around it.
 *
 * Research can make the walls harder to climb (`playerStat` trenchClimb:
 * Staked Trenches puts sharpened stakes on the banks). Costs are written
 * into the nav grid when a trench is finished and again after research.
 */
import { BUILDING_DEFS, SURFACES } from './config';
import { polylineCells } from './ground';
import { playerStat } from './tech';
import type { PlayerId, Structure } from './types';
import type { World } from './world';

const TRENCH_CODE = SURFACES.indexOf('trench');

/** Marks one finished trench segment's walls: the band around it that isn't trench floor. */
function applySegment(world: World, s: Structure): void {
  const line = BUILDING_DEFS.trench.line;
  if (!line?.wall) return;
  const climb = line.wall.cost * playerStat(world, s.owner, 'trenchClimb');
  for (const k of polylineCells(world.nav, [s.from, s.to], line.width + 2 * line.wall.band)) {
    const floor = world.ground.surface[k] === TRENCH_CODE;
    world.nav.climbFactor[k] = floor ? 1 : Math.max(world.nav.climbFactor[k] ?? 1, climb);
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
