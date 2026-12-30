/**
 * Limits on how many of a building a player may have (user, 2026-12-27: "one Safe House per hall
 * level in a town"). Sites count, so placing several at once can't slip past. With many towns these
 * become per town (docs/plans/CIV_SCALE.md); today a player has one hall.
 */
import { BUILDING_DEFS } from './config';
import { foundingAllows } from './founding';
import type { BuildingKind, PlayerId } from './types';
import type { World } from './world';

/** How many of `kind` the player may have now, or null for no limit. */
export function buildLimit(world: World, owner: PlayerId, kind: BuildingKind): number | null {
  const per = BUILDING_DEFS[kind].perHallLevel;
  if (per === undefined || world.players[owner]?.devUnlockAll) return null;
  let level = 0;
  for (const b of world.buildings.values())
    if (b.owner === owner && b.kind === 'townHall' && b.complete) level = Math.max(level, b.level);
  return per * level;
}

/** How many of `kind` the player has, sites included. */
export function ownedCount(world: World, owner: PlayerId, kind: BuildingKind): number {
  let n = 0;
  for (const b of world.buildings.values()) if (b.owner === owner && b.kind === kind) n++;
  return n;
}

/** Whether the player has as many of `kind` as it may (null: not limited). */
export function atBuildLimit(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  const max = buildLimit(world, owner, kind);
  return max !== null && ownedCount(world, owner, kind) >= max;
}

/**
 * Whether the player may start one more `kind` now: under its limit, and a town hall only while
 * they have none (a site counts). The placement preview checks this first, so a limited building
 * can't be placed again while one is going up: cancel it to place it elsewhere (playtest,
 * 2026-12-30).
 */
export function mayStartAnother(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  return foundingAllows(world, owner, kind) && !atBuildLimit(world, owner, kind);
}
