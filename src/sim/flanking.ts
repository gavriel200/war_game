/**
 * Flanking (user, 2026-12-27: always there, no research; side +25 %, back +50 %): a hit from a
 * soldier's side or back does more. Fighters usually turn to whoever attacks them (combat.ts), so it
 * counts mostly against a line held facing one way, and against someone already busy with another
 * foe. The sim keeps no facing of its own: it is read from what the unit is doing (the foe it
 * fights, a formation's facing, the way it walks). Unknown facing counts as front.
 */
import { COMBAT } from './config';
import type { Vec2 } from './core/vec2';
import type { Unit } from './types';
import type { World } from './world';

export type HitSide = 'front' | 'side' | 'back';

/** Which way `unit` faces (not normalised), or undefined when nothing says. */
export function facingOf(world: World, unit: Unit): Vec2 | undefined {
  const task = unit.task;
  if (task.kind === 'attack') {
    const foe = world.units.get(task.targetId) ?? world.buildings.get(task.targetId);
    if (foe) {
      const f = { x: foe.pos.x - unit.pos.x, z: foe.pos.z - unit.pos.z };
      if (f.x !== 0 || f.z !== 0) return f;
    }
  }
  if (task.kind === 'idle' && task.face) return task.face;
  const walk = { x: unit.pos.x - unit.prevPos.x, z: unit.pos.z - unit.prevPos.z };
  return walk.x !== 0 || walk.z !== 0 ? walk : undefined;
}

/**
 * Where a blow from `from` lands on `target`: its front (within 60Â° of where it faces), its back
 * (within 60Â° of behind), else a side. Compares squared dot products, so no trigonometry.
 */
export function hitSide(world: World, target: Unit, from: Vec2): HitSide {
  const f = facingOf(world, target);
  if (!f) return 'front';
  const a = { x: from.x - target.pos.x, z: from.z - target.pos.z };
  const dot = f.x * a.x + f.z * a.z;
  const lens = (f.x * f.x + f.z * f.z) * (a.x * a.x + a.z * a.z);
  if (lens === 0) return 'front';
  // cosÂ² of the angle against cosÂ²(60Â°) = 1/4.
  if (dot * dot * 4 <= lens) return 'side';
  return dot > 0 ? 'front' : 'back';
}

/** How much more a blow from `from` does to `target` for where it lands. */
export function flankFactor(world: World, target: Unit, from: Vec2): number {
  const side = hitSide(world, target, from);
  return side === 'back' ? COMBAT.flank.back : side === 'side' ? COMBAT.flank.side : 1;
}
