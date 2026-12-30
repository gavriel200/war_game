/**
 * Core simulation data types.
 *
 * Everything here is plain data (no classes, no functions) so the whole World
 * can be cloned, saved, hashed, or posted to a Web Worker.
 */
import type { Vec2 } from './core/vec2';
import type { Footprint } from './footprint';
import type { TechId } from './tech';

export type EntityId = number;
export type PlayerId = number;

export type ResourceType = 'wood' | 'stone' | 'gold';
export type Stockpile = Record<ResourceType, number>;
/** An amount of some resources, e.g. a price. */
export type Cost = Partial<Stockpile>;

/**
 * Workers chop wood and build; miners (retrained workers) mine stone and
 * gold; builders (researched, trained at the town hall) build and haul fast.
 */
export type UnitKind =
  | 'worker'
  | 'miner'
  | 'builder'
  /** A light, fast lookout from the town hall: sees far, doesn't fight or work. */
  | 'scout'
  /** Militia from the Training Yard: wooden clubs and wooden spears (melee). */
  | 'clubman'
  | 'spearman'
  /** Militia retrained at the Throwing Range: slings and javelins (ranged). */
  | 'slinger'
  | 'javelineer'
  /**
   * Mounted (user: "all of them as needed on horse"): a clubman, spearman,
   * slinger, javelineer or scout who rode out of the ranch on a horse.
   */
  | 'rider'
  | 'horseSpearman'
  | 'horseSlinger'
  | 'horseJavelineer'
  | 'mountedScout'
  /** A wild horse of a herd (owned by the Wild player); caught ones go into a ranch. */
  | 'horse';

/**
 * What a gatherer carries its loads with: by hand, a sledge (fitted at the
 * town hall after Sledges), or a pack horse (fitted at the ranch). Better
 * gear carries more (GEAR_DEFS).
 */
export type Gear = 'none' | 'sledge' | 'horse';
export type BuildingKind =
  | 'townHall'
  | 'miningWorkshop'
  | 'storehouse'
  /** A general store (researched): keeps any resource. */
  | 'warehouse'
  /** Tends the woods: a forester sent here plants and waters trees (no research). */
  | 'forester'
  /** Where woodcutting is studied: axes, felling saws, sawpits (Woodcutters' Hall). */
  | 'woodcutters'
  | 'scriptorium'
  /** The Workers' Guild: researches the workers' crafts (walking, carrying, sledges). */
  | 'guildHall'
  /** Where the town's defenses are studied: walls, gates, trenches, towers (Wallwright's Yard). */
  | 'wallwright'
  | 'builderYard'
  | 'trainingYard'
  | 'throwingRange'
  | 'roadDirt'
  | 'roadWood'
  | 'roadStone'
  | 'trench'
  | 'fence'
  /** Wall tiers above the fence (laid as lines, upgraded along their length). */
  | 'palisade'
  | 'wallWalk'
  | 'stoneFootWall'
  | 'stoneWall'
  /** A gate in a wall: your people walk through. */
  | 'gate'
  /** A horse ranch: a wrangler catches wild horses; horses breed there. */
  | 'ranch'
  /** A watchtower: throwers posted inside shoot from its height. */
  | 'watchtower'
  /** A Safe House: villagers run inside when the bell rings; very strong (sim/systems/alarm.ts). */
  | 'safeHouse'
  /** The War Tent: tactics are researched there (the alarm bell, the war horn, formations). */
  | 'warTent'
  /** A yard by a Mountain Rock: its miners leave their stone here (sim/quarry.ts). */
  | 'quarry';

/** A finished line structure that needs drawing as its own shape (fences). */
/** A finished line structure's segment: fences (drawn as panels) and trenches (their dug shape). */
export interface Structure {
  kind: 'fence' | 'trench';
  /** Walls: 1 fence (when not set), 2 palisade, 3 wall-walk, 4 stone-footed, 5 stone (WALL_TIERS). */
  tier?: number;
  /** Who built it (their research can change it: Staked Trenches). */
  owner: PlayerId;
  from: Vec2;
  to: Vec2;
  /** Walls: damage taken toward the next breach (WALLS.hp). */
  damage?: number;
}

