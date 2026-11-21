/**
 * Where resources are: every building has a `store`, and that's the only
 * record. A player's total, capacity and spending are all computed from the
 * stores of their buildings (deterministic order: building insertion order).
 *
 * Capacity is per building and resource: the building def's storage (plus
 * research bonuses later), for finished buildings only. A storehouse holds
 * only the resources ticked in its `accepts` filter.
 */
import { BUILDING_DEFS, RESOURCE_TYPES } from './config';
import { distanceSq, type Vec2 } from './core/vec2';
import { storageBonus } from './tech';
import type { Building, Cost, PlayerId, ResourceType, Stockpile } from './types';
import type { World } from './world';

export function emptyStockpile(): Stockpile {
  return { wood: 0, stone: 0, gold: 0 };
}

/** Whether this building takes `resource` at all (def, and a storehouse's filter). */
export function accepts(building: Building, resource: ResourceType): boolean {
  if (!BUILDING_DEFS[building.kind].dropOff.includes(resource)) return false;
  return building.accepts === null || building.accepts.includes(resource);
}

/**
 * How much of `resource` this building can hold, research included (0 while
 * under construction or filtered out).
 */
export function buildingCapacity(world: World, building: Building, resource: ResourceType): number {
  if (!building.complete || !accepts(building, resource)) return 0;
  const def = BUILDING_DEFS[building.kind];
  const base = def.storage[resource] ?? 0;
  if (base <= 0) return 0;
  // Hot path (every gatherer, every tick): plain loop, no allocation.
  let levels = 0;
  const defs = def.levels;
  if (defs) for (let i = 0; i < building.level - 1; i++) levels += defs[i]?.storage?.[resource] ?? 0;
  return base + levels + storageBonus(world, building.owner, building.kind, resource);
}

/** Room left for `resource` in this building (never negative). */
export function buildingFree(world: World, building: Building, resource: ResourceType): number {
  return Math.max(0, buildingCapacity(world, building, resource) - building.store[resource]);
}

/** The player's total of each resource, over all their buildings. */
export function playerStock(world: World, playerId: PlayerId): Stockpile {
  const total = emptyStockpile();
  for (const b of world.buildings.values()) {
    if (b.owner !== playerId) continue;
    for (const r of RESOURCE_TYPES) total[r] += b.store[r];
  }
  return total;
}

export function storedTotal(world: World, playerId: PlayerId, resource: ResourceType): number {
  let total = 0;
  for (const b of world.buildings.values()) if (b.owner === playerId) total += b.store[resource];
  return total;
}

/** Total room for `resource` over the player's finished buildings. */
export function storageCapacity(world: World, playerId: PlayerId, resource: ResourceType): number {
  let total = 0;
  for (const b of world.buildings.values())
    if (b.owner === playerId) total += buildingCapacity(world, b, resource);
  return total;
}

/** Room left for `resource` anywhere (never negative). */
export function storageFree(world: World, playerId: PlayerId, resource: ResourceType): number {
  let free = 0;
  for (const b of world.buildings.values())
    if (b.owner === playerId) free += buildingFree(world, b, resource);
  return free;
}

export function canAfford(world: World, playerId: PlayerId, cost: Cost): boolean {
  return RESOURCE_TYPES.every((r) => storedTotal(world, playerId, r) >= (cost[r] ?? 0));
}

/** Player's buildings, `first` (if given) leading, the rest in insertion order. */
function storesInOrder(world: World, playerId: PlayerId, first?: Building): Building[] {
  const list: Building[] = first && first.owner === playerId ? [first] : [];
  for (const b of world.buildings.values()) if (b.owner === playerId && b !== first) list.push(b);
  return list;
}

/**
 * Takes `cost` out of the player's stores (from `first` before the others).
 * Returns false and takes nothing if they don't have it all.
 */
export function pay(world: World, playerId: PlayerId, cost: Cost, first?: Building): boolean {
  if (!canAfford(world, playerId, cost)) return false;
  const stores = storesInOrder(world, playerId, first);
  for (const r of RESOURCE_TYPES) {
    let left = cost[r] ?? 0;
    for (const b of stores) {
      if (left <= 0) break;
      const take = Math.min(left, b.store[r]);
      b.store[r] -= take;
      left -= take;
    }
  }
  return true;
}

/**
 * Puts resources back (a refund, a dev gift): into stores with room first
 * (`first` leading), and whatever doesn't fit into `first` or the player's
 * first building anyway, so nothing is lost.
 */
export function refund(world: World, playerId: PlayerId, cost: Cost, first?: Building): void {
  const stores = storesInOrder(world, playerId, first);
  for (const r of RESOURCE_TYPES) {
    let left = cost[r] ?? 0;
    for (const b of stores) {
      if (left <= 0) break;
      const put = Math.min(left, buildingFree(world, b, r));
      b.store[r] += put;
      left -= put;
    }
    const overflow = stores[0];
    if (left > 0 && overflow) overflow.store[r] += left;
  }
}

/** Takes up to `amount` of `resource` out of `building`; returns how much came out. */
export function takeFrom(building: Building, resource: ResourceType, amount: number): number {
  const take = Math.min(amount, building.store[resource]);
  building.store[resource] -= take;
  return take;
}

/** Nearest building of `owner` (other than `except`) that has some `resource` stored. */
export function findSource(
  world: World,
  owner: PlayerId,
  resource: ResourceType,
  from: Vec2,
  except?: Building,
): Building | undefined {
  let best: Building | undefined;
  let bestDist = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== owner || b === except || b.store[resource] <= 0) continue;
    const d = distanceSq(from, b.pos);
    if (d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

/** Puts up to `amount` into `building` (as room allows); returns how much went in. */
export function storeInto(world: World, building: Building, resource: ResourceType, amount: number): number {
  const put = Math.min(amount, buildingFree(world, building, resource));
  building.store[resource] += put;
  return put;
}

/**
 * Nearest finished building of `owner` that takes `resource` and has room
 * for it; if all are full, the nearest one that takes it (so a gatherer
 * still heads home and finds out). Undefined if nothing takes it.
 */
export function findDropoff(
  world: World,
  owner: PlayerId,
  resource: ResourceType,
  from: Vec2,
): Building | undefined {
  let best: Building | undefined;
  let bestDist = Infinity;
  let fallback: Building | undefined;
  let fallbackDist = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== owner || buildingCapacity(world, b, resource) <= 0) continue;
    const d = distanceSq(from, b.pos);
    if (d < fallbackDist) {
      fallback = b;
      fallbackDist = d;
    }
    if (buildingFree(world, b, resource) > 0 && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best ?? fallback;
}
