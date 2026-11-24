/**
 * Connected regions of the nav grid, per player (gates are open only to
 * their owner's people): cells with the same label can reach each other.
 * A path search uses them to know up front that its goal is cut off (inside
 * an enemy wall, across deep water) and to aim at the nearest reachable cell
 * instead of flooding every cell it can reach before giving up.
 *
 * Derived from the grid, never stored in the World (like the collision
 * grid): rebuilt lazily when `grid.version` moves, so it can't break
 * determinism. Four-way flood fill: A* moves diagonally only when both side
 * cells are open, so diagonal steps never join regions the four-way fill
 * keeps apart.
 */
import { ANYONE, type NavGrid } from './navGrid';

interface Labels {
  version: number;
  /** Region per cell (0: not walkable). */
  labels: Int32Array;
}

const byGrid = new WeakMap<NavGrid, Map<number, Labels>>();
let queue = new Int32Array(0);

/** Whether `who`'s people can stand on cell `k` (cellCost > 0, without the cost). */
function open(grid: NavGrid, k: number, who: number): boolean {
  if ((grid.terrainCost[k] as number) <= 0) return false;
  if ((grid.gates[k] as number) > 0) return who === ANYONE || grid.gateOwner[k] === who;
  return (grid.blockers[k] as number) === 0;
}

/** The region label of every cell for `who` (0: blocked), current with the grid. */
export function regionLabels(grid: NavGrid, who: number = ANYONE): Int32Array {
  let perWho = byGrid.get(grid);
  if (!perWho) {
    perWho = new Map();
    byGrid.set(grid, perWho);
  }
  let entry = perWho.get(who);
  if (entry && entry.version === grid.version) return entry.labels;
  const cells = grid.size * grid.size;
  if (!entry) {
    entry = { version: -1, labels: new Int32Array(cells) };
    perWho.set(who, entry);
  }
  label(grid, who, entry.labels);
  entry.version = grid.version;
  return entry.labels;
}

function label(grid: NavGrid, who: number, labels: Int32Array): void {
  const size = grid.size;
  const cells = size * size;
  labels.fill(0);
  if (queue.length < cells) queue = new Int32Array(cells);
  let region = 0;
  for (let seed = 0; seed < cells; seed++) {
    if (labels[seed] !== 0 || !open(grid, seed, who)) continue;
    region++;
    labels[seed] = region;
    let head = 0;
    let tail = 0;
    queue[tail++] = seed;
    while (head < tail) {
      const k = queue[head++] as number;
      const i = k % size;
      // Left, right, up, down; each neighbor labelled when first seen.
      if (i > 0 && labels[k - 1] === 0 && open(grid, k - 1, who)) {
        labels[k - 1] = region;
        queue[tail++] = k - 1;
      }
      if (i < size - 1 && labels[k + 1] === 0 && open(grid, k + 1, who)) {
        labels[k + 1] = region;
        queue[tail++] = k + 1;
      }
      if (k >= size && labels[k - size] === 0 && open(grid, k - size, who)) {
        labels[k - size] = region;
        queue[tail++] = k - size;
      }
      if (k + size < cells && labels[k + size] === 0 && open(grid, k + size, who)) {
        labels[k + size] = region;
        queue[tail++] = k + size;
      }
    }
  }
}

/**
 * The region a search from cell `start` explores: its own, or (standing on a
 * blocked cell, pressed into a wall) the one region of its open neighbors.
 * 0 when that isn't a single region (half in a gap between two): the caller
 * then searches the plain way.
 */
export function startRegion(grid: NavGrid, labels: Int32Array, start: number): number {
  const own = labels[start] as number;
  if (own !== 0) return own;
  const size = grid.size;
  const i = start % size;
  const j = (start - i) / size;
  let found = 0;
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++) {
      const ni = i + di;
      const nj = j + dj;
      if ((di === 0 && dj === 0) || ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
      const r = labels[nj * size + ni] as number;
      if (r === 0) continue;
      if (found !== 0 && r !== found) return 0;
      found = r;
    }
  return found;
}

/**
 * Where to stop short of a cut-off `goal`: the cell of `region` nearest it
 * (octile distance), with the distance from `from` weighed in at half, so a
 * walker heads for the near side of a wall rather than one a hair closer to
 * the goal round the far side. Lowest index on ties; -1 if the region is empty.
 */
export function nearestInRegion(
  grid: NavGrid,
  labels: Int32Array,
  region: number,
  goal: number,
  from: number,
): number {
  const size = grid.size;
  const gi = goal % size;
  const gj = (goal - gi) / size;
  const fi = from % size;
  const fj = (from - fi) / size;
  let best = -1;
  let bestScore = Infinity;
  const cells = size * size;
  for (let k = 0; k < cells; k++) {
    if (labels[k] !== region) continue;
    const i = k % size;
    const j = (k - i) / size;
    const score = octile(i - gi, j - gj) + FROM_WEIGHT * octile(i - fi, j - fj);
    if (score < bestScore) {
      bestScore = score;
      best = k;
    }
  }
  return best;
}

/** How much the walker's own distance counts against the goal's (see nearestInRegion). */
const FROM_WEIGHT = 0.5;

function octile(di: number, dj: number): number {
  const dx = Math.abs(di);
  const dz = Math.abs(dj);
  return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
}
