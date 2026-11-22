/**
 * Horses. Wild herds (units of kind 'horse', owned by the Wild player)
 * graze round their pastures: each horse walks to a seeded spot near the
 * herd's middle, stands a while, moves on. Herds grow back slowly to their
 * size (World.pastures).
 *
 * A Horse Ranch does nothing by itself: a worker sent there wrangles
 * (WrangleTask). It walks to the nearest free wild horse, catches it (the
 * horse stands still meanwhile), leads it home (the horse follows) and puts
 * it in the ranch; with the ranch full, or no horse about, it rests by the
 * ranch and looks again. Two or more horses in a ranch breed: a foal every
 * HORSES.breedSeconds while there's room, grown after HORSES.foalSeconds.
 * Ranch horses are spent on pack horses and mounted soldiers (commands).
 */
import { footprintOf } from '../buildings';
import { HORSES, INTERACTION_MARGIN, secondsToTicks } from '../config';
import { HEX_DIRS } from '../core/hex';
import { distanceSq, type Vec2 } from '../core/vec2';
import { rngFloat } from '../core/rng';
import { isWalkable } from '../nav/navGrid';
import { playerStat } from '../tech';
import type { Building, GrazeTask, Unit, WrangleTask } from '../types';
import { addPlayer, resumeWork, spawnUnit, type World } from '../world';
import { approach, moveAlong, unitStepDistance } from './movement';

export const WILD = { name: 'Wild', color: 0x8a7a62 } as const;

/** The Wild player (owns the herds), made on first need. */
export function wildPlayer(world: World): number {
  return (world.players.find((p) => p.name === WILD.name) ?? addPlayer(world, WILD.name, WILD.color)).id;
}

/** Puts a herd of `count` horses on its pasture and remembers the pasture for regrowth. */
export function spawnHerd(world: World, center: Vec2, count: number): void {
  world.pastures.push({ center: { ...center }, count });
  for (let i = 0; i < count; i++) spawnWildHorse(world, center, i);
}

function spawnWildHorse(world: World, home: Vec2, i: number): Unit {
  const owner = wildPlayer(world);
  const dir = HEX_DIRS[i % 6] ?? { x: 1, z: 0 };
  const at = { x: home.x + dir.x * 2, z: home.z + dir.z * 2 };
  const horse = spawnUnit(world, 'horse', owner, isWalkable(world.nav, at.x, at.z) ? at : home);
  horse.task = { kind: 'graze', home: { ...home }, spot: null, wait: secondsToTicks(1 + i), heldBy: null };
  return horse;
}

/** How many horses a ranch holds at its level (foals count). */
export function ranchRoom(world: World, ranch: Building): number {
  const base = HORSES.ranchRoom[Math.min(ranch.level, HORSES.ranchRoom.length) - 1] ?? 0;
  return base + playerStat(world, ranch.owner, 'ranchRoom');
}

export function horsesSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'graze') updateHorse(world, unit, unit.task);
    else if (unit.task.kind === 'wrangle') updateWrangler(world, unit, unit.task);
  }
  for (const b of world.buildings.values()) if (b.kind === 'ranch' && b.complete) breed(world, b);
  regrowHerds(world);
}

function updateHorse(world: World, horse: Unit, task: GrazeTask): void {
  if (task.heldBy !== null) {
    const holder = world.units.get(task.heldBy);
    const w = holder?.task.kind === 'wrangle' ? holder.task : null;
    if (!holder || !w || w.horseId !== horse.id) {
      task.heldBy = null;
      horse.path = null;
    } else {
      // Caught: it stands; being led home, it follows a step behind.
      if (w.phase === 'leading') moveAlong(world, horse, holder.pos, 1.3);
      return;
    }
  }
  if (task.spot) {
    // Grazing steps are short and in the open: straight there, no path search; blocked, it stops.
    const step = unitStepDistance(world, horse);
    const dx = task.spot.x - horse.pos.x;
    const dz = task.spot.z - horse.pos.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const next =
      d > 0
        ? { x: horse.pos.x + (dx / d) * Math.min(step, d), z: horse.pos.z + (dz / d) * Math.min(step, d) }
        : horse.pos;
    if (d > 0.4 && isWalkable(world.nav, next.x, next.z)) {
      horse.pos.x = next.x;
      horse.pos.z = next.z;
      return;
    }
    task.spot = null;
    const [lo, hi] = HORSES.grazeSeconds;
    task.wait = secondsToTicks(lo + rngFloat(world.rng) * (hi - lo));
    return;
  }
  if (--task.wait > 0) return;
  const a = rngFloat(world.rng) * Math.PI * 2;
  const r = rngFloat(world.rng) * HORSES.wanderRadius;
  const spot = { x: task.home.x + Math.cos(a) * r, z: task.home.z + Math.sin(a) * r };
  if (isWalkable(world.nav, spot.x, spot.z)) task.spot = spot;
  else task.wait = secondsToTicks(1);
}

