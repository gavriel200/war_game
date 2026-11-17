/**
 * How far the ground is dug down at a point (trenches), for drawing only.
 * The sim's terrain height stays as it is (a trench is a slow surface in the
 * sim); the renderer lowers the terrain mesh, the ground overlay and the
 * units by this amount so they all agree.
 *
 * The shape comes from the trench's own line (its segments in
 * `world.structures`): a flat floor near the line, walls sloping up to the
 * rim, so it's smooth however the trench runs across the cell grid.
 * Trench cells without segments (dev demos) fall back to the cells,
 * blurred and eased.
 */
import { BUILDING_DEFS, SURFACES } from '../sim/config';
import type { World } from '../sim/world';

export const TRENCH_DEPTH = 0.75;
const TRENCH_CODE = SURFACES.indexOf('trench');
/** The trench's half width (m) as dug, and how far the walls slope out from the floor's edge. */
export const TRENCH_HALF_WIDTH = (BUILDING_DEFS.trench.line?.width ?? 1.2) / 2;
const FLOOR_HALF = TRENCH_HALF_WIDTH * 0.55;
export const TRENCH_RIM = TRENCH_HALF_WIDTH + 0.2;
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
 * The bank of dug-out earth along a trench: 1 in the trench and up to its
 * rim, fading to 0 over BANK meters outside it (0 far away or without
 * trench segments).
 */
export function trenchBank(world: World, x: number, z: number): number {
  if (nearTrench(world, x, z) <= 0) return 0;
  const d = trenchDistance(world, x, z);
  if (d === Infinity) return 0;
  return d <= RIM ? 1 : ease((RIM + BANK - d) / BANK);
}

/**
 * How far the terrain mesh is lowered: a wider, deeper hole than the trench
 * itself, so the terrain's coarser triangles stay under the ground overlay's
 * walls and floor (and under the earth bank, which hides where it slopes).
 */
export function terrainDipAt(world: World, x: number, z: number): number {
  const v = nearTrench(world, x, z);
  if (v <= 0) return 0;
  const d = trenchDistance(world, x, z);
  if (d === Infinity) return groundDip(world, x, z) * 1.3;
  return ease((RIM + TERRAIN_SLOPE - d) / TERRAIN_SLOPE) * TRENCH_DEPTH * 1.3;
}
/** Beyond the rim, the terrain hole slopes back up over this far (m); the bank covers it. */
const TERRAIN_SLOPE = 0.6;

/** Depth (m, ≥ 0) the ground is lowered at (x, z). */
export function groundDip(world: World, x: number, z: number): number {
  const v = nearTrench(world, x, z);
  if (v <= 0) return 0; // no trench cell nearby: the cheap common case
  const d = trenchDistance(world, x, z);
  if (d !== Infinity) return ease((RIM - d) / (RIM - FLOOR_HALF)) * TRENCH_DEPTH;
  return ease((v - 0.12) / 0.5) * TRENCH_DEPTH;
}
