/**
 * Game balance and simulation constants: the single place to tune numbers.
 * Units: distances in meters, speeds in meters/second, times in seconds.
 * Convert times to ticks with `secondsToTicks`; never hard-code tick counts.
 */
import type { BuildingKind, ResourceNodeKind, ResourceType, Stockpile, UnitKind } from './types';

export const TICK_RATE = 20;
export const TICK_SECONDS = 1 / TICK_RATE;

export function secondsToTicks(seconds: number): number {
  return Math.max(1, Math.round(seconds * TICK_RATE));
}

export const RESOURCE_TYPES: readonly ResourceType[] = ['wood', 'stone'];

export const MAP = {
  /** Side length of the square terrain, centered on the origin. */
  size: 180,
  /** Units and the camera stay within [-h, h] on both axes. */
  playableHalfSize: 72,
  /** Radius around the start position that is kept flat for building. */
  baseFlatRadius: 15,
} as const;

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
  radius: number;
  /** Resources workers can deposit here. */
  dropOff: readonly ResourceType[];
  /** How much of each resource this building adds to the owner's storage cap. */
  storage: Partial<Record<ResourceType, number>>;
}

export const BUILDING_DEFS: Record<BuildingKind, BuildingDef> = {
  townHall: { radius: 3.2, dropOff: ['wood'], storage: { wood: 200, stone: 200 } },
};

export interface ResourceNodeDef {
  resource: ResourceType;
  amount: number;
  radius: number;
  /** Units walk around it (stone) rather than through it (trees). */
  blocksMovement: boolean;
}

export const RESOURCE_NODE_DEFS: Record<ResourceNodeKind, ResourceNodeDef> = {
  tree: { resource: 'wood', amount: 40, radius: 0.5, blocksMovement: false },
  /** Not gatherable yet: no unit lists 'stone' in `gathers`. */
  stoneDeposit: { resource: 'stone', amount: 250, radius: 1.1, blocksMovement: true },
};

/** Stone areas in the starting scenario. */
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

/** Walkability rules for the navigation grid. */
export const NAV = {
  /** Cell size (m). */
  cell: 1,
  /** Steeper than this (height gradient; 0.9 ≈ 42°) is impassable: cliffs, mountains. */
  maxSlope: 0.9,
  /** From this slope on, walking is slower (up to `steepCost` at maxSlope). */
  slowSlope: 0.5,
  steepCost: 1.5,
  /** Wading through shallow water (fords) costs this much (half speed). */
  shallowWaterCost: 2,
} as const;

/** Extra edge-to-edge distance allowed when harvesting or dropping off. */
export const INTERACTION_MARGIN = 0.3;

/** Distance between units in a group move. */
export const FORMATION_SPACING = 1.2;

/** Fraction of overlap resolved per tick when units bump into each other. */
export const SEPARATION_STRENGTH = 0.5;

export const STARTING_STOCKPILE: Readonly<Stockpile> = { wood: 0, stone: 0 };