function updateWrangler(world: World, unit: Unit, task: WrangleTask): void {
  const ranch = world.buildings.get(task.buildingId);
  if (!ranch || !ranch.complete || ranch.kind !== 'ranch') {
    resumeWork(unit);
    return;
  }
  const horse = task.horseId === null ? undefined : world.units.get(task.horseId);
  switch (task.phase) {
    case 'resting':
      if (++task.progress >= secondsToTicks(HORSES.restSeconds)) {
        task.phase = 'toHorse';
        task.progress = 0;
      }
      return;
    case 'toHorse': {
      if (ranch.horses + ranch.foals.length >= ranchRoom(world, ranch)) return rest(task);
      const target = horse && horse.task.kind === 'graze' ? horse : nearestFreeHorse(world, unit.pos);
      if (!target || target.task.kind !== 'graze') return rest(task);
      task.horseId = target.id;
      const result = moveAlong(world, unit, target.pos, 1.0);
      if (result === 'arrived') {
        target.task.heldBy = unit.id;
        target.task.spot = null;
        target.path = null;
        task.phase = 'catching';
        task.progress = 0;
      } else if (result === 'stuck') {
        task.horseId = null;
        rest(task);
      }
      return;
    }
    case 'catching':
      if (!horse) return lost(task);
      if (++task.progress >= secondsToTicks(HORSES.catchSeconds)) task.phase = 'leading';
      return;
    case 'leading': {
      if (!horse) return lost(task);
      const result = approach(world, unit, footprintOf(ranch), ranch.pos, INTERACTION_MARGIN + 0.4);
      if (result === 'stuck') return lost(task);
      if (result !== 'arrived') return;
      world.units.delete(horse.id);
      ranch.horses += 1;
      task.horseId = null;
      task.phase = 'toHorse';
      task.progress = 0;
      return;
    }
  }
}

function rest(task: WrangleTask): void {
  task.phase = 'resting';
  task.progress = 0;
}

function lost(task: WrangleTask): void {
  task.horseId = null;
  task.phase = 'toHorse';
  task.progress = 0;
}

/** The nearest wild horse nobody holds yet (within 80 m). */
function nearestFreeHorse(world: World, from: Vec2): Unit | undefined {
  let best: Unit | undefined;
  let bestSq = 80 * 80;
  for (const u of world.units.values()) {
    if (u.kind !== 'horse' || u.task.kind !== 'graze' || u.task.heldBy !== null) continue;
    // Not one another wrangler is already walking to.
    let taken = false;
    for (const w of world.units.values())
      if (w.task.kind === 'wrangle' && w.task.horseId === u.id) {
        taken = true;
        break;
      }
    if (taken) continue;
    const d = distanceSq(from, u.pos);
    if (d < bestSq) {
      best = u;
      bestSq = d;
    }
  }
  return best;
}

function breed(world: World, ranch: Building): void {
  for (let i = ranch.foals.length - 1; i >= 0; i--) {
    const left = (ranch.foals[i] ?? 0) - 1;
    if (left > 0) ranch.foals[i] = left;
    else {
      ranch.foals.splice(i, 1);
      ranch.horses += 1;
    }
  }
  if (ranch.horses < 2 || ranch.horses + ranch.foals.length >= ranchRoom(world, ranch)) {
    ranch.breeding = 0;
    return;
  }
  if (++ranch.breeding < secondsToTicks(HORSES.breedSeconds)) return;
  ranch.breeding = 0;
  ranch.foals.push(secondsToTicks(HORSES.foalSeconds));
}

/** Every herd grows back a horse now and then, up to its size. */
function regrowHerds(world: World): void {
  if (world.pastures.length === 0 || world.tick % secondsToTicks(HORSES.herdRegrowSeconds) !== 0) return;
  for (const p of world.pastures) {
    let n = 0;
    for (const u of world.units.values())
      if (u.task.kind === 'graze' && u.task.home.x === p.center.x && u.task.home.z === p.center.z) n++;
    if (n < p.count) spawnWildHorse(world, p.center, n);
  }
}
