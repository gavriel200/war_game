/**
 * Where a new building may go. Shared by the `placeBuilding` command (which
 * enforces it) and the UI (which tints the placement preview), so the
 * preview never promises a spot the sim would refuse.
 */
import { BUILDING_DEFS, NAV, NAV_PLACEMENT } from './config';
import type { Vec2 } from './core/vec2';
import { forEachFootprintCell } from './nav/navGrid';
import type { BuildingKind, PlayerId } from './types';
import { canAfford } from './storage';
import type { World } from './world';

export type PlacementResult = 'ok' | 'unaffordable' | 'blocked' | 'outOfBounds';

/**
 * Checks a building site. The footprint, grown by twice the unit clearance
 * (so a unit can still walk between two buildings), must be on the map, on
 * open ground that isn't steep or wet, and clear of every other footprint.
 */
export function checkPlacement(
  world: World,
  playerId: PlayerId,
  kind: BuildingKind,
  pos: Vec2,
): PlacementResult {
  const def = BUILDING_DEFS[kind];
  let result: PlacementResult = 'ok';
  forEachFootprintCell(world.nav, def.footprint, pos, NAV.clearance * 2, (idx) => {
    if (result === 'outOfBounds') return;
    if (idx < 0) {
      result = 'outOfBounds';
      return;
    }
    const cost = world.nav.terrainCost[idx] ?? 0;
    if ((world.nav.blockers[idx] ?? 0) > 0 || cost <= 0 || cost > NAV_PLACEMENT.maxTerrainCost)
      result = 'blocked';
  });
  if (result !== 'ok') return result;
  return canAfford(world, playerId, def.cost) ? 'ok' : 'unaffordable';
}
