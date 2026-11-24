/**
 * Uniform bucket grid for neighbor queries (collision, separation). Holds
 * item indices only; the caller keeps the items. Rebuilt every tick from the
 * World, never stored in it, so it can't break determinism: queries return
 * candidates sorted by index, i.e. in the order the old full scans visited.
 *
 * Reused between ticks (no allocation once warm).
 */

export interface SpatialGrid {
  readonly cellSize: number;
  readonly minX: number;
  readonly minZ: number;
  readonly cols: number;
  readonly rows: number;
  /** Item indices per cell (arrays kept between rebuilds). */
  readonly cells: number[][];
  /** Cells that got items since the last clear (only those need emptying). */
  readonly used: number[];
  /** Per item: the query stamp that last returned it (dedupes items in several cells). */
  seen: Int32Array;
  stamp: number;
}

/** A grid covering the square [-halfSize, halfSize]² (things outside clamp to the edge cells). */
export function createSpatialGrid(halfSize: number, cellSize: number): SpatialGrid {
  const cols = Math.max(1, Math.ceil((halfSize * 2) / cellSize));
  return {
    cellSize,
    minX: -halfSize,
    minZ: -halfSize,
    cols,
    rows: cols,
    cells: Array.from({ length: cols * cols }, () => []),
    used: [],
    seen: new Int32Array(0),
    stamp: 0,
  };
}

/**
 * Empties the grid; `items` is how many indices the coming inserts may use.
 * Costs what was filed, not the map's size (a big map has ~40k cells).
 */
export function clearGrid(grid: SpatialGrid, items: number): void {
  for (const c of grid.used) (grid.cells[c] as number[]).length = 0;
  grid.used.length = 0;
  if (grid.seen.length < items) {
    grid.seen = new Int32Array(Math.max(items, grid.seen.length * 2));
    grid.stamp = 0;
  }
  // Stamps keep counting across clears; reset only before they would wrap.
  if (grid.stamp > 0x3fffffff) {
    grid.seen.fill(0);
    grid.stamp = 0;
  }
}

function col(grid: SpatialGrid, x: number): number {
  const c = Math.floor((x - grid.minX) / grid.cellSize);
  return c < 0 ? 0 : c >= grid.cols ? grid.cols - 1 : c;
}

function row(grid: SpatialGrid, z: number): number {
  const r = Math.floor((z - grid.minZ) / grid.cellSize);
  return r < 0 ? 0 : r >= grid.rows ? grid.rows - 1 : r;
}

/** Files item `index` in every cell its circle (x, z, radius) touches. */
export function insertCircle(grid: SpatialGrid, index: number, x: number, z: number, radius: number): void {
  const c0 = col(grid, x - radius);
  const c1 = col(grid, x + radius);
  const r0 = row(grid, z - radius);
  const r1 = row(grid, z + radius);
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const k = r * grid.cols + c;
      const cell = grid.cells[k] as number[];
      if (cell.length === 0) grid.used.push(k);
      cell.push(index);
    }
}

/**
 * Indices of items filed in any cell the circle (x, z, radius) touches,
 * each once, ascending. Writes into `out` (cleared first) and returns it.
 */
export function queryCircle(
  grid: SpatialGrid,
  x: number,
  z: number,
  radius: number,
  out: number[],
): number[] {
  out.length = 0;
  const stamp = ++grid.stamp;
  const c0 = col(grid, x - radius);
  const c1 = col(grid, x + radius);
  const r0 = row(grid, z - radius);
  const r1 = row(grid, z + radius);
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      for (const index of grid.cells[r * grid.cols + c] as number[]) {
        if (grid.seen[index] === stamp) continue;
        grid.seen[index] = stamp;
        out.push(index);
      }
    }
  if (out.length > 1) out.sort((a, b) => a - b);
  return out;
}
