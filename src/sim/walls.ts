/**
 * Walls under attack. A finished wall is ground (blocked nav cells) plus
 * its segments in `world.structures`; it isn't an entity. Attackers strike
 * a point on a segment (BreachTask): the damage builds up on the segment,
 * and when it passes the tier's health (WALLS.hp) a breach `breachWidth` m
 * wide is knocked through around that point: those cells open up and the
 * segment is split in two either side of the hole.
 */
import { BUILDING_DEFS, SURFACES, WALL_TIERS, WALLS } from './config';
import type { Vec2 } from './core/vec2';
import { polylineCells, setSurface } from './ground';
import { lineBand } from './buildings';
import { addBlocker } from './nav/navGrid';
import type { PlayerId, Structure } from './types';
import type { World } from './world';
import { atWar } from './relations';

/** The wall tier's line def (its band in the nav grid). */
function wallLine(tier: number) {
  const kind =
    (['fence', 'palisade', 'wallWalk', 'stoneFootWall', 'stoneWall'] as const)[tier - 1] ?? 'fence';
  return BUILDING_DEFS[kind].line;
}

/** A wall segment's tier (1 = fence). */
export function wallTier(s: Structure): number {
  return s.tier ?? 1;
}

/** Health of a wall stretch of this tier before it gives way. */
export function wallHp(tier: number): number {
  return WALLS.hp[Math.min(tier, WALLS.hp.length) - 1] ?? WALLS.hp[0];
}

export function wallArmor(tier: number): number {
  return WALLS.armor[Math.min(tier, WALLS.armor.length) - 1] ?? 0;
}

/** The point of segment `s` nearest to `p`, and how far it is. */
export function nearestOnSegment(s: Structure, p: Vec2): { point: Vec2; distance: number; t: number } {
  const dx = s.to.x - s.from.x;
  const dz = s.to.z - s.from.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.from.x) * dx + (p.z - s.from.z) * dz) / len2)) : 0;
  const point = { x: s.from.x + dx * t, z: s.from.z + dz * t };
  return { point, distance: Math.hypot(p.x - point.x, p.z - point.z), t };
}

/**
 * The wall segment of someone other than `attacker` nearest to `p` within
 * `range` m, or undefined.
 */
export function enemyWallNear(
  world: World,
  attacker: PlayerId,
  p: Vec2,
  range: number,
): { segment: Structure; point: Vec2; distance: number } | undefined {
  let best: { segment: Structure; point: Vec2; distance: number } | undefined;
  for (const s of world.structures) {
    if (s.kind !== 'fence' || !atWar(world, s.owner, attacker)) continue;
    const near = nearestOnSegment(s, p);
    if (near.distance <= range && (!best || near.distance < best.distance))
      best = { segment: s, point: near.point, distance: near.distance };
  }
  return best;
}

/**
 * Deals `damage` to the wall at `at` (on `segment`); knocks a breach
 * through when its health runs out. Returns true when it gave way.
 */
export function damageWall(world: World, segment: Structure, at: Vec2, damage: number): boolean {
  segment.damage = (segment.damage ?? 0) + damage;
  if (segment.damage < wallHp(wallTier(segment))) return false;
  breach(world, segment, at);
  return true;
}

/** Opens a hole `WALLS.breachWidth` wide in `segment` around `at`, splitting it either side. */
function breach(world: World, segment: Structure, at: Vec2): void {
  const i = world.structures.indexOf(segment);
  if (i < 0) return;
  const dx = segment.to.x - segment.from.x;
  const dz = segment.to.z - segment.from.z;
  const len = Math.hypot(dx, dz);
  const { t } = nearestOnSegment(segment, at);
  const half = WALLS.breachWidth / 2 / Math.max(0.01, len);
  const t0 = Math.max(0, t - half);
  const t1 = Math.min(1, t + half);
  const p0 = { x: segment.from.x + dx * t0, z: segment.from.z + dz * t0 };
  const p1 = { x: segment.from.x + dx * t1, z: segment.from.z + dz * t1 };
  const line = wallLine(wallTier(segment));
  // Open the cells of the hole (each was blocked once by this wall).
  if (line)
    for (const idx of polylineCells(world.nav, [p0, p1], lineBand(line))) {
      const surface = SURFACES[world.ground.surface[idx] ?? 0] ?? 'none';
      if (!WALL_TIERS.includes(surface)) continue;
      addBlocker(world.nav, idx, -1);
      setSurface(world, idx, 'none');
    }
  const pieces: Structure[] = [];
  const keep = (from: Vec2, to: Vec2): void => {
    if (Math.hypot(to.x - from.x, to.z - from.z) < 0.3) return;
    pieces.push({ ...segment, from: { ...from }, to: { ...to }, damage: 0 });
  };
  keep(segment.from, p0);
  keep(p1, segment.to);
  world.structures.splice(i, 1, ...pieces);
  world.breaches.push({ owner: segment.owner, from: { ...p0 }, to: { ...p1 }, tier: wallTier(segment) });
  world.events.push({ type: 'wallBreached', playerId: segment.owner, pos: { x: at.x, z: at.z } });
}

/** Knocks a hole through whatever walls stand at `at` (a gate destroyed leaves its wall open). */
export function breachAt(world: World, at: Vec2, range: number): void {
  for (const s of [...world.structures]) {
    if (s.kind !== 'fence') continue;
    if (nearestOnSegment(s, at).distance <= range) breach(world, s, at);
  }
}

/**
 * The wall-walk `owner` has nearest `at` (within `range` m): a wall of WALLS.walkTier or better,
 * and the point on it nearest `at`; undefined if none.
 */
export function wallWalkNear(
  world: World,
  owner: number,
  at: Vec2,
  range: number,
): { wall: Structure; point: Vec2 } | undefined {
  let best: { wall: Structure; point: Vec2 } | undefined;
  let bestD = range;
  for (const s of world.structures) {
    if (s.kind !== 'fence' || s.owner !== owner || wallTier(s) < WALLS.walkTier) continue;
    const near = nearestOnSegment(s, at);
    if (near.distance < bestD) {
      best = { wall: s, point: near.point };
      bestD = near.distance;
    }
  }
  return best;
}
