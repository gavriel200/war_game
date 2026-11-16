/**
 * Where a new building may go. Shared by the `placeBuilding` command (which
 * enforces it) and the UI (which tints the placement preview), so the
 * preview never promises a spot the sim would refuse.
 */
import { BUILDING_DEFS, NAV, NAV_PLACEMENT } from './config';
import type { Vec2 } from './core/vec2';
import { lineCells } from './ground';
import { forEachFootprintCell } from './nav/navGrid';
import type { BuildingKind, PlayerId } from './types';
import type { World } from './world';

export type PlacementResult = 'ok' | 'blocked' | 'outOfBounds' | 'tooShort' | 'tooLong';

/** Lines (roads) are laid in pieces between these lengths (m). */
export const LINE_LENGTH = { min: 1, max: 30 } as const;

/**
 * Checks a line structure (a road): within the length limits, on the map,
 * and over open ground (no buildings, trees, rocks or cliffs in the way).
 */
export function checkLinePlacement(world: World, from: Vec2, to: Vec2, width: number): PlacementResult {
  const length = Math.sqrt((to.x - from.x) ** 2 + (to.z - from.z) ** 2);
  if (length < LINE_LENGTH.min) return 'tooShort';
  if (length > LINE_LENGTH.max) return 'tooLong';
  const h = world.terrain.playableHalfSize - 0.5;
  for (const p of [from, to]) if (Math.abs(p.x) > h || Math.abs(p.z) > h) return 'outOfBounds';
  for (const idx of lineCells(world.nav, from, to, width)) {
    const cost = world.nav.terrainCost[idx] ?? 0;
    if ((world.nav.blockers[idx] ?? 0) > 0 || cost <= 0) return 'blocked';
  }
  return 'ok';
}

/**
 * Checks a building site (materials don't matter: a site is a blueprint and
 * builders bring them later). The footprint, grown by twice the unit clearance
 * (so a unit can still walk between two buildings), must be on the map, on
 * open ground that isn't steep or wet, and clear of every other footprint.
 */
export function checkPlacement(
  world: World,
  _playerId: PlayerId, // for ownership rules (territory) later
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
  return result;
}