/** How a unit chooses its way: the quickest (roads, avoiding slow ground) or the shortest. */
export type RouteMode = 'fastest' | 'direct';
/**
 * Trees and deposits stand where they are; piles are loose goods on the
 * ground (a dropped load, a demolished building's materials).
 */
export type ResourceNodeKind =
  | 'tree'
  | 'stoneDeposit'
  | 'goldDeposit'
  /** A whole hill of stone on high ground, mined only once a Quarry stands by it (sim/quarry.ts). */
  | 'mountainRock'
  | 'woodPile'
  | 'stonePile'
  | 'goldPile';

export interface Player {
  readonly id: PlayerId;
  name: string;
  /** Team color as 0xRRGGBB. */
  color: number;
  /** Researched techs, in the order they were finished. */
  techs: TechId[];
  /**
   * Kinds of building the player had finished and then lost (destroyed, dismantled): what topics
   * learned there open is locked until one stands finished again (sim/tech.ts isUnlocked).
   */
  lost: BuildingKind[];
  /** Developer cheat: anything can be placed, and sites finish at once for free. */
  devInstantBuild: boolean;
  /** Developer cheat: every topic, building and level open (nothing researched). */
  devUnlockAll: boolean;
  /** How woodcutters treat forests (the Rules tab). */
  forestRules: ForestRules;
  /** Standing orders: guard posts and patrols, each with its soldiers (systems/posts.ts). */
  posts: Post[];
  /** The alarm bell rule (systems/alarm.ts): when it rings and how far out it listens. */
  alarm: AlarmMode;
  /** Ringing now: villagers sent in by the bell, with the job each goes back to at the all-clear. */
  sheltered: { unitId: EntityId; task: UnitTask }[];
  /** Ticks without an enemy near since the bell rang (it clears at ALARM.clearSeconds); -1: not ringing. */
  alarmQuiet: number;
  /**
   * Call to arms (user: "soldiers stand and go on patrols and when attacked all go to defend"):
   * when the bell rings, every soldier on a post, on patrol or standing idle goes for the enemy
   * ('charge'), or gathers inside the town on the side it comes from ('muster').
   */
  rally: RallyMode;
  /** Ringing now with rally on: soldiers called away, with the post each goes back to at the all-clear. */
  called: { unitId: EntityId; task: UnitTask }[];
  /**
   * The horn (user: "the call to arms is not automatic, the player rings it"): blown, it calls
   * soldiers out as the call to arms does (measured, nearest first; to the muster point when no
   * enemy is near); blown again, or the bell's all-clear, sends them back to their posts.
   */
  horn: boolean;
  /** Towns offering this player peace, waiting for an answer (sim/relations.ts). */
  offers: PlayerId[];
  /**
   * The stance its soldiers keep until told otherwise (stances.ts). Unset: Defensive (computer
   * sides, so their soldiers answer an attack); the player's own side is Hold Ground (user,
   * 2026-12-28), set when their town is made (placement.ts spawnBase).
   */
  defaultStance?: Stance;
}

/** The call to arms: none, everyone goes for the enemy, or everyone gathers on the threatened side of the town. */
export type RallyMode = 'off' | 'charge' | 'muster';

/** The alarm bell: off, ringing for enemies close to the town, or listening further out. */
export type AlarmMode = 'off' | 'near' | 'far';

/** A standing order: guard a spot (`points[0]`) or patrol a round of points, and who is on it. */
export interface Post {
  readonly id: number;
  kind: 'guard' | 'patrol';
  points: Vec2[];
  /** Guards go for enemies within this many meters of their spot. */
  radius: number;
  unitIds: EntityId[];
}

/**
 * Woodcutters choosing by themselves leave `keep` mature trees standing in
 * every forest; a forest cut down to them rests until `resumeAt` mature
 * trees stand there again.
 */
export interface ForestRules {
  keep: number;
  resumeAt: number;
}

export interface Cargo {
  resource: ResourceType;
  amount: number;
}

// ---------------------------------------------------------------- unit tasks

export interface IdleTask {
  kind: 'idle';
  /** Which way to stand (a formation's facing, kept from the order that brought it here). */
  face?: Vec2;
}

export interface MoveTask {
  kind: 'move';
  target: Vec2;
  route: RouteMode;
  /** Most m/s: a formation marches at its slowest member's pace (formations.ts). */
  pace?: number;
  /** A formation's facing, kept when it arrives (IdleTask.face). */
  face?: Vec2;
}

