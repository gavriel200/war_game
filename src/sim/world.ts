/**
 * The World: the complete simulation state, plus spawning and query helpers.
 *
 * Rules:
 * - Only the simulation (sim/) mutates a World. Other layers read it, and
 *   change it only by enqueueing Commands.
 * - Iterate entity Maps in insertion order; that order is deterministic.
 */
import { TURN_STEPS } from './footprint';
import type { Command } from './commands';
import {
  BUILDING_DEFS,
  DEFAULT_MAP_LAYOUT,
  FOREST_RULES,
  FOUNDING,
  type MapLayoutId,
  RESOURCE_NODE_DEFS,
  type Surface,
  UNIT_DEFS,
  WALL_TIERS,
} from './config';
import { createRng, type Rng } from './core/rng';
import { copyVec2, distanceSq, type Vec2 } from './core/vec2';
import { buildNavGrid, markFootprint, type NavGrid } from './nav/navGrid';
import { blocksMovement, footprintOf } from './buildings';
import { footprintDistance } from './footprint';
import { setGate } from './gates';
import { createGround, type Ground } from './ground';
import { emptyStockpile } from './storage';
import { populationBonus } from './tech';
import { createTerrainSpec, type TerrainSpec } from './terrain';
import type {
  Structure,
  TreeStage,
  Building,
  LineSite,
  ResourceType,
  BuildingKind,
  EntityId,
  Player,
  PlayerId,
  ResourceNode,
  ResourceNodeKind,
  SimEvent,
  Unit,
  UnitKind,
} from './types';
import type { ScriptedWave } from './systems/waves';
import type { WoodAgeBot } from './ai/woodAgeBot';

export interface World {
  readonly seed: number;
  tick: number;
  rng: Rng;
  readonly terrain: TerrainSpec;
  nextEntityId: EntityId;
  readonly players: Player[];
  readonly units: Map<EntityId, Unit>;
  readonly nodes: Map<EntityId, ResourceNode>;
  readonly buildings: Map<EntityId, Building>;
  /** Walkability and movement costs (terrain + blockers + ground). */
  readonly nav: NavGrid;
  /** Roads, paths and the like, per nav cell. */
  readonly ground: Ground;
  /** Finished fences (their cells are in the nav grid and ground layer too). */
  readonly structures: Structure[];
  /**
   * Ruins of buildings destroyed in battle (user: "a ruin that shows what stood there"): where and
   * what, until rebuilt (a building of the same owner placed over it) or gone with time
   * (BUILDING_COMBAT.ruinSeconds). The AI rebuilds from this list.
   */
  readonly ruins: Ruin[];
  /** Pairs of players at peace (sim/relations.ts); every pair not listed is at war. */
  readonly relations: { a: PlayerId; b: PlayerId; state: 'peace' | 'alliance'; since: number }[];
  /** Holes knocked through walls, until a wall is laid across them again (the AI mends these). */
  readonly breaches: Breach[];
  /** Wild horse pastures: herds graze round them and grow back to their size (systems/horses.ts). */
  readonly pastures: { center: Vec2; count: number }[];
  /** Raids from the enemy village (systems/raids.ts): off unless switched on. */
  raids: RaidState;
  /** Scripted attack waves (systems/waves.ts): empty unless a trial or scenario sets some. */
  readonly waves: ScriptedWave[];
  /**
   * AI players played inside the sim (systems/bots.ts): empty in a normal game (scenarios run
   * their bot from outside); a trial's town plays the game through one, so a replay matches.
   */
  readonly bots: WoodAgeBot[];
  /** Commands applied at the start of the next tick. */
  commandQueue: Command[];
  /** Events emitted during the most recent tick. */
  events: SimEvent[];
}

/** A hole knocked through a wall: its two ends and the wall's tier (WALL_TIERS, 1 = fence). */
export interface Breach {
  readonly owner: PlayerId;
  readonly from: Vec2;
  readonly to: Vec2;
  readonly tier: number;
}

/** A destroyed building's ruin. */
export interface Ruin {
  readonly kind: BuildingKind;
  readonly owner: PlayerId;
  readonly pos: Vec2;
  /** The level it had, and the tick it fell. */
  readonly level: number;
  readonly tick: number;
}

/** Whether raids come, against whom, when the next one sets out (tick) and how many have. */
export interface RaidState {
  on: boolean;
  target: PlayerId;
  next: number;
  wave: number;
  /**
   * The enemy commander's plan (systems/raids.ts): fighters gathering at
   * home, out on a raid, or falling back to regroup.
   */
  phase: 'muster' | 'raid' | 'retreat';
  /** The units out on the current raid, and their worth when they set out. */
  band: EntityId[];
  bandPower: number;
  /** Tick the commander thinks next; tick a retreat gives up waiting for stragglers. */
  think: number;
  retreatUntil: number;
}

