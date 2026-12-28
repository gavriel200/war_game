/** Human-readable text helpers. Pure functions; easy to test. */
import { RESOURCE_TYPES } from '../sim/config';
import type { BuildingKind, Cost, ResourceType, UnitKind } from '../sim/types';

const UNIT_NAMES: Record<UnitKind, [singular: string, plural: string]> = {
  worker: ['Worker', 'Workers'],
  miner: ['Miner', 'Miners'],
  builder: ['Builder', 'Builders'],
  scout: ['Scout', 'Scouts'],
  clubman: ['Clubman', 'Clubmen'],
  spearman: ['Spearman', 'Spearmen'],
  slinger: ['Slinger', 'Slingers'],
  javelineer: ['Javelineer', 'Javelineers'],
  rider: ['Rider', 'Riders'],
  horseSpearman: ['Mounted Spearman', 'Mounted Spearmen'],
  horseSlinger: ['Mounted Slinger', 'Mounted Slingers'],
  horseJavelineer: ['Mounted Javelineer', 'Mounted Javelineers'],
  mountedScout: ['Mounted Scout', 'Mounted Scouts'],
  horse: ['Wild Horse', 'Wild Horses'],
};

const BUILDING_NAMES: Record<BuildingKind, string> = {
  townHall: 'Town Hall',
  miningWorkshop: 'Mining Workshop',
  storehouse: 'Storehouse',
  warehouse: 'General Storage',
  guildHall: "Workers' Guild",
  wallwright: "Wallwright's Yard",
  builderYard: "Builder's Yard",
  trainingYard: 'Training Yard',
  throwingRange: 'Throwing Range',
  forester: "Forester's Lodge",
  woodcutters: "Woodcutters' Hall",
  scriptorium: 'Scriptorium',
  roadDirt: 'Dirt Road',
  roadWood: 'Plank Road',
  roadStone: 'Stone Road',
  trench: 'Trench',
  palisade: 'Palisade',
  wallWalk: 'Wall-walk Palisade',
  stoneFootWall: 'Stone-footed Palisade',
  stoneWall: 'Stone Wall',
  gate: 'Gate',
  watchtower: 'Watchtower',
  safeHouse: 'Safe House',
  warTent: 'War Tent',
  quarry: 'Quarry',
  ranch: 'Horse Ranch',
  fence: 'Fence',
};

const RESOURCE_NAMES: Record<ResourceType, string> = { wood: 'Wood', stone: 'Stone', gold: 'Gold' };

export function unitKindName(kind: UnitKind, count = 1): string {
  return UNIT_NAMES[kind][count === 1 ? 0 : 1];
}

export function buildingName(kind: BuildingKind): string {
  return BUILDING_NAMES[kind];
}

/** "Wood Store" for a storehouse keeping one resource; the plain building name otherwise. */
export function siteName(kind: BuildingKind, accepts: readonly ResourceType[] | null | undefined): string {
  if (kind === 'storehouse' && accepts?.length === 1 && accepts[0])
    return `${RESOURCE_NAMES[accepts[0]]} Store`;
  return BUILDING_NAMES[kind];
}

export function resourceName(resource: ResourceType): string {
  return RESOURCE_NAMES[resource];
}

/** The non-zero parts of a cost in a fixed order, e.g. [['wood', 100]]; empty when free. */
export function costParts(cost: Cost): [ResourceType, number][] {
  return RESOURCE_TYPES.flatMap((r) =>
    (cost[r] ?? 0) > 0 ? [[r, cost[r] ?? 0] as [ResourceType, number]] : [],
  );
}

/** "100 wood", "50 gold + 20 stone", or "free". */
export function formatCost(cost: Cost): string {
  const parts = costParts(cost);
  return parts.length === 0 ? 'free' : parts.map(([r, n]) => `${n} ${r}`).join(' + ');
}

export function formatGameTime(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
