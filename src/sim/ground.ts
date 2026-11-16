/**
 * The ground layer: what covers each navigation cell (grass, a worn path, a
 * road, later trenches) as one byte per cell, plus a foot-traffic counter.
 * It's plain typed arrays in the World, aligned with the nav grid, so it is
 * cheap to store, compare and draw (one overlay texture).
 *
 * A surface changes how fast units cross a cell: `SURFACE_DEFS[*].cost`
 * multiplies the nav grid's terrain cost (below 1 = faster). The nav grid
 * keeps the resulting factor per cell; `setSurface` keeps both in step.
 */
import { SURFACE_DEFS, type Surface, SURFACES } from './config';
import type { Vec2 } from './core/vec2';
import type { NavGrid } from './nav/navGrid';
import type { World } from './world';

export interface Ground {
  /** Index into SURFACES per nav cell. */
  readonly surface: Uint8Array;
  /** Foot traffic per nav cell (for worn paths). */
  readonly wear: Uint16Array;
  /** Bumped whenever a surface changes (the renderer redraws then). */
  version: number;
}

export function createGround(cells: number): Ground {
  return { surface: new Uint8Array(cells), wear: new Uint16Array(cells), version: 0 };
}

export function surfaceAt(world: World, index: number): Surface {
  return SURFACES[world.ground.surface[index] ?? 0] ?? 'none';
}

/** Changes one cell's surface and its movement cost. */
export function setSurface(world: World, index: number, surface: Surface): void {
  const code = SURFACES.indexOf(surface);
  if (index < 0 || world.ground.surface[index] === code) return;
  world.ground.surface[index] = code;
  world.nav.surfaceFactor[index] = SURFACE_DEFS[surface].cost;
  world.ground.version++;
}

/** Nav cells whose centers lie within `width / 2` of the segment from `a` to `b`. */
export function lineCells(grid: NavGrid, a: Vec2, b: Vec2, width: number): number[] {
  const half = width / 2;
  const s = grid.cellSize;
  const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - half - grid.origin) / s));
  const i1 = Math.min(grid.size - 1, Math.floor((Math.max(a.x, b.x) + half - grid.origin) / s));
  const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - half - grid.origin) / s));
  const j1 = Math.min(grid.size - 1, Math.floor((Math.max(a.z, b.z) + half - grid.origin) / s));
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const cells: number[] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const cx = grid.origin + (i + 0.5) * s;
      const cz = grid.origin + (j + 0.5) * s;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((cx - a.x) * dx + (cz - a.z) * dz) / lenSq)) : 0;
      const px = cx - (a.x + dx * t);
      const pz = cz - (a.z + dz * t);
      if (px * px + pz * pz <= half * half) cells.push(j * grid.size + i);
    }
  }
  return cells;
}
