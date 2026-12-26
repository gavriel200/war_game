/**
 * Relations between players (docs/plans/rivals-diplomacy.md, step 2; the user: "politics"): every
 * pair is at war (the default) or at peace. Everything hostile in the sim asks `atWar`: who
 * fights whom, whose buildings and walls are broken, whose fighters ring a town's bell. The
 * raiders' village is always at war; the wild herds belong to nobody's war.
 *
 * Plain data in the World (`World.relations`, pairs listed lowest id first), changed only by
 * Commands (setRelation).
 */
import type { PlayerId } from './types';
import type { World } from './world';

export type Relation = 'war' | 'peace';

/** The relation between `a` and `b` (a player is never at war with itself). */
export function relationOf(world: World, a: PlayerId, b: PlayerId): Relation | 'self' {
  if (a === b) return 'self';
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return world.relations.find((r) => r.a === lo && r.b === hi)?.state ?? 'war';
}

/** Whether `a` and `b` fight. */
export function atWar(world: World, a: PlayerId, b: PlayerId): boolean {
  return relationOf(world, a, b) === 'war';
}

/** Sets the relation between `a` and `b`. */
export function setRelation(world: World, a: PlayerId, b: PlayerId, state: Relation): void {
  if (a === b) return;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const i = world.relations.findIndex((r) => r.a === lo && r.b === hi);
  if (state === 'war') {
    if (i >= 0) world.relations.splice(i, 1);
  } else if (i < 0) world.relations.push({ a: lo, b: hi, state, since: world.tick });
}

/** Ticks since `a` and `b` made peace (-1 when at war). */
export function peaceAge(world: World, a: PlayerId, b: PlayerId): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const r = world.relations.find((x) => x.a === lo && x.b === hi);
  return r ? world.tick - r.since : -1;
}
