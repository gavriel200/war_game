/** Arithmetic on costs (amounts of resources). Results keep only non-zero entries. */
import { RESOURCE_TYPES } from './config';
import type { Cost } from './types';

/** `cost` times `factor`, each resource rounded down. */
export function scaleCost(cost: Cost, factor: number): Cost {
  const out: Cost = {};
  for (const r of RESOURCE_TYPES) {
    const n = Math.floor((cost[r] ?? 0) * factor);
    if (n > 0) out[r] = n;
  }
  return out;
}

/** The sum of some costs. */
export function addCosts(...costs: readonly Cost[]): Cost {
  const out: Cost = {};
  for (const r of RESOURCE_TYPES) {
    const n = costs.reduce((sum, c) => sum + (c[r] ?? 0), 0);
    if (n > 0) out[r] = n;
  }
  return out;
}

/** Total units of all resources in `cost`. */
export function costTotal(cost: Cost): number {
  return RESOURCE_TYPES.reduce((sum, r) => sum + (cost[r] ?? 0), 0);
}