/**
 * The gather loop: walk to node, harvest until full, carry to the nearest
 * drop-off, deposit, repeat. When a node runs out, the worker automatically
 * picks the nearest node of the same resource around `anchor`.
 */
export type GatherPhase = 'toNode' | 'harvesting' | 'toDropoff';

export interface GatherTask {
  kind: 'gather';
  resource: ResourceType;
  /** Current target node, or null when looking for a new one. */
  nodeId: EntityId | null;
  /** Where to search for replacement nodes (last node's position). */
  anchor: Vec2;
  phase: GatherPhase;
  /** Ticks spent on the current harvest cycle. */
  progress: number;
  /** At its node, every place there taken: waiting for one (shown with an hourglass). */
  waiting?: true;
  /**
   * Gathering for this site (a worker sent to build it with none of what it needs in store):
   * each load goes straight there, and once it has everything the gatherer builds it.
   */
  forSite?: EntityId;
}

/**
 * Construction duty at a site: carry the materials it still needs from
 * storage (`fetch` → `deliver`), put down anything else carried (`unload`),
 * and build as far as the delivered materials allow (`work`); with nothing
 * left to carry or build yet, `wait` at the site.
 */
export type BuildPhase = 'unload' | 'fetch' | 'deliver' | 'work' | 'wait';

export interface BuildTask {
  kind: 'build';
  buildingId: EntityId;
  phase: BuildPhase;
  /** Building being fetched from (phase 'fetch'), or a pile on the ground (a resource node). */
  sourceId: EntityId | null;
}

/**
 * Become another kind of unit at a building (a worker training as a miner
 * at the mining workshop): walk there, go inside, train, come out changed.
 */
export interface TrainTask {
  kind: 'train';
  buildingId: EntityId;
  phase: 'toBuilding' | 'training';
  /** Ticks trained so far. */
  progress: number;
  /** Being fitted with this gear (the unit stays its kind), or null for retraining. */
  gear: Gear | null;
}

/** A worker goes into a research building and studies there while research runs (hidden inside). */
export interface StudyTask {
  kind: 'study';
  buildingId: EntityId;
  phase: 'toBuilding' | 'studying';
}

/** Carry what's in hand to a store (`buildingId`, or the nearest with room once that's null or full). */
export interface PutAwayTask {
  kind: 'putAway';
  buildingId: EntityId | null;
}

/**
 * Forester's work at a lodge (systems/forestry.ts): walk there, then plant
 * saplings or water young trees in range, or rest by the lodge.
 */
export interface TendTask {
  kind: 'tend';
  buildingId: EntityId;
  phase: 'toLodge' | 'toSpot' | 'working' | 'resting';
  job: 'plant' | 'water' | null;
  /** Where to plant (job 'plant'). */
  spot: Vec2 | null;
  /** The tree to water (job 'water'). */
  nodeId: EntityId | null;
  /** Ticks of work (or rest) done. */
  progress: number;
}

/** Fight one enemy, a unit or a building: close in to reach (melee) or range (ranged), then strike when ready. */
export interface AttackTask {
  kind: 'attack';
  targetId: EntityId;
  /** A Defensive soldier's spot: it gives up a chase that takes it further (COMBAT.defendLeash). */
  leash?: Vec2;
  /** Holding its ground: it never moves, and lets go of a foe out of reach. */
  hold?: true;
}

/** How a soldier meets enemies it sees (stances.ts); unset on the unit: Hold Ground. */
export type Stance = 'aggressive' | 'defensive' | 'hold';

/** Knock a hole in an enemy wall at `at` (a point on it): strike it until it gives way. */
export interface BreachTask {
  kind: 'breach';
  at: Vec2;
}

/** Walk somewhere, fighting any enemy met on the way, then carry on. */
export interface AttackMoveTask {
  kind: 'attackMove';
  target: Vec2;
  /** Most m/s (a formation's pace). */
  pace?: number;
  /** A formation's facing, kept when it arrives. */
  face?: Vec2;
}

/** How a group of soldiers stands (formations.ts). */
export type FormationKind = 'line' | 'column' | 'loose' | 'square' | 'wedge';

/**
 * A wrangler's work at a ranch (systems/horses.ts): walk to the nearest wild
 * horse, catch it (it stands still meanwhile), lead it home, put it in the
 * ranch; or rest by the ranch while it's full or no horse is about.
 */
