/**
 * The scout's hawk (HAWK in config.ts): released, it circles over the
 * scout, who stands still and sees much further until the hawk comes back.
 */
import { HAWK, secondsToTicks, UNIT_DEFS } from './config';
import { hasTech } from './tech';
import type { Unit } from './types';
import type { World } from './world';

/** How far `unit` sees right now (m): a scout with its hawk up sees HAWK.sight. */
export function unitSight(unit: Unit): number {
  return unit.task.kind === 'hawk' ? HAWK.sight : UNIT_DEFS[unit.kind].sight;
}

/** Why `unit` can't release a hawk now (null: it can). */
export function hawkBlocker(world: World, unit: Unit): string | null {
  if (unit.kind !== 'scout' && unit.kind !== 'mountedScout') return 'only scouts carry hawks';
  if (!hasTech(world, unit.owner, 'falconry')) return 'research Falconry first';
  if (unit.task.kind === 'hawk') return 'the hawk is up';
  if (unit.cooldown > 0) return 'the hawk is resting';
  return null;
}

/** Releases the scout's hawk: it stops where it is. Returns whether it did. */
export function releaseHawk(world: World, unit: Unit): boolean {
  if (hawkBlocker(world, unit) !== null) return false;
  const ticks = secondsToTicks(HAWK.seconds);
  unit.task = { kind: 'hawk', ticks };
  unit.path = null;
  unit.cooldown = ticks + secondsToTicks(HAWK.recharge);
  return true;
}

/**
 * Counts hawks down (the rest after counts down with every unit's cooldown
 * in the combat system: scouts never strike, so theirs is free for it).
 */
export function hawksSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'hawk') continue;
    unit.task.ticks--;
    if (unit.task.ticks <= 0) unit.task = { kind: 'idle' };
  }
}
