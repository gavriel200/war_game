/**
 * Builds starting worlds. Placement uses the world's seeded RNG, so the same
 * seed always produces the same map.
 *
 * The game starts on the tiny starter map (base, 3 workers, a forest, a
 * stone patch, a gold patch). The big frontier map with mountains and a river lives in
 * `frontierScenario.ts` until we come back to it.
 */
import { type MapLayoutId, STARTER_MAP } from './config';
import { createFrontierScenario } from './frontierScenario';
import { placeDeposits, spawnBase, spawnForest } from './placement';
import { spawnHerd } from './systems/horses';
import { addEnemyVillage } from './systems/raids';
import { createWorld, type World } from './world';

/** The starting world for a map layout. */
export function createScenario(layout: MapLayoutId, seed = 1): World {
  if (layout === 'frontier') return createFrontierScenario(seed);
  const world = createStartingScenario(seed);
  addHerds(world);
  // The enemy village stands from the start (raids only come once switched on).
  addEnemyVillage(world);
  return world;
}

/**
 * The starter map's wild horse herds. Kept out of createStartingScenario so
 * tests counting the player's units keep a plain world; the game and the
 * jump-in scenarios add them.
 */
export function addHerds(world: World): void {
  for (const h of STARTER_MAP.pastures) spawnHerd(world, h.center, h.count);
}

/** The starter map: town hall, three workers, a forest, a stone patch and a gold patch. */
export function createStartingScenario(seed = 1): World {
  const world = createWorld(seed, 'starter');
  spawnBase(world);
  for (const f of STARTER_MAP.forests) spawnForest(world, f.center, f.radius, f.count);
  for (const p of STARTER_MAP.depositPatches) placeDeposits(world, p.kind, p.center, p.spread, p.deposits);
  for (const f of STARTER_MAP.outerForests) spawnForest(world, f.center, f.radius, f.count);
  for (const p of STARTER_MAP.outerPatches) placeDeposits(world, p.kind, p.center, p.spread, p.deposits);
  return world;
}
