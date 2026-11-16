/** Helpers for simulation tests. Not imported by game code. */
import { stepWorld } from './simulation';
import type { MapLayoutId } from './config';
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

/** An empty world with one player (id 0). */
export function createTestWorld(seed = 1, layout?: MapLayoutId): World {
  const world = createWorld(seed, layout);
  addPlayer(world, 'Test', 0xffffff);
  return world;
}
