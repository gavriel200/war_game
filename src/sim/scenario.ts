/**
 * Builds starting worlds. Placement uses the world's seeded RNG, so the same
 * seed always produces the same map.
 */
import { BUILDING_DEFS, RESOURCE_NODE_DEFS } from './config';
import { rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import { addPlayer, createWorld, spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

export const PLAYER_COLOR = 0x3a6fd8;

export function createStartingScenario(seed = 1): World {
  const world = createWorld(seed);
  const player = addPlayer(world, 'Player', PLAYER_COLOR);

  const hallPos = world.terrain.baseCenter;
  spawnBuilding(world, 'townHall', player.id, hallPos);

  const front = hallPos.z + BUILDING_DEFS.townHall.radius + 2.5;
  for (const x of [-1.4, 0, 1.4]) {
    spawnUnit(world, 'worker', player.id, { x: hallPos.x + x, z: front });
  }

  spawnForest(world, { x: 20, z: -15 }, 9, 38);
  spawnForest(world, { x: -22, z: 14 }, 5.5, 14);

  return world;
}

/**
 * Scatters up to `count` trees inside a circle using rejection sampling, so
 * trees keep a minimum spacing and never overlap the start area.
 */
export function spawnForest(world: World, center: Vec2, radius: number, count: number): void {
  const minSpacing = RESOURCE_NODE_DEFS.tree.radius * 3.6;
  const keepClear = BUILDING_DEFS.townHall.radius + 6;
  const placed: Vec2[] = [];

  for (let attempt = 0; attempt < count * 30 && placed.length < count; attempt++) {
    const p = {
      x: center.x + rngRange(world.rng, -radius, radius),
      z: center.z + rngRange(world.rng, -radius, radius),
    };
    if (distanceSq(p, center) > radius * radius) continue;
    if (distanceSq(p, world.terrain.baseCenter) < keepClear * keepClear) continue;
    if (placed.some((q) => distanceSq(p, q) < minSpacing * minSpacing)) continue;
    placed.push(p);
    spawnResourceNode(world, 'tree', p);
  }
}
