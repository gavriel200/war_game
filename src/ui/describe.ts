/** Human-readable text helpers. Pure functions; easy to test. */
import type { UnitKind } from '../sim/types';

const UNIT_NAMES: Record<UnitKind, [singular: string, plural: string]> = {
  worker: ['Worker', 'Workers'],
};

export function unitKindName(kind: UnitKind, count = 1): string {
  return UNIT_NAMES[kind][count === 1 ? 0 : 1];
}

export function formatGameTime(seconds: number): string {
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
