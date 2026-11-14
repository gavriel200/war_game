/**
 * Unit movement along navigation paths. `moveAlong` plans a path when the
 * goal changes, walks its waypoints at terrain speed (slower when wading or
 * on steep ground) and reports when the unit has arrived or is stuck.
 */
import { TICK_SECONDS, UNIT_DEFS } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { speedFactor } from '../nav/navGrid';
import { findPath } from '../nav/pathfinding';
import type { Unit } from '../types';
import type { World } from '../world';

/** Distance at which a plain move order counts as arrived. */
const ARRIVE_DISTANCE = 0.05;
/** How close to an intermediate waypoint before heading for the next one. */
const WAYPOINT_REACHED = 0.3;
/** Goals closer than this to the planned goal reuse the current path. */
const SAME_GOAL_SQ = 0.01;

export type MoveResult = 'moving' | 'arrived' | 'stuck';

/** How far `unit` can travel in one tick on normal ground. */
export function unitStepDistance(unit: Unit): number {
  return UNIT_DEFS[unit.kind].speed * TICK_SECONDS;
}

/**
 * Moves `pos` straight toward `target` by at most `maxStep`, stopping
 * `stopDistance` short of it. Returns true once within `stopDistance`.
 */
export function stepToward(pos: Vec2, target: Vec2, maxStep: number, stopDistance: number): boolean {
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist <= stopDistance) return true;

  const remaining = dist - stopDistance;
  const step = Math.min(maxStep, remaining);
  pos.x += (dx / dist) * step;
  pos.z += (dz / dist) * step;
  return step === remaining;
}

/**
 * Walks `unit` toward `goal` along a planned path, ending `stopDistance`
 * from it. 'stuck' means the goal can't be reached from here (the unit has
 * gone as close as possible).
 */
export function moveAlong(world: World, unit: Unit, goal: Vec2, stopDistance: number): MoveResult {
  if (distanceSq(unit.pos, goal) <= stopDistance * stopDistance) {
    unit.path = null;
    return 'arrived';
  }
  if (!unit.path || distanceSq(unit.path.goal, goal) > SAME_GOAL_SQ) {
    const result = findPath(world.nav, unit.pos, goal);
    unit.path = {
      goal: { x: goal.x, z: goal.z },
      waypoints: result.waypoints,
      index: 0,
      complete: result.complete,
    };
  }

  const path = unit.path;
  const terrain = speedFactor(world.nav, unit.pos.x, unit.pos.z);
  const step = unitStepDistance(unit) * (terrain > 0 ? terrain : 1);
  const last = path.waypoints.length - 1;

  if (path.index > last) {
    // Past the planned path: final approach straight to the goal (e.g. a
    // tree or a building edge), unless the goal was unreachable.
    if (!path.complete) return 'stuck';
    return stepToward(unit.pos, goal, step, stopDistance) ? 'arrived' : 'moving';
  }

  const waypoint = path.waypoints[path.index] as Vec2;
  const isLast = path.index === last;
  if (isLast && path.complete) {
    if (stepToward(unit.pos, waypoint, step, stopDistance)) {
      unit.path = null;
      return 'arrived';
    }
    return 'moving';
  }
  if (stepToward(unit.pos, waypoint, step, isLast ? 0.05 : WAYPOINT_REACHED)) path.index++;
  return 'moving';
}

/** Advances units with a plain move order. Gatherers move inside the gathering system. */
export function movementSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'move') continue;
    const result = moveAlong(world, unit, unit.task.target, ARRIVE_DISTANCE);
    if (result !== 'moving') {
      unit.task = { kind: 'idle' };
      unit.path = null;
    }
  }
}
