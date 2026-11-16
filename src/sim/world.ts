/**
 * The World: the complete simulation state, plus spawning and query helpers.
 *
 * Rules:
 * - Only the simulation (sim/) mutates a World. Other layers read it, and
 *   change it only by enqueueing Commands.
 * - Iterate entity Maps in insertion order; that order is deterministic.
 */
import type { Command } from './commands';
import {
  BUILDING_DEFS,
  DEFAULT_MAP_LAYOUT,
  type MapLayoutId,
  RESOURCE_NODE_DEFS,
  STARTING_STOCKPILE,
} from './config';
import { createRng, type Rng } from './core/rng';
import { copyVec2, distanceSq, type Vec2 } from './core/vec2';
import { buildNavGrid, markBlocker, type NavGrid } from './nav/navGrid';
import { createTerrainSpec, type TerrainSpec } from './terrain';
import type {
  Building,
  BuildingKind,
  EntityId,
  Player,
  PlayerId,
  ResourceNode,
  ResourceNodeKind,
  ResourceType,
  SimEvent,
  Unit,
  UnitKind,
} from './types';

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
  /** Walkability and movement costs (terrain + blockers). */
  readonly nav: NavGrid;
  /** Commands applied at the start of the next tick. */
  commandQueue: Command[];
  /** Events emitted during the most recent tick. */
  events: SimEvent[];
}

export function createWorld(seed: number, layout: MapLayoutId = DEFAULT_MAP_LAYOUT): World {
  const terrain = createTerrainSpec(seed, layout);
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
    nav: buildNavGrid(terrain),
    commandQueue: [],
    events: [],
  };
}

/** Blocked radius = footprint minus a margin, so units can still reach the edge. */
const BUILDING_BLOCK_MARGIN = 0.4;
const NODE_BLOCK_MARGIN = 0.2;

// ---------------------------------------------------------------- spawning

export function addPlayer(world: World, name: string, color: number): Player {
  const player: Player = { id: world.players.length, name, color, stockpile: { ...STARTING_STOCKPILE } };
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
    cargo: null,
    path: null,
  };
  world.units.set(unit.id, unit);
  return unit;
}

export function spawnBuilding(world: World, kind: BuildingKind, owner: PlayerId, pos: Vec2): Building {
  const building: Building = { id: world.nextEntityId++, kind, owner, pos: copyVec2(pos) };
  world.buildings.set(building.id, building);
  markBlocker(world.nav, building.pos, BUILDING_DEFS[kind].radius - BUILDING_BLOCK_MARGIN, 1);
  return building;
}

/** Removes a resource node (e.g. depleted), freeing its cells if it blocked movement. */
export function removeResourceNode(world: World, node: ResourceNode): void {
  world.nodes.delete(node.id);
  const def = RESOURCE_NODE_DEFS[node.kind];
  if (def.blocksMovement) markBlocker(world.nav, node.pos, def.radius - NODE_BLOCK_MARGIN, -1);
}

export function spawnResourceNode(
  world: World,
  kind: ResourceNodeKind,
  pos: Vec2,
  amount: number = RESOURCE_NODE_DEFS[kind].amount,
): ResourceNode {
  const node: ResourceNode = { id: world.nextEntityId++, kind, pos: copyVec2(pos), amount };
  world.nodes.set(node.id, node);
  const def = RESOURCE_NODE_DEFS[kind];
  if (def.blocksMovement) markBlocker(world.nav, node.pos, def.radius - NODE_BLOCK_MARGIN, 1);
  return node;
}

// ---------------------------------------------------------------- queries

export function getPlayer(world: World, id: PlayerId): Player {
  const player = world.players[id];
  if (!player) throw new Error(`Unknown player ${id}`);
  return player;
}

/**
 * Total storage for `resource`: the sum of what the player's buildings hold.
 * Storage buildings and upgrades will raise it later.
 */
export function storageCapacity(world: World, playerId: PlayerId, resource: ResourceType): number {
  let total = 0;
  for (const b of world.buildings.values()) {
    if (b.owner === playerId) total += BUILDING_DEFS[b.kind].storage[resource] ?? 0;
  }
  return total;
}

/** Room left in the player's storage for `resource` (never negative). */
export function storageFree(world: World, playerId: PlayerId, resource: ResourceType): number {
  return Math.max(
    0,
    storageCapacity(world, playerId, resource) - getPlayer(world, playerId).stockpile[resource],
  );
}

/** Nearest node yielding `resource` within `maxDistance` of `from`. */
export function findNearestNode(
  world: World,
  resource: ResourceType,
  from: Vec2,
  maxDistance: number,
): ResourceNode | undefined {
  let best: ResourceNode | undefined;
  let bestDistSq = maxDistance * maxDistance;
  for (const node of world.nodes.values()) {
    if (RESOURCE_NODE_DEFS[node.kind].resource !== resource) continue;
    const d = distanceSq(from, node.pos);
    if (d < bestDistSq) {
      best = node;
      bestDistSq = d;
    }
  }
  return best;
}

/** Nearest building owned by `owner` that accepts `resource`. */
export function findNearestDropoff(
  world: World,
  owner: PlayerId,
  resource: ResourceType,
  from: Vec2,
): Building | undefined {
  let best: Building | undefined;
  let bestDistSq = Infinity;
  for (const building of world.buildings.values()) {
    if (building.owner !== owner) continue;
    if (!BUILDING_DEFS[building.kind].dropOff.includes(resource)) continue;
    const d = distanceSq(from, building.pos);
    if (d < bestDistSq) {
      best = building;
      bestDistSq = d;
    }
  }
  return best;
}
