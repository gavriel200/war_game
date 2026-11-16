/** Building helpers shared by the construction, production and retraining systems. */
import { BUILDING_DEFS, NAV, RESOURCE_TYPES, secondsToTicks } from './config';
import type { Vec2 } from './core/vec2';
import { type Footprint, footprintBoundingRadius, type FootprintPart } from './footprint';
import { cellCenter, isWalkable } from './nav/navGrid';
import { nearestWalkableCell } from './nav/pathfinding';
import type { Building, Cost } from './types';
import type { World } from './world';

/** The ground a building or site occupies: its kind's footprint, or its line's shape. */
export function footprintOf(building: Building): Footprint {
  return building.line ? building.line.footprint : BUILDING_DEFS[building.kind].footprint;
}

/** Whether units walk around it (buildings) or over it (road sites). */
export function blocksMovement(building: Building): boolean {
  return building.line === null;
}

/** What it costs to build: the kind's cost, or per meter of line. */
export function siteCost(building: Building): Cost {
  const line = BUILDING_DEFS[building.kind].line;
  if (!line || !building.line) return BUILDING_DEFS[building.kind].cost;
  const cost: Cost = {};
  for (const r of RESOURCE_TYPES) {
    const perMeter = line.costPerMeter[r] ?? 0;
    if (perMeter > 0) cost[r] = perMeter * building.line.length;
  }
  return cost;
}

/** Construction work (builder-ticks) a building needs. */
export function buildTicks(building: Building): number {
  const line = BUILDING_DEFS[building.kind].line;
  if (line && building.line) return secondsToTicks(line.secondsPerMeter * building.line.length);
  return secondsToTicks(BUILDING_DEFS[building.kind].buildSeconds);
}

/** Circles every half meter along a line, relative to its midpoint (for reach and approach). */
export function lineFootprint(from: Vec2, to: Vec2, width: number): Footprint {
  const mid = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.5));
  const parts: FootprintPart[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    parts.push({ shape: 'circle', x: from.x + dx * t - mid.x, z: from.z + dz * t - mid.z, r: width / 2 });
  }
  return parts;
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
  const footprint = footprintOf(building);
  let front = -Infinity;
  for (const part of footprint) front = Math.max(front, part.shape === 'rect' ? part.maxZ : part.z + part.r);
  if (front === -Infinity) front = footprintBoundingRadius(footprint);
  const spot = { x: building.pos.x, z: building.pos.z + front + NAV.clearance + 0.6 };
  if (isWalkable(world.nav, spot.x, spot.z)) return spot;
  const cell = nearestWalkableCell(world.nav, spot, Math.ceil(6 / world.nav.cellSize));
  return cell >= 0 ? cellCenter(world.nav, cell) : spot;
}
