/**
 * The tech tree: research by field, each studied at its own kind of building. Each
 * tech is plain data: cost, time, prerequisites and effects. Effects are
 * modifiers over the base defs in config.ts, read through `unitStat`,
 * `storageBonus` and `populationBonus`, plus unlocks checked with
 * `isUnlocked`. Systems never read a researched number any other way, so a
 * new tech is config only.
 */
import { BUILDING_DEFS, GEAR_DEFS, HAWK, PLAYER_STATS, SLEDGE_TIERS, UNIT_DEFS } from './config';
import type { Building, BuildingKind, Cost, Gear, PlayerId, ResourceType, Unit, UnitKind } from './types';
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
  | 'studyRate'
  /** Fighting: damage per strike, reach, health (base UnitDef). */
  | 'damage'
  | 'range'
  | 'hp';

export type Unlock =
  | 'builderYard'
  | 'trainingYard'
  | 'throwingRange'
  | 'spears'
  | 'javelins'
  | 'miningWorkshop'
  | 'scriptorium'
  | 'guildHall'
  | 'wallwright'
  | 'builder'
  | 'scouts'
  | 'hawks'
  | 'sledges'
  | 'dirtRoads'
  | 'plankRoads'
  | 'pavedRoads'
  | 'trenches'
  | 'fences'
  | 'palisades'
  | 'wallWalks'
  | 'watchtowers'
  | 'gates'
  | 'ranch'
  | 'warehouse'
  | 'packHorses'
  | 'riding'
  /** Tactics (user, 2026-12-27): the War Tent, then the alarm bell and the war horn learned there. */
  | 'warTent'
  | 'alarmBell'
  | 'warHorn'
  /** Formations (formations.ts): every one researched at the War Tent. */
  | 'lineFormation'
  | 'columnFormation'
  | 'stances'
  /** Throwers fall back from close hand-to-hand fighters (War Tent). */
  | 'skirmish'
  | 'looseOrder'
  | 'squareFormation'
  | 'wedgeFormation'
  /** Building levels II–V, for every kind of building (Builder's Yard research). */
  | 'levelII'
  | 'levelIII'
  | 'levelIV'
  | 'levelV';

/**
 * Per-player numbers techs can raise (base values in PLAYER_STATS). New
 * kinds of bonus are a new name here plus config, no new code paths.
 */
export type PlayerStat = 'salvageShare' | 'trenchClimb' | 'ranchRoom' | 'sledgeTier';

export type TechEffect =
  | { kind: 'unitStat'; units: readonly UnitKind[]; stat: UnitStat; mul: number }
  | { kind: 'playerStat'; stat: PlayerStat; add: number }
  | { kind: 'storage'; building: BuildingKind; add: Partial<Record<ResourceType, number>> }
  | { kind: 'population'; building: BuildingKind; add: number }
  | { kind: 'unlock'; what: Unlock };

/**
 * A field of research, studied at its own kind of building (user: "instead
 * of a skill tree in the middle, buildings for research of each thing").
 */
export type TechBranch =
  | 'civic'
  | 'woodcraft'
  | 'workers'
  | 'building'
  | 'defenses'
  | 'mining'
  | 'learning'
  | 'melee'
  | 'ranged'
  | 'horses'
  | 'tactics';

export interface TechDef {
  name: string;
  description: string;
  branch: TechBranch;
  cost: Cost;
  seconds: number;
  requires: readonly TechId[];
  /** Town hall level needed to research it (1 if not set). Higher ones stay hidden until the hall is one level short. */
  hallLevel?: number;
  /**
   * Level its own research building must reach first (user: the builder's
   * yard's levels "unlock more skills to learn over time"). 1 if not set.
   */
  buildingLevel?: number;
  effects: readonly TechEffect[];
}

export type TechId =
  | 'warcraft'
  | 'alarmBell'
  | 'warHorn'
  | 'lineFormation'
  | 'columnFormation'
  | 'stances'
  | 'skirmish'
  | 'looseOrder'
  | 'squareFormation'
  | 'wedgeFormation'
  | 'dirtRoads'
  | 'scouting'
  | 'falconry'
  | 'buildersGuild'
  | 'hallCellar'
  | 'longhouse'
  | 'quarrying'
  | 'scriptorium'
  | 'workersGuild'
  | 'wallwrights'
  | 'hardyFolk'
  | 'stoutBoots'
  | 'herbLore'
  | 'almanacs'
  | 'carefulDismantling'
  | 'greatLonghouse'
  | 'sharpAxes'
  | 'swiftFeet'
  | 'sledges'
  | 'boxSledges'
  | 'wheeledCarts'
  | 'fellingSaws'
  | 'carryingFrames'
  | 'builders'
  | 'joinery'
  | 'carpentry'
  | 'masonry'
  | 'stonecraft'
  | 'scaffolding'
  | 'handcarts'
  | 'masterBuilders'
  | 'sawpits'
  | 'timberLofts'
  | 'generalStores'
  | 'guildTools'
  | 'fences'
  | 'trenches'
  | 'stakedTrenches'
  | 'plankRoads'
  | 'pavedRoads'
  | 'ironPicks'
  | 'oreBaskets'
  | 'sureFooting'
  | 'studyHabits'
  | 'lecterns'
  | 'militia'
  | 'throwers'
  | 'spears'
  | 'shields'
  | 'clubDrill'
  | 'slingCraft'
  | 'javelins'
  | 'hardenedTips'
  | 'palisades'
  | 'wallWalks'
  | 'watchtowers'
  | 'gates'
  | 'wrangling'
  | 'packHorses'
  | 'riding'
  | 'breeding';

