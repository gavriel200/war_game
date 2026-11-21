/**
 * Fighting. Soldiers (units whose def does damage) attack enemies: any unit
 * of another player. An idle or marching soldier notices the nearest enemy
 * within its sight by itself; one that's hit fights back.
 *
 * Melee closes in to its reach and strikes every `attackSeconds`. Ranged
 * units throw from their reach: the farther the target, the worse the aim
 * (COMBAT.nearAccuracy → farAccuracy), and standing above the target makes
 * the reach longer (below, shorter). Whether a throw hits is rolled on the
 * world's seeded Rng, so fights are deterministic. Damage lands at once;
 * the missile's flight is only shown (SimEvent 'attack').
 *
 * Drill: a soldier sent into its hall (UnitDef.drillsAt) practises inside
 * until fully drilled, then comes out: melee hits harder, ranged aims
 * better (COMBAT.drill).
 */
import { doorSpot, footprintOf } from '../buildings';
import { COMBAT, INTERACTION_MARGIN, secondsToTicks, UNIT_DEFS, WATCHTOWER } from '../config';
import { distance, distanceSq } from '../core/vec2';
import { rngFloat } from '../core/rng';
import { unitStat } from '../tech';
import { terrainHeight } from '../terrain';
import type { AttackTask, Building, DrillTask, GarrisonTask, Unit } from '../types';
import { isInside, resumeWork, type World } from '../world';
import { approach, moveAlong } from './movement';

/** Soldiers fight; workers, miners and builders don't. */
export function fights(unit: Unit): boolean {
  return UNIT_DEFS[unit.kind].damage > 0;
}

export function hostile(a: Unit, b: Unit): boolean {
  return a.owner !== b.owner && a.kind !== 'horse' && b.kind !== 'horse';
}

/** Share (0–1) of a full drill. */
function drillShare(unit: Unit): number {
  return Math.min(1, unit.drilled / secondsToTicks(COMBAT.drill.seconds));
}

/**
 * How far `unit` reaches when standing at its height and aiming at a point
 * `dh` m below it (negative: above it). Melee reach doesn't change.
 */
export function reachFrom(world: World, unit: Unit, dh: number): number {
  const base = unitStat(world, unit.owner, unit.kind, 'range');
  if (!UNIT_DEFS[unit.kind].ranged) return base;
  const bonus = Math.max(COMBAT.maxUphill, Math.min(COMBAT.maxDownhill, dh * COMBAT.downhillPerMeter));
  return base * (1 + bonus);
}

/** Reach against a particular target, from the two heights. */
export function reachAgainst(world: World, unit: Unit, target: Unit): number {
  const dh =
    terrainHeight(world.terrain, unit.pos.x, unit.pos.z) -
    terrainHeight(world.terrain, target.pos.x, target.pos.z);
  return reachFrom(world, unit, dh);
}

/** Body-to-body distance between two units. */
export function gap(a: Unit, b: Unit): number {
  return distance(a.pos, b.pos) - UNIT_DEFS[a.kind].radius - UNIT_DEFS[b.kind].radius;
}

/** Chance (0–1) that a throw over `d` m hits, for a thrower reaching `reach` m. */
export function hitChance(unit: Unit, d: number, reach: number): number {
  const near = reach * COMBAT.nearShare;
  const t = d <= near ? 0 : Math.min(1, (d - near) / Math.max(0.01, reach - near));
  const aim = COMBAT.nearAccuracy + (COMBAT.farAccuracy - COMBAT.nearAccuracy) * t;
  return Math.min(1, aim + COMBAT.drill.aimBonus * drillShare(unit));
}

/** Throwers posted in (or climbing) a watchtower. */
export function garrisonOf(world: World, tower: Building): Unit[] {
  return [...world.units.values()].filter(
    (u) => u.task.kind === 'garrison' && u.task.buildingId === tower.id,
  );
}

/** How many throwers a watchtower holds at its level. */
export function garrisonRoom(tower: Building): number {
  return WATCHTOWER.garrison[Math.min(tower.level, WATCHTOWER.garrison.length) - 1] ?? 0;
}

/** How high a tower's throwers stand (m). */
function towerHeight(tower: Building): number {
  return WATCHTOWER.height[Math.min(tower.level, WATCHTOWER.height.length) - 1] ?? 0;
}

export function combatSystem(world: World): void {
  const scan = secondsToTicks(COMBAT.scanSeconds);
  for (const unit of world.units.values()) {
    if (unit.cooldown > 0) unit.cooldown -= 1;
    if (unit.task.kind === 'drill') {
      updateDrill(world, unit, unit.task);
      continue;
    }
    if (unit.task.kind === 'garrison') {
      updateGarrison(world, unit, unit.task, scan);
      continue;
    }
    if (!fights(unit) || isInside(unit)) continue;
    const task = unit.task;
    if ((task.kind === 'idle' || task.kind === 'attackMove') && (world.tick + unit.id) % scan === 0) {
      const foe = nearestEnemy(world, unit, UNIT_DEFS[unit.kind].sight);
      if (foe) {
        // Marching on afterwards (or standing again).
        unit.resume = task.kind === 'attackMove' ? task : null;
        unit.task = { kind: 'attack', targetId: foe.id };
        unit.path = null;
      }
    }
    if (unit.task.kind === 'attackMove') {
      if (moveAlong(world, unit, unit.task.target, 0.6) !== 'moving') {
        unit.task = { kind: 'idle' };
        unit.path = null;
      }
    } else if (unit.task.kind === 'attack') updateAttack(world, unit, unit.task);
  }
  // The dead fall after everyone has struck this tick.
  for (const unit of [...world.units.values()]) {
    if (unit.hp > 0) continue;
    world.units.delete(unit.id);
    world.events.push({
      type: 'unitDied',
      playerId: unit.owner,
      unitId: unit.id,
      kind: unit.kind,
      pos: { ...unit.pos },
    });
  }
}

