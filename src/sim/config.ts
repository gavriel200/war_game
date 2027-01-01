/**
 * Game balance and simulation constants: the single place to tune numbers.
 * Units: distances in meters, speeds in meters/second, times in seconds.
 * Convert times to ticks with `secondsToTicks`; never hard-code tick counts.
 */
import { circleFootprint, type Footprint } from './footprint';
import type { Unlock } from './tech';
import type { BuildingKind, Cost, Gear, ResourceNodeKind, ResourceType, UnitKind } from './types';

export const TICK_RATE = 20;
export const TICK_SECONDS = 1 / TICK_RATE;

export function secondsToTicks(seconds: number): number {
  return Math.max(1, Math.round(seconds * TICK_RATE));
}

export const RESOURCE_TYPES: readonly ResourceType[] = ['wood', 'stone', 'gold'];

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
  /** Flat ground kept for enemy villages (raids). */
  camps: readonly { x: number; z: number }[];
  /** Small barbarian camps (sim/barbarians.ts): a store, gatherers and a guard each. */
  barbarianCamps?: readonly { x: number; z: number }[];
  /** Where the river runs (its mean z) and its fords' x (else the frontier map's seeded draw). */
  riverZ?: number;
  fords?: readonly number[];
  /** Distance band from the base the mountains stand in (m; default the frontier map's 46–68). */
  mountainRing?: readonly [number, number];
}

export type MapLayoutId = 'starter' | 'frontier' | 'highlands';

/**
 * Map layouts. `starter` is the game's current map: tiny and simple (base,
 * a forest, a stone patch). `frontier` is the big map with mountains and a
 * river, kept for the Design Lab and for later milestones.
 */
export const MAP_LAYOUTS: Record<MapLayoutId, MapLayout> = {
  // Room for a walled wooden town and the forests to feed it for an hour (docs/plans/M2-wood-age.md).
  // Bigger (user: "make the map a bit bigger with an enemy village"): the enemy camp sits in the far south-east.
  starter: {
    size: 176,
    playableHalfSize: 80,
    baseFlatRadius: 14,
    edgeRise: 6,
    mountains: 0,
    river: false,
    camps: [{ x: 60, z: -60 }],
    barbarianCamps: [
      { x: -64, z: 60 },
      { x: 66, z: 52 },
    ],
  },
  frontier: {
    size: 180,
    playableHalfSize: 72,
    baseFlatRadius: 15,
    edgeRise: 14,
    mountains: 3,
    river: true,
    camps: [],
  },
  // The big map (user: "mountains, river, bigger map"): the starter map's town and groves
  // in the middle, mountains in a ring further out, a river across the south with four
  // fords, and the enemy village beyond it.
  highlands: {
    size: 272,
    playableHalfSize: 124,
    baseFlatRadius: 15,
    edgeRise: 14,
    mountains: 5,
    river: true,
    camps: [{ x: 70, z: -100 }],
    barbarianCamps: [
      { x: -104, z: 20 },
      { x: -36, z: 104 },
      { x: 104, z: 46 },
    ],
    riverZ: -64,
    fords: [-86, -24, 34, 92],
    mountainRing: [58, 108],
  },
};

/** The layout new games start on. */
export const DEFAULT_MAP_LAYOUT: MapLayoutId = 'starter';

export interface UnitDef {
  speed: number;
  radius: number;
  carryCapacity: number;
  /** Seconds to harvest one resource unit (a chop at a standing tree, a unit mined). */
  gatherSeconds: number;
  /**
   * Seconds to pick one unit up off loose goods (a felled tree, a pile).
   * The Wood Age pace hangs on it: ~15 wood a minute per woodcutter by hand
   * (docs/plans/M2-wood-age.md).
   */
  pickupSeconds: number;
  gathers: readonly ResourceType[];
  /** Can put up buildings. */
  builds: boolean;
  /** How much building material it carries per trip to a construction site. */
  haulCapacity: number;
  /** Speed multiplier while carrying something. */
  carrySpeed: number;
  /** Construction work done per tick on a site (1 = one tick of `buildSeconds`). */
  buildRate: number;
  /** New units of this kind start with auto-build on (go to any site that needs building by themselves). */
  autoBuildDefault: boolean;
  /** Can study in a research building (research needs learners inside). */
  studies: boolean;
  /** How fast it studies (1 = a topic's `seconds` with one learner); 0 if it can't. */
  studyRate: number;
  /** Can work as a forester at a Forester's Lodge. */
  tends: boolean;
  /** Health when whole. */
  hp: number;
  /** Damage per strike or throw (0: doesn't fight). */
  damage: number;
  /** Seconds between strikes. */
  attackSeconds: number;
  /** Reach (m, from body to body): an arm or spear for melee, a throw for ranged (on level ground). */
  range: number;
  /** Throws or slings at a distance (COMBAT: aim falls with distance, reach grows downhill). */
  ranged: boolean;
  /** How far it notices enemies by itself (m). */
  sight: number;
  /** Taken off every hit it takes (at least 1 damage always gets through). */
  armor: number;
  /** Where it drills to fight better (its hall), if anywhere. */
  drillsAt?: BuildingKind;
  /**
   * Its counters (user: "each unit should have a job and counter another"): damage multiplied by
   * this against targets with that tag (see `unitTags`); several matching tags multiply.
   */
  bonus?: Readonly<Partial<Record<UnitTag, number>>>;
}

/** What a unit is, for counters: on foot or mounted, fights hand to hand or at range, or not at all. */
export type UnitTag = 'foot' | 'mounted' | 'melee' | 'ranged' | 'civilian';

const MOUNTED: ReadonlySet<UnitKind> = new Set<UnitKind>([
  'rider',
  'horseSpearman',
  'horseSlinger',
  'horseJavelineer',
  'mountedScout',
  'horse',
]);

/** A unit kind's tags (derived from its def: mounted kinds, `ranged`, `damage`). */
export function unitTags(kind: UnitKind): readonly UnitTag[] {
  const def = UNIT_DEFS[kind];
  const tags: UnitTag[] = [MOUNTED.has(kind) ? 'mounted' : 'foot'];
  if (def.damage <= 0) tags.push('civilian');
  else tags.push(def.ranged ? 'ranged' : 'melee');
  return tags;
}

/** How much harder `attacker` hits `target` for its counters (1 = no counter). */
export function counterBonus(attacker: UnitKind, target: UnitKind): number {
  const bonus = UNIT_DEFS[attacker].bonus;
  if (!bonus) return 1;
  let m = 1;
  for (const t of unitTags(target)) m *= bonus[t] ?? 1;
  return m;
}

/**
 * Per-player numbers research can raise (see `playerStat` in sim/tech.ts).
 * `salvageShare`: the part of a building's cost a demolition gives back.
 * `trenchClimb`: multiplies how slow a trench's walls are to climb.
 * `sledgeTier`: which sledge workers drag (SLEDGE_TIERS; research raises it).
 */
export const PLAYER_STATS = { salvageShare: 0.5, trenchClimb: 1, ranchRoom: 0, sledgeTier: 1 } as const;

/**
 * Research (systems/research.ts). `learnerRate[n]`: how fast a topic moves
 * with n learners on it (diminishing: a second learner adds 70%, a fourth
 * only 30%); a table, not a curve, so it's the same everywhere. A learner
 * studies up to `experienceBonus` faster after `experienceSeconds` of study.
 */
export const RESEARCH = {
  learnerRate: [0, 1, 1.7, 2.2, 2.5],
  maxPerTopic: 4,
  experienceBonus: 0.5,
  experienceSeconds: 600,
} as const;

/**
 * Fighting (systems/combat.ts).
 *
 * Aim (user, 2026-12-26: "the more range you have the less accurate it is, so you attack from
 * further away but may miss more"): a throw hits `aim.near` of the time out to `aim.nearDist` m,
 * then `aim.perMeter` less for every metre beyond, never below `aim.floor`: a sling at 12 m hits
 * about 41 %, a javelin at 9 m about 59 %, a stone from a tower's extra reach less still.
 * Throwing downhill adds `downhillPerMeter` to the reach (up to `maxDownhill`); throwing uphill
 * takes it off (down to `maxUphill`).
 *
 * High ground (user: "other than more range and sight, when you have the high ground as a soldier
 * you get a small advantage"): every blow and throw from above does `highGround.perMeter` more
 * damage for each metre the striker stands above the target (up to `max`), less from below.
 *
 * Close quarters (user: "1v1 foot should win against ranged"): a thrower caught hand to hand
 * (`closeQuarters.within` m) fights with a knife, at `closeQuarters.damage` of its throw.
 *
 * Drill: `seconds` inside its hall make a soldier hit `damageBonus` harder (melee) or aim
 * `aimBonus` better (ranged). Missiles fly at `missileSpeed` m/s (shown only).
 */
