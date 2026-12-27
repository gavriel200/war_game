/**
 * Stances: how a soldier standing about meets enemies it sees. Defensive (the default; user,
 * 2026-12-27: soldiers shouldn't run off after anything they see, "only attack when you tell them")
 * fights what comes near and walks back to its spot once the fight is over or the chase runs past
 * COMBAT.defendLeash. Researched at the War Tent: Aggressive chases what it sees; Hold Ground never
 * moves and strikes only what is in reach. Orders given directly (attack this, attack an area,
 * move there) are obeyed whatever the stance. See systems/combat.ts.
 */
import { UNIT_DEFS } from './config';
import { isUnlocked } from './tech';
import type { AttackTask, EntityId, PlayerId, Stance, Unit, UnitTask } from './types';
import type { World } from './world';

/** Whether `owner` may give `stance` (Defensive always; the others once Stances is researched). */
export function stanceAllowed(world: World, owner: PlayerId, stance: Stance): boolean {
  if (stance === DEFAULT_STANCE || world.players[owner]?.devUnlockAll) return true;
  return isUnlocked(world, owner, 'stances');
}

/** The soldiers among `units` take `stance` (refused while not researched). */
export function setStance(world: World, owner: PlayerId, units: readonly Unit[], stance: Stance): void {
  if (!stanceAllowed(world, owner, stance)) return;
  for (const u of units) {
    if (UNIT_DEFS[u.kind].damage <= 0) continue;
    if (stance === 'defensive') delete u.stance;
    else u.stance = stance;
  }
}

/** A soldier's stance until told otherwise. */
export const DEFAULT_STANCE = 'defensive' satisfies Stance;

/** The stance a soldier keeps (unset: the default). */
export function stanceOf(unit: Unit): Stance {
  return unit.stance ?? DEFAULT_STANCE;
}

/**
 * The fight a soldier standing at `task` picks with `foeId` by itself, and what it does after:
 * Defensive goes back to its spot (facing as it stood), Hold stays where it is.
 */
export function engage(
  unit: Unit,
  task: UnitTask,
  foeId: EntityId,
): { attack: AttackTask; after: UnitTask | null } {
  const stance = stanceOf(unit);
  const face = task.kind === 'idle' ? task.face : undefined;
  if (task.kind === 'attackMove') return { attack: { kind: 'attack', targetId: foeId }, after: task };
  if (stance === 'hold')
    return {
      attack: { kind: 'attack', targetId: foeId, hold: true },
      after: face ? { kind: 'idle', face } : null,
    };
  if (stance === 'defensive') {
    const spot = { x: unit.pos.x, z: unit.pos.z };
    return {
      attack: { kind: 'attack', targetId: foeId, leash: spot },
      after: { kind: 'move', target: spot, route: 'fastest', ...(face ? { face } : {}) },
    };
  }
  return { attack: { kind: 'attack', targetId: foeId }, after: null };
}
