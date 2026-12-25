/**
 * The alarm bell (ALARM in config.ts, Player.alarm in the Rules tab): enemy
 * fighters near the town ring it, villagers out of doors run into the
 * nearest town hall, and at the all-clear they go back to what they were
 * doing. Soldiers and scouts never shelter.
 *
 * Scouts on a guard post (lookouts) and the crews of manned watchtowers listen further: an enemy
 * fighter in a lookout's sight, or within a manned tower's `WATCHTOWER.sight`, rings the bell too. With the call to arms on (Player.rally), the bell also sends every soldier on a
 * post, on patrol or standing idle at the enemy nearest the town; at the all-clear they go back
 * to their posts.
 */
import { ALARM, secondsToTicks, UNIT_DEFS, WATCHTOWER } from '../config';
import { distanceSq } from '../core/vec2';
import type { Building, Player, Unit, UnitTask } from '../types';
import type { Vec2 } from '../core/vec2';
import { isInside, type World } from '../world';
import { callOut } from './posts';

/** The bell listens this often (ticks). */
const ALARM_CHECK = 10;

export function alarmSystem(world: World): void {
  if (world.tick % ALARM_CHECK !== 0) return;
  for (const player of world.players) {
    if (player.alarm === 'off') {
      if (player.alarmQuiet >= 0) allClear(world, player);
      continue;
    }
    const radius = ALARM.radius[player.alarm];
    const ringing = player.alarmQuiet >= 0;
    const near = enemyNear(world, player, ringing ? radius + ALARM.clearMargin : radius);
    if (near) {
      if (!ringing) ring(world, player);
      player.alarmQuiet = 0;
      if (player.rally !== 'off') callToArms(world, player, near);
    } else if (ringing) {
      player.alarmQuiet += ALARM_CHECK;
      if (player.alarmQuiet >= secondsToTicks(ALARM.clearSeconds)) allClear(world, player);
    }
  }
}

/**
 * The enemy fighter that rings the bell: the one nearest the player's buildings within `radius`
 * m of any of them, or (none such) the nearest one a lookout scout sees; undefined: all quiet.
 */
function enemyNear(world: World, player: Player, radius: number): Unit | undefined {
  const mine: Building[] = [];
  for (const b of world.buildings.values()) if (b.owner === player.id && !b.line) mine.push(b);
  if (mine.length === 0) return undefined;
  const lookouts: Unit[] = [];
  // Manned watchtowers keep watch too (their crew climbed in): what they see rings the bell.
  const towers: Vec2[] = [];
  for (const u of world.units.values()) {
    if (u.owner !== player.id) continue;
    if (u.kind === 'scout' && u.task.kind === 'guard') lookouts.push(u);
    if (u.task.kind === 'garrison' && u.task.phase === 'inside') {
      const t = world.buildings.get(u.task.buildingId);
      if (t?.complete) towers.push(t.pos);
    }
  }
  const r2 = radius * radius;
  const sight2 = UNIT_DEFS.scout.sight * UNIT_DEFS.scout.sight;
  const tower2 = WATCHTOWER.sight * WATCHTOWER.sight;
  let best: Unit | undefined;
  let bestSq = Infinity;
  let seen: Unit | undefined;
  for (const u of world.units.values()) {
    if (u.owner === player.id || UNIT_DEFS[u.kind].damage <= 0 || isInside(u)) continue;
    for (const b of mine) {
      const d = distanceSq(u.pos, b.pos);
      if (d <= r2 && d < bestSq) {
        best = u;
        bestSq = d;
      }
    }
    if (!seen && lookouts.some((s) => distanceSq(s.pos, u.pos) <= sight2)) seen = u;
    if (!seen && towers.some((t) => distanceSq(t, u.pos) <= tower2)) seen = u;
  }
  return best ?? seen;
}

/** Soldiers the call to arms sends: fighters on a post, on patrol or idle, out of doors (not scouts). */
function answersCall(unit: Unit): boolean {
  if (UNIT_DEFS[unit.kind].damage <= 0 || isInside(unit)) return false;
  const k = unit.task.kind;
  return k === 'guard' || k === 'patrol' || k === 'idle';
}

/**
 * Where the army gathers against an enemy at `threat`: inside the town on that side, as far out
 * as its buildings reach (by the towers and walls, not out in the open).
 */
