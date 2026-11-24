/**
 * A* pathfinding on the navigation grid (8 directions, no corner cutting),
 * then string-pulling so units walk natural straight lines between turns.
 *
 * Two route modes: 'fastest' uses the real cell costs (roads are cheap, wading
 * and trenches dear), with a heuristic scaled by the cheapest possible cell so
 * it stays admissible, and smoothing only takes a shortcut that isn't slower;
 * 'direct' sees every open cell alike (the shortest way).
 *
 * Deterministic: the open list is a binary heap ordered by (f, cell index).
 * Scratch buffers are reused between searches (not part of the World).
 */
import type { Vec2 } from '../core/vec2';
import { MIN_SURFACE_COST } from '../config';
import type { RouteMode } from '../types';
import { ANYONE, cellCenter, cellCost, cellIndex, type NavGrid } from './navGrid';
import { nearestInRegion, regionLabels, startRegion } from './regions';

const SQRT2 = Math.SQRT2;
/** The 8 neighbors (step in i, step in j, distance), as flat arrays for the hot loop. */
const NEIGHBOR_DI = [1, -1, 0, 0, 1, 1, -1, -1] as const;
const NEIGHBOR_DJ = [0, 0, 1, -1, 1, -1, 1, -1] as const;
const NEIGHBOR_DIST = [1, 1, 1, 1, SQRT2, SQRT2, SQRT2, SQRT2] as const;

/** How far (m) to look for open ground when the start is off the grid. */
const START_SEARCH_METERS = 4;
/** How far (m) to look for open ground around a blocked goal (e.g. a click on a roof). */
const GOAL_SEARCH_METERS = 10;

interface Scratch {
  size: number;
  g: Float64Array;
  parent: Int32Array;
  /** Cells whose g/parent were set in search number `epoch`. */
  seen: Uint32Array;
  /** Cells closed in search number `epoch`. */
  done: Uint32Array;
  epoch: number;
  heapIdx: Int32Array;
  heapF: Float64Array;
}
let scratch: Scratch | null = null;

function getScratch(cells: number): Scratch {
  if (!scratch || scratch.size !== cells) {
    scratch = {
      size: cells,
      g: new Float64Array(cells),
      parent: new Int32Array(cells),
      seen: new Uint32Array(cells),
      done: new Uint32Array(cells),
      epoch: 0,
      heapIdx: new Int32Array(cells * 8),
      heapF: new Float64Array(cells * 8),
    };
  }
  return scratch;
}

/**
 * Nearest walkable cell to `p` within `maxRadius` cells (ring search), or -1.
 * Among equally near cells, prefers the one closest to `prefer` (e.g. the
 * unit's position, so it approaches a building from its own side).
 */