export const COMBAT = {
  /** A Defensive soldier chases no further than this from its spot (m), then walks back. */
  defendLeash: 10,
  /** Blows landing on a soldier's side or back do this much more (flanking.ts). */
  flank: { side: 1.25, back: 1.5 },
  aim: { near: 0.95, nearDist: 3, perMeter: 0.06, floor: 0.2 },
  highGround: { perMeter: 0.05, min: -0.1, max: 0.2 },
  closeQuarters: { within: 1.2, damage: 0.5 },
  downhillPerMeter: 0.05,
  maxDownhill: 0.3,
  maxUphill: -0.15,
  drill: { seconds: 180, damageBonus: 0.3, aimBonus: 0.15 },
  missileSpeed: 14,
  /** Idle soldiers look for enemies this often (s). */
  scanSeconds: 0.5,
  /** Melee fighters strike from this far past their reach while closing in (m). */
  meleeSlack: 0.3,
  /**
   * Throwers step `step` m back while reloading when a hand-to-hand fighter is within `gap` m, but
   * only from a chaser clearly slower (under `slower` of their speed: horse throwers kite foot; a slinger can't outrun a
   * clubman, so one on one the clubman catches it).
   */
  kite: { gap: 3.5, step: 2.5, slower: 0.85 },
  /** Skirmish researched (user, 2026-12-27: always, at 5 m): from any melee fighter, any speed. */
  skirmishGap: 5,
  /**
   * High ground (user: "high ground adds range and sight"): a fighter notices enemies further when
   * looking down on them, `perMeter` of its sight for every metre below it (between `min` and `max`).
   */
  highSight: { perMeter: 0.04, min: -0.15, max: 0.35 },
  /** A fighter battering a building turns on enemies who come this close (m), then goes back to it. */
  siegeGuard: 6,
} as const;

/** Standing orders (systems/posts.ts): a guard post's default radius (m) and the most points a patrol has. */
/**
 * Founding a town (user, 2026-12-26: the player chooses where the town stands): the hall keeps
 * this far (m) from any other town's or camp's building.
 */
export const FOUNDING = {
  keepAway: 40,
  /** Room for people before the hall stands: the worker and the scout a new game starts with. */
  campRoom: 2,
} as const;

export const POSTS = { guardRadius: 10, maxPatrolPoints: 8 } as const;

/** Resource areas (see sim/areas.ts): nodes this close (m) are one forest or field. */
export const RESOURCE_AREA = { link: 4 } as const;

/** Idle auto-builders look for a site to work on this often (s). */
export const AUTO_BUILD_SECONDS = 1;

export const UNIT_DEFS: Record<UnitKind, UnitDef> = {
  /** Chops wood and builds. Bought at the town hall for gold, wood and stone. */
  worker: {
    speed: 3.2,
    radius: 0.35,
    carryCapacity: 8,
    gatherSeconds: 0.6,
    pickupSeconds: 1.0,
    gathers: ['wood'],
    builds: true,
    haulCapacity: 20,
    carrySpeed: 0.85,
    // Builds, but slowly: a quarter of a builder.
    buildRate: 0.5,
    autoBuildDefault: false,
    studies: true,
    studyRate: 1,
    tends: true,
    hp: 25,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 6,
    armor: 0,
  },
  /** A worker trained at the mining workshop: mines stone and gold, no longer chops or builds. */
  miner: {
    speed: 3.0,
    radius: 0.35,
    carryCapacity: 8,
    gatherSeconds: 2.0,
    pickupSeconds: 0.6,
    gathers: ['stone', 'gold'],
    builds: false,
    haulCapacity: 0,
    carrySpeed: 0.85,
    buildRate: 0,
    autoBuildDefault: false,
    studies: false,
    studyRate: 0,
    tends: false,
    hp: 30,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 6,
    armor: 0,
  },
  /** Researched specialist: builds four times as fast as a worker and hauls more; gathers nothing. */
  builder: {
    speed: 3.2,
    radius: 0.35,
    carryCapacity: 0,
    gatherSeconds: 1,
    pickupSeconds: 1,
    gathers: [],
    builds: true,
    haulCapacity: 30,
    carrySpeed: 0.9,
    buildRate: 2,
    autoBuildDefault: true,
    studies: false,
    studyRate: 0,
    tends: false,
    hp: 30,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 6,
    armor: 0,
  },
  /**
   * A scout (user: "add scout unit"): the fastest on foot and sees furthest,
   * so it pushes back the fog of war; it doesn't gather, build or fight.
   */
  scout: {
    speed: 4.6,
    radius: 0.33,
    carryCapacity: 0,
    gatherSeconds: 1,
    pickupSeconds: 1,
    gathers: [],
    builds: false,
    haulCapacity: 0,
    carrySpeed: 1,
    buildRate: 0,
    autoBuildDefault: false,
    studies: false,
    studyRate: 0,
    tends: false,
    hp: 30,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 16,
    armor: 0,
  },
  /** Wooden club: quick, cheap, hits hard up close. */
  clubman: soldier({
    speed: 3.3,
    hp: 60,
    damage: 6,
    attackSeconds: 1.2,
    range: 0.5,
    ranged: false,
    sight: 8,
    armor: 0,
    drillsAt: 'trainingYard',
  }),
  /** Wooden spear: longer reach and a little tougher. */
  spearman: soldier({
    speed: 3.1,
    hp: 70,
    damage: 8,
    attackSeconds: 1.5,
    range: 1.3,
    ranged: false,
    sight: 8,
    armor: 1,
    drillsAt: 'trainingYard',
    bonus: { mounted: 2.5 },
  }),
  /**
   * Sling: the longest reach, a light stone, not much aim far out; lightly built and no fighter
   * hand to hand (user: "range should have less health").
   */
  slinger: soldier({
    speed: 3.3,
    hp: 26,
    damage: 7,
    attackSeconds: 1.6,
    range: 12,
    ranged: true,
    sight: 14,
    armor: 0,
    drillsAt: 'throwingRange',
    bonus: { foot: 2.0 },
  }),
  /** On horseback with a club: fast, hits hard (a clubman fitted at the ranch). */
  rider: soldier({
    speed: 5.5,
    hp: 190,
    damage: 13,
    attackSeconds: 1.3,
    range: 0.7,
    ranged: false,
    sight: 11,
    armor: 2,
    drillsAt: 'trainingYard',
    bonus: { ranged: 2.5 },
  }),
  /** On horseback with a long spear: the reach and the charge. */
  horseSpearman: soldier({
    speed: 5.2,
    hp: 230,
    damage: 14,
    attackSeconds: 1.6,
    range: 1.6,
    ranged: false,
    sight: 11,
    armor: 3,
    drillsAt: 'trainingYard',
    bonus: { mounted: 2.0, ranged: 1.6 },
  }),
  /** A wild horse: grazes, runs from nothing, is caught by wranglers. Fights nobody. */
  horse: {
    speed: 3.6,
    radius: 0.45,
    carryCapacity: 0,
    gatherSeconds: 1,
    pickupSeconds: 1,
    gathers: [],
    builds: false,
    haulCapacity: 0,
    carrySpeed: 1,
    buildRate: 0,
    autoBuildDefault: false,
    studies: false,
    studyRate: 0,
    tends: false,
    hp: 40,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 0,
    armor: 0,
  },
  /** Javelins: shorter reach, heavy hits. */
  javelineer: soldier({
    speed: 3.2,
    hp: 34,
    damage: 12,
    attackSeconds: 2.3,
    range: 9,
    ranged: true,
    sight: 12,
    armor: 0,
    drillsAt: 'throwingRange',
    bonus: { foot: 1.6, mounted: 1.8 },
  }),
  /** A slinger on horseback: harries from range and is gone before the foe closes in. */
  horseSlinger: soldier({
    speed: 5.2,
    hp: 90,
    damage: 8,
    attackSeconds: 2,
    range: 12,
    ranged: true,
    sight: 15,
    armor: 1,
    drillsAt: 'throwingRange',
    bonus: { foot: 2.0 },
  }),
  /** A javelineer on horseback: rides in, throws hard, rides off. */
  horseJavelineer: soldier({
    speed: 5.0,
    hp: 125,
    damage: 17,
    attackSeconds: 2.6,
    range: 9,
    ranged: true,
    sight: 13,
    armor: 1,
    drillsAt: 'throwingRange',
    bonus: { foot: 1.6, mounted: 1.8 },
  }),
  /** A scout on a horse: the fastest thing on the map, sees a little further still; doesn't fight. */
  mountedScout: {
    speed: 6.4,
    radius: 0.45,
    carryCapacity: 0,
    gatherSeconds: 1,
    pickupSeconds: 1,
    gathers: [],
    builds: false,
    haulCapacity: 0,
    carrySpeed: 1,
    buildRate: 0,
    autoBuildDefault: false,
    studies: false,
    studyRate: 0,
    tends: false,
    hp: 50,
    damage: 0,
    attackSeconds: 1,
    range: 0.5,
    ranged: false,
    sight: 19,
    armor: 0,
  },
};