/** The fields of research and where each is studied. */
export const BRANCHES: readonly { id: TechBranch; name: string; at: BuildingKind }[] = [
  { id: 'civic', name: 'Town Hall', at: 'townHall' },
  { id: 'woodcraft', name: "Woodcutters' Hall", at: 'woodcutters' },
  { id: 'workers', name: "Workers' Guild", at: 'guildHall' },
  { id: 'building', name: "Builder's Yard", at: 'builderYard' },
  { id: 'defenses', name: "Wallwright's Yard", at: 'wallwright' },
  { id: 'mining', name: 'Mining Workshop', at: 'miningWorkshop' },
  { id: 'learning', name: 'Scriptorium (all)', at: 'scriptorium' },
  { id: 'melee', name: 'Training Yard', at: 'trainingYard' },
  { id: 'ranged', name: 'Throwing Range', at: 'throwingRange' },
  { id: 'horses', name: 'Horse Ranch', at: 'ranch' },
  { id: 'tactics', name: 'War Tent', at: 'warTent' },
];

/** The kind of building where `tech` is studied. */
export function researchedAt(tech: TechId): BuildingKind {
  const branch = TECH_DEFS[tech].branch;
  return BRANCHES.find((b) => b.id === branch)?.at ?? 'townHall';
}

/*
 * Timing (docs/plans/M2-wood-age.md): first topics ~60 s, second tier
 * ~120 s, third ~200 s with one learner. Costs are wood until quarrying
 * (hall II) brings stone; stone shows up from the third tier.
 */
