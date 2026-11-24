/**
 * Keeps unit bodies out of footprints (buildings, trees, stone), using the
 * exact shapes. The nav grid only approximates them by cells, so this is
 * what guarantees a worker never stands inside a wall or a trunk.
 *
 * Obstacles are filed in a spatial grid each tick (rebuilt from the World,
 * so nothing to keep in sync) and each unit only checks the ones near it,
 * in the same order as a full scan: buildings, then nodes, by age.
 */
import { blocksMovement, footprintOf } from '../buildings';
import { RESOURCE_NODE_DEFS, UNIT_DEFS } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { type Footprint, footprintBoundingRadius, pushOutOfFootprint } from '../footprint';
import {
  clearGrid,
  createSpatialGrid,
  insertCircle,
  queryCircle,
  type SpatialGrid,
} from '../core/spatialGrid';
import type { Unit } from '../types';
import { isInside, nodeBlocks, type World } from '../world';

/** Grid cell size (m): about a building's half-width. */
const CELL = 4;
/** Extra search radius (m): a push from one obstacle can't carry a body past another unseen. */
const QUERY_MARGIN = 1;

interface Obstacles {
  grid: SpatialGrid;
  footprints: Footprint[];
  at: Vec2[];
}

const obstaclesByWorld = new WeakMap<World, Obstacles>();
const candidates: number[] = [];

const boundsCache = new Map<Footprint, number>();

function bounds(footprint: Footprint): number {
  let r = boundsCache.get(footprint);
  if (r === undefined) {
    r = footprintBoundingRadius(footprint);
    boundsCache.set(footprint, r);
  }
  return r;
}

function resolve(unit: Unit, radius: number, footprint: Footprint, at: Vec2): void {
  const reach = bounds(footprint) + radius;
  if (distanceSq(unit.pos, at) >= reach * reach) return;
  pushOutOfFootprint(footprint, at, unit.pos, radius);
}

/** Everything that blocks bodies right now, filed by where it stands. */
function obstacles(world: World): Obstacles {
  let o = obstaclesByWorld.get(world);
  if (!o) {
    o = { grid: createSpatialGrid(world.terrain.size / 2, CELL), footprints: [], at: [] };
    obstaclesByWorld.set(world, o);
  }
  o.footprints.length = 0;
  o.at.length = 0;
  clearGrid(o.grid, world.buildings.size + world.nodes.size);
  const add = (footprint: Footprint, at: Vec2): void => {
    insertCircle(o.grid, o.footprints.length, at.x, at.z, bounds(footprint));
    o.footprints.push(footprint);
    o.at.push(at);
  };
  for (const b of world.buildings.values()) if (blocksMovement(b)) add(footprintOf(b), b.pos);
  for (const n of world.nodes.values()) if (nodeBlocks(n)) add(RESOURCE_NODE_DEFS[n.kind].footprint, n.pos);
  return o;
}

export function collisionSystem(world: World): void {
  const o = obstacles(world);
  for (const unit of world.units.values()) {
    if (isInside(unit)) continue;
    const radius = UNIT_DEFS[unit.kind].radius;
    queryCircle(o.grid, unit.pos.x, unit.pos.z, radius + QUERY_MARGIN, candidates);
    for (const i of candidates) resolve(unit, radius, o.footprints[i] as Footprint, o.at[i] as Vec2);
  }
}
