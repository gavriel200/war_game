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
 *
 * Buildings fight back with nothing but take blows (BUILDING_COMBAT): a
 * soldier with no enemy in sight attacks enemy buildings it sees; one
 * marching on a town that finds the way shut by a wall breaks down the gate
 * or knocks a hole in the wall (sim/walls.ts). A building whose health runs
 * out is destroyed (what it held spills out, as when demolished for nothing).
 */
import { buildingArmor, buildingHp, doorSpot, footprintOf } from '../buildings';
import {
  BUILDING_COMBAT,
  COMBAT,
  INTERACTION_MARGIN,
  secondsToTicks,
  UNIT_DEFS,
  WATCHTOWER,
  WALLS,
  counterBonus,
} from '../config';
import { distance, distanceSq, type Vec2 } from '../core/vec2';
import { atWar } from '../relations';
import { rngFloat } from '../core/rng';
import { dismantleBuilding } from '../dismantle';
import { footprintDistance } from '../footprint';
import { isUnlocked, unitStat } from '../tech';
import { terrainHeight } from '../terrain';
import { payBounty } from '../barbarians';
import type {
  AttackTask,
  BreachTask,
  Building,
  DrillTask,
  GarrisonTask,
  Unit,
  WallGuardTask,
} from '../types';
import {
  breachAt,
  damageWall,
  enemyWallNear,
  nearestOnSegment,
  wallArmor,
  wallTier,
  wallWalkNear,
} from '../walls';
import { isInside, resumeWork, type World } from '../world';
import { approach, moveAlong, withinReach } from './movement';
import { unitSight } from '../hawks';
import { engage, stanceOf } from '../stances';
import { flankFactor } from '../flanking';

/** Soldiers fight; workers, miners and builders don't. */
export function fights(unit: Unit): boolean {
  return UNIT_DEFS[unit.kind].damage > 0;
}