export const TECH_DEFS: Record<TechId, TechDef> = {
  // ---------------------------------------------------------------- civic (town hall)
  // The hall teaches what opens new buildings (user, 2026-12-26: "from the main base you should only
  // be able to build the buildings that allow research of other stuff, such as the building to
  // research roads and fences"): roads, longhouses and dismantling are learned at the Builder's
  // Yard. Scouting stays here because the hall itself trains the scouts.
  scouting: {
    name: 'Scouting',
    description: 'Train scouts at the town hall: fast lookouts who see twice as far and push back the fog.',
    branch: 'civic',
    cost: { wood: 50 },
    seconds: 40,
    requires: [],
    effects: [{ kind: 'unlock', what: 'scouts' }],
  },
  falconry: {
    name: 'Falconry',
    description: `Scouts carry a hawk: release it and it circles overhead while the scout stands still, seeing out to ${HAWK.sight} m for half a minute.`,
    branch: 'civic',
    cost: { wood: 90 },
    seconds: 60,
    requires: ['scouting'],
    effects: [{ kind: 'unlock', what: 'hawks' }],
  },
  dirtRoads: {
    name: 'Dirt Roads',
    description: 'Lay dirt roads (free): walking on them is 25% faster.',
    branch: 'building',
    cost: { wood: 40 },
    seconds: 45,
    requires: [],
    effects: [{ kind: 'unlock', what: 'dirtRoads' }],
  },
  buildersGuild: {
    name: "Builder's Yard",
    description:
      "Build a Builder's Yard: it researches building (better levels, fences, roads) and trains builders.",
    branch: 'civic',
    cost: { wood: 60 },
    seconds: 60,
    requires: [],
    effects: [{ kind: 'unlock', what: 'builderYard' }],
  },
  workersGuild: {
    name: "Workers' Guild",
    description:
      "Build a Workers' Guild: learners there study the workers' crafts (walking, carrying, sledges and carts, toughness).",
    branch: 'civic',
    cost: { wood: 50 },
    seconds: 45,
    requires: [],
    effects: [{ kind: 'unlock', what: 'guildHall' }],
  },
  wallwrights: {
    name: "Wallwright's Yard",
    description:
      "Build a Wallwright's Yard: the town's defenses are studied there (fences and walls, gates, trenches, watchtowers).",
    branch: 'civic',
    cost: { wood: 100 },
    seconds: 60,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'wallwright' }],
  },
  hallCellar: {
    // The hall keeps nothing now (no storage in the town hall): the cellars are dug under the stores.
    name: 'Store Cellars',
    description: 'Every storehouse keeps 100 more wood.',
    branch: 'civic',
    cost: { wood: 80 },
    seconds: 60,
    requires: [],
    effects: [{ kind: 'storage', building: 'storehouse', add: { wood: 100 } }],
  },
  longhouse: {
    name: 'Longhouse',
    description: 'Room for 4 more villagers.',
    branch: 'building',
    cost: { wood: 160 },
    seconds: 100,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'population', building: 'townHall', add: 4 }],
  },
  quarrying: {
    name: 'Quarrying',
    description: 'Build a Mining Workshop: workers trained there as miners cut stone and dig gold.',
    branch: 'civic',
    cost: { wood: 300 },
    seconds: 200,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'miningWorkshop' }],
  },
  scriptorium: {
    name: 'Scriptorium',
    description:
      'Build a Scriptorium: learners there study faster ways of learning, and more topics at once.',
    branch: 'civic',
    cost: { wood: 180 },
    seconds: 120,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'scriptorium' }],
  },
  carefulDismantling: {
    name: 'Careful Dismantling',
    description: 'Demolished buildings give back 75% of what they cost instead of half.',
    branch: 'building',
    cost: { wood: 120 },
    seconds: 90,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'salvageShare', add: 0.25 }],
  },
  greatLonghouse: {
    name: 'Great Longhouse',
    description: 'Room for 6 more villagers.',
    branch: 'building',
    cost: { wood: 300, stone: 60 },
    seconds: 200,
    requires: ['longhouse'],
    hallLevel: 3,
    effects: [{ kind: 'population', building: 'townHall', add: 6 }],
  },

  // Tactics (user, 2026-12-27: "the alarm/horn/ready unit should also be researched under tactics";
  // a War Tent; the bell and horn locked until researched). Cheap and early, so a town can have its
  // bell well before the first raid.
  warcraft: {
    name: 'Warcraft',
    description:
      'Build a War Tent: tactics are learned there, first the alarm bell and the war horn, later formations.',
    branch: 'civic',
    cost: { wood: 60 },
    seconds: 40,
    requires: [],
    effects: [{ kind: 'unlock', what: 'warTent' }],
  },
  militia: {
    name: 'Militia',
    description:
      'Build a Training Yard: it trains clubmen (and spearmen once researched), and soldiers drill there.',
    branch: 'civic',
    cost: { wood: 150 },
    seconds: 90,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'trainingYard' }],
  },
  throwers: {
    name: 'Throwers',
    description:
      'Build a Throwing Range: militia sent there come out slingers (or javelineers once researched).',
    branch: 'civic',
    cost: { wood: 150 },
    seconds: 90,
    requires: ['militia'],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'throwingRange' }],
  },

  wrangling: {
    name: 'Wrangling',
    description:
      'Build a Horse Ranch: a worker sent there catches wild horses from the herds, and horses kept there breed.',
    branch: 'civic',
    cost: { wood: 180 },
    seconds: 120,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'ranch' }],
  },

  // ---------------------------------------------------------------- woodcraft (woodcutters' hall)
  sharpAxes: {
    name: 'Sharp Axes',
    description: 'Workers fell and pick up wood 15% faster.',
    branch: 'woodcraft',
    cost: { wood: 80 },
    seconds: 60,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'gatherSeconds', mul: 0.87 }],
  },
  swiftFeet: {
    name: 'Swift Feet',
    description: 'Workers walk 15% faster.',
    branch: 'workers',
    cost: { wood: 60 },
    seconds: 60,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'speed', mul: 1.15 }],
  },
  sledges: {
    name: 'Sledges',
    description: 'Workers can be fitted with a sledge at the town hall: it carries much more.',
    branch: 'workers',
    cost: { wood: 100 },
    seconds: 90,
    requires: [],
    effects: [{ kind: 'unlock', what: 'sledges' }],
  },
  boxSledges: {
    name: 'Box Sledges',
    description: 'Sledges become plank boxes on runners: a sledge carries a fifth more (17 instead of 14).',
    branch: 'workers',
    cost: { wood: 160 },
    seconds: 120,
    requires: ['sledges'],
    hallLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'sledgeTier', add: 1 }],
  },
  wheeledCarts: {
    name: 'Wheeled Carts',
    description:
      'Sledges get wheels: a handcart carries nearly a fifth more again (20) and rolls at full pace. Needs the guild at level II.',
    branch: 'workers',
    cost: { wood: 280 },
    seconds: 180,
    requires: ['boxSledges'],
    hallLevel: 3,
    buildingLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'sledgeTier', add: 1 }],
  },

  fellingSaws: {
    name: 'Felling Saws',
    description:
      'Workers fell and pick up wood another 15% faster, and walk 10% faster under a load (they know the way out of the trees).',
    branch: 'woodcraft',
    cost: { wood: 160 },
    seconds: 120,
    requires: ['sharpAxes'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['worker'], stat: 'gatherSeconds', mul: 0.87 },
      // Loggers' Paths merged in (it overlapped Carrying Frames).
      { kind: 'unitStat', units: ['worker'], stat: 'carrySpeed', mul: 1.1 },
    ],
  },
  carryingFrames: {
    name: 'Carrying Frames',
    description: 'Workers and miners carry a quarter more and walk faster under a load.',
    branch: 'workers',
    cost: { wood: 180 },
    seconds: 120,
    requires: ['swiftFeet'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['worker', 'miner'], stat: 'carryCapacity', mul: 1.25 },
      { kind: 'unitStat', units: ['worker', 'miner'], stat: 'carrySpeed', mul: 1.12 },
    ],
  },

  // ---------------------------------------------------------------- workers (workers' guild)
  hardyFolk: {
    name: 'Hardy Folk',
    description: 'Workers, miners and builders have a third more health: they live through a raid.',
    branch: 'workers',
    cost: { wood: 140 },
    seconds: 100,
    requires: ['swiftFeet'],
    hallLevel: 2,
    effects: [{ kind: 'unitStat', units: ['worker', 'miner', 'builder'], stat: 'hp', mul: 1.35 }],
  },
  stoutBoots: {
    name: 'Stout Boots',
    description: 'Miners and builders walk 12% faster. Needs the guild at level II.',
    branch: 'workers',
    cost: { wood: 180, stone: 40 },
    seconds: 130,
    requires: ['swiftFeet'],
    hallLevel: 2,
    buildingLevel: 2,
    effects: [{ kind: 'unitStat', units: ['miner', 'builder'], stat: 'speed', mul: 1.12 }],
  },

  // ---------------------------------------------------------------- building (builder's yard)
  builders: {
    name: 'Builders',
    description:
      "Train builders at the Builder's Yard: they build four times as fast as workers and haul more.",
    branch: 'building',
    cost: { wood: 100 },
    seconds: 75,
    requires: [],
    effects: [{ kind: 'unlock', what: 'builder' }],
  },
  joinery: {
    name: 'Joinery',
    description: 'Buildings can be raised to level II (better timber work), the town hall too.',
    branch: 'building',
    cost: { wood: 100 },
    seconds: 75,
    requires: [],
    effects: [{ kind: 'unlock', what: 'levelII' }],
  },
  carpentry: {
    name: 'Carpentry',
    description: 'Buildings can be raised to level III: the finest work in timber.',
    branch: 'building',
    cost: { wood: 400 },
    seconds: 300,
    requires: ['joinery'],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'levelIII' }],
  },
  masonry: {
    name: 'Masonry',
    description: 'Buildings can be raised to level IV: timber on stone footings.',
    branch: 'building',
    cost: { wood: 500, stone: 300 },
    seconds: 480,
    requires: ['carpentry'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'levelIV' }],
  },
  stonecraft: {
    name: 'Stonecraft',
    description: 'Buildings can be raised to level V: built in stone.',
    branch: 'building',
    cost: { wood: 300, stone: 400, gold: 100 },
    seconds: 300,
    requires: ['masonry'],
    hallLevel: 4,
    effects: [{ kind: 'unlock', what: 'levelV' }],
  },
  scaffolding: {
    name: 'Scaffolding',
    description: 'Everyone builds 30% faster.',
    branch: 'building',
    cost: { wood: 200 },
    seconds: 120,
    requires: ['builders'],
    hallLevel: 2,
    effects: [{ kind: 'unitStat', units: ['worker', 'builder'], stat: 'buildRate', mul: 1.3 }],
  },
  handcarts: {
    name: 'Handcarts',
    description: 'Builders haul half again as much and walk faster under a load.',
    branch: 'workers',
    cost: { wood: 200 },
    seconds: 120,
    requires: ['builders'],
    hallLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['builder'], stat: 'haulCapacity', mul: 1.5 },
      { kind: 'unitStat', units: ['builder'], stat: 'carrySpeed', mul: 1.15 },
    ],
  },
  masterBuilders: {
    name: 'Master Builders',
    description: 'Builders build another 50% faster.',
    branch: 'building',
    cost: { wood: 300, stone: 100 },
    seconds: 200,
    requires: ['scaffolding'],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['builder'], stat: 'buildRate', mul: 1.5 }],
  },
  // Sawing timber: the woodcutters' craft (it opens with the hall's own levels).
  sawpits: {
    name: 'Sawpits',
    description:
      "Logs sawn into planks in a pit: workers and builders build 15% faster. Needs the Woodcutters' Hall at level II.",
    branch: 'woodcraft',
    cost: { wood: 180 },
    seconds: 120,
    requires: [],
    buildingLevel: 2,
    effects: [{ kind: 'unitStat', units: ['worker', 'builder'], stat: 'buildRate', mul: 1.15 }],
  },
  timberLofts: {
    name: 'Timber Lofts',
    description: 'A loft over every store: each storehouse holds 100 more wood. Needs the yard at level III.',
    branch: 'building',
    cost: { wood: 300 },
    seconds: 180,
    requires: ['sawpits'],
    hallLevel: 2,
    buildingLevel: 3,
    effects: [{ kind: 'storage', building: 'storehouse', add: { wood: 100 } }],
  },
  generalStores: {
    name: 'General Storage',
    description:
      'Build General Storage: a big storage that keeps wood, stone and gold together (200 of each, more with its levels). Needs the yard at level II.',
    branch: 'building',
    cost: { wood: 250, stone: 50 },
    seconds: 150,
    requires: [],
    hallLevel: 2,
    buildingLevel: 2,
    effects: [{ kind: 'unlock', what: 'warehouse' }],
  },
  guildTools: {
    name: 'Guild Tools',
    description:
      'Fine tools from the carpenters’ guild: workers fell and pick up wood 10% faster. Needs the guild at level IV.',
    branch: 'workers',
    cost: { wood: 400, stone: 100 },
    seconds: 240,
    requires: ['timberLofts'],
    hallLevel: 3,
    buildingLevel: 4,
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'gatherSeconds', mul: 0.9 }],
  },
  fences: {
    name: 'Fences',
    description: 'Build wooden fences (1 wood per meter) that nobody can walk through.',
    branch: 'defenses',
    cost: { wood: 70 },
    seconds: 60,
    requires: [],
    effects: [{ kind: 'unlock', what: 'fences' }],
  },
  palisades: {
    name: 'Palisades',
    description:
      'Build palisades (3 wood per meter): a wall of sharpened logs. Lay one over a fence to upgrade it at half price.',
    branch: 'defenses',
    cost: { wood: 160 },
    seconds: 120,
    requires: ['fences'],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'palisades' }],
  },
  wallWalks: {
    name: 'Wall-walks',
    description:
      'Palisades with a walkway behind them (5 wood per meter): taller and sturdier. Upgrades a palisade at half price.',
    branch: 'defenses',
    cost: { wood: 300 },
    seconds: 200,
    requires: ['palisades'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'wallWalks' }],
  },
  gates: {
    name: 'Gates',
    description: 'Build gates in your walls: your people walk through.',
    branch: 'defenses',
    cost: { wood: 100 },
    seconds: 75,
    requires: ['fences'],
    effects: [{ kind: 'unlock', what: 'gates' }],
  },
  watchtowers: {
    name: 'Watchtowers',
    description: 'Build watchtowers: throwers posted inside shoot from the top, reaching further.',
    branch: 'defenses',
    cost: { wood: 140 },
    seconds: 100,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'watchtowers' }],
  },
  trenches: {
    name: 'Trenches',
    description: 'Dig trenches: anyone crossing has to climb down and up, which takes much longer.',
    branch: 'defenses',
    cost: { wood: 100 },
    seconds: 90,
    requires: [],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'trenches' }],
  },
  stakedTrenches: {
    name: 'Staked Trenches',
    description: 'Sharpened stakes along the banks of your trenches: climbing out takes half again as long.',
    branch: 'defenses',
    cost: { wood: 160 },
    seconds: 120,
    requires: ['trenches'],
    hallLevel: 2,
    effects: [{ kind: 'playerStat', stat: 'trenchClimb', add: 0.5 }],
  },
  plankRoads: {
    name: 'Plank Roads',
    description: 'Lay plank roads (2 wood per meter): 43% faster walking.',
    branch: 'workers',
    cost: { wood: 180 },
    seconds: 120,
    requires: ['dirtRoads'],
    hallLevel: 2,
    effects: [{ kind: 'unlock', what: 'plankRoads' }],
  },
  pavedRoads: {
    name: 'Paved Roads',
    description: 'Lay stone roads (3 stone per meter): 67% faster walking.',
    branch: 'mining',
    cost: { wood: 150, stone: 200 },
    seconds: 200,
    requires: ['plankRoads'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'pavedRoads' }],
  },

  // ---------------------------------------------------------------- mining (mining workshop)
  ironPicks: {
    name: 'Iron Picks',
    description: 'Miners mine 25% faster.',
    branch: 'mining',
    cost: { wood: 120, stone: 40 },
    seconds: 90,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['miner'], stat: 'gatherSeconds', mul: 0.8 }],
  },
  oreBaskets: {
    name: 'Ore Baskets',
    description: 'Miners carry a half more and walk faster under a load.',
    branch: 'mining',
    cost: { wood: 150, stone: 60 },
    seconds: 120,
    requires: ['ironPicks'],
    effects: [
      { kind: 'unitStat', units: ['miner'], stat: 'carryCapacity', mul: 1.5 },
      { kind: 'unitStat', units: ['miner'], stat: 'carrySpeed', mul: 1.12 },
    ],
  },
  sureFooting: {
    name: 'Sure Footing',
    description: 'Miners walk 15% faster.',
    branch: 'mining',
    cost: { wood: 100, stone: 60 },
    seconds: 120,
    requires: [],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['miner'], stat: 'speed', mul: 1.15 }],
  },

  // ---------------------------------------------------------------- melee (training yard)
  spears: {
    name: 'Wooden Spears',
    description: 'Train spearmen: a fire-hardened spear reaches further and they are a little tougher.',
    branch: 'melee',
    cost: { wood: 120 },
    seconds: 90,
    requires: [],
    effects: [{ kind: 'unlock', what: 'spears' }],
  },
  clubDrill: {
    name: 'Club Drill',
    description: 'Clubmen and spearmen hit 20% harder.',
    branch: 'melee',
    cost: { wood: 160 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['clubman', 'spearman'], stat: 'damage', mul: 1.2 }],
  },
  shields: {
    name: 'Wicker Shields',
    description: 'Clubmen and spearmen carry woven shields: a quarter more health.',
    branch: 'melee',
    cost: { wood: 220 },
    seconds: 150,
    requires: ['clubDrill'],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['clubman', 'spearman'], stat: 'hp', mul: 1.25 }],
  },

  // ---------------------------------------------------------------- ranged (throwing range)
  slingCraft: {
    name: 'Sling Craft',
    description: 'Better slings: slingers reach 15% further.',
    branch: 'ranged',
    cost: { wood: 140 },
    seconds: 90,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['slinger'], stat: 'range', mul: 1.15 }],
  },
  javelins: {
    name: 'Javelins',
    description:
      'Spearmen sent to the range come out javelineers: shorter reach than a sling, much harder hits.',
    branch: 'ranged',
    cost: { wood: 160 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unlock', what: 'javelins' }],
  },
  hardenedTips: {
    name: 'Hardened Tips',
    description: 'Sling stones and javelins hit a quarter harder.',
    branch: 'ranged',
    cost: { wood: 220 },
    seconds: 150,
    requires: ['slingCraft'],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['slinger', 'javelineer'], stat: 'damage', mul: 1.25 }],
  },

  // ---------------------------------------------------------------- horses (ranch)
  packHorses: {
    name: 'Pack Horses',
    description:
      'Workers and miners fitted with a horse at the ranch carry three times a load by hand, at full pace.',
    branch: 'horses',
    cost: { wood: 160 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unlock', what: 'packHorses' }],
  },
  riding: {
    name: 'Riding',
    description:
      'Spearmen, slingers and javelineers sent to the ranch ride out mounted: faster, tougher, harder hitting (clubmen and scouts ride from the start).',
    branch: 'horses',
    cost: { wood: 220 },
    seconds: 150,
    requires: [],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'riding' }],
  },
  breeding: {
    name: 'Horse Breeding',
    description: 'Ranches hold four more horses.',
    branch: 'horses',
    cost: { wood: 200 },
    seconds: 150,
    requires: [],
    effects: [{ kind: 'playerStat', stat: 'ranchRoom', add: 4 }],
  },

  // ---------------------------------------------------------------- tactics (war tent)
  alarmBell: {
    name: 'Alarm Bell',
    description:
      'The town bell: when enemy fighters come near, it rings and villagers out of doors run to shelter (the Rules tab sets how near).',
    branch: 'tactics',
    cost: { wood: 60 },
    seconds: 45,
    requires: [],
    effects: [{ kind: 'unlock', what: 'alarmBell' }],
  },
  warHorn: {
    name: 'War Horn',
    description:
      'Blow the horn (C) to send soldiers on posts and idle at the enemy, and the call to arms: the bell sends them on its own.',
    branch: 'tactics',
    cost: { wood: 100 },
    seconds: 60,
    requires: ['alarmBell'],
    effects: [{ kind: 'unlock', what: 'warHorn' }],
  },
  // Formations (user, 2026-12-27: "every formation and rule researched"): all studied at the tent,
  // Line first, the rest after it.
  lineFormation: {
    name: 'The Line',
    description:
      'Soldiers can form a Line: fighters in front, throwers behind them, riders on the wings. Right-drag to draw where it stands and faces.',
    branch: 'tactics',
    cost: { wood: 50 },
    seconds: 35,
    requires: [],
    effects: [{ kind: 'unlock', what: 'lineFormation' }],
  },
  columnFormation: {
    name: 'The Column',
    description: 'Soldiers can march in a Column, two abreast: narrow enough for roads and gates.',
    branch: 'tactics',
    buildingLevel: 2,
    cost: { wood: 60 },
    seconds: 40,
    requires: ['lineFormation'],
    effects: [{ kind: 'unlock', what: 'columnFormation' }],
  },
  stances: {
    name: 'Stances',
    description:
      'Soldiers stand Defensive (fight what comes near, then go back to their spot). Now they can also be Aggressive (chase what they see) or Hold Ground (never move; strike only what is in reach). Needs the War Tent at level II.',
    branch: 'tactics',
    buildingLevel: 2,
    cost: { wood: 90 },
    seconds: 60,
    requires: ['lineFormation'],
    effects: [{ kind: 'unlock', what: 'stances' }],
  },
  skirmish: {
    name: 'Skirmish',
    description:
      'Slingers and javelin men step back from any hand-to-hand fighter that comes within 5 m while they ready the next throw, however fast it is. Needs the War Tent at level III.',
    branch: 'tactics',
    buildingLevel: 3,
    cost: { wood: 80 },
    seconds: 50,
    requires: ['lineFormation'],
    effects: [{ kind: 'unlock', what: 'skirmish' }],
  },
  looseOrder: {
    name: 'Loose Order',
    description:
      'Soldiers can stand in Loose order: spread out twice as wide, so sling stones and javelins find fewer marks.',
    branch: 'tactics',
    buildingLevel: 3,
    cost: { wood: 120 },
    seconds: 75,
    requires: ['lineFormation'],
    effects: [{ kind: 'unlock', what: 'looseOrder' }],
  },
  squareFormation: {
    name: 'The Square',
    description:
      'Soldiers can form a hollow Square: fighters and riders all round the edge, throwers safe inside. Against horsemen from every side.',
    branch: 'tactics',
    buildingLevel: 4,
    cost: { wood: 180 },
    seconds: 100,
    requires: ['looseOrder'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'squareFormation' }],
  },
  wedgeFormation: {
    name: 'The Wedge',
    description: 'Soldiers can form a Wedge: riders at the point, fighters behind them, to break a line.',
    branch: 'tactics',
    buildingLevel: 4,
    cost: { wood: 180 },
    seconds: 100,
    requires: ['looseOrder'],
    hallLevel: 3,
    effects: [{ kind: 'unlock', what: 'wedgeFormation' }],
  },

  // ---------------------------------------------------------------- learning (scriptorium): general
  herbLore: {
    name: 'Herb Lore',
    description: 'Everyone, soldiers too, has a tenth more health: wounds are bound and healed.',
    branch: 'learning',
    cost: { wood: 200 },
    seconds: 150,
    requires: [],
    effects: [
      {
        kind: 'unitStat',
        units: [
          'worker',
          'miner',
          'builder',
          'clubman',
          'spearman',
          'slinger',
          'javelineer',
          'rider',
          'horseSpearman',
          'horseSlinger',
          'horseJavelineer',
        ],
        stat: 'hp',
        mul: 1.1,
      },
    ],
  },
  almanacs: {
    name: 'Almanacs',
    description: 'Knowing the seasons: workers and miners gather 6% faster, and everyone walks 5% faster.',
    branch: 'learning',
    cost: { wood: 260, stone: 60 },
    seconds: 200,
    requires: ['studyHabits'],
    hallLevel: 2,
    buildingLevel: 2,
    effects: [
      { kind: 'unitStat', units: ['worker', 'miner'], stat: 'gatherSeconds', mul: 0.94 },
      {
        kind: 'unitStat',
        units: [
          'worker',
          'miner',
          'builder',
          'clubman',
          'spearman',
          'slinger',
          'javelineer',
          'rider',
          'horseSpearman',
          'horseSlinger',
          'horseJavelineer',
        ],
        stat: 'speed',
        mul: 1.05,
      },
    ],
  },

  studyHabits: {
    name: 'Study Habits',
    description: 'Learners study 20% faster.',
    branch: 'learning',
    cost: { wood: 150 },
    seconds: 120,
    requires: [],
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'studyRate', mul: 1.2 }],
  },
  lecterns: {
    name: 'Lecterns',
    description: 'Learners study another 20% faster.',
    branch: 'learning',
    cost: { wood: 250, stone: 80 },
    seconds: 200,
    requires: ['studyHabits'],
    hallLevel: 3,
    effects: [{ kind: 'unitStat', units: ['worker'], stat: 'studyRate', mul: 1.2 }],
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

/** What a unit's gear carries: its GEAR_DEFS entry, or the researched sledge (SLEDGE_TIERS). */
export function gearDef(world: World, unit: Unit): { carry: number; carrySpeed: number } {
  return gearFor(world, unit.owner, unit.gear);
}

export function gearFor(world: World, owner: PlayerId, gear: Gear): { carry: number; carrySpeed: number } {
  if (gear !== 'sledge') return GEAR_DEFS[gear];
  const tier = Math.min(SLEDGE_TIERS.length, Math.max(1, Math.round(playerStat(world, owner, 'sledgeTier'))));
  return SLEDGE_TIERS[tier - 1] ?? GEAR_DEFS.sledge;
}

/** The highest level among the player's finished buildings of a kind (0 with none). */
export function bestBuildingLevel(world: World, owner: PlayerId, kind: BuildingKind): number {
  let best = 0;
  for (const b of world.buildings.values())
    if (b.owner === owner && b.kind === kind && b.complete) best = Math.max(best, b.level);
  return best;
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
  // What a topic opens holds only while the building it was learned at stands finished (user,
  // 2026-12-26: "if a building is destroyed then you need to rebuild it to get back the options
  // it unlocks").
  const player = world.players[owner];
  for (const id of player?.techs ?? [])
    for (const e of TECH_DEFS[id].effects)
      if (e.kind === 'unlock' && e.what === what && !lostAt(world, owner, researchedAt(id))) return true;
  return false;
}

/** Whether the player lost their last finished `kind` and has not rebuilt one (Player.lost). */
function lostAt(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  return (world.players[owner]?.lost.includes(kind) ?? false) && !hasFinished(world, owner, kind);
}

/** Whether the player has a finished building of `kind`. */
export function hasFinished(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  for (const b of world.buildings.values())
    if (b.owner === owner && b.kind === kind && b.complete) return true;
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
  // Never above the town hall (placed straight at a level, as when upgraded).
  if (kind === 'townHall' || world.players[owner]?.devUnlockAll) return level;
  return Math.min(level, Math.max(1, hallLevel(world, owner)));
}

/**
 * Whether the town hall's level lets `b` be raised to `level` (user, 2026-12-26: "the upgrade of
 * buildings is blocked by the level of the base"): no building outgrows the hall.
 */
export function hallAllowsLevel(world: World, b: Building, level: number): boolean {
  if (b.kind === 'townHall' || world.players[b.owner]?.devUnlockAll) return true;
  return hallLevel(world, b.owner) >= level;
}

/** Whether a building may be placed: buildable, and researched if it needs to be. */
export function canBuild(world: World, owner: PlayerId, kind: BuildingKind): boolean {
  const def = BUILDING_DEFS[kind];
  if (world.players[owner]?.devInstantBuild || world.players[owner]?.devUnlockAll) return def.buildable;
  return def.buildable && (def.unlock === undefined || isUnlocked(world, owner, def.unlock));
}

/**
 * Where a tech stands for the player. `needsHall`: the town hall must be
 * upgraded first; `needsBuilding`: its research building must be raised a
 * level first (TechDef.buildingLevel); `hidden`: two or more hall levels
 * away (not shown yet).
 */
export type TechState =
  'done' | 'researching' | 'available' | 'locked' | 'needsHall' | 'needsBuilding' | 'hidden';

/**
 * The level its research building must have for a topic (user, 2026-12-26: "the research is
 * blocked by the level of the building"): the topic's own `buildingLevel`, and never below the
 * town hall level it needs, so a hall-III topic waits for a level-III building.
 */
export function topicBuildingLevel(tech: TechId): number {
  const def = TECH_DEFS[tech];
  return Math.max(def.buildingLevel ?? 1, def.hallLevel ?? 1);
}

export function techState(world: World, owner: PlayerId, tech: TechId): TechState {
  if (hasTech(world, owner, tech)) return 'done';
  for (const b of world.buildings.values())
    if (b.owner === owner && b.research.some((r) => r.tech === tech)) return 'researching';
  if (world.players[owner]?.devUnlockAll) return 'available';
  const level = hallLevel(world, owner);
  const needed = TECH_DEFS[tech].hallLevel ?? 1;
  if (needed > level + 1) return 'hidden';
  if (needed > level) return 'needsHall';
  if (!TECH_DEFS[tech].requires.every((r) => hasTech(world, owner, r))) return 'locked';
  const atLevel = topicBuildingLevel(tech);
  if (atLevel > 1 && bestBuildingLevel(world, owner, researchedAt(tech)) < atLevel) return 'needsBuilding';
  return 'available';
}
