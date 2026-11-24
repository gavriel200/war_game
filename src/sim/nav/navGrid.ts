/**
 * Navigation grid: square cells (NAV.cell) over the playable area, built once
 * from the terrain. Each cell has a terrain cost (0 = impassable, 1 = normal,
 * >1 = slower) plus a blocker count for footprints (buildings, trees, stone).
 * Footprints are grown by NAV.clearance, so a unit's center on an open cell
 * keeps its whole body clear of them: units can be routed as points.
 *
 * Typed arrays are plain data (structured-cloneable), so the grid lives in the World.
 */
import { NAV } from '../config';
import { lerp, smoothstep } from '../core/math';
import type { Vec2 } from '../core/vec2';
import type { RouteMode } from '../types';
import { type Footprint, footprintBoundingRadius, footprintDistance } from '../footprint';
import { terrainHeight, type TerrainSpec, WADE_DEPTH, waterDepthOver } from '../terrain';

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
  /** Ground surface cost multiplier per cell (roads < 1); see sim/ground.ts. */
  readonly surfaceFactor: Float32Array;
  /** Extra cost for climbing per cell (a trench's walls; see sim/trenches.ts), on top of the surface. */
  readonly climbFactor: Float32Array;
  /** Gates covering each cell: a gate opens a wall's cells to walking (blockers are ignored there). */
  readonly gates: Uint8Array;
  /** Whose gate covers each cell (-1: none): only that player's people walk through it. */
  readonly gateOwner: Int8Array;
  /**
   * Bumped whenever a cell opens or closes (blockers, gates), so what's
   * derived from walkability (nav/regions.ts) knows to redo itself. Write
   * blockers and gates only through `addBlocker` / `setGateCell`.
   */
  version: number;
}

/** "Whoever": a cost query not made for one player's unit (gates count as open). */
export const ANYONE = -1;

/** Terrain costs depend only on seed + layout: compute once, copy per world. */
const terrainCostCache = new Map<string, Float32Array>();

export function buildNavGrid(spec: TerrainSpec): NavGrid {
  const cellSize = NAV.cell;
  const size = Math.round((spec.playableHalfSize * 2) / cellSize);
  const origin = -spec.playableHalfSize;
  const key = `${spec.layout}:${spec.seed}`;
  let cached = terrainCostCache.get(key);
  if (!cached) {
    cached = computeTerrainCost(spec, size, origin, cellSize);
    terrainCostCache.set(key, cached);
  }
  return {
    size,
    origin,
    cellSize,
    terrainCost: cached.slice(),
    blockers: new Uint8Array(size * size),
    surfaceFactor: new Float32Array(size * size).fill(1),
    climbFactor: new Float32Array(size * size).fill(1),
    gates: new Uint8Array(size * size),
    gateOwner: new Int8Array(size * size).fill(-1),
    version: 0,
  };
}