/** A soldier's def: fights, gathers and builds nothing. */
function soldier(stats: {
  speed: number;
  hp: number;
  damage: number;
  attackSeconds: number;
  range: number;
  ranged: boolean;
  sight: number;
  armor: number;
  drillsAt: BuildingKind;
  bonus?: Readonly<Partial<Record<UnitTag, number>>>;
}): UnitDef {
  return {
    radius: 0.35,
    carryCapacity: 0,
    gatherSeconds: 1,
    pickupSeconds: 1,
    gathers: [],
    builds: false,
    haulCapacity: 0,
    carrySpeed: 1,
    buildRate: 0,
    autoBuildDefault: false,
    studies: false,
    studyRate: 0,
    tends: false,
    ...stats,
  };
}

/** A unit a building produces: paid when ordered, appears at the door after `seconds`. */
export interface TrainOption {
  unit: UnitKind;
  cost: Cost;
  seconds: number;
  /** Research needed before it can be ordered. */
  unlock?: Unlock;
}

/**
 * Carrying gear: `carry` multiplies what a unit carries, `carrySpeed` its
 * pace under a load. A sledge nearly doubles a load by hand; a pack horse
 * triples it and walks loaded at full pace (docs/plans/M2-wood-age.md).
 */
export const GEAR_DEFS: Record<Gear, { carry: number; carrySpeed: number }> = {
  none: { carry: 1, carrySpeed: 1 },
  sledge: { carry: 1.75, carrySpeed: 0.95 },
  horse: { carry: 3, carrySpeed: 1 / 0.85 },
};

/**
 * Sledges get better with research (user: "the sledge should have
 * evolution with research"): I the first sledge, II a box sledge (Box
 * Sledges), III a wheeled handcart (Wheeled Carts). Every sledge in use is
 * refitted as the research lands. Index = tier - 1; tier I is GEAR_DEFS.sledge.
 */
export const SLEDGE_TIERS: readonly { carry: number; carrySpeed: number }[] = [
  GEAR_DEFS.sledge,
  { carry: 2.1, carrySpeed: 0.97 },
  { carry: 2.5, carrySpeed: 1 },
];

/** Gear a building fits units with: they walk in, pay, and come out with it, back to their job. */
export interface FitOption {
  gear: Gear;
  units: readonly UnitKind[];
  cost: Cost;
  /** Horses it takes from the building (a pack horse). */
  horses?: number;
  seconds: number;
  unlock?: Unlock;
}

/** A unit a building retrains: it walks in as `from` and comes out as `to` after `seconds`. */
export interface RetrainOption {
  from: UnitKind;
  to: UnitKind;
  cost: Cost;
  /** Horses it takes from the building (mounted soldiers). */
  horses?: number;
  seconds: number;
  /** Research needed before it can be ordered. */
  unlock?: Unlock;
}

/** Most units one building can have ordered at once. */
export const MAX_TRAIN_QUEUE = 10;

/**
 * Where each kind of unit lives (sim/housing.ts): its maximum is the room
 * at that kind of building (BuildingDef.population plus its levels'). The
 * wild horse lives nowhere.
 */
export const HOUSED_BY: Record<UnitKind, BuildingKind | null> = {
  worker: 'townHall',
  miner: 'miningWorkshop',
  builder: 'builderYard',
  scout: 'townHall',
  clubman: 'trainingYard',
  spearman: 'trainingYard',
  slinger: 'throwingRange',
  javelineer: 'throwingRange',
  rider: 'ranch',
  horseSpearman: 'ranch',
  horseSlinger: 'ranch',
  horseJavelineer: 'ranch',
  mountedScout: 'ranch',
  horse: null,
};

/** Room each level adds at the buildings that house specialists (levels II–V). */
function roomLevels(levels: LevelDef[], room: readonly number[]): LevelDef[] {
  return levels.map((l, i) => ({ ...l, population: room[i] ?? 0 }));
}

export interface BuildingDef {
  /** Overall size (m): selection ring, keeping scenery and resources clear. */
  radius: number;
  /** At most this many per town hall level (sites count; sim/buildLimits.ts). */
  perHallLevel?: number;
  /** Added to the cost once for each one of this kind the town already has (sites count). */
  costEach?: Cost;
  /** Solid ground area units walk around; matches the chosen model's walls and props. */
  footprint: Footprint;
  /** Resources workers can deposit here. */
  dropOff: readonly ResourceType[];
  /** How much of each resource this building adds to the owner's storage cap. */
  storage: Partial<Record<ResourceType, number>>;
  /**
   * Room for the units it houses (HOUSED_BY: workers at the town hall,
   * miners at the workshop…); every building of the kind adds its room.
   */
  population: number;
  /** Offered in the build menu. */
  buildable: boolean;
  cost: Cost;
  /** Construction time with one builder (more builders work faster). */
  buildSeconds: number;
  trains: readonly TrainOption[];
  retrains: readonly RetrainOption[];
  /** Gear it fits units with (sledges at the town hall). */
  fits?: readonly FitOption[];
  /** Research topic that must be done before it can be built (see sim/tech.ts). */
  unlock?: Unlock;
  /** Research happens here (the town hall, the scriptorium). */
  researches: boolean;
  /** Topics it can research at once (each needs its own scholar); levels can add more. */
  researchSlots?: number;
  /** Line structures (roads): placed as a line, priced per meter, turn into ground when done. */
  line?: LineDef;
  /** Upgrades: `levels[0]` takes it from level 1 to 2, and so on. */
  levels?: readonly LevelDef[];
  /** Tends the forest around it (the Forester's Lodge; see systems/forest.ts). */
  forestry?: ForestryDef;
  /** Health at level I when finished (BUILDING_COMBAT: levels add more; a site has a share). */
  hp: number;
}

/** A Forester's Lodge: what its forester does (see systems/forestry.ts). */
export interface ForestryDef {
  /** Works within this distance of the building (m). */
  radius: number;
  /** Plants saplings while fewer than this many trees stand in range (at level I). */
  maxTrees: number;
  /** Each level above I keeps this many more trees in range. */
  perLevelTrees: number;
  /** Seconds to plant one sapling, and to water one young tree. */
  plantSeconds: number;
  waterSeconds: number;
  /** A watered tree grows FOREST.wateredGrowth times faster for this long (s). */
  boostSeconds: number;
  /** With nothing to do, the forester rests by the lodge this long (s) before looking again. */
  restSeconds: number;
}

/** One building upgrade: paid when ordered, done after `seconds`. */
export interface LevelDef {
  cost: Cost;
  seconds: number;
  /** Extra villagers housed from this level on. */
  population: number;
  /** Extra storage from this level on (for the resources the building takes). */
  storage?: Partial<Record<ResourceType, number>>;
  /** Research needed before this upgrade can be ordered. */
  unlock?: Unlock;
  /** More topics researched at once from this level on. */
  researchSlots?: number;
}

export interface LineDef {
  surface: Surface;
  /** Meters across. */
  width: number;
  costPerMeter: Cost;
  /** One builder's time per meter. */
  secondsPerMeter: number;
  /** A wall-like line (fence): blocks movement once finished. */
  blocks?: boolean;
  /**
   * Trenches: a band this wide (m) either side of the dug width is its wall,
   * climbed at `cost` (× research); open ends slope up over `ramp` m, so
   * units walk in and out there. See sim/trenches.ts.
   */
  wall?: { band: number; cost: number; ramp: number };
}

/** What a nav cell can be covered with (index = code stored in the ground layer). */
export const SURFACES = [
  'none',
  'worn',
  'dirtRoad',
  'woodRoad',
  'stoneRoad',
  'trench',
  'fence',
  'palisade',
  'wallWalk',
  'stoneFootWall',
  'stoneWall',
] as const;
export type Surface = (typeof SURFACES)[number];

/** Roads from plain to best: laying a better one over a worse one is an upgrade. */
export const ROAD_TIERS: readonly Surface[] = ['dirtRoad', 'woodRoad', 'stoneRoad'];

/**
 * Walls from plain to best (user: "levels for the fence to a wall, wood
 * options before stone"): stake fence, palisade, palisade with a wall-walk,
 * palisade on a stone footing, stone wall. Laying a better one over a
 * lesser one is an upgrade (half price over the stretch already walled).
 */
export const WALL_TIERS: readonly Surface[] = ['fence', 'palisade', 'wallWalk', 'stoneFootWall', 'stoneWall'];

/**
 * Upgrading a road (laying a better one over it): the stretch that is
 * already road costs and takes this share less.
 */
export const ROAD_UPGRADE_DISCOUNT = 0.5;