export interface WrangleTask {
  kind: 'wrangle';
  buildingId: EntityId;
  phase: 'toHorse' | 'catching' | 'leading' | 'resting';
  horseId: EntityId | null;
  progress: number;
}

/** A wild horse grazing round its pasture: walking to the next spot, or standing. */
export interface GrazeTask {
  kind: 'graze';
  /** The middle of its herd's pasture. */
  home: Vec2;
  spot: Vec2 | null;
  /** Ticks until it moves on. */
  wait: number;
  /** Held by a wrangler (it stands, then follows). */
  heldBy: EntityId | null;
}

/** A thrower posted in a watchtower: inside (hidden), it shoots from the tower's height. */
export interface GarrisonTask {
  kind: 'garrison';
  buildingId: EntityId;
  phase: 'toBuilding' | 'inside';
}

/**
 * A guard on a wall-walk (user: "guards on the walls once the wall-walk is researched"): walks to
 * the wall's foot on its own side, climbs up and stands on the walk at `spot`, fighting from there
 * (throwers reach further from the height; hand-to-hand guards strike anyone at the wall's foot).
 * If the wall under it is broken, it comes down and stands idle.
 */
export interface WallGuardTask {
  kind: 'wallGuard';
  spot: Vec2;
  foot: Vec2;
  phase: 'toWall' | 'onWall';
}

/** On guard at a post (Player.posts): stands near its spot, fights whoever comes close, comes back. */
export interface GuardTask {
  kind: 'guard';
  postId: number;
}

/** On a patrol (Player.posts): walks the round of points, fighting whoever it meets. */
export interface PatrolTask {
  kind: 'patrol';
  postId: number;
  /** The point it is walking to. */
  index: number;
}

/** An idle villager gone home: walking to the town hall, then waiting inside (hidden). */
export interface RestTask {
  kind: 'rest';
  buildingId: EntityId;
  phase: 'toBuilding' | 'inside';
}

/** A scout standing still while its hawk circles overhead (sees HAWK.sight): `ticks` left. */
export interface HawkTask {
  kind: 'hawk';
  ticks: number;
}

/** A soldier drilling inside its hall (hidden): practice makes it fight better (Unit.drilled). */
export interface DrillTask {
  kind: 'drill';
  buildingId: EntityId;
  phase: 'toBuilding' | 'drilling';
}

export type UnitTask =
  | IdleTask
  | MoveTask
  | GatherTask
  | BuildTask
  | TrainTask
  | StudyTask
  | PutAwayTask
  | TendTask
  | AttackTask
  | AttackMoveTask
  | BreachTask
  | GuardTask
  | PatrolTask
  | RestTask
  | DrillTask
  | GarrisonTask
  | WallGuardTask
  | WrangleTask
  | GrazeTask
  | HawkTask;

// ---------------------------------------------------------------- entities

/** The path a unit is currently following (see sim/nav). */
export interface UnitPath {
  /** Where this path was planned to; a different goal triggers a re-plan. */
  goal: Vec2;
  waypoints: Vec2[];
  /** Index of the waypoint being walked to. */
  index: number;
  /** False when the goal can't be reached and the path stops short. */
  complete: boolean;
  /**
   * Set when walking up to an obstacle (a tree, a building): its position.
   * The stand point (`goal`) is picked once per obstacle, from where the
   * unit started, so it doesn't change (and re-plan) at every step.
   */
  approaching: Vec2 | null;
  /** Ticks spent on the final straight approach; gives up when blocked. */
  finalTicks: number;
}

