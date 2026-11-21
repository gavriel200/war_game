/**
 * The tech tree: research done at the town hall, one topic at a time. Each
 * tech is plain data: cost, time, prerequisites and effects. Effects are
 * modifiers over the base defs in config.ts, read through `unitStat`,
 * `storageBonus` and `populationBonus`, plus unlocks checked with
 * `isUnlocked`. Systems never read a researched number any other way, so a
 * new tech is config only.
 */
import { BUILDING_DEFS, PLAYER_STATS, UNIT_DEFS } from './config';
import type { BuildingKind, Cost, PlayerId, ResourceType, UnitKind } from './types';
import { hallLevel, type World } from './world';

/** Unit numbers techs can change. Multipliers: >1 more (speed, capacity), <1 less (seconds). */
export type UnitStat =
  | 'speed'
  /** Speed multiplier while carrying something (base `UnitDef.carrySpeed`). */
  | 'carrySpeed'
  | 'gatherSeconds'
  | 'carryCapacity'
  | 'haulCapacity'
  /** Construction work per tick (base `UnitDef.buildRate`). */
  | 'buildRate'
  /** Research speed as a learner (base `UnitDef.studyRate`). */
  | 'studyRate';

export type Unlock =
  | 'storehouse'
  | 'scriptorium'
  | 'greatLibrary'
  | 'storeUpgrades'
  | 'greatStores'
  | 'builder'
  | 'forester'
  | 'dirtRoads'
  | 'plankRoads'
  | 'pavedRoads'
  | 'trenches'
  | 'fences';

/**
 * Per-player numbers techs can raise (base values in PLAYER_STATS). New
 * kinds of bonus are a new name here plus config, no new code paths.
 */
export type PlayerStat = 'salvageShare' | 'trenchClimb';

export type TechEffect =
  | { kind: 'unitStat'; units: readonly UnitKind[]; stat: UnitStat; mul: number }
  | { kind: 'playerStat'; stat: PlayerStat; add: number }
  | { kind: 'storage'; building: BuildingKind; add: Partial<Record<ResourceType, number>> }
  | { kind: 'population'; building: BuildingKind; add: number }
  | { kind: 'unlock'; what: Unlock };

export type TechBranch = 'workers' | 'miners' | 'building' | 'logistics' | 'roads' | 'defense' | 'learning';

export interface TechDef {
  name: string;
  description: string;
  branch: TechBranch;
  cost: Cost;
  seconds: number;
  requires: readonly TechId[];
  /** Town hall level needed to research it (1 if not set). Higher ones stay hidden until the hall is one level short. */
  hallLevel?: number;
  effects: readonly TechEffect[];
}

export type TechId =
  | 'swiftFeet'
  | 'carryingFrames'
  | 'sharpAxes'
  | 'fellingSaws'
  | 'forestry'
  | 'ironPicks'
  | 'oreBaskets'
  | 'sureFooting'
  | 'buildersGuild'
  | 'scaffolding'
  | 'handcarts'
  | 'masterBuilders'
  | 'carefulDismantling'
  | 'dirtRoads'
  | 'plankRoads'
  | 'pavedRoads'
  | 'trenches'
  | 'stakedTrenches'
  | 'fences'
  | 'storehouses'
  | 'greatStorehouses'
  | 'scriptorium'
  | 'greatLibrary'
  | 'biggerStores'
  | 'longhouse'
  | 'greatLonghouse';

export const BRANCHES: readonly { id: TechBranch; name: string }[] = [
  { id: 'workers', name: 'Workers' },
  { id: 'miners', name: 'Miners' },
  { id: 'building', name: 'Builders' },
  { id: 'logistics', name: 'Storage & homes' },
  { id: 'roads', name: 'Roads' },
  { id: 'defense', name: 'Defenses' },
  { id: 'learning', name: 'Learning' },
];