function computeTerrainCost(spec: TerrainSpec, size: number, origin: number, cellSize: number): Float32Array {
  // Heights at cell centers, with a border wide enough for the slope samples
  // (NAV.slopeStep either side, independent of the cell size).
  const k = Math.max(1, Math.round(NAV.slopeStep / cellSize));
  const n = size + 2 * k;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = terrainHeight(
        spec,
        origin + (i - k + 0.5) * cellSize,
        origin + (j - k + 0.5) * cellSize,
      );
    }
  }
  const h = (i: number, j: number): number => heights[(j + k) * n + (i + k)] ?? 0;
  const span = 2 * k * cellSize;

  const terrainCost = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = origin + (i + 0.5) * cellSize;
      const z = origin + (j + 0.5) * cellSize;
      const dx = (h(i + k, j) - h(i - k, j)) / span;
      const dz = (h(i, j + k) - h(i, j - k)) / span;
      const slope = Math.sqrt(dx * dx + dz * dz);

      let cost = 0;
      if (slope <= NAV.maxSlope) {
        cost = lerp(1, NAV.steepCost, smoothstep(NAV.slowSlope, NAV.maxSlope, slope));
        const depth = waterDepthOver(spec, x, z, h(i, j));
        if (depth > WADE_DEPTH) cost = 0;
        else if (depth > 0) cost = Math.max(cost, NAV.shallowWaterCost);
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

/**
 * Movement cost of a cell for `who`'s units: 0 if impassable (terrain,
 * building, solid resource or off-map). A gate (user: "the gate should open
 * for my people and not let other enemies") is open ground to its owner's
 * people and wall to everyone else; ANYONE sees it open.
 */
export function cellCost(grid: NavGrid, index: number, who: number = ANYONE): number {
  if (index < 0) return 0;
  if ((grid.gates[index] ?? 0) > 0) {
    if (who !== ANYONE && grid.gateOwner[index] !== who) return 0;
    // Through a gate: walls don't slow, only the terrain (a wall cell's surface would).
    return grid.terrainCost[index] ?? 0;
  }
  if ((grid.blockers[index] ?? 0) > 0) return 0;
  return (grid.terrainCost[index] ?? 0) * (grid.surfaceFactor[index] ?? 1) * (grid.climbFactor[index] ?? 1);
}

/** Cost for planning in a route mode: 'direct' sees every open cell as the same (shortest way). */
export function routeCost(grid: NavGrid, index: number, mode: RouteMode, who: number = ANYONE): number {
  const cost = cellCost(grid, index, who);
  return mode === 'direct' && cost > 0 ? 1 : cost;
}

export function isWalkable(grid: NavGrid, x: number, z: number, who: number = ANYONE): boolean {
  return cellCost(grid, cellIndex(grid, x, z), who) > 0;
}

/** Speed multiplier at a position for `who`'s units (1 normal, 0.5 wading, 0 blocked). */
export function speedFactor(grid: NavGrid, x: number, z: number, who: number = ANYONE): number {
  const cost = cellCost(grid, cellIndex(grid, x, z), who);
  return cost > 0 ? 1 / cost : 0;
}

/**
 * Calls `fn` for every cell whose center is closer than `grow` to the
 * footprint placed at `at`, with the cell index, or -1 for a cell that would
 * lie off the grid.
 */
export function forEachFootprintCell(
  grid: NavGrid,
  footprint: Footprint,
  at: Vec2,
  grow: number,
  fn: (index: number) => void,
): void {
  const reach = footprintBoundingRadius(footprint) + grow;
  const s = grid.cellSize;
  const i0 = Math.floor((at.x - reach - grid.origin) / s);
  const i1 = Math.floor((at.x + reach - grid.origin) / s);
  const j0 = Math.floor((at.z - reach - grid.origin) / s);
  const j1 = Math.floor((at.z + reach - grid.origin) / s);
  const c = { x: 0, z: 0 };
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      c.x = grid.origin + (i + 0.5) * s;
      c.z = grid.origin + (j + 0.5) * s;
      if (footprintDistance(footprint, at, c) >= grow) continue;
      const inside = i >= 0 && j >= 0 && i < grid.size && j < grid.size;
      fn(inside ? j * grid.size + i : -1);
    }
  }
}

/**
 * Adds (+1) or removes (-1) a footprint placed at `at`: blocks every cell whose
 * center is closer than NAV.clearance to it. Adding then removing the same
 * footprint restores the grid exactly.
 */
export function markFootprint(grid: NavGrid, footprint: Footprint, at: Vec2, delta: 1 | -1): void {
  forEachFootprintCell(grid, footprint, at, NAV.clearance, (idx) => {
    if (idx >= 0) addBlocker(grid, idx, delta);
  });
}

/** One more (+1) or one less (-1) thing blocking cell `idx` (never below zero). */
export function addBlocker(grid: NavGrid, idx: number, delta: 1 | -1): void {
  grid.blockers[idx] = Math.max(0, (grid.blockers[idx] ?? 0) + delta);
  grid.version++;
}

/** Sets how many gates cover cell `idx` and whose they are (`count` 0: no gate). */
export function setGateCell(grid: NavGrid, idx: number, count: number, owner: number): void {
  grid.gates[idx] = count;
  grid.gateOwner[idx] = count > 0 ? owner : -1;
  grid.version++;
}
