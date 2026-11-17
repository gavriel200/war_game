/**
 * How far the ground is dug down at a point (trenches), for drawing only.
 * The sim's terrain height stays as it is (a trench is a slow surface in the
 * sim); the renderer lowers the terrain mesh, the ground overlay and the
 * units by this amount so they all agree.
 *
 * The shape comes from the trench's own line (its segments in
 * `world.structures`): a flat floor near the line as wide as the cells
 * units walk on, walls sloping up to the rim, so it's smooth however the
 * trench runs across the cell grid. Open ends slope up as ramps (as in the
 * sim, see sim/trenches.ts).
 * Trench cells without segments (dev demos) fall back to the cells,
 * blurred and eased.
 */
import { BUILDING_DEFS, SURFACES } from '../sim/config';
import { isOpenEnd } from '../sim/trenches';
import type { World } from '../sim/world';

export const TRENCH_DEPTH = 0.75;
const TRENCH_CODE = SURFACES.indexOf('trench');
/** The trench's half width (m) as dug, and how far the walls slope out from the floor's edge. */
export const TRENCH_HALF_WIDTH = (BUILDING_DEFS.trench.line?.width ?? 1.2) / 2;
// The floor reaches as far out as the floor cells units walk on (0.5 m cells: up to 0.5 m from the line).
const FLOOR_HALF = TRENCH_HALF_WIDTH * 0.8;
export const TRENCH_RIM = TRENCH_HALF_WIDTH + 0.25;
const RAMP = BUILDING_DEFS.trench.line?.wall?.ramp ?? 1.6;
/** Past a ramp's top the terrain's extra hole fades out over this far (m). */
const RAMP_FADE = 0.9;
const RIM = TRENCH_RIM;
/** Width (m) of the bank of dug-out earth along the rim (covers the coarser terrain's slope). */
const BANK = 1.0;

function trenchAt(world: World, i: number, j: number): number {
  const { size } = world.nav;
  if (i < 0 || j < 0 || i >= size || j >= size) return 0;
  return world.ground.surface[j * size + i] === TRENCH_CODE ? 1 : 0;
}

/** Trench cells blurred with a 3×3 tent (1-2-1), 0–1. */
function softTrenchAt(world: World, i: number, j: number): number {
  let sum = 0;
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++)
      sum += trenchAt(world, i + di, j + dj) * (2 - Math.abs(di)) * (2 - Math.abs(dj));
  return sum / 16;
}

const ease = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Distance from (x, z) to the nearest trench segment, or Infinity if none. */
export function trenchDistance(world: World, x: number, z: number): number {
  let best = Infinity;
  for (const s of world.structures) {
    if (s.kind !== 'trench') continue;
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - s.from.x) * dx + (z - s.from.z) * dz) / len2)) : 0;
    const px = s.from.x + dx * t - x;
    const pz = s.from.z + dz * t - z;
    best = Math.min(best, px * px + pz * pz);
  }
  return Math.sqrt(best);
}

/** Blurred trench cells around (x, z), interpolated (0 = no trench near). */
function nearTrench(world: World, x: number, z: number): number {
  const { origin, cellSize } = world.nav;
  const fx = (x - origin) / cellSize - 0.5;
  const fz = (z - origin) / cellSize - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const tx = fx - i;
  const tz = fz - j;
  const top = softTrenchAt(world, i, j) * (1 - tx) + softTrenchAt(world, i + 1, j) * tx;
  const bottom = softTrenchAt(world, i, j + 1) * (1 - tx) + softTrenchAt(world, i + 1, j + 1) * tx;
  return top * (1 - tz) + bottom * tz;
}

/**
 * The dig at (x, z) from the trench segments: the deepest of them, as
 * `dip` (0–1 of the full depth) and the distance `d` from the line that
 * gives it (across the line on a ramp). Null when there are no segments.
 */
function trenchShape(world: World, x: number, z: number): { dip: number; d: number; ramp: number } | null {
  let found = false;
  let bestDip = 0;
  let bestD = Infinity;
  /** 1 along the trench, fading to 0 up a ramp (how much of the side hole to keep). */
  let ramp = 1;
  for (const s of world.structures) {
    if (s.kind !== 'trench') continue;
    found = true;
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len <= 0) continue;
    const t = ((x - s.from.x) * dx + (z - s.from.z) * dz) / (len * len);
    const lateral = Math.abs((x - s.from.x) * dz - (z - s.from.z) * dx) / len;
    let d = lateral;
    let factor = 1;
    // How much of the terrain's extra hole to keep: all along the trench and its
    // ramps, fading out over RAMP_FADE m past a ramp's top (the bank paint covers it).
    let hole = 1;
    if (t < 0 || t > 1) {
      const end = t < 0 ? s.from : s.to;
      const beyond = (t < 0 ? -t : t - 1) * len;
      if (isOpenEnd(world, s, end)) {
        hole = Math.min(1, Math.max(0, (RAMP + RAMP_FADE - beyond) / RAMP_FADE));
        factor = 1 - beyond / RAMP; // a ramp up out of the trench
        if (factor <= 0) d = Math.hypot(lateral, beyond - RAMP) + RIM;
      } else d = Math.hypot(lateral, beyond);
    }
    const dip = ease((RIM - d) / (RIM - FLOOR_HALF)) * Math.max(0, factor);
    if (dip > bestDip) bestDip = dip;
    if (d < bestD) {
      bestD = d;
      ramp = hole;
    }
  }
  return found ? { dip: bestDip, d: bestD, ramp } : null;
}

/**
 * The bank of dug-out earth along a trench: 1 in the trench and up to its
 * rim, fading to 0 over BANK meters outside it (0 far away or without
 * trench segments).
 */
export function trenchBank(world: World, x: number, z: number): number {
  const shape = trenchShape(world, x, z);
  if (!shape) return 0;
  return shape.d <= RIM ? 1 : ease((RIM + BANK - shape.d) / BANK);
}

/**
 * How far the terrain mesh is lowered: a wider, deeper hole than the trench
 * itself, so the terrain's coarser triangles stay under the ground overlay's
 * walls and floor (and under the earth bank, which hides where it slopes).
 */
export function terrainDipAt(world: World, x: number, z: number): number {
  const shape = trenchShape(world, x, z);
  if (!shape) return groundDip(world, x, z) * 1.3;
  // Along the sides the hole is wider and deeper; up a ramp that extra fades out with it.
  const sides = ease((RIM + TERRAIN_SLOPE - shape.d) / TERRAIN_SLOPE);
  return Math.max(shape.dip, Math.min(sides, shape.dip + 0.35 * shape.ramp)) * TRENCH_DEPTH * 1.3;
}
/** Beyond the rim, the terrain hole slopes back up over this far (m); the bank covers it. */
const TERRAIN_SLOPE = 0.6;

/** Depth (m, ≥ 0) the ground is lowered at (x, z). */
export function groundDip(world: World, x: number, z: number): number {
  const shape = trenchShape(world, x, z);
  if (shape) return shape.dip * TRENCH_DEPTH;
  // Trench cells without segments (dev demos): the cells, blurred and eased.
  const v = nearTrench(world, x, z);
  return v <= 0 ? 0 : ease((v - 0.12) / 0.5) * TRENCH_DEPTH;
}