export const TECH_DEFS: Record<TechId, TechDef> = {
  swiftFeet: {
    name: 'Swift Feet',
    description: 'Workers walk 15% faster.',
    branch: 'workers',
    cost: { wood: 60 },
    seconds: 90,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'speed', mul: 1.15 }],
  },
  carryingFrames: {
    name: 'Carrying Frames',
    description: 'Workers and miners carry 5 more and walk faster under a load.',
    branch: 'workers',
    cost: { wood: 100, stone: 30 },
    seconds: 180,
    requires: ['swiftFeet'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['worker', 'miner'], stat: 'carryCapacity', mul: 1.5 },
      { kind: 'unitStat', units: ['worker', 'miner'], stat: 'carrySpeed', mul: 1.12 },
    ],
  },
  sharpAxes: {
    name: 'Sharp Axes',
    description: 'Workers chop 25% faster.',
    branch: 'workers',
    cost: { wood: 80 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'gatherSeconds', mul: 0.8 }],
  },
  fellingSaws: {
    name: 'Felling Saws',
    description: 'Workers chop another 25% faster.',
    branch: 'workers',
    cost: { wood: 150, stone: 60 },
    seconds: 240,
    requires: ['sharpAxes'],
    hallLevel: 2,
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'gatherSeconds', mul: 0.8 }],
  },
  forestry: {
    name: 'Forestry',
    description:
      "Build a Forester's Lodge: a worker there plants saplings and waters young trees so they grow faster.",
    branch: 'workers',
    cost: { wood: 80, stone: 20 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unlock', what: 'forester' }],
  },
  ironPicks: {
    name: 'Iron Picks',
    description: 'Miners mine 25% faster.',
    branch: 'miners',
    cost: { wood: 80, stone: 60 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['miner'], stat: 'gatherSeconds', mul: 0.8 }],
  },
  oreBaskets: {
    name: 'Ore Baskets',
    description: 'Miners carry 5 more and walk faster under a load.',
    branch: 'miners',
    cost: { wood: 100, gold: 40 },
    seconds: 180,
    requires: ['ironPicks'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['miner'], stat: 'carryCapacity', mul: 1.5 },
      { kind: 'unitStat', units: ['miner'], stat: 'carrySpeed', mul: 1.12 },
    ],
  },
  sureFooting: {
    name: 'Sure Footing',
    description: 'Miners walk 15% faster.',
    branch: 'miners',
    cost: { wood: 60, stone: 50 },
    seconds: 150,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unitStat', units: ['miner'], stat: 'speed', mul: 1.15 }],
  },
  buildersGuild: {
    name: "Builders' Guild",
    description: 'Train builders at the town hall: they build twice as fast and haul more.',
    branch: 'building',
    cost: { wood: 120, gold: 50 },
    seconds: 150,
    requires: [],
    effects: [{ kind: 'unlock', what: 'builder' }],
  },
  scaffolding: {
    name: 'Scaffolding',
    description: 'Everyone builds 30% faster.',
    branch: 'building',
    cost: { wood: 150, stone: 40 },
    seconds: 180,
    requires: ['buildersGuild'],
    hallLevel: 2,
    effects: [{ kind: 'unitStat', units: ['worker', 'builder'], stat: 'buildRate', mul: 1.3 }],
  },
  handcarts: {
    name: 'Handcarts',
    description: 'Builders haul half again as much and walk faster under a load.',
    branch: 'building',
    cost: { wood: 120, stone: 60 },
    seconds: 180,
    requires: ['buildersGuild'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['builder'], stat: 'haulCapacity', mul: 1.5 },
      { kind: 'unitStat', units: ['builder'], stat: 'carrySpeed', mul: 1.15 },
    ],
  },
  masterBuilders: {
    name: 'Master Builders',
    description: 'Builders build another 30% faster.',
    branch: 'building',
    cost: { wood: 200, stone: 120, gold: 80 },
    seconds: 300,
    requires: ['scaffolding'],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['builder'], stat: 'buildRate', mul: 1.3 }],
  },
  carefulDismantling: {
    name: 'Careful Dismantling',
    description: 'Demolished buildings give back 75% of what they cost instead of half.',
    branch: 'building',
    cost: { wood: 80, stone: 40 },
    seconds: 150,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'salvageShare', add: 0.25 }],
  },
  dirtRoads: {
    name: 'Dirt Roads',
    description: 'Lay dirt roads (free): walking on them is 25% faster.',
    branch: 'roads',
    cost: { wood: 40 },
    seconds: 80,
    requires: [],
    effects: [{ kind: 'unlock', what: 'dirtRoads' }],
  },
  plankRoads: {
    name: 'Plank Roads',
    description: 'Lay plank roads (2 wood per meter): 43% faster walking.',
    branch: 'roads',
    cost: { wood: 120 },
    seconds: 180,
    requires: ['dirtRoads'],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'plankRoads' }],
  },
  pavedRoads: {
    name: 'Paved Roads',
    description: 'Lay stone roads (3 stone per meter): 67% faster walking.',
    branch: 'roads',
    cost: { wood: 120, stone: 150 },
    seconds: 300,
    requires: ['plankRoads'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'pavedRoads' }],
  },
  trenches: {
    name: 'Trenches',
    description: 'Dig trenches: anyone crossing has to climb down and up, which takes much longer.',
    branch: 'defense',
    cost: { wood: 60, stone: 20 },
    seconds: 150,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'trenches' }],
  },
  stakedTrenches: {
    name: 'Staked Trenches',
    description: 'Sharpened stakes along the banks of your trenches: climbing out takes half again as long.',
    branch: 'defense',
    cost: { wood: 120, stone: 20 },
    seconds: 150,
    requires: ['trenches'],
    hallLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'trenchClimb', add: 0.5 }],
  },
  fences: {
    name: 'Fences',
    description: 'Build wooden fences (1 wood per meter) that nobody can walk through.',
    branch: 'defense',
    cost: { wood: 70 },
    seconds: 100,
    requires: [],
    effects: [{ kind: 'unlock', what: 'fences' }],
  },
  scriptorium: {
    name: 'Scriptorium',
    description:
      'Build a Scriptorium: a scholar there studies another topic alongside the town hall. Upgrade it for more.',
    branch: 'learning',
    cost: { wood: 150, stone: 80, gold: 40 },
    seconds: 180,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'scriptorium' }],
  },
  greatLibrary: {
    name: 'Great Library',
    description: 'The Scriptorium can be upgraded to level III: three topics at once.',
    branch: 'learning',
    cost: { wood: 250, stone: 200, gold: 100 },
    seconds: 300,
    requires: ['scriptorium'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'greatLibrary' }],
  },
  storehouses: {
    name: 'Storehouse Upgrades',
    description: 'Storehouses can be upgraded to level II: 200 more room each.',
    branch: 'logistics',
    cost: { wood: 120, stone: 60 },
    seconds: 180,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'storeUpgrades' }],
  },
  greatStorehouses: {
    name: 'Great Storehouses',
    description: 'Storehouses can be upgraded to level III: another 300 room each.',
    branch: 'logistics',
    cost: { wood: 200, stone: 150, gold: 50 },
    seconds: 300,
    requires: ['storehouses'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'greatStores' }],
  },
  biggerStores: {
    name: 'Hall Cellar',
    description: 'The town hall keeps 100 more wood.',
    branch: 'logistics',
    cost: { wood: 80 },
    seconds: 120,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'storage', building: 'townHall', add: { wood: 100 } }],
  },
  longhouse: {
    name: 'Longhouse',
    description: 'Room for 4 more villagers.',
    branch: 'logistics',
    cost: { wood: 150, stone: 40 },
    seconds: 180,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'population', building: 'townHall', add: 4 }],
  },
  greatLonghouse: {
    name: 'Great Longhouse',
    description: 'Room for 6 more villagers.',
    branch: 'logistics',
    cost: { wood: 250, stone: 150, gold: 50 },
    seconds: 300,
    requires: ['longhouse'],
    hallLevel: 3,
    effects: [{ kind: 'population', building: 'townHall', add: 6 }],
  },
};