export interface Unit {
  readonly id: EntityId;
  /** Changes when the unit is retrained (worker → miner). */
  kind: UnitKind;
  readonly owner: PlayerId;
  pos: Vec2;
  /** Position at the start of the current tick; used for render interpolation. */
  prevPos: Vec2;
  task: UnitTask;
  /** What to go back to after a construction job (e.g. the gathering it was doing). */
  resume: UnitTask | null;
  cargo: Cargo | null;
  path: UnitPath | null;
  /**
   * Where its last path search failed (the goal was cut off) and when. It
   * doesn't search for that spot again for a while (systems/movement.ts): a
   * failed search floods everything reachable, the most costly kind.
   */
  unreachable: { at: Vec2; tick: number } | null;
  /** Builders: go to any site that needs building by themselves when idle (else wait to be sent). */
  autoBuild: boolean;
  /** Ticks spent studying: practice makes a learner faster (RESEARCH.experienceBonus). */
  studied: number;
  /** What it carries loads with (GEAR_DEFS). */
  gear: Gear;
  /** The formation it keeps with its group (soldiers; formations.ts); unset: none. */
  formation?: FormationKind;
  /** Its stance when standing (unset: its side's default, stances.ts defaultStance). */
  stance?: Stance;
  /** Health left (UnitDef.hp when whole); at 0 it dies. */
  hp: number;
  /** Ticks until it can strike again. */
  cooldown: number;
  /** Ticks of drill: practice makes soldiers fight better (COMBAT.drill). */
  drilled: number;
}

/** Growth stages of a tree; other resources are always 'mature'. */
export type TreeStage = 'sapling' | 'young' | 'mature';

export interface ResourceNode {
  readonly id: EntityId;
  readonly kind: ResourceNodeKind;
  readonly pos: Vec2;
  amount: number;
  stage: TreeStage;
  /** Ticks spent in the current stage (trees grow up; see systems/forest.ts). */
  growthTicks: number;
  /** A tree that was chopped down: it lies on the ground with its wood (walkable, no longer grows). */
  felled: boolean;
  /** Felling work done on a standing tree (s of chopping, summed over choppers). */
  work: number;
  /** Ticks since anyone took from it: loose goods (felled trees, piles) rot after a while. */
  idleTicks: number;
  /** In a resting forest: woodcutters leave it until the forest has regrown (ForestRules). */
  resting: boolean;
  /** Ticks left of a forester's watering: it grows faster meanwhile (FOREST.wateredGrowth). */
  watered: number;
  /**
   * Stone kept at a Quarry's yard (that Quarry's id): a pile that never rots and that gatherers
   * take only when sent to it, or once their rock is used up (sim/quarry.ts).
   */
  yardOf?: EntityId;
}

export interface Building {
  readonly id: EntityId;
  /** What it cost on top of its kind's cost when placed (BuildingDef.costEach; unset: nothing). */
  extra?: Cost;
  readonly kind: BuildingKind;
  readonly owner: PlayerId;
  readonly pos: Vec2;
  /**
   * How far it was turned when placed, in steps of a full turn (0–255, sim/footprint.ts
   * TURN_STEPS; user, 2026-12-26: "rotate the buildings… smooth… doesn't have to be square"):
   * its footprint, door and model turn together (turnPoint).
   */
  readonly turn: number;
  /** Ticks of construction work done (summed over builders). */
  buildProgress: number;
  /** False while under construction: no drop-off, storage or training yet. */
  complete: boolean;
  /** Tick it was finished (the town around it grows with its age). */
  completedTick: number;
  /** Units ordered here, in order; the first one is being trained. Already paid for. */
  queue: UnitKind[];
  /** Ticks of training done on the first unit in `queue`. */
  queueProgress: number;
  /** Resources kept here (see sim/storage.ts). The only record of the player's resources. */
  store: Stockpile;
  /** Building materials brought to this construction site so far (part of its cost). */
  delivered: Stockpile;
  /**
   * Topics being researched here (paid), each with its ticks done. Up to
   * `researchSlots(building)` at once; each moves only while a scholar of its
   * own studies inside.
   */
  research: ResearchSlot[];
  /** 1 when built; upgrades raise it (BuildingDef.levels). */
  level: number;
  /** An upgrade under way (builders bring its materials, as for a new site), and ticks done. */
  upgrade: { progress: number } | null;
  /** Which resources a storehouse takes (player's choice); null = whatever its kind takes. */
  accepts: ResourceType[] | null;
  /** Set for line sites (roads…): the line and its shape; null for ordinary buildings. */
  line: LineSite | null;
  /** Ranches: grown horses kept here (a resource: pack horses and mounted soldiers spend them). */
  horses: number;
  /** Ranches: ticks left until each foal is grown. */
  foals: number[];
  /** Ranches: ticks toward the next foal (while two or more horses are kept and there's room). */
  breeding: number;
  /** Damage taken (health = buildingMaxHp − damage); at full health 0. Builders repair it. */
  damage: number;
  /** Gates: shut against enemies nearby (their opening is taken out of the nav grid). */
  closed: boolean;
  /** The player whose fighter struck it last (bounties: sim/barbarians.ts), or null. */
  hitBy: PlayerId | null;
  /** A Quarry: the Mountain Rock it works (sim/quarry.ts). */
  rockId?: EntityId;
}

