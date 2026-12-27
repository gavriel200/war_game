/**
 * The alarm bell (ALARM in config.ts, Player.alarm in the Rules tab): enemy
 * fighters near the town ring it, villagers out of doors run into the
 * nearest town hall, and at the all-clear they go back to what they were
 * doing. Scouts out and about shelter too; soldiers and lookouts never do.
 *
 * Scouts on a guard post (lookouts) and the crews of manned watchtowers listen further: an enemy
 * fighter in a lookout's sight, or within a manned tower's `WATCHTOWER.sight`, rings the bell too. With the call to arms on (Player.rally), the bell also sends every soldier on a
 * post, on patrol or standing idle at the enemy nearest the town; at the all-clear they go back
 * to their posts.
 */
import { ALARM, SAFE_HOUSE, safeHouseRoom, secondsToTicks, UNIT_DEFS, WATCHTOWER } from '../config';
import { distanceSq } from '../core/vec2';
import type { Building, Player, Unit, UnitTask } from '../types';
import type { Vec2 } from '../core/vec2';
import { isInside, type World } from '../world';
import { callOut } from './posts';
import { atWar } from '../relations';
import { isUnlocked } from '../tech';

/** The bell listens this often (ticks). */
const ALARM_CHECK = 10;

export function alarmSystem(world: World): void {
  if (world.tick % ALARM_CHECK !== 0) return;
  for (const player of world.players) {
    // The bell and the horn are researched at the War Tent (user, 2026-12-27): no bell, no
    // sheltering; no horn, no call to arms.
    const hasBell = isUnlocked(world, player.id, 'alarmBell');
    const hasHorn = isUnlocked(world, player.id, 'warHorn');
    if (!hasHorn) player.horn = false;
    if (player.alarm === 'off' || !hasBell) {
      if (player.alarmQuiet >= 0) allClear(world, player);
      // The horn still calls soldiers on the enemy as it grows (no bell, no sheltering).
      if (player.horn) {
        const foe = enemyNear(world, player, ALARM.radius.far);
        if (foe) callToArms(world, player, foe);
      }
      continue;
    }
    const radius = ALARM.radius[player.alarm];
    const ringing = player.alarmQuiet >= 0;
    const near = enemyNear(world, player, ringing ? radius + ALARM.clearMargin : radius);
    if (near) {
      if (!ringing) ring(world, player);
      player.alarmQuiet = 0;
      if ((player.rally !== 'off' && hasHorn) || player.horn) callToArms(world, player, near);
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
    if (!atWar(world, u.owner, player.id) || UNIT_DEFS[u.kind].damage <= 0 || isInside(u)) continue;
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

/** A fighter's weight in a fight: health times blows a second (for the measured response). */
export function fightPower(unit: Unit): number {
  const def = UNIT_DEFS[unit.kind];
  if (def.damage <= 0) return 0;
  return Math.max(0, unit.hp) * (def.damage / def.attackSeconds);
}

/** The enemy fighters threatening the town: within `radius` of its buildings or seen by its watch. */
function threats(world: World, player: Player, radius: number, foe: Unit): Unit[] {
  const out: Unit[] = [];
  const r2 = (radius + ALARM.clearMargin) ** 2;
  const mine: Building[] = [];
  for (const b of world.buildings.values()) if (b.owner === player.id && !b.line) mine.push(b);
  for (const u of world.units.values()) {
    if (!atWar(world, u.owner, player.id) || UNIT_DEFS[u.kind].damage <= 0 || isInside(u)) continue;
    if (u === foe || distanceSq(u.pos, foe.pos) < 100 || mine.some((b) => distanceSq(u.pos, b.pos) <= r2))
      out.push(u);
  }
  return out;
}

/**
 * The call to arms (Player.rally), measured (user: "send only as many soldiers as the attack
 * needs, the rest keep their posts"): soldiers on a post, on patrol or idle, nearest the enemy
 * first, are called until their strength is `ALARM.response` times the threat's (fightPower);
 * they march on `foe` (charge) or to the muster point on its side of the town (muster),
 * remembering their post. If the threat grows, more are called. Those already called who stand
 * idle again go on to the enemy nearest the town now (or its muster point).
 */
function callToArms(world: World, player: Player, foe: Unit | null): void {
  const hall = townHallOf(world, player);
  const target = !foe
    ? hall
      ? { x: hall.pos.x, z: hall.pos.z + 6 }
      : { x: 0, z: 0 }
    : player.rally === 'muster'
      ? musterPoint(world, player, foe.pos)
      : { x: foe.pos.x, z: foe.pos.z };
  let need = 0;
  if (foe)
    for (const t of threats(world, player, ALARM.radius[player.alarm === 'off' ? 'near' : player.alarm], foe))
      need += fightPower(t);
  // With no enemy near, the horn calls everyone to the hall.
  need = foe ? need * ALARM.response : Infinity;
  let have = 0;
  const free: Unit[] = [];
  for (const unit of world.units.values()) {
    if (unit.owner !== player.id) continue;
    const called = player.called.some((c) => c.unitId === unit.id);
    if (called) {
      have += fightPower(unit);
      if (unit.task.kind === 'idle') {
        unit.task = { kind: 'attackMove', target: { ...target } };
        unit.path = null;
      }
      continue;
    }
    if (answersCall(unit)) free.push(unit);
  }
  // Nearest the enemy first (ties by id, so the same soldiers answer every time).
  const at = foe ? foe.pos : target;
  free.sort((a, b) => distanceSq(a.pos, at) - distanceSq(b.pos, at) || a.id - b.id);
  for (const unit of free) {
    if (have >= need) break;
    have += fightPower(unit);
    player.called.push({ unitId: unit.id, task: structuredClone(unit.task) });
    unit.task = { kind: 'attackMove', target: { ...target } };
    unit.resume = null;
    unit.path = null;
  }
}

/** The horn blown (Player.horn): the call to arms now, on the enemy nearest the town if any. */
export function hornCall(world: World, player: Player): void {
  callToArms(world, player, enemyNear(world, player, ALARM.radius.far) ?? null);
}

/**
 * Soldiers the call to arms or the horn sent go back to their posts (unless given other orders
 * meanwhile); the horn falls silent.
 */
export function standDown(world: World, player: Player): void {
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
  player.horn = false;
}

/** The player's first finished town hall. */
function townHallOf(world: World, player: Player): Building | undefined {
  for (const b of world.buildings.values())
    if (b.owner === player.id && b.kind === 'townHall' && b.complete) return b;
  return undefined;
}

/**
 * Workers, miners, builders and scouts: the people the bell sends in (user: "take workers and
 * scouts to safety"); a scout keeping watch on a guard post (a lookout) stays at its post.
 */
function shelters(unit: Unit): boolean {
  if (unit.kind === 'scout' || unit.kind === 'mountedScout') return unit.task.kind !== 'guard';
  return unit.kind === 'worker' || unit.kind === 'miner' || unit.kind === 'builder';
}

/**
 * Where a villager shelters: the nearest finished Safe House with room (user, 2026-12-26: "a place
 * for the people to run when there is an attack"), or else the nearest town hall with room; when
 * every place is full, nowhere (they stay out: build more shelter).
 * `taken` counts who is already sent to each Safe House this ring.
 */
function nearestShelter(world: World, unit: Unit, taken: Map<number, number>): Building | undefined {
  let best: Building | undefined;
  let bestSq = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== unit.owner || b.kind !== 'safeHouse' || !b.complete) continue;
    if ((taken.get(b.id) ?? 0) >= safeHouseRoom(b.level)) continue;
    const d = distanceSq(b.pos, unit.pos);
    if (d < bestSq) {
      best = b;
      bestSq = d;
    }
  }
  if (best) {
    taken.set(best.id, (taken.get(best.id) ?? 0) + 1);
    return best;
  }
  return nearestHall(world, unit, taken);
}

/** The nearest finished town hall of the unit's owner with room (SAFE_HOUSE.hallPerLevel a level). */
function nearestHall(world: World, unit: Unit, taken: Map<number, number>): Building | undefined {
  let best: Building | undefined;
  let bestSq = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== unit.owner || b.kind !== 'townHall' || !b.complete) continue;
    if ((taken.get(b.id) ?? 0) >= SAFE_HOUSE.hallPerLevel * b.level) continue;
    const d = distanceSq(b.pos, unit.pos);
    if (d < bestSq) {
      best = b;
      bestSq = d;
    }
  }
  if (best) taken.set(best.id, (taken.get(best.id) ?? 0) + 1);
  return best;
}

/** Rings the bell: every villager out of doors runs into the nearest shelter, remembering its job. */
function ring(world: World, player: Player): void {
  player.sheltered = [];
  // Who is already in each Safe House (rang before, or sent in), so none is overfilled.
  const taken = new Map<number, number>();
  for (const u of world.units.values())
    if (u.owner === player.id && u.task.kind === 'rest')
      taken.set(u.task.buildingId, (taken.get(u.task.buildingId) ?? 0) + 1);
  for (const unit of world.units.values()) {
    if (unit.owner !== player.id || !shelters(unit) || isInside(unit)) continue;
    const t = unit.task;
    if (t.kind === 'rest' || t.kind === 'train' || t.kind === 'study') continue;
    const hall = nearestShelter(world, unit, taken);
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
  standDown(world, player);
  const count = player.sheltered.length;
  player.sheltered = [];
  player.alarmQuiet = -1;
  world.events.push({ type: 'alarm', playerId: player.id, ringing: false, sheltered: count });
}
