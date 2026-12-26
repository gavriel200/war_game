/**
 * Moving a finished building (user: "add option for moving buildings"): it
 * is packed up where it stands and becomes a site at the new spot. The site
 * counts as already MOVE_BUILDING.share-short: the rest of its cost is
 * "delivered" and the rest of its work done, so builders only bring the
 * share and finish it, with the ordinary construction system. It keeps its
 * level, stock and horses; busy buildings (training, studying, upgrading)
 * and the fixed kinds (MOVE_BUILDING.fixed) can't move.
 */
import { blocksMovement, buildTicks, footprintOf, siteCost } from './buildings';
import { checkPlacement } from './buildingPlacement';
import { MOVE_BUILDING, RESOURCE_TYPES } from './config';
import type { Vec2 } from './core/vec2';
import { markFootprint } from './nav/navGrid';
import type { Building } from './types';
import { removeBuilding, spawnBuilding, type World } from './world';

/** Why a building can't be moved right now (null: it can). */
export function moveBlocker(world: World, b: Building): string | null {
  if (!b.complete || b.line) return 'not finished';
  if ((MOVE_BUILDING.fixed as readonly string[]).includes(b.kind)) return 'stays where it is';
  if (b.upgrade || b.research.length > 0 || b.queue.length > 0)
    return 'busy (training, research or an upgrade)';
  for (const u of world.units.values()) {
    const t = u.task;
    if ((t.kind === 'train' || t.kind === 'study' || t.kind === 'garrison') && t.buildingId === b.id)
      return 'people inside';
  }
  return null;
}

/**
 * Moves `b` to `pos` if it may move and fits there: the building there is a
 * new one (a new id, so views rebuild) carrying over level, stock, filter,
 * horses and foals; workers tied to it (wrangling, tending) follow. Returns
 * the new site, or null.
 */
export function moveBuilding(world: World, b: Building, pos: Vec2, turn = b.turn): Building | null {
  if (moveBlocker(world, b) !== null) return null;
  const blocks = blocksMovement(b);
  // Check the new spot without the building's own footprint in the way.
  if (blocks) markFootprint(world.nav, footprintOf(b), b.pos, -1);
  const fits = checkPlacement(world, b.owner, b.kind, pos, turn) === 'ok';
  if (blocks) markFootprint(world.nav, footprintOf(b), b.pos, 1);
  if (!fits) return null;
  // Moving is not losing it: what it unlocks stays open meanwhile (Player.lost).
  const player = world.players[b.owner];
  const lost = player ? [...player.lost] : [];
  removeBuilding(world, b);
  if (player) player.lost = lost;
  const site = spawnBuilding(world, b.kind, b.owner, pos, false, null, turn);
  site.level = b.level;
  site.accepts = b.accepts ? [...b.accepts] : null;
  site.horses = b.horses;
  site.foals = [...b.foals];
  for (const r of RESOURCE_TYPES) site.store[r] = b.store[r];
  // A site that is (1 - share) done: builders bring the share and finish the work.
  const cost = siteCost(site);
  for (const r of RESOURCE_TYPES) site.delivered[r] = Math.floor((cost[r] ?? 0) * (1 - MOVE_BUILDING.share));
  site.buildProgress = Math.floor(buildTicks(site) * (1 - MOVE_BUILDING.share));
  for (const u of world.units.values()) {
    const t = u.task;
    if ((t.kind === 'wrangle' || t.kind === 'tend') && t.buildingId === b.id) t.buildingId = site.id;
  }
  return site;
}
