/**
 * Unit movement along navigation paths. `moveAlong` walks to a point;
 * `approach` walks up to the nearest edge of an obstacle (a tree to chop, a
 * building to drop off at). Both plan a path when the goal changes, walk its
 * waypoints at terrain speed (slower when wading or on steep ground) and
 * report when the unit has arrived or is stuck.
 */
import { TICK_SECONDS, UNIT_DEFS } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { type Footprint, footprintDistance, standPoint } from '../footprint';
import { speedFactor } from '../nav/navGrid';
import { gearDef, unitStat } from '../tech';
import { findPath } from '../nav/pathfinding';
import type { RouteMode, Unit, UnitPath } from '../types';
import type { World } from '../world';

/** Distance at which a plain move order counts as arrived. */
const ARRIVE_DISTANCE = 0.05;
/** How close to an intermediate waypoint before heading for the next one. */
const WAYPOINT_REACHED = 0.3;
/** Goals closer than this to the planned goal reuse the current path. */
const SAME_GOAL_SQ = 0.01;
/**
 * A moving goal (a chased enemy) may drift this share of the remaining
 * distance from the planned one before the path is replanned. Without it a
 * chaser ran A* every tick (its target moves more than 0.1 m per tick),
 * which made fights stall the game.
 */
const DRIFT_SHARE = 0.25;
/**
 * After the grid path, a unit may walk the last stretch to its stand point
 * straight (the stand point's own cell can be blocked: it hugs an obstacle).
 * Only this close, and only for this long; otherwise it's stuck.
 */
const FINAL_APPROACH_RANGE = 1.5;
const FINAL_APPROACH_SECONDS = 1.5;
/**
 * A spot a search just failed to reach (walled in, across deep water) isn't
 * searched again from the same unit for this long, nor any spot this close
 * to it. A failed search visits every reachable cell; raiders chasing people
 * behind a wall ran two a tick and dropped a siege to 6 fps.
 */
const UNREACHABLE_SECONDS = 3;
const UNREACHABLE_RADIUS_SQ = 4 * 4;

export type MoveResult = 'moving' | 'arrived' | 'stuck';

/** How far `unit` can travel in one tick on normal ground (slower when carrying). */
export function unitStepDistance(world: World, unit: Unit): number {
  const speed = unitStat(world, unit.owner, unit.kind, 'speed');
  const load =
    unit.cargo && unit.cargo.amount > 0
      ? Math.min(1, unitStat(world, unit.owner, unit.kind, 'carrySpeed') * gearDef(world, unit).carrySpeed)
      : 1;
  const t = unit.task;
  const pace = (t.kind === 'move' || t.kind === 'attackMove') && t.pace !== undefined ? t.pace : Infinity;
  return Math.min(speed * Math.min(1, load), pace) * TICK_SECONDS;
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
export function moveAlong(
  world: World,
  unit: Unit,
  goal: Vec2,
  stopDistance: number,
  route: RouteMode = 'fastest',
): MoveResult {
  if (distanceSq(unit.pos, goal) <= stopDistance * stopDistance) {
    unit.path = null;
    return 'arrived';
  }
  const cutOff = knownUnreachable(world, unit, goal);
  const current = unit.path && !unit.path.approaching ? unit.path : null;
  // A path that stops short keeps being walked while its goal is still known
  // to be cut off, however the goal drifts (a chased enemy behind a wall).
  const keep = current && (sameGoal(unit, current.goal, goal) || (!current.complete && cutOff));
  if (!keep && cutOff) {
    unit.path = null;
    return 'stuck';
  }
  const path = keep && current ? current : planPath(world, unit, goal, null, route);
  const step = terrainStep(world, unit);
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
    // The last leg heads for the goal itself, which may have drifted a little from the plan.
    if (stepToward(unit.pos, goal, step, stopDistance)) {
      unit.path = null;
      return 'arrived';
    }
    return 'moving';
  }
  if (stepToward(unit.pos, waypoint, step, isLast ? 0.05 : WAYPOINT_REACHED)) path.index++;
  return 'moving';
}

