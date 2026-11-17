/** Building helpers shared by the construction, production and retraining systems. */
import {
  BUILDING_DEFS,
  type LineDef,
  NAV,
  RESOURCE_TYPES,
  ROAD_TIERS,
  ROAD_UPGRADE_DISCOUNT,
  secondsToTicks,
  SURFACES,
} from './config';
import { polylineCells } from './ground';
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

/** How many topics a research building can study at once (its def, plus what its levels add). */
export function researchSlots(building: Building): number {
  const def = BUILDING_DEFS[building.kind];
  if (!def.researches) return 0;
  let slots = def.researchSlots ?? 1;
  const levels = def.levels;
  if (levels) for (let i = 0; i < building.level - 1; i++) slots += levels[i]?.researchSlots ?? 0;
  return slots;
}

/** Finished buildings the player put up can be demolished (not the town hall, not sites). */
export function canDemolish(building: Building): boolean {
  return building.complete && building.line === null && BUILDING_DEFS[building.kind].buildable;
}

/** Whether units walk around it (buildings) or over it (road sites). */
export function blocksMovement(building: Building): boolean {
  return building.line === null;
}

/** What it costs to build: the kind's cost, or per meter of line. */
export function siteCost(building: Building): Cost {
  const line = BUILDING_DEFS[building.kind].line;
  if (!line || !building.line) return BUILDING_DEFS[building.kind].cost;
  return lineCost(line, building.line.length, building.line.upgradeShare);
}

/** Price of a line `length` m long, `upgradeShare` of it over a lesser road (rounded up). */
export function lineCost(line: LineDef, length: number, upgradeShare: number): Cost {
  const factor = 1 - ROAD_UPGRADE_DISCOUNT * upgradeShare;
  const cost: Cost = {};
  for (const r of RESOURCE_TYPES) {
    const perMeter = line.costPerMeter[r] ?? 0;
    if (perMeter > 0) cost[r] = Math.ceil(perMeter * length * factor);
  }
  return cost;
}

/**
 * Share (0–1) of a new line's cells that already hold a lesser road: laying
 * a plank road over a dirt one is an upgrade (ROAD_UPGRADE_DISCOUNT there).
 */
export function roadUpgradeShare(world: World, line: LineDef, points: readonly Vec2[]): number {
  const tier = ROAD_TIERS.indexOf(line.surface);
  if (tier <= 0) return 0;
  const cells = polylineCells(world.nav, points, line.width);
  if (cells.length === 0) return 0;
  let over = 0;
  for (const k of cells) {
    const below = ROAD_TIERS.indexOf(SURFACES[world.ground.surface[k] ?? 0] ?? 'none');
    if (below >= 0 && below < tier) over++;
  }
  return over / cells.length;
}

/** Construction work (builder-ticks) a building needs. */
export function buildTicks(building: Building): number {
  const line = BUILDING_DEFS[building.kind].line;
  if (line && building.line) {
    const factor = 1 - ROAD_UPGRADE_DISCOUNT * building.line.upgradeShare;
    return secondsToTicks(line.secondsPerMeter * building.line.length * factor);
  }
  return secondsToTicks(BUILDING_DEFS[building.kind].buildSeconds);
}

/** Middle of a line's bounding box: the position of its site. */
export function lineCenter(points: readonly Vec2[]): Vec2 {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
}

/** Circles every half meter along a line, relative to `center` (for reach and approach). */
export function lineFootprint(points: readonly Vec2[], width: number, center: Vec2): Footprint {
  const parts: FootprintPart[] = [];
  for (let s = 1; s < points.length; s++) {
    const a = points[s - 1] as Vec2;
    const b = points[s] as Vec2;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.5));
    for (let i = s === 1 ? 0 : 1; i <= steps; i++) {
      const t = i / steps;
      parts.push({ shape: 'circle', x: a.x + dx * t - center.x, z: a.z + dz * t - center.z, r: width / 2 });
    }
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
