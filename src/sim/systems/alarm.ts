/**
 * The alarm bell (ALARM in config.ts, Player.alarm in the Rules tab): enemy
 * fighters near the town ring it, villagers out of doors run into the
 * nearest town hall, and at the all-clear they go back to what they were
 * doing. Soldiers and scouts never shelter.
 */
import { ALARM, secondsToTicks, UNIT_DEFS } from '../config';
import { distanceSq } from '../core/vec2';
import type { Building, Player, Unit, UnitTask } from '../types';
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
    } else if (ringing) {
      player.alarmQuiet += ALARM_CHECK;
      if (player.alarmQuiet >= secondsToTicks(ALARM.clearSeconds)) allClear(world, player);
    }
  }
}

/** Whether an enemy fighter is within `radius` m of any of the player's buildings. */
function enemyNear(world: World, player: Player, radius: number): boolean {
  const mine: Building[] = [];
  for (const b of world.buildings.values()) if (b.owner === player.id) mine.push(b);
  if (mine.length === 0) return false;
  const r2 = radius * radius;
  for (const u of world.units.values()) {
    if (u.owner === player.id || UNIT_DEFS[u.kind].damage <= 0 || isInside(u)) continue;
    for (const b of mine) if (distanceSq(u.pos, b.pos) <= r2) return true;
  }
  return false;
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
  const count = player.sheltered.length;
  player.sheltered = [];
  player.alarmQuiet = -1;
  world.events.push({ type: 'alarm', playerId: player.id, ringing: false, sheltered: count });
}
