/**
 * Navigation grid: one cell per meter over the playable area, built once from
 * the terrain. Each cell has a terrain cost (0 = impassable, 1 = normal,
 * >1 = slower) plus a blocker count for buildings and solid resources.
 *
 * Typed arrays are plain data (structured-cloneable), so the grid lives in the World.
 */
import { MAP, NAV } from '../config';
import { lerp, smoothstep } from '../core/math';
import type { Vec2 } from '../core/vec2';
import { riverDistance, riverSurface, terrainHeight, type TerrainSpec, WADE_DEPTH } from '../terrain';

export interface NavGrid {
  /** Cells per side. */
  readonly size: number;
  /** World coordinate of the grid's min corner (x and z). */
  readonly origin: number;
  readonly cellSize: number;
  /** Terrain movement cost per cell; 0 = impassable. */
  readonly terrainCost: Float32Array;
  /** Number of buildings/solid resources covering each cell. */
  readonly blockers: Uint8Array;
}

/** Terrain costs depend only on the seed: compute once per seed, copy per world. */
const terrainCostCache = new Map<number, Float32Array>();

export function buildNavGrid(spec: TerrainSpec): NavGrid {
  const cellSize = NAV.cell;
  const size = Math.round((MAP.playableHalfSize * 2) / cellSize);
  const origin = -MAP.playableHalfSize;
  let cached = terrainCostCache.get(spec.seed);
  if (!cached) {
    cached = computeTerrainCost(spec, size, origin, cellSize);
    terrainCostCache.set(spec.seed, cached);
  }
  return { size, origin, cellSize, terrainCost: cached.slice(), blockers: new Uint8Array(size * size) };
}

function computeTerrainCost(spec: TerrainSpec, size: number, origin: number, cellSize: number): Float32Array {
  // Heights at cell centers, with a one-cell border for slope differences.
  const n = size + 2;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = terrainHeight(spec, origin + (i - 0.5) * cellSize, origin + (j - 0.5) * cellSize);
    }
  }
  const h = (i: number, j: number): number => heights[(j + 1) * n + (i + 1)] ?? 0;

  const terrainCost = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = origin + (i + 0.5) * cellSize;
      const z = origin + (j + 0.5) * cellSize;
      const dx = (h(i + 1, j) - h(i - 1, j)) / (2 * cellSize);
      const dz = (h(i, j + 1) - h(i, j - 1)) / (2 * cellSize);
      const slope = Math.sqrt(dx * dx + dz * dz);

      let cost = 0;
      if (slope <= NAV.maxSlope) {
        cost = lerp(1, NAV.steepCost, smoothstep(NAV.slowSlope, NAV.maxSlope, slope));
        if (riverDistance(spec, x, z) < spec.river.halfWidth * 1.2) {
          const depth = riverSurface(spec, x) - h(i, j);
          if (depth > WADE_DEPTH) cost = 0;
          else if (depth > 0) cost = Math.max(cost, NAV.shallowWaterCost);
        }
      }
      terrainCost[j * size + i] = cost;
    }
  }
  return terrainCost;
}

// ---------------------------------------------------------------- queries

export function cellIndex(grid: NavGrid, x: number, z: number): number {
  const i = Math.floor((x - grid.origin) / grid.cellSize);
  const j = Math.floor((z - grid.origin) / grid.cellSize);
  if (i < 0 || j < 0 || i >= grid.size || j >= grid.size) return -1;
  return j * grid.size + i;
}

export function cellCenter(grid: NavGrid, index: number): Vec2 {
  const i = index % grid.size;
  const j = (index - i) / grid.size;
  return { x: grid.origin + (i + 0.5) * grid.cellSize, z: grid.origin + (j + 0.5) * grid.cellSize };
}

/** Movement cost of a cell: 0 if impassable (terrain, building, solid resource or off-map). */
export function cellCost(grid: NavGrid, index: number): number {
  if (index < 0) return 0;
  if ((grid.blockers[index] ?? 0) > 0) return 0;
  return grid.terrainCost[index] ?? 0;
}

export function isWalkable(grid: NavGrid, x: number, z: number): boolean {
  return cellCost(grid, cellIndex(grid, x, z)) > 0;
}

/** Speed multiplier at a position (1 normal, 0.5 wading, 0 blocked). */
export function speedFactor(grid: NavGrid, x: number, z: number): number {
  const cost = cellCost(grid, cellIndex(grid, x, z));
  return cost > 0 ? 1 / cost : 0;
}

/** Adds (+1) or removes (-1) a circular blocker, e.g. a building footprint. */
export function markBlocker(grid: NavGrid, center: Vec2, radius: number, delta: 1 | -1): void {
  const r = radius / grid.cellSize;
  const ci = (center.x - grid.origin) / grid.cellSize;
  const cj = (center.z - grid.origin) / grid.cellSize;
  for (let j = Math.floor(cj - r); j <= Math.ceil(cj + r); j++) {
    for (let i = Math.floor(ci - r); i <= Math.ceil(ci + r); i++) {
      if (i < 0 || j < 0 || i >= grid.size || j >= grid.size) continue;
      const dx = i + 0.5 - ci;
      const dz = j + 0.5 - cj;
      if (dx * dx + dz * dz > r * r) continue;
      const k = j * grid.size + i;
      grid.blockers[k] = Math.max(0, (grid.blockers[k] ?? 0) + delta);
    }
  }
}
