/**
 * Military sense shared by the scripted player and the enemy commander
 * (user: "check more logic for ai simulations and enemies strategy both in
 * self building / guarding / attacking"): how strong a band is, where the
 * enemy threatens us, which of their buildings can be reached without
 * breaking a wall. Pure reads of the World; deterministic (insertion order,
 * no randomness).
 */
import { UNIT_DEFS } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { cellIndex } from '../nav/navGrid';
import { regionLabels } from '../nav/regions';
import { unitStat } from '../tech';
import type { Building, EntityId, PlayerId, Unit } from '../types';
import { isInside, type World } from '../world';
import { atWar } from '../relations';

/** Whether the unit can fight (wild horses, workers and scouts can't). */
export function isFighter(u: Unit): boolean {
  return UNIT_DEFS[u.kind].damage > 0;
}

/**
 * A unit's fighting worth: damage per second times the health it has left.
 * Two units of half the worth each match one of the full worth.
 */
export function unitPower(world: World, u: Unit): number {
  if (!isFighter(u)) return 0;
  const def = UNIT_DEFS[u.kind];
  const dps = unitStat(world, u.owner, u.kind, 'damage') / Math.max(0.1, def.attackSeconds);
  return dps * Math.max(0, u.hp);
}

export function bandPower(world: World, units: Iterable<Unit>): number {
  let sum = 0;
  for (const u of units) sum += unitPower(world, u);
  return sum;
}

export interface Threat {
  /** Middle of the enemy fighters near us. */
  center: Vec2;
  units: Unit[];
  power: number;
}

/**
 * Enemy fighters within `radius` m of any of `player`'s buildings, as one
 * threat (the raid comes as one band). Null when there are none.
 */
export function threatNear(world: World, player: PlayerId, radius: number): Threat | null {
  const mine = [...world.buildings.values()].filter((b) => b.owner === player && !b.line);
  if (mine.length === 0) return null;
  const r2 = radius * radius;
  const units: Unit[] = [];
  for (const u of world.units.values()) {
    if (!atWar(world, u.owner, player) || !isFighter(u) || isInside(u) || u.hp <= 0) continue;
    if (mine.some((b) => distanceSq(b.pos, u.pos) <= r2)) units.push(u);
  }
  if (units.length === 0) return null;
  let x = 0;
  let z = 0;
  for (const u of units) {
    x += u.pos.x;
    z += u.pos.z;
  }
  return { center: { x: x / units.length, z: z / units.length }, units, power: bandPower(world, units) };
}

/**
 * `target`'s buildings that `who`'s people can walk up to from `from`
 * without breaking a wall (same nav region as a cell next to them), nearest
 * first: raiders go for the outlying stores and workshops before the walls.
 */
export function reachableBuildings(world: World, who: PlayerId, target: PlayerId, from: Vec2): Building[] {
  const labels = regionLabels(world.nav, who);
  const start = labels[cellIndex(world.nav, from.x, from.z)] ?? 0;
  if (start === 0) return [];
  const out: Building[] = [];
  for (const b of world.buildings.values()) {
    if (b.owner !== target || b.line || !b.complete) continue;
    if (touchesRegion(world, labels, start, b)) out.push(b);
  }
  return out.sort((a, b) => distanceSq(a.pos, from) - distanceSq(b.pos, from) || a.id - b.id);
}

/** Whether any cell on a ring just outside the building lies in `region`. */
function touchesRegion(world: World, labels: Int32Array, region: number, b: Building): boolean {
  const r = UNIT_DEFS.clubman.radius + 1.6 + Math.max(1, b.kind === 'townHall' ? 4 : 2.5);
  const steps: readonly [number, number][] = [
    [1, 0],
    [0.7, 0.7],
    [0, 1],
    [-0.7, 0.7],
    [-1, 0],
    [-0.7, -0.7],
    [0, -1],
    [0.7, -0.7],
  ];
  for (const [dx, dz] of steps) {
    const k = cellIndex(world.nav, b.pos.x + dx * r, b.pos.z + dz * r);
    if (k >= 0 && labels[k] === region) return true;
  }
  return false;
}

/** Ids of `units`, for commands. */
export function ids(units: readonly Unit[]): EntityId[] {
  return units.map((u) => u.id);
}
