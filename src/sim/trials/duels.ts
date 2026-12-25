/**
 * Duels between unit kinds at equal cost (user, 2026-12-25: "each unit should have a job and
 * counter another… test it"): two armies of one kind each, worth the same in wood (training,
 * retraining and horses counted), meet on open ground and fight to the end. The winner keeps
 * some share of its army's worth; that share says how hard the counter is.
 *
 * Pure sim (no render), deterministic per seed: used by duels.test.ts to hold the counter table
 * and by GAME_DESIGN.md's table.
 */
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, UNIT_DEFS } from '../config';
import { createTestWorld, runTicks } from '../testUtils';
import type { UnitKind } from '../types';
import { addPlayer, spawnUnit } from '../world';

/** What a horse is worth in wood (catching and keeping one) when pricing mounted units. */
export const HORSE_WORTH = 40;

/** A unit's worth in wood: its training, every retraining on the way, a horse if mounted. */
export function unitWorth(kind: UnitKind): number {
  for (const def of Object.values(BUILDING_DEFS)) {
    for (const t of def.trains) if (t.unit === kind) return t.cost.wood ?? 0;
    for (const r of def.retrains)
      if (r.to === kind) return unitWorth(r.from) + (r.cost.wood ?? 0) + (r.horses ?? 0) * HORSE_WORTH;
  }
  return 40;
}

export interface DuelResult {
  a: UnitKind;
  b: UnitKind;
  /** +1 a won, -1 b won, 0 neither side was wiped out in time. */
  winner: 1 | -1 | 0;
  /** The winner's surviving worth as a share of what it started with (0 if a draw). */
  margin: number;
  seconds: number;
}

/** Fights `a` against `b`, each side worth about `budget` wood, on open ground. */
export function duel(a: UnitKind, b: UnitKind, budget = 420, seed = 1): DuelResult {
  const world = createTestWorld(seed);
  addPlayer(world, 'Foe', 0xb83a2e);
  const side = (kind: UnitKind, owner: number, x: number): number[] => {
    const n = Math.max(1, Math.round(budget / unitWorth(kind)));
    const ids: number[] = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      ids.push(spawnUnit(world, kind, owner, { x: x + Math.sign(x) * row * 1.4, z: (col - 1.5) * 1.6 }).id);
    }
    return ids;
  };
  const ours = side(a, 0, -14);
  const theirs = side(b, 1, 14);
  enqueueCommand(world, { type: 'attackMove', playerId: 0, unitIds: ours, target: { x: 14, z: 0 } });
  enqueueCommand(world, { type: 'attackMove', playerId: 1, unitIds: theirs, target: { x: -14, z: 0 } });
  const worth = (ids: number[]): number => {
    let w = 0;
    for (const id of ids) {
      const u = world.units.get(id);
      if (u) w += (unitWorth(u.kind) * Math.max(0, u.hp)) / UNIT_DEFS[u.kind].hp;
    }
    return w;
  };
  const startA = worth(ours);
  const startB = worth(theirs);
  let ticks = 0;
  const limit = 20 * 180;
  while (ticks < limit) {
    runTicks(world, 20);
    ticks += 20;
    const alive = (ids: number[]): boolean => ids.some((id) => world.units.has(id));
    const aa = alive(ours);
    const bb = alive(theirs);
    if (!aa || !bb) {
      const winner = aa ? 1 : bb ? -1 : 0;
      const margin = winner === 1 ? worth(ours) / startA : winner === -1 ? worth(theirs) / startB : 0;
      return { a, b, winner, margin, seconds: ticks / 20 };
    }
  }
  return { a, b, winner: 0, margin: 0, seconds: ticks / 20 };
}

/** The fighting kinds the duels compare. */
export const DUEL_KINDS: readonly UnitKind[] = [
  'clubman',
  'spearman',
  'slinger',
  'javelineer',
  'rider',
  'horseSpearman',
  'horseSlinger',
  'horseJavelineer',
];