export function hostile(world: World, a: Unit, b: Unit): boolean {
  return a.kind !== 'horse' && b.kind !== 'horse' && atWar(world, a.owner, b.owner);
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

/**
 * Chance (0–1) that a throw over `d` m hits: sure up close, less with every metre beyond
 * (COMBAT.aim), so the longer the throw the likelier the miss; drill steadies the aim.
 */
export function hitChance(unit: Unit, d: number): number {
  const a = COMBAT.aim;
  const aim = Math.max(a.floor, a.near - Math.max(0, d - a.nearDist) * a.perMeter);
  return Math.min(1, aim + COMBAT.drill.aimBonus * drillShare(unit));
}

/**
 * How high above the ground a unit stands (user, 2026-12-26: "high ground can also be achieved by
 * going on top of a watchtower or a wall"): a tower's deck for its crew, the wall-walk for its
 * guards, else 0. Counts toward the high-ground edge like a hill does.
 */
export function standingHeight(world: World, unit: Unit): number {
  const t = unit.task;
  if (t.kind === 'garrison' && t.phase === 'inside') {
    const tower = world.buildings.get(t.buildingId);
    return tower ? (WATCHTOWER.height[Math.min(tower.level, WATCHTOWER.height.length) - 1] ?? 0) : 0;
  }
  if (t.kind === 'wallGuard' && t.phase === 'onWall') return WALLS.walkHeight;
  return 0;
}

/** Damage factor for striking from `dh` m above the target (negative: from below). */
export function highGroundFactor(dh: number): number {
  const h = COMBAT.highGround;
  return 1 + Math.max(h.min, Math.min(h.max, dh * h.perMeter));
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
  // Old ruins weather away.
  if (world.tick % 100 === 0 && world.ruins.length > 0) {
    const gone = world.tick - secondsToTicks(BUILDING_COMBAT.ruinSeconds);
    for (let i = world.ruins.length - 1; i >= 0; i--)
      if ((world.ruins[i]?.tick ?? 0) < gone) world.ruins.splice(i, 1);
  }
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
    if (unit.task.kind === 'wallGuard') {
      updateWallGuard(world, unit, unit.task, scan);
      continue;
    }
    if (!fights(unit) || isInside(unit)) continue;
    const task = unit.task;
    if (
      (task.kind === 'idle' || task.kind === 'attackMove' || task.kind === 'breach') &&
      (world.tick + unit.id) % scan === 0
    ) {
      const sight = unitSight(unit);
      // People first; with nobody about, enemy buildings in sight (not while breaking through a wall).
      const foe =
        nearestEnemy(world, unit, sight) ??
        (task.kind === 'breach' ? undefined : nearestEnemyBuilding(world, unit, sight));
      // Holding its ground, it takes on only people it can already reach (no walking to a building).
      const target = foe ? world.units.get(foe.id) : undefined;
      const inReach =
        stanceOf(world, unit) !== 'hold' ||
        task.kind !== 'idle' ||
        (target !== undefined && gap(unit, target) <= reachAgainst(world, unit, target) + COMBAT.meleeSlack);
      if (foe && inReach) {
        // Marching on afterwards; or by its stance (stances.ts): back to its spot, or standing.
        const e = engage(world, unit, task, foe.id);
        unit.resume = e.after;
        unit.task = e.attack;
        unit.path = null;
      }
    }
    // Battering a building, a fighter turns on anyone who comes close (user: "enemies can kill
    // workers and scouts": the villagers repairing it, a scout watching), then goes back to it.
    if (
      unit.task.kind === 'attack' &&
      (world.tick + unit.id) % scan === 0 &&
      world.buildings.has(unit.task.targetId)
    ) {
      const near = nearestEnemy(world, unit, COMBAT.siegeGuard);
      if (near) {
        unit.resume = unit.resume ?? { ...unit.task };
        unit.task = { kind: 'attack', targetId: near.id };
        unit.path = null;
      }
    }
    if (unit.task.kind === 'attackMove') {
      const result = moveAlong(world, unit, unit.task.target, 0.6);
      if (result === 'stuck') breakThrough(world, unit, unit.task.target);
      else if (result === 'arrived') {
        const face = unit.task.face;
        unit.task = face ? { kind: 'idle', face } : { kind: 'idle' };
        unit.path = null;
      }
    } else if (unit.task.kind === 'attack') updateAttack(world, unit, unit.task);
    else if (unit.task.kind === 'breach') updateBreach(world, unit, unit.task);
  }
  // Buildings with no health left fall (after everyone has struck).
  for (const b of [...world.buildings.values()]) {
    if (b.damage <= 0 || buildingHp(b) > 0) continue;
    destroyBuilding(world, b);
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
  const building = world.buildings.get(task.targetId);
  if (building) {
    updateSiege(world, unit, building);
    return;
  }
  const target = world.units.get(task.targetId);
  if (!target || target.hp <= 0 || isInside(target) || !hostile(world, unit, target)) {
    resumeWork(unit);
    return;
  }
  const reach = reachAgainst(world, unit, target);
  const d = gap(unit, target);
  const slack = UNIT_DEFS[unit.kind].ranged ? 0 : COMBAT.meleeSlack;
  // By its stance: holding, it lets a foe out of reach go; defending, it breaks off a long chase.
  if (
    d > reach + slack &&
    (task.hold || (task.leash && distance(unit.pos, task.leash) > COMBAT.defendLeash))
  ) {
    unit.path = null;
    resumeWork(unit);
    return;
  }
  if (d > reach + slack) {
    // Close in until the target is within reach (a little inside it).
    const stop = reach * 0.9 + UNIT_DEFS[unit.kind].radius + UNIT_DEFS[target.kind].radius;
    if (moveAlong(world, unit, target.pos, stop) === 'stuck') {
      // Out of reach (behind a wall, across the river): break in if there's
      // a wall or gate at hand, else let it go and carry on.
      unit.path = null;
      if (!breakThrough(world, unit, target.pos, false)) resumeWork(unit);
    }
    return;
  }
  // Skirmishers fall back while they reload (user: "ranged beats spear… each unit a job"): a
  // thrower with a hand-to-hand fighter at its heels steps away instead of standing to be hit,
  // and throws again when ready; only the faster horsemen can pin it down.
  if (
    !task.hold &&
    unit.cooldown > 0 &&
    UNIT_DEFS[unit.kind].ranged &&
    !UNIT_DEFS[target.kind].ranged &&
    UNIT_DEFS[target.kind].damage > 0 &&
    (isUnlocked(world, unit.owner, 'skirmish')
      ? d < COMBAT.skirmishGap
      : d < COMBAT.kite.gap &&
        unitStat(world, target.owner, target.kind, 'speed') <
          unitStat(world, unit.owner, unit.kind, 'speed') * COMBAT.kite.slower)
  ) {
    const dx = unit.pos.x - target.pos.x;
    const dz = unit.pos.z - target.pos.z;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    const away = {
      x: unit.pos.x + (dx / len) * COMBAT.kite.step,
      z: unit.pos.z + (dz / len) * COMBAT.kite.step,
    };
    if (moveAlong(world, unit, away, 0.3) !== 'stuck') return;
  }
  unit.path = null;
  if (unit.cooldown > 0) return;
  strike(world, unit, target, d);
}

function strike(world: World, unit: Unit, target: Unit, d: number): void {
  const def = UNIT_DEFS[unit.kind];
  unit.cooldown = secondsToTicks(def.attackSeconds);
  // A thrower caught hand to hand fights with a knife: it can't miss, but hurts less.
  const knife = def.ranged && d <= COMBAT.closeQuarters.within;
  const thrown = def.ranged && !knife;
  const hit = thrown ? rngFloat(world.rng) < hitChance(unit, d) : true;
  if (hit) {
    const bonus = def.ranged ? 1 : 1 + COMBAT.drill.damageBonus * drillShare(unit);
    const dh =
      terrainHeight(world.terrain, unit.pos.x, unit.pos.z) +
      standingHeight(world, unit) -
      terrainHeight(world.terrain, target.pos.x, target.pos.z) -
      standingHeight(world, target);
    const damage =
      unitStat(world, unit.owner, unit.kind, 'damage') *
      bonus *
      (knife ? COMBAT.closeQuarters.damage : counterBonus(unit.kind, target.kind)) *
      highGroundFactor(dh) *
      flankFactor(world, target, unit.pos);
    target.hp -= Math.max(1, damage - UNIT_DEFS[target.kind].armor);
  }
  world.events.push({
    type: 'attack',
    attackerId: unit.id,
    targetId: target.id,
    ranged: thrown,
    hit,
    from: { ...unit.pos },
    at: hit ? { ...target.pos } : missSpot(world, unit, target),
    flight: thrown ? distance(unit.pos, target.pos) / COMBAT.missileSpeed : 0,
  });
  // A soldier that's hit (and isn't already fighting) turns on whoever hit it. One holding its
  // ground answers as a Defensive one would (user, 2026-12-28: "do attack, but show you are being
  // attacked"; Hold Ground is only the first stance): it fights back, breaks off a long chase and
  // walks back to its spot. The alerts show the fight (ui/alerts.ts).
  if (
    fights(target) &&
    target.task.kind === 'idle' &&
    stanceOf(world, target) === 'hold' &&
    !isInside(target)
  ) {
    const e = engage(world, target, target.task, unit.id, 'defensive');
    target.resume = e.after;
    target.task = e.attack;
    target.path = null;
  } else if (fights(target) && target.task.kind !== 'attack' && !isInside(target)) {
    target.resume = keepsAfterFight(target.task) ? target.task : null;
    target.task = { kind: 'attack', targetId: unit.id };
    target.path = null;
  }
}

/** Closes in on an enemy building and strikes it when in reach. */
function updateSiege(world: World, unit: Unit, b: Building): void {
  if (!atWar(world, b.owner, unit.owner) || buildingHp(b) <= 0) {
    resumeWork(unit);
    return;
  }
  const def = UNIT_DEFS[unit.kind];
  const reach = unitStat(world, unit.owner, unit.kind, 'range');
  const footprint = footprintOf(b);
  const slack = def.ranged ? 0 : COMBAT.meleeSlack;
  if (!withinReach(unit, footprint, b.pos, reach + slack)) {
    const result = approach(world, unit, footprint, b.pos, def.ranged ? reach * 0.85 : INTERACTION_MARGIN);
    if (result === 'stuck') {
      // Can't get at it (behind a wall): break through on the way.
      unit.path = null;
      breakThrough(world, unit, b.pos);
    }
    return;
  }
  unit.path = null;
  if (unit.cooldown > 0) return;
  unit.cooldown = secondsToTicks(def.attackSeconds);
  const d = footprintDistance(footprint, b.pos, unit.pos) - def.radius;
  // A building is a big target: easy to hit.
  const hit = def.ranged ? rngFloat(world.rng) < Math.min(1, hitChance(unit, d) + 0.3) : true;
  const at = nearestPointOf(b, unit.pos);
  if (hit) {
    b.damage += buildingDamage(world, unit, buildingArmor(b));
    b.hitBy = unit.owner;
  }
  world.events.push({
    type: 'attack',
    attackerId: unit.id,
    targetId: b.id,
    ranged: def.ranged,
    hit,
    from: { ...unit.pos },
    at,
    flight: def.ranged ? distance(unit.pos, at) / COMBAT.missileSpeed : 0,
  });
}

/** Damage a blow does to a building or wall with `armor` (thrown missiles do a share). */
function buildingDamage(world: World, unit: Unit, armor: number): number {
  const def = UNIT_DEFS[unit.kind];
  const share = def.ranged ? BUILDING_COMBAT.rangedShare : 1 + COMBAT.drill.damageBonus * drillShare(unit);
  return Math.max(1, unitStat(world, unit.owner, unit.kind, 'damage') * share - armor);
}

/** Roughly where on a building a blow from `from` lands (its edge toward the attacker). */
function nearestPointOf(b: Building, from: Vec2): Vec2 {
  const d = Math.max(0.01, distance(from, b.pos));
  const edge = Math.max(0, d - footprintDistance(footprintOf(b), b.pos, from));
  return { x: b.pos.x + ((from.x - b.pos.x) / d) * edge, z: b.pos.z + ((from.z - b.pos.z) / d) * edge };
}

/**
 * The way to `goal` is shut: go for the nearest enemy gate within reach of
 * where it stopped, else knock a hole in the nearest enemy wall; with
 * neither about, stand (`idleIfNone`) or carry on as it was. True when it
 * found something to break.
 */
function breakThrough(world: World, unit: Unit, goal: Vec2, idleIfNone = true): boolean {
  const gate = nearestEnemyGate(world, unit, 6);
  if (gate) {
    unit.resume = unit.task.kind === 'attackMove' ? unit.task : { kind: 'attackMove', target: { ...goal } };
    unit.task = { kind: 'attack', targetId: gate.id };
    unit.path = null;
    return true;
  }
  const wall = enemyWallNear(world, unit.owner, unit.pos, 3.5);
  if (wall) {
    unit.resume = unit.task.kind === 'attackMove' ? unit.task : { kind: 'attackMove', target: { ...goal } };
    unit.task = { kind: 'breach', at: wall.point };
    unit.path = null;
    return true;
  }
  if (idleIfNone) {
    unit.task = { kind: 'idle' };
    unit.path = null;
  }
  return false;
}

function nearestEnemyGate(world: World, unit: Unit, range: number): Building | undefined {
  let best: Building | undefined;
  let bestSq = range * range;
  for (const b of world.buildings.values()) {
    if (b.kind !== 'gate' || !atWar(world, b.owner, unit.owner) || !b.complete) continue;
    const d = distanceSq(unit.pos, b.pos);
    if (d < bestSq) {
      best = b;
      bestSq = d;
    }
  }
  return best;
}

/** Strikes the wall at `task.at` until it gives way, then marches on. */
function updateBreach(world: World, unit: Unit, task: BreachTask): void {
  const wall = enemyWallNear(world, unit.owner, task.at, 0.8);
  if (!wall) {
    resumeWork(unit);
    return;
  }
  const def = UNIT_DEFS[unit.kind];
  const reach = unitStat(world, unit.owner, unit.kind, 'range');
  const d = nearestOnSegment(wall.segment, unit.pos).distance - def.radius;
  if (d > reach + (def.ranged ? 0 : COMBAT.meleeSlack) + 0.4) {
    if (moveAlong(world, unit, task.at, def.radius + Math.min(reach, 1.2) + 0.3) === 'stuck')
      unit.path = null;
    return;
  }
  unit.path = null;
  if (unit.cooldown > 0) return;
  unit.cooldown = secondsToTicks(def.attackSeconds);
  const broke = damageWall(
    world,
    wall.segment,
    task.at,
    buildingDamage(world, unit, wallArmor(wallTier(wall.segment))),
  );
  world.events.push({
    type: 'attack',
    attackerId: unit.id,
    targetId: unit.id,
    ranged: def.ranged,
    hit: true,
    from: { ...unit.pos },
    at: { ...task.at },
    flight: def.ranged ? distance(unit.pos, task.at) / COMBAT.missileSpeed : 0,
  });
  if (broke) resumeWork(unit);
}

/** The nearest enemy building (not a road or line site) within `range` m, or undefined. */
export function nearestEnemyBuilding(world: World, unit: Unit, range: number): Building | undefined {
  let best: Building | undefined;
  let bestSq = range * range;
  for (const b of world.buildings.values()) {
    if (!atWar(world, b.owner, unit.owner) || b.line) continue;
    const d = footprintDistance(footprintOf(b), b.pos, unit.pos);
    if (d * d < bestSq) {
      best = b;
      bestSq = d * d;
    }
  }
  return best;
}

/**
 * A building destroyed in battle breaks into rubble: a share of its cost
 * and everything it held lie on the ground round the ruin, for anyone to
 * carry off; a gate leaves a hole in its wall.
 */
export function destroyBuilding(world: World, b: Building): void {
  const pos = { ...b.pos };
  // A finished building leaves its ruin (sites and lines leave only rubble).
  if (b.complete && !b.line)
    world.ruins.push({ kind: b.kind, owner: b.owner, pos: { ...pos }, level: b.level, tick: world.tick });
  // A pulled-down site spills all that was brought to it (user: "they can just steal the part you
  // put into it"); a finished building breaks into a share of its cost.
  dismantleBuilding(world, b, b.complete ? BUILDING_COMBAT.salvageShare : 1, true);
  if (b.kind === 'gate') breachAt(world, pos, WALLS.breachWidth / 2);
  world.events.push({ type: 'buildingDestroyed', playerId: b.owner, buildingId: b.id, kind: b.kind, pos });
  payBounty(world, b);
}

/** Orders a soldier goes back to after a fight: marching on, its guard post, its patrol. */
function keepsAfterFight(task: Unit['task']): boolean {
  return task.kind === 'attackMove' || task.kind === 'guard' || task.kind === 'patrol';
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
  let bestSq = Infinity;
  const hs = COMBAT.highSight;
  const far = range * (1 + hs.max);
  const farSq = far * far;
  let here: number | null = null;
  for (const other of world.units.values()) {
    if (!hostile(world, unit, other) || other.hp <= 0 || isInside(other)) continue;
    const d = distanceSq(unit.pos, other.pos);
    if (d >= bestSq || d > farSq) continue;
    // Looking down from high ground sees further, looking up less (heights only for those near).
    here ??= terrainHeight(world.terrain, unit.pos.x, unit.pos.z);
    const dh = here - terrainHeight(world.terrain, other.pos.x, other.pos.z);
    const r = range * (1 + Math.max(hs.min, Math.min(hs.max, dh * hs.perMeter)));
    if (d > r * r) continue;
    best = other;
    bestSq = d;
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
  for (const foe of world.units.values()) {
    if (!hostile(world, unit, foe) || foe.hp <= 0 || isInside(foe)) continue;
    const reach =
      reachFrom(world, unit, top - terrainHeight(world.terrain, foe.pos.x, foe.pos.z)) *
      (1 + WATCHTOWER.reachBonus);
    const d = gap(unit, foe);
    if (d <= reach && d < bestD) {
      best = foe;
      bestD = d;
    }
  }
  if (best) strike(world, unit, best, bestD);
}

/**
 * A guard on the wall-walk (WallGuardTask): walks to the wall's foot, climbs up onto its spot,
 * then fights from there; comes down if the wall under it is gone.
 */
function updateWallGuard(world: World, unit: Unit, task: WallGuardTask, scan: number): void {
  if (task.phase === 'toWall') {
    const result = moveAlong(world, unit, task.foot, 0.4);
    if (result === 'arrived') {
      task.phase = 'onWall';
      unit.pos = { x: task.spot.x, z: task.spot.z };
      unit.prevPos = { x: task.spot.x, z: task.spot.z };
      unit.path = null;
    } else if (result === 'stuck') unit.task = { kind: 'idle' };
    return;
  }
  if ((world.tick + unit.id) % scan === 0 && !wallWalkNear(world, unit.owner, task.spot, 0.7)) {
    // The wall was broken under it: down to the foot.
    unit.pos = { x: task.foot.x, z: task.foot.z };
    unit.prevPos = { x: task.foot.x, z: task.foot.z };
    unit.task = { kind: 'idle' };
    return;
  }
  if (unit.cooldown > 0 || (world.tick + unit.id) % scan !== 0) return;
  const def = UNIT_DEFS[unit.kind];
  const top = terrainHeight(world.terrain, unit.pos.x, unit.pos.z) + WALLS.walkHeight;
  let best: Unit | undefined;
  let bestD = Infinity;
  for (const foe of world.units.values()) {
    if (!hostile(world, unit, foe) || foe.hp <= 0 || isInside(foe)) continue;
    const reach = def.ranged
      ? reachFrom(world, unit, top - terrainHeight(world.terrain, foe.pos.x, foe.pos.z))
      : WALLS.guardReach;
    const d = gap(unit, foe);
    if (d <= reach && d < bestD) {
      best = foe;
      bestD = d;
    }
  }
  if (best) strike(world, unit, best, bestD);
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