function musterPoint(world: World, player: Player, threat: Vec2): Vec2 {
  let hall: Building | undefined;
  let reach = 6;
  for (const b of world.buildings.values())
    if (b.owner === player.id && b.kind === 'townHall' && b.complete) hall = hall ?? b;
  if (!hall) return { x: threat.x, z: threat.z };
  for (const b of world.buildings.values())
    if (b.owner === player.id && !b.line && b.kind !== 'gate')
      reach = Math.max(reach, Math.hypot(b.pos.x - hall.pos.x, b.pos.z - hall.pos.z));
  const dx = threat.x - hall.pos.x;
  const dz = threat.z - hall.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const r = Math.min(d, reach * 0.75);
  return { x: hall.pos.x + (dx / d) * r, z: hall.pos.z + (dz / d) * r };
}

/**
 * The call to arms (Player.rally): every soldier on a post, on patrol or idle marches on `foe`
 * (charge) or to the muster point on its side of the town (muster), remembering its post; those
 * already called who stand idle again go on to the enemy nearest the town now (or its muster point).
 */
function callToArms(world: World, player: Player, foe: Unit): void {
  const target =
    player.rally === 'muster' ? musterPoint(world, player, foe.pos) : { x: foe.pos.x, z: foe.pos.z };
  for (const unit of world.units.values()) {
    if (unit.owner !== player.id) continue;
    const called = player.called.some((c) => c.unitId === unit.id);
    if (called) {
      if (unit.task.kind === 'idle') {
        unit.task = { kind: 'attackMove', target: { ...target } };
        unit.path = null;
      }
      continue;
    }
    if (!answersCall(unit)) continue;
    player.called.push({ unitId: unit.id, task: structuredClone(unit.task) });
    unit.task = { kind: 'attackMove', target: { ...target } };
    unit.resume = null;
    unit.path = null;
  }
}

/** Workers, miners and builders: the people the bell sends in. */
function shelters(unit: Unit): boolean {
  return unit.kind === 'worker' || unit.kind === 'miner' || unit.kind === 'builder';
}

/** The nearest finished town hall of the unit's owner. */
function nearestHall(world: World, unit: Unit): Building | undefined {
  let best: Building | undefined;
  let bestSq = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== unit.owner || b.kind !== 'townHall' || !b.complete) continue;
    const d = distanceSq(b.pos, unit.pos);
    if (d < bestSq) {
      best = b;
      bestSq = d;
    }
  }
  return best;
}

/** Rings the bell: every villager out of doors runs into the nearest hall, remembering its job. */
function ring(world: World, player: Player): void {
  player.sheltered = [];
  for (const unit of world.units.values()) {
    if (unit.owner !== player.id || !shelters(unit) || isInside(unit)) continue;
    const t = unit.task;
    if (t.kind === 'rest' || t.kind === 'train' || t.kind === 'study') continue;
    const hall = nearestHall(world, unit);
    if (!hall) continue;
    const back: UnitTask = t.kind === 'idle' ? { kind: 'idle' } : structuredClone(t);
    player.sheltered.push({ unitId: unit.id, task: back });
    unit.task = { kind: 'rest', buildingId: hall.id, phase: 'toBuilding' };
    unit.path = null;
  }
  player.alarmQuiet = 0;
  world.events.push({
    type: 'alarm',
    playerId: player.id,
    ringing: true,
    sheltered: player.sheltered.length,
  });
}

/** The all-clear: those the bell sent in come out and go back to their jobs. */
function allClear(world: World, player: Player): void {
  for (const { unitId, task } of player.sheltered) {
    const unit = world.units.get(unitId);
    // Only those still sheltering (anyone given new orders meanwhile keeps them).
    if (!unit || unit.task.kind !== 'rest') continue;
    callOut(world, unit);
    unit.task = task;
    unit.path = null;
  }
  // Soldiers the call to arms sent go back to their posts (unless given other orders meanwhile).
  for (const { unitId, task } of player.called) {
    const unit = world.units.get(unitId);
    if (!unit) continue;
    const k = unit.task.kind;
    if (k !== 'attackMove' && k !== 'attack' && k !== 'idle') continue;
    unit.task = task;
    unit.resume = null;
    unit.path = null;
  }
  player.called = [];
  const count = player.sheltered.length;
  player.sheltered = [];
  player.alarmQuiet = -1;
  world.events.push({ type: 'alarm', playerId: player.id, ringing: false, sheltered: count });
}
