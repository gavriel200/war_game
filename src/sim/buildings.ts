/** Building helpers shared by the construction, production and retraining systems. */
import {
  BUILDING_COMBAT,
  BUILDING_DEFS,
  COMBAT,
  type LineDef,
  NAV,
  RESOURCE_TYPES,
  ROAD_TIERS,
  WALL_TIERS,
  ROAD_UPGRADE_DISCOUNT,
  secondsToTicks,
  SURFACES,
} from './config';
import { polylineCells } from './ground';
import type { Vec2 } from './core/vec2';
import {
  type Footprint,
  footprintBoundingRadius,
  partBox,
  type FootprintPart,
  turnFootprint,
  turnPoint,
} from './footprint';
import { cellCenter, isWalkable } from './nav/navGrid';
import { nearestWalkableCell } from './nav/pathfinding';
import { addCosts } from './cost';
import type { Building, BuildingKind, Cost, PlayerId, UnitKind } from './types';
import type { World } from './world';

/** The ground a building or site occupies: its kind's footprint, or its line's shape. */
export function footprintOf(building: Building): Footprint {
  return building.line
    ? building.line.footprint
    : turnFootprint(BUILDING_DEFS[building.kind].footprint, building.turn);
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
  // A gate stands in a wall and is walked through.
  return building.line === null && building.kind !== 'gate';
}

/**
 * Whether builders have work here: a construction site, or a finished
 * building with an upgrade under way (upgrades are built like sites).
 */
export function isSite(building: Building): boolean {
  return !building.complete || building.upgrade !== null;
}

/** An upgrade under way on a finished building (its materials and work are the next level's). */
function upgrading(building: Building): boolean {
  return building.complete && building.upgrade !== null;
}

/**
 * What it cost to build as it stands: the kind's cost plus every level up
 * to `level` (a building placed straight at a level pays for the levels
 * below it), or per meter of line.
 */
export function buildCost(building: Building, level = building.level): Cost {
  const def = BUILDING_DEFS[building.kind];
  if (def.line && building.line) return lineCost(def.line, building.line.length, building.line.upgradeShare);
  const levels = def.levels?.slice(0, level - 1) ?? [];
  return addCosts(def.cost, building.extra ?? {}, ...levels.map((l) => l.cost));
}

/** What a new `kind` costs `owner` on top of its kind's cost (BuildingDef.costEach × how many stand). */
export function extraCost(world: World, owner: PlayerId, kind: BuildingKind): Cost {
  const each = BUILDING_DEFS[kind].costEach;
  if (!each) return {};
  let n = 0;
  for (const b of world.buildings.values()) if (b.owner === owner && b.kind === kind) n++;
  const out: Cost = {};
  for (const [r, v] of Object.entries(each) as [keyof Cost, number][]) if (n > 0) out[r] = v * n;
  return out;
}

/** What placing a new `kind` costs `owner` (its cost, plus any extra for the ones already standing). */
export function placementCost(world: World, owner: PlayerId, kind: BuildingKind): Cost {
  return addCosts(BUILDING_DEFS[kind].cost, extraCost(world, owner, kind));
}

/** What the site needs brought: the building (up to its level), or the next level when upgrading. */
export function siteCost(building: Building): Cost {
  if (upgrading(building)) return BUILDING_DEFS[building.kind].levels?.[building.level - 1]?.cost ?? {};
  return buildCost(building);
}

/** Work done on the site so far (builder-ticks): construction, or the upgrade under way. */
export function siteProgress(building: Building): number {
  return building.complete ? (building.upgrade?.progress ?? 0) : building.buildProgress;
}

export function setSiteProgress(building: Building, ticks: number): void {
  if (building.complete) {
    if (building.upgrade) building.upgrade.progress = ticks;
  } else building.buildProgress = ticks;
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
  // Roads over lesser roads, walls over lesser walls.
  const tiers = WALL_TIERS.includes(line.surface) ? WALL_TIERS : ROAD_TIERS;
  const tier = tiers.indexOf(line.surface);
  if (tier <= 0) return 0;
  const cells = polylineCells(world.nav, points, lineBand(line));
  if (cells.length === 0) return 0;
  let over = 0;
  for (const k of cells) {
    const below = tiers.indexOf(SURFACES[world.ground.surface[k] ?? 0] ?? 'none');
    if (below >= 0 && below < tier) over++;
  }
  return over / cells.length;
}

