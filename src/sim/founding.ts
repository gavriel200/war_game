/**
 * Founding a town (user, 2026-12-26: "the placement for the base shouldn't be [automatic]: it
 * should make the player do it so he can choose the place"). A new game starts with one worker
 * and no town hall; the player places the hall where they like, away from other towns. Until a
 * hall stands (or is being built), the Build tab offers only the hall. Pure.
 */
import { FOUNDING } from './config';
import { distanceSq, type Vec2 } from './core/vec2';
import type { BuildingKind, PlayerId } from './types';
import type { World } from './world';

/** Whether the player has a town hall, finished or as a site. */
export function hasTown(world: World, player: PlayerId): boolean {
  for (const b of world.buildings.values()) if (b.owner === player && b.kind === 'townHall') return true;
  return false;
}

/** Whether `kind` may be placed now: a town hall only while the player has none. */
export function foundingAllows(world: World, player: PlayerId, kind: BuildingKind): boolean {
  return kind !== 'townHall' || !hasTown(world, player);
}

/** Whether a new town hall at `pos` keeps far enough from every other town's (or camp's) building. */
export function farFromTowns(world: World, player: PlayerId, pos: Vec2): boolean {
  const r2 = FOUNDING.keepAway * FOUNDING.keepAway;
  for (const b of world.buildings.values())
    if (b.owner !== player && distanceSq(b.pos, pos) < r2) return false;
  return true;
}