/** Movement cost multiplier per surface: below 1 is faster (0.6 = 1.67× speed). */
export const SURFACE_DEFS: Record<Surface, { name: string; cost: number }> = {
  none: { name: 'Grass', cost: 1 },
  worn: { name: 'Worn path', cost: 0.9 },
  dirtRoad: { name: 'Dirt road', cost: 0.8 },
  woodRoad: { name: 'Plank road', cost: 0.7 },
  stoneRoad: { name: 'Stone road', cost: 0.6 },
  /**
   * A trench's floor: walked nearly normally (a sunken corridor). Its walls,
   * just outside, are slow to climb (LineDef.wall): crossing takes ~2 s.
   */
  trench: { name: 'Trench', cost: 1.3 },
  /** Wall cells are blocked (see LineDef.blocks); the cost never applies. */
  fence: { name: 'Fence', cost: 1 },
  palisade: { name: 'Palisade', cost: 1 },
  wallWalk: { name: 'Palisade with wall-walk', cost: 1 },
  stoneFootWall: { name: 'Stone-footed palisade', cost: 1 },
  stoneWall: { name: 'Stone wall', cost: 1 },
};

/**
 * The living forest (see systems/forest.ts): mature trees seed saplings
 * nearby on free ground; saplings grow into young and then mature trees,
 * each stage holding more wood.
 */
export const FOREST = {
  /** Wood a tree holds at each stage (mature = RESOURCE_NODE_DEFS.tree.amount). */
  yield: { sapling: 10, young: 25, mature: 40 },
  /**
   * Chopping (s, by one worker at base speed; faster axes cut it) before a
   * tree falls. A standing tree gives no wood: felling is the hard work,
   * and once down its wood is picked up from where it lies, as quickly as
   * from a pile (UnitDef.pickupSeconds).
   */
  fellSeconds: { sapling: 5, young: 12, mature: 25 },
  /** Seconds to grow from sapling to young, and from young to mature. */
  growSeconds: { sapling: 90, young: 150 },
  /** How often mature trees may drop a seed (s), and the chance each time. */
  seedPeriodSeconds: 5,
  seedChance: 0.012,
  /** Seeds land this far from the parent (m). */
  seedDistance: [1.5, 4] as const,
  /** No new tree closer than this to another tree (m). */
  minSpacing: 1.8,
  /** No new tree where this many trees already stand within `crowdRadius`. */
  crowdRadius: 4,
  maxCrowd: 5,
  /** A watered tree (a forester's work) grows this many times faster. */
  wateredGrowth: 2,
} as const;

/**
 * Forest rules (per player, set in the Rules tab): woodcutters moving on by
 * themselves leave the last `keep` mature trees of a forest standing (and
 * young trees too); a forest cut down to them rests until `resumeAt` mature
 * trees stand again. A direct order still fells any tree.
 */
export const FOREST_RULES = {
  default: { keep: 3, resumeAt: 8 },
  keep: { min: 0, max: 15 },
  resumeAt: { max: 40 },
} as const;

/**
 * Paths worn by feet and the trodden ground around buildings (see
 * systems/groundWear.ts). Wear is a per-cell counter.
 */
export const GROUND_WEAR = {
  /** Added to a cell each tick a unit walks on it. */
  perStep: 2,
  /** How often wear fades and paths form or grow back (s). */
  periodSeconds: 2,
  /** Every `fadeSeconds` a cell loses ceil(wear / fade): slow, so a path lasts minutes after use stops. */
  fade: 40,
  fadeSeconds: 12,
  /** Grass turns into a worn path at this much wear… */
  wornAt: 40,
  /** …and grows back below this. */
  grassAt: 15,
  /** Wear stops growing here: a busy path is packed earth, and takes a while to grow back. */
  max: 900,
  /** Busy paths widen: cells past this much wear pass `spreadAdd` to their neighbors each period. */
  spreadAt: 160,
  spreadAdd: 1,
  /**
   * Around finished buildings, added per period within `near` / `far` meters
   * of the walls. The far edge creeps out from `far` to `maxFar` over
   * `growSeconds` after the building is finished: the town looks lived-in
   * more and more.
   */
  town: { near: 1.5, far: 2.5, maxFar: 6, growSeconds: 600, nearAdd: 3, farAdd: 2 },
  /**
   * Lanes: every finished building wears a light lane toward its nearest
   * `neighbors` buildings within `reach` m, up to `cap` wear (feet make it
   * a real path).
   */
  lanes: { reach: 20, neighbors: 2, add: 1, cap: 70, width: 1.2 },
} as const;

/** The cheapest a cell can cost (keeps the A* heuristic admissible with roads). */
export const MIN_SURFACE_COST = Math.min(...Object.values(SURFACE_DEFS).map((s) => s.cost));

/**
 * Five levels, wood first (docs/plans/M2-wood-age.md): II and III are
 * better timber (wood only, a little stone at III), IV puts it on a stone
 * footing, V builds it in stone. Each level needs its Builder's Yard
 * research (Joinery, Carpentry, Masonry, Stonecraft). `base` is the
 * building's own wood cost; `extra` adds what each level brings.
 */
function woodFirstLevels(
  base: number,
  extra: readonly Partial<LevelDef>[] = [],
  seconds: readonly number[] = [75, 135, 240, 360],
): LevelDef[] {
  const costs: Cost[] = [
    { wood: Math.round(base * 1.5) },
    { wood: Math.round(base * 2.5), stone: Math.round(base * 0.15) },
    { wood: Math.round(base * 2), stone: Math.round(base * 1.5) },
    { wood: base, stone: base * 3, gold: Math.round(base * 0.5) },
  ];
  const unlocks: Unlock[] = ['levelII', 'levelIII', 'levelIV', 'levelV'];
  return costs.map((cost, i) => ({
    cost,
    seconds: seconds[i] ?? 360,
    population: 0,
    unlock: unlocks[i] ?? 'levelV',
    ...extra[i],
  }));
}

/** Research buildings study one topic at a time, two from level III, three at V. */
const RESEARCH_LEVELS: readonly Partial<LevelDef>[] = [{}, { researchSlots: 1 }, {}, { researchSlots: 1 }];

