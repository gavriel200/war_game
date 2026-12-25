/** Helpers for simulation tests. Not imported by game code. */
import { stepWorld } from './simulation';
import { type MapLayoutId, RESOURCE_TYPES } from './config';
import { refund, storedTotal } from './storage';
import { scaleCost } from './cost';
import { checkPlacement } from './buildingPlacement';
import type { Vec2 } from './core/vec2';
import type { BuildingKind, Cost, PlayerId, Stockpile } from './types';
import { addPlayer, createWorld, type World } from './world';

export function runTicks(world: World, ticks: number): void {
  for (let i = 0; i < ticks; i++) stepWorld(world);
}

/** Steps until `predicate` is true. Throws if it takes longer than `maxTicks`. */
export function runUntil(world: World, predicate: (w: World) => boolean, maxTicks = 20_000): number {
  for (let i = 0; i < maxTicks; i++) {
    if (predicate(world)) return i;
    stepWorld(world);
  }
  throw new Error(`Condition not met within ${maxTicks} ticks`);
}

/** Adds `cost` × `times` to the player's storage (setup for tests that buy things). */
export function give(world: World, playerId: PlayerId, cost: Cost, times = 1): void {
  refund(world, playerId, scaleCost(cost, times));
}

/** An empty world with one player (id 0). */
export function createTestWorld(seed = 1, layout?: MapLayoutId): World {
  const world = createWorld(seed, layout);
  addPlayer(world, 'Test', 0xffffff);
  return world;
}

/**
 * The player's resources as a plain-looking object for tests: reading gives
 * the total over all their buildings; writing replaces that resource's total
 * (stored where there's room, the rest in their first building).
 */
export function stockpile(world: World, playerId: PlayerId): Stockpile {
  const view = {} as Stockpile;
  for (const r of RESOURCE_TYPES) {
    Object.defineProperty(view, r, {
      enumerable: true,
      get: () => storedTotal(world, playerId, r),
      set: (amount: number) => {
        for (const b of world.buildings.values()) if (b.owner === playerId) b.store[r] = 0;
        refund(world, playerId, { [r]: amount });
      },
    });
  }
  return view;
}

/**
 * The nearest spot to `near` where player 0 can place `kind` (spiral search): tests place
 * buildings through this, so a change of footprint doesn't break a fixed position.
 */
export function freeSpot(world: World, kind: BuildingKind, near: Vec2): Vec2 {
  for (let d = 0; d <= 12; d += 0.5)
    for (let a = 0; a < 16; a++) {
      const p = {
        x: near.x + Math.cos((a / 16) * Math.PI * 2) * d,
        z: near.z + Math.sin((a / 16) * Math.PI * 2) * d,
      };
      if (checkPlacement(world, 0, kind, p) === 'ok') return p;
    }
  throw new Error('no spot');
}
