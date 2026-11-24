/**
 * Income per minute for the top bar: loads delivered to your stores in the
 * last minute of game time (from the resourceDeposited feedback events, as a
 * player watching the bar would see them). Spending isn't income, so stock
 * deltas wouldn't do.
 */
import type { ResourceType } from '../sim/types';

/** How far back deliveries count (game seconds). */
const WINDOW = 60;

export class IncomeTracker {
  private readonly entries: { at: number; resource: ResourceType; amount: number }[] = [];

  /** A load of `amount` delivered at game time `at` (s). */
  add(at: number, resource: ResourceType, amount: number): void {
    this.entries.push({ at, resource, amount });
  }

  /**
   * Delivered per minute of each resource as of game time `now`. Early in a
   * game (less than a minute played) the rate is scaled to a full minute.
   */
  perMinute(now: number): Record<ResourceType, number> {
    while (this.entries.length > 0 && (this.entries[0]?.at ?? now) < now - WINDOW) this.entries.shift();
    const out: Record<ResourceType, number> = { wood: 0, stone: 0, gold: 0 };
    for (const e of this.entries) out[e.resource] += e.amount;
    const span = Math.min(WINDOW, Math.max(10, now));
    for (const r of ['wood', 'stone', 'gold'] as const) out[r] = Math.round((out[r] * 60) / span);
    return out;
  }
}
