/**
 * Stances: how a soldier standing about meets enemies it sees. Hold Ground is the player's default
 * (user, 2026-12-28, after Defensive was tried as the default: "No: Hold Ground by default";
 * soldiers shouldn't run off after anything, "only attack when you tell them"; "hold ground does
 * absolutely nothing"): it never moves and never fights by itself, even when hit. Computer sides keep Defensive, so their soldiers still answer an
 * attack. Researched at the War Tent: Defensive fights what comes near and walks
 * back to its spot once the fight is over or the chase runs past COMBAT.defendLeash; Aggressive
 * chases what it sees. Orders given directly (attack this, attack an area,
 * move there) are obeyed whatever the stance. See systems/combat.ts.
 */
import { UNIT_DEFS } from './config';
import { isUnlocked } from './tech';
import type { AttackTask, EntityId, PlayerId, Stance, Unit, UnitTask } from './types';
import type { World } from './world';

/** The stance `owner`'s soldiers keep until told otherwise (Player.defaultStance). */
export function defaultStance(world: World, owner: PlayerId): Stance {
  return world.players[owner]?.defaultStance ?? 'defensive';
}

/** Whether `owner` may give `stance` (its default always; the others once Stances is researched). */
export function stanceAllowed(world: World, owner: PlayerId, stance: Stance): boolean {
  if (stance === defaultStance(world, owner) || world.players[owner]?.devUnlockAll) return true;
  return isUnlocked(world, owner, 'stances');
}

/** The soldiers among `units` take `stance` (refused while not researched). */
export function setStance(world: World, owner: PlayerId, units: readonly Unit[], stance: Stance): void {
  if (!stanceAllowed(world, owner, stance)) return;
  const fallback = defaultStance(world, owner);
  for (const u of units) {
    if (UNIT_DEFS[u.kind].damage <= 0) continue;
    if (stance === fallback) delete u.stance;
    else u.stance = stance;
  }
}

/** The player's own default (placement.ts gives it to their side). */
export const PLAYER_DEFAULT_STANCE = 'hold' satisfies Stance;

/** The stances in the order O cycles them (and the panel lists them). */
export const STANCE_ORDER: readonly Stance[] = ['hold', 'defensive', 'aggressive'];

/** The next stance after `stance` that `owner` may give (O cycles), or null when none. */
export function nextStance(world: World, owner: PlayerId, stance: Stance): Stance | null {
  const at = STANCE_ORDER.indexOf(stance);
  for (let k = 1; k < STANCE_ORDER.length; k++) {
    const next = STANCE_ORDER[(at + k) % STANCE_ORDER.length];
    if (next && stanceAllowed(world, owner, next)) return next;
  }
  return null;
}

/** A soldier's stance (unset: its side's default). */
export function stanceOf(world: World, unit: Unit): Stance {
  return unit.stance ?? defaultStance(world, unit.owner);
}

/**
 * The fight a soldier standing at `task` picks with `foeId` by itself, and what it does after:
 * Defensive goes back to its spot (facing as it stood), Hold stays where it is.
 */
export function engage(
  world: World,
  unit: Unit,
  task: UnitTask,
  foeId: EntityId,
  stance: Stance = stanceOf(world, unit),
): { attack: AttackTask; after: UnitTask | null } {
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
