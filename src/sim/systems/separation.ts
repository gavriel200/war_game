import { SEPARATION_STRENGTH, UNIT_DEFS } from '../config';
import {
  clearGrid,
  createSpatialGrid,
  insertCircle,
  queryCircle,
  type SpatialGrid,
} from '../core/spatialGrid';
import { isWalkable } from '../nav/navGrid';
import { clampToPlayableArea } from '../terrain';
import type { Unit } from '../types';
import { isInside, type World } from '../world';

/** Widest pair of bodies that can overlap (m). */
const MAX_REACH = 2 * Math.max(...Object.values(UNIT_DEFS).map((d) => d.radius));
/** Grid cell (m) and search margin: pushes earlier in the tick can't bring an unseen pair together. */
const CELL = 2;
const QUERY_MARGIN = 0.5;

const grids = new WeakMap<World, SpatialGrid>();
const near: number[] = [];

/**
 * Gently pushes overlapping units apart so groups don't stack on one spot.
 * A push that would move a unit into a blocked cell is skipped.
 *
 * Units are filed in a spatial grid each tick; each one only meets those
 * near it, pairs taken in the same order as a full scan (i, then j > i).
 */
export function separationSystem(world: World): void {
  // Units inside a building (retraining) take up no room outside.
  // Guards up on a wall-walk stand on the wall, not among the crowd below.
  const units = [...world.units.values()].filter(
    (u) => !isInside(u) && !(u.task.kind === 'wallGuard' && u.task.phase === 'onWall'),
  );
  let grid = grids.get(world);
  if (!grid) {
    grid = createSpatialGrid(world.terrain.size / 2, CELL);
    grids.set(world, grid);
  }
  clearGrid(grid, units.length);
  units.forEach((u, i) => insertCircle(grid, i, u.pos.x, u.pos.z, 0));
  for (let i = 0; i < units.length; i++) {
    const a = units[i] as Unit;
    queryCircle(grid, a.pos.x, a.pos.z, MAX_REACH + QUERY_MARGIN, near);
    for (const j of near) {
      if (j <= i) continue;
      const b = units[j] as Unit;
      const minDist = UNIT_DEFS[a.kind].radius + UNIT_DEFS[b.kind].radius;
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist) continue;

      const dist = Math.sqrt(distSq);
      // Exactly coincident: push along a fixed axis, ordered by id for determinism.
      const nx = dist > 1e-6 ? dx / dist : 1;
      const nz = dist > 1e-6 ? dz / dist : 0;
      const push = ((minDist - dist) * SEPARATION_STRENGTH) / 2;
      nudge(world, a, -nx * push, -nz * push);
      nudge(world, b, nx * push, nz * push);
    }
  }
  for (const unit of units) {
    const clamped = clampToPlayableArea(world.terrain, unit.pos);
    unit.pos.x = clamped.x;
    unit.pos.z = clamped.z;
  }
}

function nudge(world: World, unit: Unit, dx: number, dz: number): void {
  const x = unit.pos.x + dx;
  const z = unit.pos.z + dz;
  // Never shoved into someone else's gate (it is wall to them).
  if (!isWalkable(world.nav, x, z, unit.owner)) return;
  unit.pos.x = x;
  unit.pos.z = z;
}