export const BUILDING_DEFS: Record<BuildingKind, BuildingDef> = {
  townHall: {
    radius: 3.2,
    // Log Longhall · Carved: walls on a stone footing, the porch at the
    // front (+z) and the crate by its right corner. The woodpile on -x is
    // left out: it's low logs that only appear as wood is stored.
    footprint: [
      { shape: 'rect', minX: -2.65, maxX: 2.65, minZ: -3.45, maxZ: 3.45 },
      // The porch, and its front (steps and lantern posts as the hall levels up).
      { shape: 'rect', minX: -1.45, maxX: 1.45, minZ: 3.45, maxZ: 4.7 },
      { shape: 'rect', minX: 1.75, maxX: 2.7, minZ: 3.45, maxZ: 3.95 },
      // The base's standard by the west front corner (Rising Manor).
      { shape: 'rect', minX: -2.5, maxX: -1.9, minZ: 3.6, maxZ: 4.2 },
      // Growing room on the east side (where the camera starts): a plot at
      // level I, a wing at II and a tower behind it at III
      // (render/catalog/townHallLevels.ts).
      { shape: 'rect', minX: 2.65, maxX: 4.6, minZ: -4.4, maxZ: 1.5 },
    ],
    // No storage of its own (user, 2026-12-25: "no storage in the town hall"): a new game starts
    // with a Wood Store beside it, and every good goes to the stores.
    dropOff: [],
    storage: {},
    population: 8,
    hp: 1600,
    buildable: false,
    // A founded town (a new game) starts with the hall as a site: one worker brings it 60 wood
    // straight from the trees and builds it (user, 2026-12-26). A settled start places it built.
    cost: { wood: 60 },
    buildSeconds: 40,
    // Workers cost wood: the Wood Age runs on timber (gold and stone come later).
    trains: [
      { unit: 'worker', cost: { wood: 40 }, seconds: 20 },
      { unit: 'scout', cost: { wood: 50 }, seconds: 20, unlock: 'scouts' },
    ],
    retrains: [],
    // Sledges: the worker walks in, and drags one out (carries 14 instead of 8).
    fits: [
      { gear: 'sledge', units: ['worker', 'miner'], cost: { wood: 30 }, seconds: 15, unlock: 'sledges' },
    ],
    researches: true,
    researchSlots: 1,
    // Each level opens more research (TechDef.hallLevel) and houses more
    // villagers. Wood at II; a little stone at III; stone from IV.
    levels: [
      { cost: { wood: 400 }, seconds: 180, population: 4, unlock: 'levelII' },
      { cost: { wood: 1100, stone: 100 }, seconds: 360, population: 4, unlock: 'levelIII', researchSlots: 1 },
      { cost: { wood: 800, stone: 1000 }, seconds: 600, population: 6, unlock: 'levelIV' },
      {
        cost: { wood: 400, stone: 1000, gold: 200 },
        seconds: 480,
        population: 6,
        unlock: 'levelV',
        researchSlots: 1,
      },
    ],
  },
  /** Quarrying: trains workers into miners, researches mining. */
  miningWorkshop: {
    radius: 4.2,
    // Every workshop option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.3, maxX: 3.3, minZ: -2.7, maxZ: 2.7 }],
    // Trains miners; their stone and gold go to the stone and gold stores.
    dropOff: [],
    storage: {},
    population: 4,
    hp: 600,
    buildable: true,
    cost: { wood: 200 },
    buildSeconds: 100,
    trains: [],
    retrains: [{ from: 'worker', to: 'miner', cost: { wood: 30 }, seconds: 20 }],
    researches: true,
    researchSlots: 1,
    unlock: 'miningWorkshop',
    levels: roomLevels(woodFirstLevels(200, RESEARCH_LEVELS), [2, 2, 2, 2]),
  },
  /**
   * Storage. Placed as a Wood, Stone or Gold Store (the player's choice sets
   * `Building.accepts`, and its look); it keeps that one resource (user: "by
   * default you build a storage for a specific resource"). The General
   * Store (warehouse) keeps any.
   */
  storehouse: {
    radius: 2.8,
    // Every storehouse option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -2.2, maxX: 2.2, minZ: -1.85, maxZ: 1.85 }],
    dropOff: ['wood', 'stone', 'gold'],
    storage: { wood: 300, stone: 300, gold: 300 },
    population: 0,
    hp: 450,
    buildable: true,
    cost: { wood: 60 },
    buildSeconds: 45,
    trains: [],
    retrains: [],
    researches: false,
    // Each level adds room for what it keeps.
    levels: woodFirstLevels(
      60,
      [150, 200, 300, 400].map((n) => ({ storage: { wood: n, stone: n, gold: n } })),
      [60, 110, 200, 300],
    ),
  },
  /**
   * A general store (user: "later you will be able to build a special
   * storage that can hold any type"): researched at the Builder's Yard
   * (General Stores); room for every resource at once, a little less of each
   * than a store keeping one.
   */
  warehouse: {
    radius: 4.6,
    // Every General Storage option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.8, maxX: 3.8, minZ: -3.0, maxZ: 3.0 }],
    dropOff: ['wood', 'stone', 'gold'],
    storage: { wood: 200, stone: 200, gold: 200 },
    population: 0,
    hp: 650,
    buildable: true,
    cost: { wood: 220, stone: 40 },
    buildSeconds: 90,
    trains: [],
    retrains: [],
    researches: false,
    unlock: 'warehouse',
    levels: woodFirstLevels(
      220,
      [100, 150, 200, 300].map((n) => ({ storage: { wood: n, stone: n, gold: n } })),
      [80, 140, 240, 340],
    ),
  },
  /**
   * Tends the woods (no research: user, "the wood research building and the building
   * that helps wood grow shouldn't be the same"): a worker sent here plants and waters
   * trees. Each level lets it keep `perLevelTrees` more trees standing in range.
   */
  forester: {
    radius: 3.8,
    // Every forester option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -2.95, maxX: 2.95, minZ: -2.45, maxZ: 2.45 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 450,
    buildable: true,
    cost: { wood: 60 },
    buildSeconds: 45,
    trains: [],
    retrains: [],
    researches: false,
    levels: woodFirstLevels(60),
    forestry: {
      radius: 9,
      maxTrees: 16,
      perLevelTrees: 4,
      plantSeconds: 4,
      waterSeconds: 3,
      boostSeconds: 90,
      restSeconds: 6,
    },
  },
  /** The woodcraft hall: researches woodcutting (axes, felling saws, sawpits). */
  woodcutters: {
    radius: 4.5,
    // Every Woodcutters' Hall option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.5, maxX: 3.5, minZ: -2.9, maxZ: 2.9 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 450,
    buildable: true,
    cost: { wood: 80 },
    buildSeconds: 55,
    trains: [],
    retrains: [],
    researches: true,
    researchSlots: 1,
    levels: woodFirstLevels(80, RESEARCH_LEVELS),
  },
  /** Melee militia: trains clubmen and spearmen; researches melee; soldiers drill here. */
  trainingYard: {
    radius: 6.0,
    // Every Training Yard option fits inside this (gate facing +z).
    footprint: [{ shape: 'rect', minX: -5.0, maxX: 5.0, minZ: -4.0, maxZ: 4.0 }],
    dropOff: [],
    storage: {},
    population: 6,
    hp: 600,
    buildable: true,
    cost: { wood: 140 },
    buildSeconds: 80,
    trains: [
      { unit: 'clubman', cost: { wood: 30 }, seconds: 18 },
      { unit: 'spearman', cost: { wood: 40 }, seconds: 22, unlock: 'spears' },
    ],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'trainingYard',
    levels: roomLevels(woodFirstLevels(140, RESEARCH_LEVELS), [2, 2, 3, 3]),
  },
  /** Ranged militia: militia walk in and come out slingers or javelineers; researches ranged. */
  throwingRange: {
    radius: 6.3,
    // Every Throwing Range option fits inside this (open side facing +z).
    footprint: [{ shape: 'rect', minX: -5.4, maxX: 5.4, minZ: -3.4, maxZ: 3.4 }],
    dropOff: [],
    storage: {},
    population: 4,
    hp: 550,
    buildable: true,
    cost: { wood: 140 },
    buildSeconds: 80,
    trains: [],
    retrains: [
      { from: 'clubman', to: 'slinger', cost: { wood: 5 }, seconds: 15 },
      { from: 'spearman', to: 'javelineer', cost: { wood: 10 }, seconds: 20, unlock: 'javelins' },
    ],
    researches: true,
    researchSlots: 1,
    unlock: 'throwingRange',
    levels: roomLevels(woodFirstLevels(140, RESEARCH_LEVELS), [2, 2, 2, 2]),
  },
  /**
   * The War Tent (user, 2026-12-27): where tactics are learned, the alarm bell and war horn first
   * (opened by Warcraft at the hall). Every War Tent option fits inside this (open side facing +z).
   */
  warTent: {
    // Lab notes (2026-12-27): "make it bigger", then "too cramped, space things out": 9 × 7.4 m.
    radius: 5.6,
    footprint: [{ shape: 'rect', minX: -4.5, maxX: 4.5, minZ: -3.7, maxZ: 3.7 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 450,
    buildable: true,
    cost: { wood: 90 },
    buildSeconds: 45,
    trains: [],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'warTent',
    // Lab note: "needs evolutions"; a camp that grows to a command hall, a second topic at III and V.
    levels: woodFirstLevels(90, RESEARCH_LEVELS),
  },
  /**
   * The Quarry (user, 2026-12-28 answers): a yard at a Mountain Rock's foot, one per rock, needed
   * before anyone mines it. Miners leave the stone in its yard, where it stays (no limit) until
   * workers or carts take it to town (QUARRY, sim/quarry.ts). Only the yard's back (crane, winch,
   * shed) is solid; the front, where the stone is stacked, is walked into.
   */
  quarry: {
    radius: 4.4,
    footprint: [{ shape: 'rect', minX: -3.8, maxX: 3.8, minZ: -2.4, maxZ: -0.9 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 500,
    buildable: true,
    cost: { wood: 150 },
    buildSeconds: 70,
    trains: [],
    retrains: [],
    researches: false,
    unlock: 'miningWorkshop',
  },
  /** The building hall: researches levels, fences and roads; trains builders. */
  builderYard: {
    radius: 4.4,
    // Every Builder's Yard option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.4, maxX: 3.4, minZ: -2.8, maxZ: 2.8 }],
    dropOff: [],
    storage: {},
    population: 2,
    hp: 550,
    buildable: true,
    cost: { wood: 100 },
    buildSeconds: 60,
    trains: [{ unit: 'builder', cost: { wood: 60 }, seconds: 30, unlock: 'builder' }],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'builderYard',
    levels: roomLevels(woodFirstLevels(100, RESEARCH_LEVELS), [1, 1, 1, 1]),
  },
  /**
   * The Workers' Guild (user: research "for workers"): learners here study
   * the workers' crafts: walking, carrying, sledges and carts, toughness.
   */
  guildHall: {
    radius: 4.2,
    // Every Workers' Guild option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.4, maxX: 3.4, minZ: -2.8, maxZ: 2.8 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 500,
    buildable: true,
    cost: { wood: 90 },
    buildSeconds: 60,
    trains: [],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'guildHall',
    levels: woodFirstLevels(90, RESEARCH_LEVELS),
  },
  /** Where the town's defenses are studied (walls, gates, trenches, towers). */
  wallwright: {
    radius: 4.6,
    // Every Wallwright's Yard option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.6, maxX: 3.6, minZ: -3.0, maxZ: 3.0 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 550,
    buildable: true,
    cost: { wood: 100 },
    buildSeconds: 70,
    trains: [],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'wallwright',
    levels: woodFirstLevels(100, RESEARCH_LEVELS),
  },
  /**
   * A house of learning: learners here study the learning field. One topic
   * at a time at first, more with its levels.
   */
  scriptorium: {
    radius: 4.9,
    // Every scriptorium option fits inside this (door facing +z).
    footprint: [{ shape: 'rect', minX: -3.8, maxX: 3.8, minZ: -3.2, maxZ: 3.2 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 600,
    buildable: true,
    cost: { wood: 180 },
    buildSeconds: 110,
    trains: [],
    retrains: [],
    researches: true,
    researchSlots: 1,
    unlock: 'scriptorium',
    levels: woodFirstLevels(180, [{ researchSlots: 1 }, {}, { researchSlots: 1 }, {}]),
  },
  roadDirt: lineBuilding(
    { surface: 'dirtRoad', width: 1.6, costPerMeter: {}, secondsPerMeter: 0.6 },
    'dirtRoads',
  ),
  roadWood: lineBuilding(
    { surface: 'woodRoad', width: 1.6, costPerMeter: { wood: 2 }, secondsPerMeter: 1.0 },
    'plankRoads',
  ),
  roadStone: lineBuilding(
    { surface: 'stoneRoad', width: 1.6, costPerMeter: { stone: 3 }, secondsPerMeter: 1.5 },
    'pavedRoads',
  ),
  trench: lineBuilding(
    {
      surface: 'trench',
      width: 1.2,
      costPerMeter: {},
      secondsPerMeter: 2,
      wall: { band: 0.75, cost: 7, ramp: 1.6 },
    },
    'trenches',
  ),
  fence: lineBuilding(
    { surface: 'fence', width: 0.3, costPerMeter: { wood: 1 }, secondsPerMeter: 0.8, blocks: true },
    'fences',
  ),
  // The wall tiers: each costs and takes more per meter; wood until the stone footing.
  palisade: lineBuilding(
    { surface: 'palisade', width: 0.45, costPerMeter: { wood: 3 }, secondsPerMeter: 1.2, blocks: true },
    'palisades',
  ),
  wallWalk: lineBuilding(
    { surface: 'wallWalk', width: 0.6, costPerMeter: { wood: 5 }, secondsPerMeter: 1.8, blocks: true },
    'wallWalks',
  ),
  stoneFootWall: lineBuilding(
    {
      surface: 'stoneFootWall',
      width: 0.7,
      costPerMeter: { wood: 3, stone: 3 },
      secondsPerMeter: 2.4,
      blocks: true,
    },
    'levelIV',
  ),
  stoneWall: lineBuilding(
    { surface: 'stoneWall', width: 0.8, costPerMeter: { stone: 6 }, secondsPerMeter: 3.2, blocks: true },
    'levelV',
  ),
  /** A gate in a wall: placed over a wall, it opens those cells to walking. */
  gate: {
    radius: 1.6,
    // Across a wall running along x (doors face +z): placed over the wall line.
    footprint: [{ shape: 'rect', minX: -1.3, maxX: 1.3, minZ: -0.45, maxZ: 0.45 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 700,
    buildable: true,
    cost: { wood: 60 },
    buildSeconds: 40,
    trains: [],
    retrains: [],
    researches: false,
    unlock: 'gates',
    levels: woodFirstLevels(60),
  },
  /** A horse ranch: a worker sent there wrangles wild horses; two or more breed foals. */
  ranch: {
    radius: 7.0,
    // Every ranch option fits inside this (gate facing +z): a stable and a paddock.
    footprint: [{ shape: 'rect', minX: -5.6, maxX: 5.6, minZ: -4.6, maxZ: 4.6 }],
    dropOff: [],
    storage: {},
    population: 2,
    hp: 550,
    buildable: true,
    cost: { wood: 150 },
    buildSeconds: 80,
    trains: [],
    // On horseback (user: "all of them as needed on horse"): any soldier or a scout walks in and rides out.
    retrains: [
      { from: 'clubman', to: 'rider', cost: { wood: 40 }, horses: 1, seconds: 25 },
      { from: 'spearman', to: 'horseSpearman', cost: { wood: 60 }, horses: 1, seconds: 30, unlock: 'riding' },
      { from: 'slinger', to: 'horseSlinger', cost: { wood: 50 }, horses: 1, seconds: 25, unlock: 'riding' },
      {
        from: 'javelineer',
        to: 'horseJavelineer',
        cost: { wood: 60 },
        horses: 1,
        seconds: 30,
        unlock: 'riding',
      },
      { from: 'scout', to: 'mountedScout', cost: { wood: 30 }, horses: 1, seconds: 15 },
    ],
    // Pack horses: workers, miners and builders carry (and haul) three times a load by hand.
    fits: [
      {
        gear: 'horse',
        units: ['worker', 'miner', 'builder'],
        cost: { wood: 40 },
        horses: 1,
        seconds: 20,
        unlock: 'packHorses',
      },
    ],
    researches: true,
    researchSlots: 1,
    unlock: 'ranch',
    levels: roomLevels(woodFirstLevels(150, RESEARCH_LEVELS), [2, 2, 2, 2]),
  },
  /** A watchtower: throwers posted inside (up to its garrison) shoot from its height. */
  watchtower: {
    radius: 2.1,
    footprint: [{ shape: 'rect', minX: -1.6, maxX: 1.6, minZ: -1.6, maxZ: 1.6 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 500,
    buildable: true,
    cost: { wood: 90 },
    buildSeconds: 50,
    trains: [],
    retrains: [],
    researches: false,
    unlock: 'watchtowers',
    // Each level: taller (more reach from the top) and room for one more thrower.
    levels: woodFirstLevels(90),
  },
  // A Safe House (user, 2026-12-26: "a place for the people to run when there is an attack, with a
  // lot of health so it guards the people"): the bell sends villagers to the nearest one with room
  // (or the hall); stout as the hall itself, though small.
  safeHouse: {
    radius: 2.3,
    footprint: [{ shape: 'rect', minX: -1.9, maxX: 1.9, minZ: -1.7, maxZ: 1.7 }],
    dropOff: [],
    storage: {},
    population: 0,
    hp: 1400,
    buildable: true,
    // User, 2026-12-28: "the first one could be made from only wood… later ones may cost gold":
    // wood to build, stone for the first upgrade, gold for the second.
    cost: { wood: 220 },
    buildSeconds: 60,
    trains: [],
    retrains: [],
    researches: false,
    // Two upgrades: more room each time (SAFE_HOUSE.roomByLevel).
    levels: [
      { cost: { wood: 160, stone: 80 }, seconds: 75, population: 0, unlock: 'levelII' },
      { cost: { wood: 140, stone: 120, gold: 40 }, seconds: 135, population: 0, unlock: 'levelIII' },
    ],
    // User, 2026-12-27: "one Safe House per hall level in a town".
    perHallLevel: 1,
    // User, 2026-12-28: later ones cost gold, "based on the gold we have, prices of other buildings
    // and research". Gold comes slowly from deposits; a topic costs about 40–100 gold and the hall's
    // level V 200. So each Safe House after the first adds 30 gold more: the 2nd 30, the 3rd 60, the
    // 4th 90, the 5th 120 (as dear as a topic).
    costEach: { gold: 30 },
  },
};

/** How many villagers a Safe House and the town hall shelter (user, 2026-12-27). */
export const SAFE_HOUSE = {
  room: 6,
  /**
   * Room at each level (user, 2026-12-27: "you can upgrade the safe houses"; lab note: "add some
   * evolutions to it"): I timber, II on a stone footing, III all stone. Health grows with each
   * level as every building's does.
   */
  roomByLevel: [6, 8, 10],
  /**
   * The town hall shelters this many; anyone who finds no room stays out. Worked out (user,
   * 2026-12-27: about all the non-fighters once everything is built, "but it won't be cheap"):
   * at hall level L a town houses at most about 14, 21, 28, 37, 46 workers, miners and builders
   * (hall, Mining Workshop, Builder's Yard at level L); the hall's 6 plus L Safe Houses at 10 is
   * 16, 26, 36, 46, 56; at level I only 12, 18, 24, 30, 36 (so the upgrades are needed).
   */
  hallRoom: 6,
} as const;

/** How many a Safe House at `level` shelters. */
export function safeHouseRoom(level: number): number {
  const rooms = SAFE_HOUSE.roomByLevel;
  return rooms[Math.min(Math.max(level, 1), rooms.length) - 1] ?? SAFE_HOUSE.room;
}

/**
 * Horses (systems/horses.ts). Wild herds graze round their pastures
 * (STARTER_MAP.pastures) and grow back one horse every `herdRegrowSeconds`
 * up to their size. A wrangler takes `catchSeconds` to catch one. A ranch
 * holds `ranchRoom` horses by level (foals count); with two or more it
 * makes a foal every `breedSeconds`, grown after `foalSeconds`.
 */
export const HORSES = {
  herdRegrowSeconds: 240,
  catchSeconds: 30,
  wanderRadius: 9,
  grazeSeconds: [4, 12] as const,
  ranchRoom: [6, 10, 16, 20, 24],
  breedSeconds: 120,
  foalSeconds: 90,
  /** A wrangler with nothing to do rests by the ranch this long before looking again (s). */
  restSeconds: 6,
} as const;

/**
 * The alarm bell (user: villagers running inside when raiders come, "make
 * this a rule configured as needed"): with the rule on, enemy fighters
 * within `radius[mode]` m of any of the player's buildings ring it; the
 * workers, miners and builders out of doors drop what they're doing and
 * run into the nearest town hall. Once no enemy has been within that (plus
 * `clearMargin`) for `clearSeconds`, the all-clear sends them back to the
 * jobs they left.
 */
export const ALARM = {
  radius: { near: 18, far: 36 },
  clearMargin: 8,
  clearSeconds: 6,
  /** The call to arms sends soldiers until their strength is this many times the threat's. */
  response: 1.5,
} as const;

/**
 * The scout's hawk (user: "an upgrade with hawk where you can activate for
 * even bigger range ... the hawk will fly around the scout but the scout
 * would need to stay in place"): after Falconry, a scout can release its
 * hawk. While it circles (`seconds`) the scout stands still and sees out to
 * `sight` m; moving it calls the hawk back. Then `recharge` s of rest.
 */
export const HAWK = { seconds: 30, recharge: 45, sight: 40 } as const;

/**
 * Moving a building (user: "add option for moving buildings"): it is packed
 * up and becomes a site at the new spot that needs only this share of its
 * cost and of its build work; builders finish it like any site. It keeps
 * its level, stock and horses.
 */
export const MOVE_BUILDING = {
  share: 0.25,
  /** Kinds that stay where they are: the hall (people live inside), gates (they sit in a wall), towers (garrisons). */
  fixed: ['townHall', 'gate', 'watchtower'] as const,
} as const;

/**
 * Watchtowers: how high the throwers stand (m above the ground) at each
 * level (index 0 = level I), and how many it holds. Height adds reach as
 * throwing downhill does (COMBAT.downhillPerMeter).
 */
export const WATCHTOWER = {
  height: [3, 3.6, 4.2, 4.8, 5.5],
  // The crew per level (user, 2026-12-25: "starting at 1 for I–II, then 2 at III–IV, and 3 at V").
  garrison: [1, 1, 2, 2, 3],
  /**
   * A manned tower's watch sees enemy fighters this far (m): it lights its signal fire and rings
   * the town's alarm bell (user: "watchtowers fire up when they see the enemy").
   */
  sight: 22,
  /** Throwers on a tower reach this much further on top of the height they throw from. */
  reachBonus: 0.2,
} as const;

/**
 * Buildings under attack (systems/combat.ts). A building's health is its
 * def's `hp`, plus `levelHp` of it for every level above I; a site has
 * `siteHealth` of the share built (at least `siteShare`), and when pulled down leaves just
 * what was delivered to it. Stone levels shrug off
 * blows: `armor` is taken off every hit at each level (IV and V). Thrown
 * stones and javelins do `rangedShare` of their damage to buildings. A
 * builder repairs `repairPerBuildRate` health a second at build rate 1.
 */
export const BUILDING_COMBAT = {
  levelHp: 0.4,
  siteShare: 0.05,
  /** A site's health: this share of the built part's (scaffolding is easy to pull down). */
  siteHealth: 0.5,
  armor: [0, 0, 1, 3, 5],
  rangedShare: 0.35,
  repairPerBuildRate: 6,
  /**
   * A building destroyed in battle breaks into rubble: this share of what it
   * cost (plus everything it held) lies on the ground round the ruin as
   * piles anyone can carry off (user: "enemies breaking buildings will break
   * them into demolished ingredients on the ground to be picked up").
   */
  salvageShare: 0.4,
  /** Largest pile the rubble is split into (so it lies spread over the ruin). */
  rubblePile: 30,
  /** Rubble lies this long (s) before it starts to rot (longer than a dropped load). */
  rubbleLingerSeconds: 480,
  /** A destroyed building's ruin stands this long unless built over (s). */
  ruinSeconds: 900,
} as const;

/**
 * Walls under attack: each tier's health per breach (a stretch of wall is
 * knocked through `breachWidth` m wide when its health runs out). Gates
 * close while enemies are within `gateAlarm` m and open `gateCalm` s after
 * the last one has gone.
 */
export const WALLS = {
  hp: [120, 260, 420, 650, 1000],
  armor: [0, 1, 2, 3, 5],
  breachWidth: 2.4,
  gateAlarm: 14,
  gateCalm: 4,
  /**
   * Wall-walk guards: the lowest wall tier with a walk (3: wall-walk), how high its walk is (m:
   * throwers reach further from it), how far apart guards stand along it, and how far a guard on
   * the walk reaches down to strike someone at the foot (m).
   */
  walkTier: 3,
  walkHeight: 2.2,
  guardSpacing: 1.3,
  guardReach: 1.6,
} as const;

/** Def for a line structure: no footprint of its own, never blocks, unlocked by research. */
function lineBuilding(line: LineDef, unlock: Unlock): BuildingDef {
  return {
    radius: 0.5,
    footprint: [],
    dropOff: [],
    storage: {},
    population: 0,
    buildable: true,
    cost: {},
    buildSeconds: 0,
    trains: [],
    retrains: [],
    researches: false,
    unlock,
    line,
    hp: 60,
  };
}

export interface ResourceNodeDef {
  resource: ResourceType;
  amount: number;
  /** Overall size (m): spacing when placing, level-ground checks. */
  radius: number;
  /** The part units reach for: a tree's trunk, a deposit's rock, a pile. */
  footprint: Footprint;
  /** Solid: units walk around it (piles and felled trees are walked over). */
  blocks: boolean;
  /** Loose goods (piles): quick to pick up, and they rot if left lying (LOOSE_GOODS). */
  loose?: boolean;
  /**
   * How many may work it at once (user, 2026-12-27: "a tree 1, a stone deposit 4, a gold deposit 3,
   * a mountain rock 8, a pile 2"); a felled tree counts as a pile (LOOSE_GOODS.workers).
   */
  workers: number;
}

/**
 * Mountain Rocks and Quarries (user, 2026-12-27/28 answers): 2–4 rocks a map on high ground, each
 * 5,000 stone mined at half speed by up to 8; a Quarry must stand by one before it is mined.
 */
export const QUARRY = {
  /** How many rocks a map gets, and how far from the start and from each other (m). */
  rocks: [2, 4] as const,
  minFromBase: 32,
  spacing: 40,
  /** Most the ground may rise across a rock's foot (m). */
  maxRise: 1.4,
  /** A Quarry's centre must be within this of its rock's edge (m). */
  reach: 7,
  /**
   * A Quarry stands this far in front of its rock's centre, facing it (lab note, 2026-12-31:
   * "think where in the mountain the stone is, then the quarry based on that"): its back edge
   * meets the rock's cut face.
   */
  yardDistance: 6.5,
  /**
   * Where a Mountain Rock may stand (lab note, 2027-01-01: "nice rules about the mountain's
   * height, size, angle and the side it is on"), measured along its front (downhill) line:
   * - `behindRise`: the ground 8 m behind it is at least this much higher (it is in a mountain);
   * - `mountainRise`: 18 m behind, at least this much higher (a real mountain, not a bump);
   * - `slope`: the rise across its own foot (3 m either side), between these (no flat plain, no cliff);
   * - `yardRise`: the most the ground may rise across its Quarry's yard (room to build);
   * - `facesIn`: its front points no further from the map's middle than this (cos): towns reach it.
   */
  rockSite: { behindRise: 2.5, mountainRise: 5, slope: [0.5, 6] as const, yardRise: 1.2, facesIn: -0.2 },
  /** Mining a rock takes this many times as long as a deposit. */
  mineSlowdown: 2,
  /** Where the yard's stone lies, from the Quarry's centre (m, before turning). */
  yardSpot: { x: 0, z: 1.6 },
  /** How many may take stone from a yard at once. */
  yardWorkers: 6,
  /** The yard's stacks look full from this much stone (render only). */
  fullLook: 600,
} as const;

/** How many may pick up from one pile or felled tree at once (user, 2026-12-27). */
const PILE_WORKERS = 2;

export const RESOURCE_NODE_DEFS: Record<ResourceNodeKind, ResourceNodeDef> = {
  /** Trunk only: units walk between trees, under the branches. */
  tree: {
    resource: 'wood',
    amount: 40,
    radius: 0.5,
    footprint: circleFootprint(0.25),
    blocks: true,
    workers: 1,
  },
  stoneDeposit: {
    resource: 'stone',
    amount: 250,
    radius: 1.1,
    footprint: circleFootprint(1.0),
    blocks: true,
    workers: 4,
  },
  goldDeposit: {
    resource: 'gold',
    amount: 250,
    radius: 1.0,
    footprint: circleFootprint(0.85),
    blocks: true,
    workers: 3,
  },
  /** User, 2026-12-27: "a huge stone thing grown into the mountains… a lot more stone, mined slower". */
  mountainRock: {
    resource: 'stone',
    amount: 5000,
    radius: 3.6,
    footprint: circleFootprint(3.0),
    blocks: true,
    workers: 8,
  },
  woodPile: pileDef('wood'),
  stonePile: pileDef('stone'),
  goldPile: pileDef('gold'),
};

function pileDef(resource: ResourceType): ResourceNodeDef {
  return {
    resource,
    amount: 0,
    radius: 0.6,
    footprint: circleFootprint(0.4),
    blocks: false,
    loose: true,
    workers: PILE_WORKERS,
  };
}

/** The pile kind that holds loose `resource`. */
export const PILE_KIND: Record<ResourceType, ResourceNodeKind> = {
  wood: 'woodPile',
  stone: 'stonePile',
  gold: 'goldPile',
};

/**
 * Goods lying on the ground: felled trees and piles (see
 * systems/looseGoods.ts). Gatherers clear them before cutting or mining
 * more; left alone, they rot away.
 */
export const LOOSE_GOODS = {
  /** Untouched this long (s), they start to rot… */
  lingerSeconds: { felled: 240, pile: 180 },
  /** …and lose one unit this often (s). */
  rotSeconds: 4,
  /** A dropped load joins a pile of the same resource this close (m). */
  mergeDistance: 1.6,
  /** How many may pick up from one pile or felled tree at once. */
  workers: PILE_WORKERS,
  /** Loads left where they were gathered (no store yet) wait this long (s) before they rot. */
  keptSeconds: 1200,
} as const;

/**
 * What the starter map holds besides the base: a forest, a stone patch and
 * a smaller gold patch around the town hall. Exact spots inside each area
 * are seeded (same seed = same map).
 */
/**
 * The Highlands map's content beyond the starter map's near groves and
 * patches (which it reuses round the town): forests and deposits out to the
 * mountains, a contested gold field across the river, herds on both banks.
 */
export const HIGHLANDS_MAP = {
  forests: [
    { center: { x: 66, z: 28 }, radius: 9, count: 40 },
    { center: { x: -72, z: 10 }, radius: 9, count: 40 },
    { center: { x: -18, z: 80 }, radius: 9, count: 40 },
    { center: { x: 44, z: 88 }, radius: 8, count: 34 },
    { center: { x: -80, z: -34 }, radius: 8, count: 34 },
    { center: { x: 96, z: -24 }, radius: 7, count: 28 },
    { center: { x: -62, z: 74 }, radius: 8, count: 34 },
    // Beyond the river.
    { center: { x: 20, z: -98 }, radius: 8, count: 34 },
    { center: { x: -46, z: -100 }, radius: 9, count: 38 },
    { center: { x: 104, z: -104 }, radius: 6, count: 22 },
  ],
  patches: [
    { kind: 'stoneDeposit', center: { x: -44, z: 54 }, spread: 4, deposits: [5, 6] },
    { kind: 'goldDeposit', center: { x: 84, z: 6 }, spread: 3, deposits: [3, 4] },
    { kind: 'stoneDeposit', center: { x: -86, z: -14 }, spread: 4, deposits: [5, 6] },
    { kind: 'goldDeposit', center: { x: -24, z: -108 }, spread: 3.5, deposits: [4, 5] },
    { kind: 'stoneDeposit', center: { x: 46, z: -110 }, spread: 4, deposits: [5, 6] },
  ] as const,
  pastures: [
    { center: { x: 36, z: 40 }, count: 6 },
    { center: { x: -42, z: 42 }, count: 5 },
    { center: { x: 44, z: -14 }, count: 7 },
    { center: { x: -70, z: -96 }, count: 6 },
  ],
};

export const STARTER_MAP = {
  // Two groves by the hall, more further out: about 10,000 wood standing, more as it regrows.
  forests: [
    { center: { x: 12, z: -8 }, radius: 5.5, count: 22 },
    { center: { x: -16, z: -1 }, radius: 4.5, count: 15 },
    { center: { x: 24, z: 16 }, radius: 7, count: 34 },
    { center: { x: -27, z: 22 }, radius: 7, count: 34 },
    { center: { x: -6, z: -33 }, radius: 8, count: 38 },
    { center: { x: 32, z: -28 }, radius: 8, count: 38 },
    { center: { x: -40, z: -14 }, radius: 6, count: 28 },
    { center: { x: 8, z: 38 }, radius: 7, count: 32 },
  ],
  depositPatches: [
    { kind: 'stoneDeposit', center: { x: -11, z: 9 }, spread: 3.5, deposits: [4, 5] },
    { kind: 'goldDeposit', center: { x: -10, z: -11 }, spread: 2.6, deposits: [2, 3] },
    { kind: 'stoneDeposit', center: { x: 40, z: 4 }, spread: 4, deposits: [5, 6] },
    { kind: 'goldDeposit', center: { x: -34, z: -40 }, spread: 3, deposits: [3, 4] },
  ] as const,
  /**
   * Out on the bigger map (placed after the rest, so the seeded layout of
   * the near map stays as it was).
   */
  outerForests: [
    { center: { x: 58, z: 30 }, radius: 8, count: 38 },
    { center: { x: -62, z: 8 }, radius: 8, count: 36 },
    { center: { x: -20, z: 64 }, radius: 8, count: 36 },
    { center: { x: -58, z: -58 }, radius: 8, count: 36 },
    { center: { x: 30, z: -62 }, radius: 6, count: 24 },
  ],
  outerPatches: [
    { kind: 'stoneDeposit', center: { x: -40, z: 50 }, spread: 4, deposits: [5, 6] },
    { kind: 'goldDeposit', center: { x: 66, z: 0 }, spread: 3, deposits: [3, 4] },
  ] as const,
  /** Wild horse herds: where they graze and how many. */
  pastures: [
    { center: { x: 34, z: 34 }, count: 6 },
    { center: { x: -36, z: 38 }, count: 5 },
    { center: { x: 40, z: -8 }, count: 7 },
  ],
};

/**
 * The enemy and its raids (systems/raids.ts). The village stands at the
 * map's camp; with raids on, the first band sets out at a random moment in
 * `firstSeconds` (user, 2026-12-25: "random, several minutes after the perfect
 * run of getting to create soldiers, and enough soldiers for that, so the AI
 * can take the best strategy but also have some options"). Measured with the
 * militia bot (seeds 1-6, raids off): 3 fighters at 32:20-38:11, median ~34:15;
 * the window opens just after the slowest seed (pacing.test.ts guards it).
 * Gentle first, growing with time (user: "start with more gentle waves and
 * make them more with time"): band sizes follow `bands` by wave, and the
 * gap before the next band starts in the `first` range (s) and shrinks by
 * `shrink` a wave down to the `last` range. From wave `throwersFrom` on, a
 * third of them are slingers; spearmen join from wave `spearsFrom`. Burn
 * their town hall and the raids stop.
 */
/** When a new game's first raid comes (RAIDS.firstByTiming). */
export type RaidTiming = 'early' | 'normal' | 'late';

export const RAIDS = {
  name: 'Raiders',
  color: 0xb83a2e,
  // +60 s (2026-12-26): sites are built only once every material is in (army at 38:10 on seed 1).
  firstSeconds: [2340, 2700],
  /**
   * The first band's window by the new game's choice (user, 2026-12-27: "chosen in the new-game
   * settings"); `normal` is `firstSeconds`.
   */
  firstByTiming: { early: [900, 1200], normal: [2340, 2700], late: [3600, 4200] },
  everySeconds: { first: [420, 600], last: [240, 330], shrink: 45 },
  /** Band size by wave (the last one repeats). */
  bands: [2, 3, 4, 5, 7, 9, 11, 13, 15, 18],
  throwersFrom: 3,
  spearsFrom: 4,
  /** Their village's flattened ground (m around the camp). */
  campFlatRadius: 11,
  /** The commander (systems/raids.ts): how often it thinks (s). */
  thinkSeconds: 2,
  /** Your fighters this close to their buildings (m) are an attack on the village: all at home fight. */
  homeRadius: 24,
  /** A raid falls back once it is down to this share of its worth when it set out. */
  retreatShare: 0.35,
  /** Longest a retreat waits for stragglers before the survivors count as home (s). */
  retreatSeconds: 40,
} as const;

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

/** Building sites must be easy ground: up to this terrain cost (1 = flat; steeper costs more). */
export const NAV_PLACEMENT = {
  maxTerrainCost: 1.15,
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

/**
 * Barbarians (user, 2026-12-26: "AI barbarians that don't really build much: a small base, they
 * gather stuff, they're the ones that sometimes attack, you get a bonus from killing them and taking
 * their stored resources; no diplomacy with them"). They are the raiders' people (RAIDS): their
 * village sends the raids; small camps round the map each keep a store, `gatherers` workers
 * fetching from within `gatherRadius` m and a guard. A store starts with `stock`. Burning a camp's
 * store pays `bounty.camp` (the village's hall `bounty.village`) to whoever struck last, on top
 * of everything spilled from their stores.
 */
export const BARBARIANS = {
  stock: { wood: 60, stone: 30, gold: 20 },
  gatherers: 2,
  guards: ['clubman', 'clubman'] as const,
  gatherRadius: 24,
  thinkSeconds: 3,
  flatRadius: 7,
  bounty: {
    camp: { wood: 80, stone: 40, gold: 40 },
    village: { wood: 200, stone: 120, gold: 100 },
  },
} as const;