/**
 * The width of ground a line takes in the nav grid: its own width, or for a
 * wall (it blocks) the band that keeps bodies clear of it, which is also
 * what a wall drawn narrower than a nav cell needs to cover any cells.
 */
export function lineBand(line: LineDef): number {
  return line.blocks ? line.width + 2 * NAV.clearance : line.width;
}

/** Work (builder-ticks) the site needs: the building up to its level, or the upgrade under way. */
export function buildTicks(building: Building): number {
  const def = BUILDING_DEFS[building.kind];
  if (def.line && building.line) {
    const factor = 1 - ROAD_UPGRADE_DISCOUNT * building.line.upgradeShare;
    return secondsToTicks(def.line.secondsPerMeter * building.line.length * factor);
  }
  if (upgrading(building)) return secondsToTicks(def.levels?.[building.level - 1]?.seconds ?? 0);
  let seconds = def.buildSeconds;
  for (const l of def.levels?.slice(0, building.level - 1) ?? []) seconds += l.seconds;
  return secondsToTicks(seconds);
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
 * Where units come out of a building: in front of its door (doors face +z, turned with it),
 * or the nearest open ground to that spot.
 */
export function doorSpot(world: World, building: Building): Vec2 {
  // Measured in the building's own frame (door at +z), then turned with it.
  const footprint = building.line ? building.line.footprint : BUILDING_DEFS[building.kind].footprint;
  let front = -Infinity;
  for (const part of footprint) front = Math.max(front, partBox(part).maxZ);
  if (front === -Infinity) front = footprintBoundingRadius(footprint);
  const out = turnPoint(0, front + NAV.clearance + 0.6, building.line ? 0 : building.turn);
  const spot = { x: building.pos.x + out.x, z: building.pos.z + out.z };
  if (isWalkable(world.nav, spot.x, spot.z)) return spot;
  const cell = nearestWalkableCell(world.nav, spot, Math.ceil(6 / world.nav.cellSize));
  return cell >= 0 ? cellCenter(world.nav, cell) : spot;
}

/** Someone training at a building: what they come out as, and how well drilled already (0–1). */
export interface TraineeInfo {
  kind: UnitKind;
  skill: number;
}

/**
 * Who is training at a building right now: the unit being trained from
 * its queue, units inside retraining (as what they'll become) or being
 * fitted, and soldiers inside drilling (with how far their drill has
 * got). Read-only, for feedback (the militia halls show them drilling).
 */
export function traineesAt(world: World, building: Building): TraineeInfo[] {
  const out: TraineeInfo[] = [];
  const first = building.queue[0];
  if (first !== undefined) out.push({ kind: first, skill: 0 });
  const full = secondsToTicks(COMBAT.drill.seconds);
  for (const unit of world.units.values()) {
    const t = unit.task;
    if (t.kind === 'train' && t.phase === 'training' && t.buildingId === building.id) {
      const to = t.gear
        ? unit.kind
        : BUILDING_DEFS[building.kind].retrains.find((r) => r.from === unit.kind)?.to;
      out.push({ kind: to ?? unit.kind, skill: Math.min(1, unit.drilled / full) });
    } else if (t.kind === 'drill' && t.phase === 'drilling' && t.buildingId === building.id)
      out.push({ kind: unit.kind, skill: Math.min(1, unit.drilled / full) });
  }
  return out;
}

/**
 * Full health of a building as it stands: its def's health, more for every
 * level; a site only a little (BUILDING_COMBAT.siteShare, siteHealth).
 */
export function buildingMaxHp(building: Building): number {
  const def = BUILDING_DEFS[building.kind];
  const full = def.hp * (1 + BUILDING_COMBAT.levelHp * (building.level - 1));
  if (building.complete) return full;
  // A site is scaffolding and stacked materials (user, 2026-12-26: "a building not yet built
  // shouldn't have health, or a lot less"): half the health of the share built, a little at least.
  return full * Math.max(BUILDING_COMBAT.siteShare, buildFraction(building) * BUILDING_COMBAT.siteHealth);
}

/** Health left (0 when destroyed). */
export function buildingHp(building: Building): number {
  return Math.max(0, buildingMaxHp(building) - building.damage);
}

/** Taken off every blow at its level (stone levels are tougher). */
export function buildingArmor(building: Building): number {
  return BUILDING_COMBAT.armor[Math.min(building.level, BUILDING_COMBAT.armor.length) - 1] ?? 0;
}

/** A finished building that has taken damage: builders can repair it. */
export function needsRepair(building: Building): boolean {
  return building.complete && building.damage > 0 && building.line === null;
}
