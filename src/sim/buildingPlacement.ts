/**
 * Where a new building may go. Shared by the `placeBuilding` command (which
 * enforces it) and the UI (which tints the placement preview), so the
 * preview never promises a spot the sim would refuse.
 */
import { rockFor } from './quarry';
import { BUILDING_DEFS, NAV, NAV_PLACEMENT, SURFACES, type Surface, WALL_TIERS } from './config';
import type { Vec2 } from './core/vec2';
import { farFromTowns } from './founding';
import { turnFootprint } from './footprint';
import { polylineCells, polylineLength } from './ground';
import { forEachFootprintCell } from './nav/navGrid';
import type { BuildingKind, PlayerId } from './types';
import type { World } from './world';

export type PlacementResult =
  | 'ok'
  | 'blocked'
  | 'outOfBounds'
  | 'tooShort'
  | 'tooLong'
  | 'tooClose'
  /** A Quarry needs a Mountain Rock close by that no Quarry works yet. */
  | 'noRock'
  /** The player has as many as they may, sites included (sim/buildLimits.ts, sim/founding.ts). */
  | 'atLimit';

/** A line (road, fence) is between these lengths in total (m). */
export const LINE_LENGTH = { min: 1, max: 120 } as const;

/**
 * Checks a line structure (a road, a fence) through `points`: within the
 * length limits, on the map, and over open ground (no buildings, trees,
 * rocks or cliffs in the way).
 */
/** Whether the cell holds a wall of a lower tier than `tier` (0: any wall). */
function lesserWall(world: World, idx: number, tier: number): boolean {
  const t = WALL_TIERS.indexOf(SURFACES[world.ground.surface[idx] ?? 0] ?? 'none');
  return t >= 0 && (tier === 0 || t < tier);
}

/**
 * Checks a line site. `surface`: the line's surface; a wall may be laid over
 * a lesser wall (that's an upgrade), so those cells don't count as blocked.
 */
export function checkLinePlacement(
  world: World,
  points: readonly Vec2[],
  width: number,
  surface?: Surface,
): PlacementResult {
  const wallTier = surface ? WALL_TIERS.indexOf(surface) : -1;
  if (points.length < 2) return 'tooShort';
  const length = polylineLength(points);
  if (length < LINE_LENGTH.min) return 'tooShort';
  if (length > LINE_LENGTH.max) return 'tooLong';
  const h = world.terrain.playableHalfSize - 0.5;
  for (const p of points) if (Math.abs(p.x) > h || Math.abs(p.z) > h) return 'outOfBounds';
  // Walls are checked over their whole band (see lineBand): narrower than a cell, they would miss it.
  const band = wallTier >= 0 ? width + 2 * NAV.clearance : width;
  for (const idx of polylineCells(world.nav, points, band)) {
    const cost = world.nav.terrainCost[idx] ?? 0;
    const overWall = wallTier > 0 && lesserWall(world, idx, wallTier);
    if (((world.nav.blockers[idx] ?? 0) > 0 && !overWall) || cost <= 0) return 'blocked';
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
  turn = 0,
): PlacementResult {
  const def = BUILDING_DEFS[kind];
  let result: PlacementResult = 'ok';
  forEachFootprintCell(world.nav, turnFootprint(def.footprint, turn), pos, NAV.clearance * 2, (idx) => {
    if (result === 'outOfBounds') return;
    if (idx < 0) {
      result = 'outOfBounds';
      return;
    }
    const cost = world.nav.terrainCost[idx] ?? 0;
    // A gate goes over a wall: walled cells are fine for it.
    const blocked = (world.nav.blockers[idx] ?? 0) > 0 && !(kind === 'gate' && lesserWall(world, idx, 0));
    if (blocked || cost <= 0 || cost > NAV_PLACEMENT.maxTerrainCost) result = 'blocked';
  });
  // A town hall keeps away from other towns (sim/founding.ts).
  if (result === 'ok' && kind === 'townHall' && !farFromTowns(world, _playerId, pos)) return 'tooClose';
  if (result === 'ok' && kind === 'quarry' && !rockFor(world, pos)) return 'noRock';
  return result;
}
