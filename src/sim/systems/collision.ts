/**
 * Keeps unit bodies out of footprints (buildings, trees, stone), using the
 * exact shapes. The nav grid only approximates them by cells, so this is
 * what guarantees a worker never stands inside a wall or a trunk.
 *
 * O(units × obstacles) with a cheap bounding-circle reject: fine for the
 * starter map. Move to a spatial hash when obstacle counts grow (ROADMAP).
 */
import { blocksMovement, footprintOf } from '../buildings';
import { RESOURCE_NODE_DEFS, UNIT_DEFS } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { type Footprint, footprintBoundingRadius, pushOutOfFootprint } from '../footprint';
import type { Unit } from '../types';
import { isInside, nodeBlocks, type World } from '../world';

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

export function collisionSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (isInside(unit)) continue;
    const radius = UNIT_DEFS[unit.kind].radius;
    for (const b of world.buildings.values())
      if (blocksMovement(b)) resolve(unit, radius, footprintOf(b), b.pos);
    for (const n of world.nodes.values())
      if (nodeBlocks(n)) resolve(unit, radius, RESOURCE_NODE_DEFS[n.kind].footprint, n.pos);
  }
}