export function createWorld(seed: number, layout: MapLayoutId = DEFAULT_MAP_LAYOUT): World {
  const terrain = createTerrainSpec(seed, layout);
  const nav = buildNavGrid(terrain);
  return {
    seed,
    tick: 0,
    rng: createRng(seed),
    terrain,
    nextEntityId: 1,
    players: [],
    units: new Map(),
    nodes: new Map(),
    buildings: new Map(),
    nav,
    ground: createGround(nav.size * nav.size),
    structures: [],
    ruins: [],
    breaches: [],
    relations: [],
    pastures: [],
    raids: {
      on: false,
      target: 0,
      next: 0,
      wave: 0,
      phase: 'muster',
      band: [],
      bandPower: 0,
      think: 0,
      retreatUntil: 0,
    },
    waves: [],
    bots: [],
    commandQueue: [],
    events: [],
  };
}

// ---------------------------------------------------------------- spawning

export function addPlayer(world: World, name: string, color: number): Player {
  const player: Player = {
    id: world.players.length,
    name,
    color,
    techs: [],
    lost: [],
    devInstantBuild: false,
    devUnlockAll: false,
    forestRules: { ...FOREST_RULES.default },
    posts: [],
    alarm: 'near',
    sheltered: [],
    alarmQuiet: -1,
    rally: 'off',
    horn: false,
    offers: [],
    called: [],
  };
  world.players.push(player);
  return player;
}

export function spawnUnit(world: World, kind: UnitKind, owner: PlayerId, pos: Vec2): Unit {
  const unit: Unit = {
    id: world.nextEntityId++,
    kind,
    owner,
    pos: copyVec2(pos),
    prevPos: copyVec2(pos),
    task: { kind: 'idle' },
    resume: null,
    cargo: null,
    path: null,
    unreachable: null,
    autoBuild: UNIT_DEFS[kind].autoBuildDefault,
    studied: 0,
    gear: 'none',
    hp: UNIT_DEFS[kind].hp,
    cooldown: 0,
    drilled: 0,
  };
  world.units.set(unit.id, unit);
  return unit;
}

/** Places a building; `complete: false` makes it a construction site that builders must finish. */
export function spawnBuilding(
  world: World,
  kind: BuildingKind,
  owner: PlayerId,
  pos: Vec2,
  complete = true,
  line: LineSite | null = null,
  turn = 0,
): Building {
  const building: Building = {
    id: world.nextEntityId++,
    kind,
    owner,
    pos: copyVec2(pos),
    turn: ((Math.round(turn) % TURN_STEPS) + TURN_STEPS) % TURN_STEPS,
    buildProgress: 0,
    complete,
    completedTick: world.tick,
    queue: [],
    queueProgress: 0,
    store: emptyStockpile(),
    delivered: emptyStockpile(),
    research: [],
    level: 1,
    upgrade: null,
    accepts: null,
    line,
    horses: 0,
    foals: [],
    breeding: 0,
    damage: 0,
    closed: false,
    hitBy: null,
  };
  world.buildings.set(building.id, building);
  if (blocksMovement(building)) markFootprint(world.nav, footprintOf(building), building.pos, 1);
  // A wall laid across a breach mends it.
  if (line && world.breaches.length > 0 && WALL_TIERS.includes(kind as Surface)) {
    for (let i = world.breaches.length - 1; i >= 0; i--) {
      const b = world.breaches[i];
      if (!b) continue;
      const mid = { x: (b.from.x + b.to.x) / 2, z: (b.from.z + b.to.z) / 2 };
      if (footprintDistance(line.footprint, building.pos, mid) < 0.6) world.breaches.splice(i, 1);
    }
  }
  // Building over a ruin clears it (rebuilt, or something new in its place).
  if (!line && world.ruins.length > 0) {
    const fp = footprintOf(building);
    for (let i = world.ruins.length - 1; i >= 0; i--) {
      const r = world.ruins[i];
      if (r && footprintDistance(fp, building.pos, r.pos) < 1) world.ruins.splice(i, 1);
    }
  }
  return building;
}

/** Removes a building (e.g. a cancelled construction site), freeing its ground. */
export function removeBuilding(world: World, building: Building): void {
  world.buildings.delete(building.id);
  // The last finished one of its kind gone: what was learned there is locked until rebuilt.
  const player = world.players[building.owner];
  if (player && building.complete && !player.lost.includes(building.kind)) {
    let other = false;
    for (const b of world.buildings.values())
      if (b.owner === building.owner && b.kind === building.kind && b.complete) other = true;
    if (!other) player.lost.push(building.kind);
  }
  if (building.kind === 'gate' && building.complete) setGate(world, building, -1);
  // A Quarry gone: the stone in its yard is left lying as an ordinary pile.
  if (building.kind === 'quarry')
    for (const n of world.nodes.values()) if (n.yardOf === building.id) delete n.yardOf;
  if (blocksMovement(building)) markFootprint(world.nav, footprintOf(building), building.pos, -1);
}