/** One topic under research at a building. */
export interface ResearchSlot {
  tech: TechId;
  progress: number;
}

/** A construction site laid along a line of points (a road, a fence): it becomes ground when finished. */
export interface LineSite {
  /** The corners of the line, in order (at least two). */
  points: Vec2[];
  /** Meters, rounded up (cost and build time scale with it). */
  length: number;
  /** Circles along the line, relative to the site's position (its midpoint). */
  footprint: Footprint;
  /** Share (0–1) of the line over a lesser road: an upgrade, cheaper and quicker there. */
  upgradeShare: number;
}

// ---------------------------------------------------------------- events

/**
 * Facts that happened during a tick. The presentation layer uses them for
 * feedback (sounds, popups, particles). Game logic must never depend on them.
 */
export type SimEvent =
  | { type: 'resourceHarvested'; unitId: EntityId; nodeId: EntityId; resource: ResourceType }
  | { type: 'nodeDepleted'; nodeId: EntityId; pos: Vec2 }
  | { type: 'treeFelled'; nodeId: EntityId; pos: Vec2 }
  /** Miners sent to a Mountain Rock with no Quarry of theirs by it. */
  | { type: 'needsQuarry'; playerId: PlayerId; pos: Vec2 }
  /** A worker stopped gathering because the player's storage is full. */
  | { type: 'storageFull'; playerId: PlayerId; resource: ResourceType; unitId: EntityId }
  | { type: 'buildingComplete'; playerId: PlayerId; buildingId: EntityId }
  | { type: 'buildingDemolished'; playerId: PlayerId; buildingId: EntityId; pos: Vec2 }
  | { type: 'researchComplete'; playerId: PlayerId; tech: TechId }
  /** A strike or a throw: `hit` false for a miss (ranged); `at` is where it landed. */
  | {
      type: 'attack';
      attackerId: EntityId;
      targetId: EntityId;
      ranged: boolean;
      hit: boolean;
      from: Vec2;
      at: Vec2;
      /** Seconds the missile flies (0 for melee). */
      flight: number;
    }
  | { type: 'unitDied'; playerId: PlayerId; unitId: EntityId; kind: UnitKind; pos: Vec2 }
  /** A barbarian store or hall burned: its bounty paid to `playerId`. */
  | { type: 'bounty'; playerId: PlayerId; kind: BuildingKind; goods: Cost; pos: Vec2 }
  | { type: 'buildingDestroyed'; playerId: PlayerId; buildingId: EntityId; kind: BuildingKind; pos: Vec2 }
  | { type: 'wallBreached'; playerId: PlayerId; pos: Vec2 }
  | { type: 'gateClosed'; playerId: PlayerId; buildingId: EntityId; closed: boolean }
  | { type: 'alarm'; playerId: PlayerId; ringing: boolean; sheltered: number }
  /** Two players made peace or went to war (sim/relations.ts). */
  | { type: 'relationChanged'; a: PlayerId; b: PlayerId; state: 'war' | 'peace' | 'alliance' }
  /** `from` offers `to` peace (an AI town to a player, who answers in the Rules tab). */
  | { type: 'peaceOffered'; from: PlayerId; to: PlayerId }
  /** `other` turned down `playerId`'s offer of peace. */
  | { type: 'peaceRefused'; playerId: PlayerId; other: PlayerId }
  /** A raid band set out from the enemy village toward `target`'s town. */
  | { type: 'raidLaunched'; target: PlayerId; wave: number; size: number; from: Vec2 }
  | { type: 'upgradeComplete'; playerId: PlayerId; buildingId: EntityId; level: number }
  /** A new unit came out of a building (bought), or an existing one finished retraining. */
  | { type: 'unitReady'; playerId: PlayerId; unitId: EntityId; kind: UnitKind; retrained: boolean }
  | {
      type: 'resourceDeposited';
      playerId: PlayerId;
      unitId: EntityId;
      resource: ResourceType;
      amount: number;
      pos: Vec2;
    };