export const TECH_IDS = Object.keys(TECH_DEFS) as TechId[];

export function hasTech(world: World, playerId: PlayerId, tech: TechId): boolean {
  return world.players[playerId]?.techs.includes(tech) ?? false;
}

/** Every effect of the player's researched techs, in research order. */
function* effects(world: World, playerId: PlayerId): Generator<TechEffect> {
  for (const id of world.players[playerId]?.techs ?? []) yield* TECH_DEFS[id].effects;
}

/** A unit stat for `owner`: the base def value with researched multipliers applied. */
export function unitStat(world: World, owner: PlayerId, kind: UnitKind, stat: UnitStat): number {
  let value = UNIT_DEFS[kind][stat];
  for (const e of effects(world, owner)) {
    if (e.kind === 'unitStat' && e.stat === stat && e.units.includes(kind)) value *= e.mul;
  }
  return value;
}

/** A per-player number: its base (PLAYER_STATS) plus what research added. */
export function playerStat(world: World, owner: PlayerId, stat: PlayerStat): number {
  let value = PLAYER_STATS[stat];
  for (const e of effects(world, owner)) if (e.kind === 'playerStat' && e.stat === stat) value += e.add;
  return value;
}

/** Extra storage researched for this kind of building. */
export function storageBonus(
  world: World,
  owner: PlayerId,
  building: BuildingKind,
  resource: ResourceType,
): number {
  let add = 0;
  for (const e of effects(world, owner))
    if (e.kind === 'storage' && e.building === building) add += e.add[resource] ?? 0;
  return add;
}