/** Whether a search for `goal` failed lately (see UNREACHABLE_SECONDS). */
function knownUnreachable(world: World, unit: Unit, goal: Vec2): boolean {
  const u = unit.unreachable;
  return (
    u !== null &&
    world.tick - u.tick < UNREACHABLE_SECONDS / TICK_SECONDS &&
    distanceSq(u.at, goal) <= UNREACHABLE_RADIUS_SQ
  );
}

/** Whether a path planned to `planned` still serves `goal` (see DRIFT_SHARE). */
function sameGoal(unit: Unit, planned: Vec2, goal: Vec2): boolean {
  const drift = distanceSq(planned, goal);
  if (drift <= SAME_GOAL_SQ) return true;
  return drift <= DRIFT_SHARE * DRIFT_SHARE * distanceSq(unit.pos, goal);
}

/** True when `unit`'s body is within `margin` of the footprint's nearest edge. */
export function withinReach(unit: Unit, footprint: Footprint, at: Vec2, margin: number): boolean {
  return footprintDistance(footprint, at, unit.pos) - UNIT_DEFS[unit.kind].radius <= margin;
}

/**
 * Walks `unit` up to the footprint placed at `at` until its body is within
 * `margin` of the nearest edge. The stand point is on the side the unit comes
 * from. 'stuck' means it can't get there (e.g. walled in by other obstacles).
 */
export function approach(
  world: World,
  unit: Unit,
  footprint: Footprint,
  at: Vec2,
  margin: number,
): MoveResult {
  const radius = UNIT_DEFS[unit.kind].radius;
  if (withinReach(unit, footprint, at, margin)) {
    unit.path = null;
    return 'arrived';
  }
  let path = unit.path;
  if (!path?.approaching || distanceSq(path.approaching, at) > SAME_GOAL_SQ) {
    // Stand halfway into the margin, so arriving doesn't hinge on rounding.
    path = planPath(world, unit, standPoint(footprint, at, unit.pos, radius + margin * 0.5), at);
  }

  const step = terrainStep(world, unit);
  const last = path.waypoints.length - 1;
  if (path.index <= last) {
    const waypoint = path.waypoints[path.index] as Vec2;
    if (stepToward(unit.pos, waypoint, step, path.index === last ? 0.05 : WAYPOINT_REACHED)) path.index++;
    return 'moving';
  }
  // Final straight stretch; collision keeps the body out of anything in the way.
  path.finalTicks++;
  const tooFar = distanceSq(unit.pos, path.goal) > FINAL_APPROACH_RANGE * FINAL_APPROACH_RANGE;
  if (tooFar || path.finalTicks > FINAL_APPROACH_SECONDS / TICK_SECONDS) return 'stuck';
  stepToward(unit.pos, path.goal, step, 0);
  return 'moving';
}

function planPath(
  world: World,
  unit: Unit,
  goal: Vec2,
  approaching: Vec2 | null,
  route: RouteMode = 'fastest',
): UnitPath {
  const result = findPath(world.nav, unit.pos, goal, route, unit.owner);
  unit.unreachable = result.complete ? null : { at: { x: goal.x, z: goal.z }, tick: world.tick };
  const path: UnitPath = {
    goal: { x: goal.x, z: goal.z },
    waypoints: result.waypoints,
    index: 0,
    complete: result.complete,
    approaching: approaching ? { x: approaching.x, z: approaching.z } : null,
    finalTicks: 0,
  };
  unit.path = path;
  return path;
}

/** How far `unit` moves this tick at the terrain speed under it. */
function terrainStep(world: World, unit: Unit): number {
  const terrain = speedFactor(world.nav, unit.pos.x, unit.pos.z, unit.owner);
  return unitStepDistance(world, unit) * (terrain > 0 ? terrain : 1);
}

/** Advances units with a plain move order. Gatherers move inside the gathering system. */
export function movementSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'move') continue;
    const result = moveAlong(world, unit, unit.task.target, ARRIVE_DISTANCE, unit.task.route);
    if (result !== 'moving') {
      // A formation stands facing the way it was ordered.
      const face = unit.task.face;
      unit.task = face ? { kind: 'idle', face } : { kind: 'idle' };
      unit.path = null;
    }
  }
}