/** Whether units walk around this node (standing trees, deposits) or over it (felled trees, piles). */
export function nodeBlocks(node: ResourceNode): boolean {
  return RESOURCE_NODE_DEFS[node.kind].blocks && !node.felled;
}

/** Removes a resource node (e.g. depleted), freeing the ground it blocked. */
export function removeResourceNode(world: World, node: ResourceNode): void {
  world.nodes.delete(node.id);
  if (nodeBlocks(node)) markFootprint(world.nav, RESOURCE_NODE_DEFS[node.kind].footprint, node.pos, -1);
}

export function spawnResourceNode(
  world: World,
  kind: ResourceNodeKind,
  pos: Vec2,
  amount: number = RESOURCE_NODE_DEFS[kind].amount,
  stage: TreeStage = 'mature',
): ResourceNode {
  const node: ResourceNode = {
    id: world.nextEntityId++,
    kind,
    pos: copyVec2(pos),
    amount,
    stage,
    growthTicks: 0,
    felled: false,
    work: 0,
    idleTicks: 0,
    resting: false,
    watered: 0,
  };
  world.nodes.set(node.id, node);
  if (nodeBlocks(node)) markFootprint(world.nav, RESOURCE_NODE_DEFS[kind].footprint, node.pos, 1);
  return node;
}

// ---------------------------------------------------------------- queries

export function getPlayer(world: World, id: PlayerId): Player {
  const player = world.players[id];
  if (!player) throw new Error(`Unknown player ${id}`);
  return player;
}

/** How many units the player's finished buildings can house. */
/** All the room the player has, every kind of unit together (each kind's own room: sim/housing.ts). */
export function populationCap(world: World, playerId: PlayerId): number {
  let total = 0;
  for (const b of world.buildings.values()) {
    if (b.owner !== playerId || !b.complete) continue;
    const def = BUILDING_DEFS[b.kind];
    if (def.population > 0) total += def.population + populationBonus(world, playerId, b.kind);
    for (const level of def.levels?.slice(0, b.level - 1) ?? []) total += level.population;
  }
  // The founders' camp: room for the people a new game starts with, before any house (user,
  // 2026-12-26: "by default you start with 2 so make it so").
  return Math.max(total, FOUNDING.campRoom);
}

/** Units the player has plus the ones already ordered (paid, in a queue). */
export function populationUsed(world: World, playerId: PlayerId): number {
  let used = 0;
  for (const u of world.units.values()) if (u.owner === playerId) used++;
  for (const b of world.buildings.values()) if (b.owner === playerId) used += b.queue.length;
  return used;
}

/** True while a unit is inside a building (retraining): hidden, not selectable, not pushed around. */
export function isInside(unit: Unit): boolean {
  return (
    (unit.task.kind === 'train' && unit.task.phase === 'training') ||
    (unit.task.kind === 'study' && unit.task.phase === 'studying') ||
    (unit.task.kind === 'drill' && unit.task.phase === 'drilling') ||
    (unit.task.kind === 'garrison' && unit.task.phase === 'inside') ||
    (unit.task.kind === 'rest' && unit.task.phase === 'inside')
  );
}

/** The player's town level: the highest finished town hall's level (0 without one). */
export function hallLevel(world: World, playerId: PlayerId): number {
  let level = 0;
  for (const b of world.buildings.values())
    if (b.owner === playerId && b.kind === 'townHall' && b.complete) level = Math.max(level, b.level);
  return level;
}

/**
 * A side job (building, studying) is over: go back to what the unit was doing
 * before (`Unit.resume`), or idle.
 */
export function resumeWork(unit: Unit): void {
  const resume = unit.resume;
  unit.resume = null;
  unit.path = null;
  if (resume?.kind === 'gather') {
    // Start the loop over (the node may be gone; gathering retargets then).
    unit.task = { ...resume, phase: unit.cargo ? 'toDropoff' : 'toNode', progress: 0 };
  } else {
    unit.task = resume ?? { kind: 'idle' };
  }
}

/** Nearest node yielding `resource` within `maxDistance` of `from` (optionally not saplings). */
export function findNearestNode(
  world: World,
  resource: ResourceType,
  from: Vec2,
  maxDistance: number,
  skipSaplings = false,
): ResourceNode | undefined {
  let best: ResourceNode | undefined;
  let bestDistSq = maxDistance * maxDistance;
  for (const node of world.nodes.values()) {
    if (RESOURCE_NODE_DEFS[node.kind].resource !== resource) continue;
    if (skipSaplings && node.stage === 'sapling') continue;
    const d = distanceSq(from, node.pos);
    if (d < bestDistSq) {
      best = node;
      bestDistSq = d;
    }
  }
  return best;
}