/** Extra population researched for this kind of building. */
export function populationBonus(world: World, owner: PlayerId, building: BuildingKind): number {
  let add = 0;
  for (const e of effects(world, owner)) if (e.kind === 'population' && e.building === building) add += e.add;
  return add;
}

export function isUnlocked(world: World, owner: PlayerId, what: Unlock): boolean {
  if (world.players[owner]?.devUnlockAll) return true;
  for (const e of effects(world, owner)) if (e.kind === 'unlock' && e.what === what) return true;
  return false;
}

/**
 * The highest level `kind` can be built at straight away: every level up to
 * it researched (1 for buildings without levels, or with the next locked).
 */
export function buildableLevel(world: World, owner: PlayerId, kind: BuildingKind): number {
  const levels = BUILDING_DEFS[kind].levels ?? [];
  let level = 1;
  for (const l of levels) {
    if (l.unlock === undefined || !isUnlocked(world, owner, l.unlock)) break;
    level += 1;
  }
  return level;
}

/** Whether a building may be placed: buildable, and researched if it needs to be. */
export function canBuild(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  const def = BUILDING_DEFS[kind];
  if (world.players[owner]?.devInstantBuild || world.players[owner]?.devUnlockAll) return def.buildable;
  return def.buildable && (def.unlock === undefined || isUnlocked(world, owner, def.unlock));
}

/**
 * Where a tech stands for the player. `needsHall`: the town hall must be
 * upgraded first; `hidden`: two or more hall levels away (not shown yet).
 */
export type TechState = 'done' | 'researching' | 'available' | 'locked' | 'needsHall' | 'hidden';

export function techState(world: World, owner: PlayerId, tech: TechId): TechState {
  if (hasTech(world, owner, tech)) return 'done';
  for (const b of world.buildings.values())
    if (b.owner === owner && b.research.some((r) => r.tech === tech)) return 'researching';
  if (world.players[owner]?.devUnlockAll) return 'available';
  const level = hallLevel(world, owner);
  const needed = TECH_DEFS[tech].hallLevel ?? 1;
  if (needed > level + 1) return 'hidden';
  if (needed > level) return 'needsHall';
  return TECH_DEFS[tech].requires.every((r) => hasTech(world, owner, r)) ? 'available' : 'locked';
}
