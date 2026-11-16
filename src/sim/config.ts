/**
 * Game balance and simulation constants: the single place to tune numbers.
 * Units: distances in meters, speeds in meters/second, times in seconds.
 * Convert times to ticks with `secondsToTicks`; never hard-code tick counts.
 */
import { circleFootprint, type Footprint } from './footprint';
import type { BuildingKind, ResourceNodeKind, ResourceType, Stockpile, UnitKind } from './types';

export const TICK_RATE = 20;
export const TICK_SECONDS = 1 / TICK_RATE;

export function secondsToTicks(seconds: number): number {
  return Math.max(1, Math.round(seconds * TICK_RATE));
}

export const RESOURCE_TYPES: readonly ResourceType[] = ['wood', 'stone'];

export interface MapLayout {
  /** Side length of the square terrain mesh, centered on the origin (m). */
  size: number;
  /** Units and the camera stay within [-h, h] on both axes. */
  playableHalfSize: number;
  /** Radius around the start position that is kept flat for building. */
  baseFlatRadius: number;
  /** Height of the ridge that rises past the playable edge (m). */
  edgeRise: number;
  /** Number of mountain massifs. */
  mountains: number;
  river: boolean;
}

export type MapLayoutId = 'starter' | 'frontier';

/**
 * Map layouts. `starter` is the game's current map: tiny and simple (base,
 * a forest, a stone patch). `frontier` is the big map with mountains and a
 * river, kept for the Design Lab and for later milestones.
 */
export const MAP_LAYOUTS: Record<MapLayoutId, MapLayout> = {
  starter: { size: 64, playableHalfSize: 24, baseFlatRadius: 10, edgeRise: 6, mountains: 0, river: false },
  frontier: {
    size: 180,
    playableHalfSize: 72,
    baseFlatRadius: 15,
    edgeRise: 14,
    mountains: 3,
    river: true,
  },
};

/** The layout new games start on. */
export const DEFAULT_MAP_LAYOUT: MapLayoutId = 'starter';

export interface UnitDef {
  speed: number;
  radius: number;
  carryCapacity: number;
  /** Seconds to harvest one resource unit. */
  gatherSeconds: number;
  /** How far a worker looks for a new node when the current one is gone. */
  gatherSearchRadius: number;
  gathers: readonly ResourceType[];
}

export const UNIT_DEFS: Record<UnitKind, UnitDef> = {
  worker: {
    speed: 3.2,
    radius: 0.35,
    carryCapacity: 10,
    gatherSeconds: 0.6,
    gatherSearchRadius: 14,
    gathers: ['wood'],
  },
};

export interface BuildingDef {
  /** Overall size (m): selection ring, keeping scenery and resources clear. */
  radius: number;
  /** Solid ground area units walk around; matches the chosen model's walls and props. */
  footprint: Footprint;
  /** Resources workers can deposit here. */
  dropOff: readonly ResourceType[];
  /** How much of each resource this building adds to the owner's storage cap. */
  storage: Partial<Record<ResourceType, number>>;
}

export const BUILDING_DEFS: Record<BuildingKind, BuildingDef> = {
  townHall: {
    radius: 3.2,
    // Log Longhall · Carved: walls on a stone footing, the porch at the
    // front (+z) and the crate by its right corner. The woodpile on +x is
    // left out: it's low logs that only appear as wood is stored.
    footprint: [
      { shape: 'rect', minX: -2.65, maxX: 2.65, minZ: -3.45, maxZ: 3.45 },
      { shape: 'rect', minX: -1.05, maxX: 1.05, minZ: 3.45, maxZ: 4.15 },
      { shape: 'rect', minX: 1.75, maxX: 2.7, minZ: 3.45, maxZ: 3.95 },
    ],
    dropOff: ['wood'],
    storage: { wood: 200, stone: 200 },
  },
};

export interface ResourceNodeDef {
  resource: ResourceType;
  amount: number;
  /** Overall size (m): spacing when placing, level-ground checks. */
  radius: number;
  /** Solid part units walk around: a tree's trunk, a deposit's rock. */
  footprint: Footprint;
}

export const RESOURCE_NODE_DEFS: Record<ResourceNodeKind, ResourceNodeDef> = {
  /** Trunk only: units walk between trees, under the branches. */
  tree: { resource: 'wood', amount: 40, radius: 0.5, footprint: circleFootprint(0.25) },
  /** Not gatherable yet: no unit lists 'stone' in `gathers`. */
  stoneDeposit: { resource: 'stone', amount: 250, radius: 1.1, footprint: circleFootprint(1.0) },
};

/**
 * What the starter map holds besides the base: one forest and one stone
 * patch, on either side of the town hall. Exact spots inside each area are
 * seeded (same seed = same map).
 */
export const STARTER_MAP = {
  forests: [{ center: { x: 12, z: -8 }, radius: 5.5, count: 22 }],
  stonePatches: [{ center: { x: -11, z: 9 }, spread: 3.5, deposits: [4, 5] as const }],
};

/** Stone areas in the frontier scenario (frontier map). */
export const STONE_AREAS = {
  /** Open-field areas near the base (early-game stone). */
  count: 2,
  depositsPerArea: [4, 6] as const,
  minDistanceFromBase: 18,
  maxDistanceFromBase: 38,
  spread: 5,
  /** Areas at the foot of the mountains nearest the base. */
  mountainFootCount: 2,
  /** Half-length (m) of the stretch along a mountain's foot that deposits spread over. */
  mountainFootSpread: 5,
  /** Deposits sit on near-flat ground: max slope (height gradient) at the spot. */
  maxDepositSlope: 0.3,
  /** Max height difference across a deposit's footprint (m), so it never hangs over a drop. */
  maxFootprintRise: 0.45,
  /**
   * At a mountain, the ground `footBackDistance` m toward the peak must be at
   * least `footBackRise` m higher: the deposit backs onto the slope instead of
   * standing out in the open or perching on it.
   */
  footBackDistance: 3,
  footBackRise: 0.6,
};

/** Body radius of the largest unit: the nav grid keeps unit centers this far from obstacles. */
const MAX_UNIT_RADIUS = Math.max(...Object.values(UNIT_DEFS).map((u) => u.radius));

/** Walkability rules for the navigation grid. */
export const NAV = {
  /** Cell size (m): fine enough for the gaps between trees. */
  cell: 0.5,
  /** Slopes are measured between heights this far either side of a point (m). */
  slopeStep: 1,
  /** Cells closer than this to a footprint are blocked, so unit bodies never overlap it. */
  clearance: MAX_UNIT_RADIUS,
  /** Steeper than this (height gradient; 0.9 ≈ 42°) is impassable: cliffs, mountains. */
  maxSlope: 0.9,
  /** From this slope on, walking is slower (up to `steepCost` at maxSlope). */
  slowSlope: 0.5,
  steepCost: 1.5,
  /** Wading through shallow water (fords) costs this much (half speed). */
  shallowWaterCost: 2,
} as const;

/**
 * Gap (m) between a unit's body and a footprint's edge within which it can
 * chop, mine or drop off. Units walk up to within this of the nearest edge.
 */
export const INTERACTION_MARGIN = 0.3;

/** Distance between units in a group move. */
export const FORMATION_SPACING = 1.2;

/** Fraction of overlap resolved per tick when units bump into each other. */
export const SEPARATION_STRENGTH = 0.5;

export const STARTING_STOCKPILE: Readonly<Stockpile> = { wood: 0, stone: 0 };
