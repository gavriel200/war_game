/** Building helpers shared by the construction, production and retraining systems. */
import { BUILDING_DEFS, NAV, secondsToTicks } from './config';
import type { Vec2 } from './core/vec2';
import { footprintBoundingRadius } from './footprint';
import { cellCenter, isWalkable } from './nav/navGrid';
import { nearestWalkableCell } from './nav/pathfinding';
import type { Building } from './types';
import type { World } from './world';

/** Construction work (builder-ticks) a building needs. */
export function buildTicks(building: Building): number {
  return secondsToTicks(BUILDING_DEFS[building.kind].buildSeconds);
}

/** 0–1 construction progress. */
export function buildFraction(building: Building): number {
  return building.complete ? 1 : Math.min(1, building.buildProgress / buildTicks(building));
}

/**
 * Where units come out of a building: in front of its door (doors face +z),
 * or the nearest open ground to that spot.
 */
export function doorSpot(world: World, building: Building): Vec2 {
  const footprint = BUILDING_DEFS[building.kind].footprint;
  let front = -Infinity;
  for (const part of footprint) front = Math.max(front, part.shape === 'rect' ? part.maxZ : part.z + part.r);
  if (front === -Infinity) front = footprintBoundingRadius(footprint);
  const spot = { x: building.pos.x, z: building.pos.z + front + NAV.clearance + 0.6 };
  if (isWalkable(world.nav, spot.x, spot.z)) return spot;
  const cell = nearestWalkableCell(world.nav, spot, Math.ceil(6 / world.nav.cellSize));
  return cell >= 0 ? cellCenter(world.nav, cell) : spot;
}
