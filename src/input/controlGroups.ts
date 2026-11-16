/**
 * Control groups: Ctrl+1–9 saves the selected units as a numbered group,
 * 1–9 selects it again (tap twice to jump the camera there). Units that are
 * gone or inside a building drop out when the group is read.
 */
import type { EntityId } from '../sim/types';
import { isInside, type World } from '../sim/world';

/** Two taps on the same number within this time (s) jump the camera to the group. */
export const DOUBLE_TAP_SECONDS = 0.35;

export class ControlGroups {
  private readonly groups = new Map<number, EntityId[]>();
  private lastTap = { group: -1, time: -Infinity };

  /** Saves `ids` as group `n` (an empty list clears it). */
  set(n: number, ids: readonly EntityId[]): void {
    if (ids.length === 0) this.groups.delete(n);
    else this.groups.set(n, [...ids]);
  }

  /** Adds `ids` to group `n`. */
  add(n: number, ids: readonly EntityId[]): void {
    const current = this.groups.get(n) ?? [];
    this.set(n, [...current, ...ids.filter((id) => !current.includes(id))]);
  }

  /** Group `n`'s units that still exist and are out in the world. */
  get(n: number, world: World): EntityId[] {
    return (this.groups.get(n) ?? []).filter((id) => {
      const u = world.units.get(id);
      return u !== undefined && !isInside(u);
    });
  }

  /** Records a tap on number `n` at `time` (s); true when it's the second of a quick double tap. */
  tap(n: number, time: number): boolean {
    const double = this.lastTap.group === n && time - this.lastTap.time <= DOUBLE_TAP_SECONDS;
    this.lastTap = double ? { group: -1, time: -Infinity } : { group: n, time };
    return double;
  }

  /** Non-empty groups with how many units each has now, by number. */
  summary(world: World): { n: number; count: number }[] {
    return [...this.groups.keys()]
      .sort((a, b) => a - b)
      .map((n) => ({ n, count: this.get(n, world).length }))
      .filter((g) => g.count > 0);
  }
}