function updateAttack(world: World, unit: Unit, task: AttackTask): void {
  const target = world.units.get(task.targetId);
  if (!target || target.hp <= 0 || isInside(target)) {
    resumeWork(unit);
    return;
  }
  const reach = reachAgainst(world, unit, target);
  const d = gap(unit, target);
  const slack = UNIT_DEFS[unit.kind].ranged ? 0 : COMBAT.meleeSlack;
  if (d > reach + slack) {
    // Close in until the target is within reach (a little inside it).
    const stop = reach * 0.9 + UNIT_DEFS[unit.kind].radius + UNIT_DEFS[target.kind].radius;
    moveAlong(world, unit, target.pos, stop);
    return;
  }
  unit.path = null;
  if (unit.cooldown > 0) return;
  strike(world, unit, target, d, reach);
}

function strike(world: World, unit: Unit, target: Unit, d: number, reach: number): void {
  const def = UNIT_DEFS[unit.kind];
  unit.cooldown = secondsToTicks(def.attackSeconds);
  const hit = def.ranged ? rngFloat(world.rng) < hitChance(unit, d, reach) : true;
  if (hit) {
    const bonus = def.ranged ? 1 : 1 + COMBAT.drill.damageBonus * drillShare(unit);
    const damage = unitStat(world, unit.owner, unit.kind, 'damage') * bonus;
    target.hp -= Math.max(1, damage - UNIT_DEFS[target.kind].armor);
  }
  world.events.push({
    type: 'attack',
    attackerId: unit.id,
    targetId: target.id,
    ranged: def.ranged,
    hit,
    from: { ...unit.pos },
    at: hit ? { ...target.pos } : missSpot(world, unit, target),
    flight: def.ranged ? distance(unit.pos, target.pos) / COMBAT.missileSpeed : 0,
  });
  // A soldier that's hit (and isn't already fighting) turns on whoever hit it.
  if (fights(target) && target.task.kind !== 'attack' && !isInside(target)) {
    target.resume = target.task.kind === 'attackMove' ? target.task : null;
    target.task = { kind: 'attack', targetId: unit.id };
    target.path = null;
  }
}

/** Where a miss lands: a little past or short of the target (shown only). */
function missSpot(world: World, unit: Unit, target: Unit): { x: number; z: number } {
  const dx = target.pos.x - unit.pos.x;
  const dz = target.pos.z - unit.pos.z;
  const len = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
  const off = (rngFloat(world.rng) - 0.5) * 3;
  return {
    x: target.pos.x + (dx / len) * off - (dz / len) * off * 0.4,
    z: target.pos.z + (dz / len) * off + (dx / len) * off * 0.4,
  };
}

/** The nearest enemy unit within `range` m (outside buildings), or undefined. */
export function nearestEnemy(world: World, unit: Unit, range: number): Unit | undefined {
  let best: Unit | undefined;
  let bestSq = range * range;
  for (const other of world.units.values()) {
    if (!hostile(unit, other) || other.hp <= 0 || isInside(other)) continue;
    const d = distanceSq(unit.pos, other.pos);
    if (d < bestSq) {
      best = other;
      bestSq = d;
    }
  }
  return best;
}

/**
 * A posted thrower climbs in, then shoots from the top at the nearest enemy
 * in reach: it stands at the tower's position, as high as the tower.
 */
function updateGarrison(world: World, unit: Unit, task: GarrisonTask, scan: number): void {
  const tower = world.buildings.get(task.buildingId);
  if (!tower || !tower.complete) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  if (task.phase === 'toBuilding') {
    const result = approach(world, unit, footprintOf(tower), tower.pos, INTERACTION_MARGIN);
    if (result === 'arrived') {
      task.phase = 'inside';
      unit.pos = { x: tower.pos.x, z: tower.pos.z };
      unit.prevPos = { x: tower.pos.x, z: tower.pos.z };
    } else if (result === 'stuck') unit.task = { kind: 'idle' };
    return;
  }
  if (unit.cooldown > 0 || (world.tick + unit.id) % scan !== 0) return;
  const top = terrainHeight(world.terrain, tower.pos.x, tower.pos.z) + towerHeight(tower);
  let best: Unit | undefined;
  let bestD = Infinity;
  let bestReach = 0;
  for (const foe of world.units.values()) {
    if (!hostile(unit, foe) || foe.hp <= 0 || isInside(foe)) continue;
    const reach = reachFrom(world, unit, top - terrainHeight(world.terrain, foe.pos.x, foe.pos.z));
    const d = gap(unit, foe);
    if (d <= reach && d < bestD) {
      best = foe;
      bestD = d;
      bestReach = reach;
    }
  }
  if (best) strike(world, unit, best, bestD, bestReach);
}

/** Walks into its hall, drills until fully drilled, then comes out at the door. */
function updateDrill(world: World, unit: Unit, task: DrillTask): void {
  const hall = world.buildings.get(task.buildingId);
  if (!hall || !hall.complete || UNIT_DEFS[unit.kind].drillsAt !== hall.kind) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  if (task.phase === 'toBuilding') {
    const result = approach(world, unit, footprintOf(hall), hall.pos, INTERACTION_MARGIN);
    if (result === 'arrived') task.phase = 'drilling';
    else if (result === 'stuck') unit.task = { kind: 'idle' };
    return;
  }
  unit.drilled += 1;
  if (drillShare(unit) < 1) return;
  const door = doorSpot(world, hall);
  unit.task = { kind: 'idle' };
  unit.path = null;
  unit.pos = { x: door.x, z: door.z };
  unit.prevPos = { x: door.x, z: door.z };
}