export function nearestWalkableCell(
  grid: NavGrid,
  p: Vec2,
  maxRadius = 10,
  prefer?: Vec2,
  who: number = ANYONE,
): number {
  const ci = Math.floor((p.x - grid.origin) / grid.cellSize);
  const cj = Math.floor((p.z - grid.origin) / grid.cellSize);
  let best = -1;
  let bestD = Infinity;
  for (let r = 0; r <= maxRadius; r++) {
    for (let j = cj - r; j <= cj + r; j++) {
      for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        if (i < 0 || j < 0 || i >= grid.size || j >= grid.size) continue;
        const k = j * grid.size + i;
        if (cellCost(grid, k, who) <= 0) continue;
        const c = cellCenter(grid, k);
        const ref = prefer ?? p;
        const d = (c.x - ref.x) ** 2 + (c.z - ref.z) ** 2;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/**
 * True if a unit can walk straight from a to b: every grid cell the segment
 * passes through is walkable (exact grid traversal, so corners aren't skipped).
 */
export function lineOfSight(grid: NavGrid, a: Vec2, b: Vec2, who: number = ANYONE): boolean {
  const s = grid.cellSize;
  const ax = (a.x - grid.origin) / s;
  const az = (a.z - grid.origin) / s;
  const bx = (b.x - grid.origin) / s;
  const bz = (b.z - grid.origin) / s;
  let i = Math.floor(ax);
  let j = Math.floor(az);
  const endI = Math.floor(bx);
  const endJ = Math.floor(bz);
  const dx = bx - ax;
  const dz = bz - az;
  const stepI = dx > 0 ? 1 : -1;
  const stepJ = dz > 0 ? 1 : -1;
  const tDeltaI = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaJ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  let tMaxI = dx !== 0 ? (dx > 0 ? i + 1 - ax : ax - i) * tDeltaI : Infinity;
  let tMaxJ = dz !== 0 ? (dz > 0 ? j + 1 - az : az - j) * tDeltaJ : Infinity;

  const walkable = (ci: number, cj: number): boolean =>
    ci >= 0 && cj >= 0 && ci < grid.size && cj < grid.size && cellCost(grid, cj * grid.size + ci, who) > 0;

  // The start cell may be blocked (unit nudged into an edge); only later cells count.
  for (let guard = 0; guard < grid.size * 4; guard++) {
    if (i === endI && j === endJ) return true;
    if (Math.abs(tMaxI - tMaxJ) < 1e-9) {
      // Passing exactly through a corner: both side cells must be open.
      if (!walkable(i + stepI, j) || !walkable(i, j + stepJ)) return false;
      i += stepI;
      j += stepJ;
      tMaxI += tDeltaI;
      tMaxJ += tDeltaJ;
    } else if (tMaxI < tMaxJ) {
      i += stepI;
      tMaxI += tDeltaI;
    } else {
      j += stepJ;
      tMaxJ += tDeltaJ;
    }
    if (!walkable(i, j)) return false;
  }
  return true;
}

export interface PathResult {
  /** Waypoints to walk through, excluding the start position. */
  waypoints: Vec2[];
  /** False when the goal itself can't be reached; the path ends as close as possible. */
  complete: boolean;
}

/**
 * Path from `from` to `to`. If `to` is inside an obstacle, aims for the
 * nearest walkable spot; if it's cut off entirely, goes as close as it can.
 */
/** A path for `who`'s unit (their own gates are open to them, others' are wall; see cellCost). */
export function findPath(
  grid: NavGrid,
  from: Vec2,
  to: Vec2,
  mode: RouteMode = 'fastest',
  who: number = ANYONE,
): PathResult {
  const minCost = mode === 'fastest' ? MIN_SURFACE_COST : 1;
  const cells = grid.size * grid.size;
  let start = cellIndex(grid, from.x, from.z);
  if (start < 0)
    start = nearestWalkableCell(grid, from, Math.ceil(START_SEARCH_METERS / grid.cellSize), undefined, who);
  let goal = cellIndex(grid, to.x, to.z);
  const goalWalkable = cellCost(grid, goal, who) > 0;
  if (!goalWalkable)
    goal = nearestWalkableCell(grid, to, Math.ceil(GOAL_SEARCH_METERS / grid.cellSize), from, who);
  if (start < 0 || goal < 0) return { waypoints: [], complete: false };
  if (start === goal) return { waypoints: [goalWalkable ? to : cellCenter(grid, goal)], complete: true };

  // A goal cut off from here (behind a wall, across deep water): aim straight
  // for the nearest cell that can be reached instead of searching everything
  // reachable to find that out (the costliest search there is).
  const labels = regionLabels(grid, who);
  const region = startRegion(grid, labels, start);
  const cutOff = region !== 0 && labels[goal] !== region;
  if (cutOff) {
    goal = nearestInRegion(grid, labels, region, goal, start);
    if (goal < 0) return { waypoints: [], complete: false };
  }

  const s = getScratch(cells);
  // Generation stamps instead of clearing ~1.3 MB of arrays per search: a
  // cell's g and parent count only if it was seen in this search (`epoch`).
  s.epoch = (s.epoch + 1) >>> 0;
  if (s.epoch === 0) {
    s.seen.fill(0);
    s.done.fill(0);
    s.epoch = 1;
  }
  const epoch = s.epoch;
  const gi = goal % grid.size;
  const gj = (goal - gi) / grid.size;
  const heuristic = (k: number): number => {
    const i = k % grid.size;
    const j = (k - i) / grid.size;
    const dx = Math.abs(i - gi);
    const dz = Math.abs(j - gj);
    return (dx + dz + (SQRT2 - 2) * Math.min(dx, dz)) * minCost;
  };

  // Binary heap of (f, index).
  let heapSize = 0;
  const push = (k: number, f: number): void => {
    let n = heapSize++;
    while (n > 0) {
      const p = (n - 1) >> 1;
      const pf = s.heapF[p] ?? 0;
      const pk = s.heapIdx[p] ?? 0;
      if (pf < f || (pf === f && pk < k)) break;
      s.heapF[n] = pf;
      s.heapIdx[n] = pk;
      n = p;
    }
    s.heapF[n] = f;
    s.heapIdx[n] = k;
  };
  const pop = (): number => {
    const top = s.heapIdx[0] ?? -1;
    heapSize--;
    const lastF = s.heapF[heapSize] ?? 0;
    const lastK = s.heapIdx[heapSize] ?? 0;
    let n = 0;
    for (;;) {
      const l = 2 * n + 1;
      if (l >= heapSize) break;
      const r = l + 1;
      let c = l;
      const lf = s.heapF[l] ?? 0;
      const rf = s.heapF[r] ?? 0;
      if (r < heapSize && (rf < lf || (rf === lf && (s.heapIdx[r] ?? 0) < (s.heapIdx[l] ?? 0)))) c = r;
      const cf = s.heapF[c] ?? 0;
      const ck = s.heapIdx[c] ?? 0;
      if (lastF < cf || (lastF === cf && lastK <= ck)) break;
      s.heapF[n] = cf;
      s.heapIdx[n] = ck;
      n = c;
    }
    s.heapF[n] = lastF;
    s.heapIdx[n] = lastK;
    return top;
  };

  // The hot loop. Same search as a plain A* over routeCost (same costs, same
  // float operation order, same heap tie-breaks, so the very same paths) with
  // the cell cost read straight from the grid's arrays, once per cell.
  const { gates, gateOwner, blockers, terrainCost, surfaceFactor, climbFactor } = grid;
  const size = grid.size;
  const direct = mode === 'direct';
  /** cellCost(grid, k, who), inlined. */
  const openCost = (k: number): number => {
    if ((gates[k] as number) > 0) {
      if (who !== ANYONE && gateOwner[k] !== who) return 0;
      return terrainCost[k] as number;
    }
    if ((blockers[k] as number) > 0) return 0;
    return (terrainCost[k] as number) * (surfaceFactor[k] as number) * (climbFactor[k] as number);
  };
  const { g, parent, seen, done } = s;

  g[start] = 0;
  parent[start] = -1;
  seen[start] = epoch;
  push(start, heuristic(start));
  let best = start;
  let bestH = heuristic(start);
  let reached = false;

  while (heapSize > 0) {
    const cur = pop();
    if (done[cur] === epoch) continue;
    done[cur] = epoch;
    if (cur === goal) {
      reached = true;
      break;
    }
    const h = heuristic(cur);
    if (h < bestH) {
      bestH = h;
      best = cur;
    }
    const ci = cur % size;
    const cj = (cur - ci) / size;
    // The start cell may be blocked (a unit pressed against a wall): price it as plain ground.
    const rawCur = openCost(cur);
    const curRoute = direct && rawCur > 0 ? 1 : rawCur;
    const curCost = curRoute > 0 ? curRoute : 1;
    const gCur = g[cur] as number;
    for (let n = 0; n < 8; n++) {
      const di = NEIGHBOR_DI[n] as number;
      const dj = NEIGHBOR_DJ[n] as number;
      const ni = ci + di;
      const nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
      const nk = nj * size + ni;
      if (done[nk] === epoch) continue;
      const rawN = openCost(nk);
      if (rawN <= 0) continue;
      const nCost = direct ? 1 : rawN;
      // No squeezing diagonally between two blocked cells.
      if (di !== 0 && dj !== 0) {
        if (openCost(cj * size + ni) <= 0 || openCost(nj * size + ci) <= 0) continue;
      }
      const tentative = gCur + (NEIGHBOR_DIST[n] as number) * (curCost + nCost) * 0.5;
      if (seen[nk] !== epoch || tentative < (g[nk] as number)) {
        g[nk] = tentative;
        parent[nk] = cur;
        seen[nk] = epoch;
        push(nk, tentative + heuristic(nk));
      }
    }
  }

  const end = reached ? goal : best;
  const cellsPath: number[] = [];
  for (let k = end; k !== -1; k = s.parent[k] ?? -1) cellsPath.push(k);
  cellsPath.reverse();

  const points = cellsPath.slice(1).map((k) => cellCenter(grid, k));
  const gs = cellsPath.slice(1).map((k) => s.g[k] ?? 0);
  const complete = reached && goalWalkable && !cutOff;
  if (complete && points.length > 0) points[points.length - 1] = { x: to.x, z: to.z };
  const waypoints =
    mode === 'direct' ? smooth(grid, from, points, who) : smoothByCost(grid, from, points, gs, who);
  return { waypoints, complete };
}

/** How far ahead (waypoints) smoothing looks for a shortcut; keeps long paths cheap to smooth. */
const SMOOTH_WINDOW = 48;
/** A shortcut may cost this much more than the path it replaces (rounding slack). */
const SHORTCUT_SLACK = 1.02;

/** Cost (in cell units, like A*'s g) of walking straight from a to b; Infinity if blocked. */
function straightCost(grid: NavGrid, a: Vec2, b: Vec2, who: number): number {
  const dist = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) / grid.cellSize;
  const steps = Math.max(1, Math.ceil(dist * 4));
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const c = cellCost(grid, cellIndex(grid, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), who);
    if (c <= 0) return Infinity;
    total += c;
  }
  return (total / steps) * dist;
}

/**
 * String-pulling that respects costs: skip ahead to a later waypoint only if
 * it's in sight and the straight walk costs no more than following the path
 * (so units stay on roads instead of cutting across grass).
 */
function smoothByCost(grid: NavGrid, from: Vec2, points: Vec2[], gs: number[], who: number): Vec2[] {
  if (points.length <= 1) return points;
  const out: Vec2[] = [];
  let anchor = from;
  let anchorG = 0;
  let i = 0;
  while (i < points.length) {
    let far = i;
    for (let j = Math.min(points.length - 1, i + SMOOTH_WINDOW); j > i; j--) {
      const p = points[j] as Vec2;
      if (!lineOfSight(grid, anchor, p, who)) continue;
      if (straightCost(grid, anchor, p, who) <= ((gs[j] ?? 0) - anchorG) * SHORTCUT_SLACK + 1e-6) {
        far = j;
        break;
      }
    }
    const next = points[far] as Vec2;
    out.push(next);
    anchor = next;
    anchorG = gs[far] ?? 0;
    i = far + 1;
  }
  return out;
}

/** String-pulling: skip waypoints that are in straight line of sight. */
function smooth(grid: NavGrid, from: Vec2, points: Vec2[], who: number): Vec2[] {
  if (points.length <= 1) return points;
  const out: Vec2[] = [];
  let anchor = from;
  let i = 0;
  while (i < points.length) {
    let far = i;
    for (let j = points.length - 1; j > i; j--) {
      if (lineOfSight(grid, anchor, points[j] as Vec2, who)) {
        far = j;
        break;
      }
    }
    const next = points[far] as Vec2;
    out.push(next);
    anchor = next;
    i = far + 1;
  }
  return out;
}
