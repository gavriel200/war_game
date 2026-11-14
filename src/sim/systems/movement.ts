import { TICK_SECONDS, UNIT_DEFS } from '../config';
import type { Vec2 } from '../core/vec2';
import type { Unit } from '../types';
import type { World } from '../world';

/** Distance at which a plain move order counts as arrived. */
const ARRIVE_DISTANCE = 0.05;

/** How far `unit` can travel in one tick. */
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

/** Advances units with a plain move order. Gatherers move inside the gathering system. */
export function movementSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'move') continue;
    if (stepToward(unit.pos, unit.task.target, unitStepDistance(unit), ARRIVE_DISTANCE)) {
      unit.task = { kind: 'idle' };
    }
  }
}
