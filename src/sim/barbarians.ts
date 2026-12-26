/**
 * Barbarians (user, 2026-12-26: "other than AI players, AI barbarians that don't really build
 * much: a small base, they just gather stuff; they'd be the ones to sometimes attack, and you get a
 * bonus from killing them and taking their stored resources; no diplomacy with them").
 *
 * They are the raiders' people (systems/raids.ts sends the raids from their village). Small camps
 * round the map (MapLayout.barbarianCamps) each keep a store with goods in it, a couple of
 * gatherers who chop and quarry nearby, and a guard. The village gets gatherers too. They never
 * make peace (sim/relations.ts treats the raiders as always at war). Burning a camp's store or the
 * village hall pays a bounty to whoever struck last, besides the goods spilled from their stores.
 *
 * Deterministic: fixed spots, ids in insertion order, thinking on a fixed tick.
 */
import { BARBARIANS, POSTS, RESOURCE_NODE_DEFS, secondsToTicks, UNIT_DEFS } from './config';
import { distanceSq, type Vec2 } from './core/vec2';
import { storeOrDrop } from './dismantle';
import { createGatherTask } from './systems/gathering';
import { raidersId, villageHall } from './systems/raids';
import type { Building, ResourceNode, ResourceType } from './types';
import { removeResourceNode, spawnBuilding, spawnUnit, type World } from './world';

/** Whether this player is the barbarians (the raiders). */
export function isBarbarian(world: World, owner: number): boolean {
  return world.players[owner]?.name === 'Raiders';
}

/** Sets up the small camps of the map (once), and gatherers for the village. */
export function addBarbarianCamps(world: World): void {
  const id = raidersId(world);
  if (
    [...world.buildings.values()].some((b) => b.owner === id && b.kind === 'storehouse' && isCamp(world, b))
  )
    return;
  for (const spot of world.terrain.barbarianCamps) {
    // Clear the camp's ground of trees and stones.
    for (const n of [...world.nodes.values()])
      if (distanceSq(n.pos, spot) < 6 * 6) removeResourceNode(world, n);
    const store = spawnBuilding(world, 'storehouse', id, spot);
    store.accepts = ['wood', 'stone', 'gold'];
    store.store.wood = BARBARIANS.stock.wood;
    store.store.stone = BARBARIANS.stock.stone;
    store.store.gold = BARBARIANS.stock.gold;
    for (let i = 0; i < BARBARIANS.gatherers; i++)
      spawnUnit(world, 'worker', id, { x: spot.x - 1 + i * 2, z: spot.z + 3.5 });
    const guards = BARBARIANS.guards.map((k, i) =>
      spawnUnit(world, k, id, { x: spot.x - 1 + i * 2, z: spot.z + 5 }),
    );
    const player = world.players[id];
    if (player) {
      const post = {
        id: world.nextEntityId++,
        kind: 'guard' as const,
        points: [{ x: spot.x, z: spot.z + 4.5 }],
        radius: POSTS.guardRadius,
        unitIds: guards.map((g) => g.id),
      };
      player.posts.push(post);
      for (const g of guards) g.task = { kind: 'guard', postId: post.id };
    }
  }
  // The village's own gatherers, by its wood store.
  const hall = villageHall(world);
  if (hall)
    for (let i = 0; i < BARBARIANS.gatherers; i++)
      spawnUnit(world, 'worker', id, { x: hall.pos.x - 2 + i * 2, z: hall.pos.z + 8 });
}

/** A barbarian store standing on one of the map's camp spots. */
function isCamp(world: World, b: Building): boolean {
  return world.terrain.barbarianCamps.some((c) => distanceSq(c, b.pos) < 4);
}

/** Keeps the barbarians' gatherers busy: an idle one fetches the nearest goods its store takes. */
export function barbariansSystem(world: World): void {
  const every = secondsToTicks(BARBARIANS.thinkSeconds);
  if (world.tick % every !== 5) return;
  const raiders = world.players.find((p) => p.name === 'Raiders');
  if (!raiders) return;
  const stores = [...world.buildings.values()].filter(
    (b) => b.owner === raiders.id && b.complete && b.kind === 'storehouse',
  );
  if (stores.length === 0) return;
  for (const u of world.units.values()) {
    if (u.owner !== raiders.id || u.kind !== 'worker' || u.task.kind !== 'idle') continue;
    let store = stores[0];
    let best = Infinity;
    for (const s of stores) {
      const d = distanceSq(s.pos, u.pos);
      if (d < best) {
        best = d;
        store = s;
      }
    }
    if (!store) continue;
    const node = nearestGoods(world, store, store.accepts ?? ['wood']);
    if (!node) continue;
    u.task = createGatherTask(world, u, node);
    u.path = null;
  }
}

function nearestGoods(world: World, store: Building, takes: readonly ResourceType[]): ResourceNode | null {
  let best: ResourceNode | null = null;
  let bestD = BARBARIANS.gatherRadius * BARBARIANS.gatherRadius;
  for (const n of world.nodes.values()) {
    const def = RESOURCE_NODE_DEFS[n.kind];
    if (!takes.includes(def.resource) || !UNIT_DEFS.worker.gathers.includes(def.resource)) continue;
    const d = distanceSq(n.pos, store.pos);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/**
 * A barbarian store or the village hall burned: the one who struck last gets the bounty (into
 * their stores, the rest on the ground there), besides what spilled from it.
 */
export function payBounty(world: World, b: Building): void {
  if (b.hitBy === null || !isBarbarian(world, b.owner) || isBarbarian(world, b.hitBy)) return;
  const bounty =
    b.kind === 'townHall'
      ? BARBARIANS.bounty.village
      : b.kind === 'storehouse'
        ? BARBARIANS.bounty.camp
        : null;
  if (!bounty) return;
  storeOrDrop(world, b.hitBy, bounty, b.pos);
  world.events.push({
    type: 'bounty',
    playerId: b.hitBy,
    kind: b.kind,
    goods: { ...bounty },
    pos: { ...b.pos },
  });
}

/** Where a camp stands (for tests and tools). */
export function campSpots(world: World): readonly Vec2[] {
  return world.terrain.barbarianCamps;
}
