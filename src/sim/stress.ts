/**
 * A heavy, busy town for performance work (dev `?stress=N`, sim benchmark):
 * N extra units on top of whatever the world has. Half are workers sent to
 * the trees and deposits around the town, a quarter are your soldiers
 * waiting by the hall, and a quarter are raiders marching on it, so the
 * gathering, pathfinding, separation and combat systems all run at load.
 *
 * Deterministic (no randomness at all): the same world and N give the same load.
 */
import { enqueueCommand } from './commands';
import type { Vec2 } from './core/vec2';
import { raidersId } from './systems/raids';
import type { EntityId, PlayerId, UnitKind } from './types';
import { spawnUnit, type World } from './world';

const SOLDIER_KINDS: readonly UnitKind[] = ['clubman', 'spearman', 'slinger', 'clubman', 'javelineer'];

/** Spots on rings around `center`, `spacing` apart. */
function ringSpot(center: Vec2, i: number, first: number, spacing: number): Vec2 {
  let ring = 0;
  let index = i;
  for (;;) {
    const radius = first + ring * spacing;
    const slots = Math.max(6, Math.floor((2 * Math.PI * radius) / spacing));
    if (index < slots) {
      const angle = (index / slots) * Math.PI * 2;
      return { x: center.x + Math.cos(angle) * radius, z: center.z + Math.sin(angle) * radius };
    }
    index -= slots;
    ring++;
  }
}

export function addStressLoad(world: World, count: number, player: PlayerId): void {
  const hall = [...world.buildings.values()].find((b) => b.owner === player && b.kind === 'townHall');
  const center = hall?.pos ?? { x: 0, z: 0 };
  const workers = Math.floor(count / 2);
  const soldiers = Math.floor(count / 4);
  const raiders = count - workers - soldiers;

  // Workers: spread over the nearest resource nodes, a few to each.
  const nodes = [...world.nodes.values()]
    .filter((n) => n.amount > 0)
    .sort((a, b) => dist2(a.pos, center) - dist2(b.pos, center))
    .slice(0, Math.max(1, Math.ceil(workers / 3)));
  const byNode = new Map<EntityId, EntityId[]>();
  for (let i = 0; i < workers; i++) {
    const u = spawnUnit(world, 'worker', player, ringSpot(center, i, 9, 1.3));
    const node = nodes[i % nodes.length];
    if (!node) continue;
    const list = byNode.get(node.id) ?? [];
    list.push(u.id);
    byNode.set(node.id, list);
  }
  for (const [nodeId, unitIds] of byNode)
    enqueueCommand(world, { type: 'gather', playerId: player, unitIds, nodeId });

  for (let i = 0; i < soldiers; i++) {
    const kind = SOLDIER_KINDS[i % SOLDIER_KINDS.length] ?? 'clubman';
    spawnUnit(world, kind, player, ringSpot({ x: center.x + 14, z: center.z }, i, 1, 1.2));
  }

  const enemy = raidersId(world);
  if (enemy === player || !world.players[enemy]) return;
  const edge = world.terrain.playableHalfSize - 6;
  const from = { x: center.x + edge * 0.7, z: center.z + edge * 0.5 };
  const band: EntityId[] = [];
  for (let i = 0; i < raiders; i++) {
    const kind = SOLDIER_KINDS[(i * 3) % SOLDIER_KINDS.length] ?? 'clubman';
    band.push(spawnUnit(world, kind, enemy, ringSpot(from, i, 1, 1.2)).id);
  }
  // In front of the hall, like a real raid (its center is inside the walls of it).
  const target = { x: center.x, z: center.z + 6 };
  enqueueCommand(world, { type: 'attackMove', playerId: enemy, unitIds: band, target });
}

function dist2(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}
