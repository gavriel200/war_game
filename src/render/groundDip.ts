/**
 * How far the ground is dug down at a point (trenches), for drawing only.
 * The sim's terrain height stays as it is (a trench is a slow surface in the
 * sim); the renderer lowers the terrain mesh, the ground overlay and the
 * units by this amount so they all agree. Bilinear over the nav cells, so a
 * trench's sides slope over one cell instead of being a step.
 */
import { SURFACES } from '../sim/config';
import type { World } from '../sim/world';

export const TRENCH_DEPTH = 0.75;
const TRENCH_CODE = SURFACES.indexOf('trench');

function trenchAt(world: World, i: number, j: number): number {
  const { size } = world.nav;
  if (i < 0 || j < 0 || i >= size || j >= size) return 0;
  return world.ground.surface[j * size + i] === TRENCH_CODE ? 1 : 0;
}

/** Depth (m, ≥ 0) the ground is lowered at (x, z). */
export function groundDip(world: World, x: number, z: number): number {
  const { origin, cellSize } = world.nav;
  // Cell centers are at (i + 0.5) * cellSize: interpolate between the four around (x, z).
  const fx = (x - origin) / cellSize - 0.5;
  const fz = (z - origin) / cellSize - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const tx = fx - i;
  const tz = fz - j;
  const top = trenchAt(world, i, j) * (1 - tx) + trenchAt(world, i + 1, j) * tx;
  const bottom = trenchAt(world, i, j + 1) * (1 - tx) + trenchAt(world, i + 1, j + 1) * tx;
  return (top * (1 - tz) + bottom * tz) * TRENCH_DEPTH;
}
