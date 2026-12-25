/**
 * Standing orders (user: "rules that allow to take fighter units and place
 * them for guard or patrol, and see all the rules and who they are for").
 *
 * A post is a player's rule: guard a spot, or patrol a round of points,
 * with the soldiers on it (Player.posts). A guard stands near its spot
 * (spread round it) and goes for any enemy that comes within the post's
 * radius; a patrol walks its points in a loop and fights whatever it meets
 * on the way. Either way, once the fight is over the soldier goes back to
 * its post (its `resume` is the post task). A soldier is on one post at a
 * time; giving it any other order takes it off.
 *
 * Villagers sent into a town hall by the alarm bell (systems/alarm.ts) walk in
 * and wait there (the rest task) until the all-clear or a call out.
 */
import { doorSpot, footprintOf } from '../buildings';
import { INTERACTION_MARGIN, secondsToTicks, UNIT_DEFS } from '../config';
import { HEX_DIRS, HEX_DIRS_TURNED } from '../core/hex';
import { distance, distanceSq, type Vec2 } from '../core/vec2';
import type { GuardTask, PatrolTask, Player, Post, RestTask, Unit } from '../types';
import type { World } from '../world';
import { nearestEnemy } from './combat';
import { approach, moveAlong } from './movement';

export function postsSystem(world: World): void {
  const scan = secondsToTicks(0.5);
  for (const unit of world.units.values()) {
    const t = unit.task;
    if (t.kind === 'guard') updateGuard(world, unit, t, scan);
    else if (t.kind === 'patrol') updatePatrol(world, unit, t, scan);
    else if (t.kind === 'rest') updateRest(world, unit, t);
  }
  // Rules lose the soldiers that have fallen or been given other orders.
  for (const player of world.players) prunePosts(world, player);
}

/** A post by id, for its owner. */
export function postOf(world: World, owner: number, id: number): Post | undefined {
  return world.players[owner]?.posts.find((p) => p.id === id);
}

/** Where on its post a soldier stands: spread round the spot, by its place in the post's list. */
export function guardSpot(post: Post, unit: Unit): Vec2 {
  const at = post.points[0] ?? { x: 0, z: 0 };
  const i = Math.max(0, post.unitIds.indexOf(unit.id));
  if (i === 0) return at;
  // Rings of six round the spot, 1.3 m apart, every other ring turned by 30° (table, no trig).
  const ring = Math.ceil(i / 6);
  const dir = (ring % 2 === 0 ? HEX_DIRS : HEX_DIRS_TURNED)[(i - 1) % 6] ?? { x: 1, z: 0 };
  return { x: at.x + dir.x * 1.3 * ring, z: at.z + dir.z * 1.3 * ring };
}

function updateGuard(world: World, unit: Unit, task: GuardTask, scan: number): void {
  const post = postOf(world, unit.owner, task.postId);
  if (!post) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  const at = post.points[0] ?? unit.pos;
  // Lookouts (scouts) only watch; fighters go for anyone coming within the post's radius.
  if (UNIT_DEFS[unit.kind].damage > 0 && (world.tick + unit.id) % scan === 0) {
    // Anyone coming within the post's radius of the spot, seen from where it stands.
    const foe = nearestEnemy(world, unit, post.radius + distance(unit.pos, at));
    if (foe && distance(foe.pos, at) <= post.radius) {
      unit.resume = task;
      unit.task = { kind: 'attack', targetId: foe.id };
      unit.path = null;
      return;
    }
  }
  const spot = guardSpot(post, unit);
  if (distanceSq(unit.pos, spot) > 0.5 * 0.5 && moveAlong(world, unit, spot, 0.3) === 'stuck')
    unit.path = null;
}

function updatePatrol(world: World, unit: Unit, task: PatrolTask, scan: number): void {
  const post = postOf(world, unit.owner, task.postId);
  if (!post || post.points.length === 0) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  if ((world.tick + unit.id) % scan === 0) {
    const foe = nearestEnemy(world, unit, UNIT_DEFS[unit.kind].sight);
    if (foe) {
      unit.resume = task;
      unit.task = { kind: 'attack', targetId: foe.id };
      unit.path = null;
      return;
    }
  }
  const target = post.points[task.index % post.points.length] ?? unit.pos;
  const result = moveAlong(world, unit, target, 0.8);
  if (result !== 'moving') {
    task.index = (task.index + 1) % post.points.length;
    unit.path = null;
  }
}

function updateRest(world: World, unit: Unit, task: RestTask): void {
  const hall = world.buildings.get(task.buildingId);
  if (!hall || !hall.complete) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  if (task.phase !== 'toBuilding') return;
  const result = approach(world, unit, footprintOf(hall), hall.pos, INTERACTION_MARGIN);
  if (result === 'arrived') task.phase = 'inside';
  else if (result === 'stuck') unit.task = { kind: 'idle' };
}

/** Calls a sheltering villager out of its hall: it comes out at the door, idle. */
export function callOut(world: World, unit: Unit): void {
  if (unit.task.kind !== 'rest') return;
  const hall = world.buildings.get(unit.task.buildingId);
  if (hall && unit.task.phase === 'inside') {
    const door = doorSpot(world, hall);
    unit.pos = { x: door.x, z: door.z };
    unit.prevPos = { x: door.x, z: door.z };
  }
  unit.task = { kind: 'idle' };
  unit.path = null;
}

/** Soldiers still on the post: alive, and on it (or fighting from it). */
export function onPost(world: World, post: Post): Unit[] {
  const out: Unit[] = [];
  for (const id of post.unitIds) {
    const u = world.units.get(id);
    if (!u) continue;
    // Called to arms by the bell: still on the post it goes back to at the all-clear.
    const called = world.players[u.owner]?.called.find((c) => c.unitId === u.id);
    const t = called ? called.task : u.task.kind === 'attack' ? u.resume : u.task;
    if ((t?.kind === 'guard' || t?.kind === 'patrol') && t.postId === post.id) out.push(u);
  }
  return out;
}

function prunePosts(world: World, player: Player): void {
  if (world.tick % 20 !== 0 || player.posts.length === 0) return;
  for (const post of player.posts) post.unitIds = onPost(world, post).map((u) => u.id);
  // A rule with nobody left on it goes away.
  player.posts = player.posts.filter((p) => p.unitIds.length > 0);
}
