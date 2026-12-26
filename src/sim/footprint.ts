/**
 * Footprints: the solid ground area of a building or resource node, as a few
 * circles and axis-aligned rectangles in the entity's local frame (meters,
 * relative to its position). The single source of truth for "can't walk
 * here": the nav grid blocks cells from it (grown by the unit clearance),
 * collision pushes unit bodies out of it, and interactions (chop, drop off)
 * measure their reach from its edge.
 *
 * Only + - * / sqrt in here (bit-identical everywhere).
 */
import type { Vec2 } from './core/vec2';

export type FootprintPart =
  | { readonly shape: 'circle'; readonly x: number; readonly z: number; readonly r: number }
  | {
      readonly shape: 'rect';
      readonly minX: number;
      readonly maxX: number;
      readonly minZ: number;
      readonly maxZ: number;
    };

export type Footprint = readonly FootprintPart[];

/** Quarter turns a building can be placed at (0–3), clockwise seen from above. */
export type Turn = 0 | 1 | 2 | 3;

/**
 * A point of a building's local frame turned by `turn` quarter turns: (x, z) → (z, −x) per turn,
 * the same as three.js `rotation.y = turn · π/2`, so the model and its footprint agree.
 */
export function turnPoint(x: number, z: number, turn: number): { x: number; z: number } {
  switch (turn & 3) {
    case 1:
      return { x: z, z: -x };
    case 2:
      return { x: -x, z: -z };
    case 3:
      return { x: -z, z: x };
    default:
      return { x, z };
  }
}

const turned = new WeakMap<Footprint, Footprint[]>();

/** A footprint turned by quarter turns (cached per footprint; rects stay axis-aligned). */
export function turnFootprint(footprint: Footprint, turn: number): Footprint {
  const t = turn & 3;
  if (t === 0) return footprint;
  let cache = turned.get(footprint);
  if (!cache) {
    cache = [];
    turned.set(footprint, cache);
  }
  const hit = cache[t];
  if (hit) return hit;
  const out: FootprintPart[] = footprint.map((part) => {
    if (part.shape === 'circle') {
      const c = turnPoint(part.x, part.z, t);
      return { shape: 'circle', x: c.x, z: c.z, r: part.r };
    }
    const a = turnPoint(part.minX, part.minZ, t);
    const b = turnPoint(part.maxX, part.maxZ, t);
    return {
      shape: 'rect',
      minX: Math.min(a.x, b.x),
      maxX: Math.max(a.x, b.x),
      minZ: Math.min(a.z, b.z),
      maxZ: Math.max(a.z, b.z),
    };
  });
  cache[t] = out;
  return out;
}

export function circleFootprint(r: number): Footprint {
  return [{ shape: 'circle', x: 0, z: 0, r }];
}

/** Where a point is relative to a footprint's surface. */
export interface SurfaceInfo {
  /** Signed distance to the surface: negative inside, positive outside (m). */
  distance: number;
  /** Unit direction pointing out of the footprint at the closest surface point. */
  nx: number;
  nz: number;
}

/** Signed distance and outward normal of one part, for a point in local coordinates. */
function partSurface(part: FootprintPart, lx: number, lz: number, out: SurfaceInfo): void {
  if (part.shape === 'circle') {
    const dx = lx - part.x;
    const dz = lz - part.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    out.distance = d - part.r;
    // Exactly at the center: push along +x (fixed, so it stays deterministic).
    out.nx = d > 1e-9 ? dx / d : 1;
    out.nz = d > 1e-9 ? dz / d : 0;
    return;
  }
  const cx = lx < part.minX ? part.minX : lx > part.maxX ? part.maxX : lx;
  const cz = lz < part.minZ ? part.minZ : lz > part.maxZ ? part.maxZ : lz;
  const dx = lx - cx;
  const dz = lz - cz;
  if (dx !== 0 || dz !== 0) {
    const d = Math.sqrt(dx * dx + dz * dz);
    out.distance = d;
    out.nx = dx / d;
    out.nz = dz / d;
    return;
  }
  // Inside: the nearest side is the way out.
  const toMinX = lx - part.minX;
  const toMaxX = part.maxX - lx;
  const toMinZ = lz - part.minZ;
  const toMaxZ = part.maxZ - lz;
  const best = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
  out.distance = -best;
  out.nx = best === toMinX ? -1 : best === toMaxX ? 1 : 0;
  out.nz = out.nx !== 0 ? 0 : best === toMinZ ? -1 : 1;
}

const scratch: SurfaceInfo = { distance: 0, nx: 0, nz: 0 };

/**
 * Surface info for the whole footprint placed at `at`: the part whose surface
 * is nearest (outside) or deepest (inside) wins. Writes into `out`.
 */
export function footprintSurface(footprint: Footprint, at: Vec2, p: Vec2, out: SurfaceInfo): SurfaceInfo {
  out.distance = Infinity;
  out.nx = 1;
  out.nz = 0;
  const lx = p.x - at.x;
  const lz = p.z - at.z;
  for (const part of footprint) {
    partSurface(part, lx, lz, scratch);
    if (scratch.distance < out.distance) {
      out.distance = scratch.distance;
      out.nx = scratch.nx;
      out.nz = scratch.nz;
    }
  }
  return out;
}

const surface: SurfaceInfo = { distance: 0, nx: 0, nz: 0 };

/** Distance from `p` to the footprint's edge (negative inside; Infinity for an empty footprint). */
export function footprintDistance(footprint: Footprint, at: Vec2, p: Vec2): number {
  return footprintSurface(footprint, at, p, surface).distance;
}

/** Radius of a circle around `at` that contains the whole footprint. */
export function footprintBoundingRadius(footprint: Footprint): number {
  let r = 0;
  for (const part of footprint) {
    if (part.shape === 'circle') {
      r = Math.max(r, Math.sqrt(part.x * part.x + part.z * part.z) + part.r);
    } else {
      const fx = Math.max(Math.abs(part.minX), Math.abs(part.maxX));
      const fz = Math.max(Math.abs(part.minZ), Math.abs(part.maxZ));
      r = Math.max(r, Math.sqrt(fx * fx + fz * fz));
    }
  }
  return r;
}

/**
 * Moves `p` (in place) until it is at least `clearance` from every part of the
 * footprint, e.g. a unit's center by its body radius. Returns true if it moved.
 * A few passes settle points squeezed between two parts.
 */
export function pushOutOfFootprint(footprint: Footprint, at: Vec2, p: Vec2, clearance: number): boolean {
  let moved = false;
  for (let pass = 0; pass < 3; pass++) {
    let pushed = false;
    for (const part of footprint) {
      partSurface(part, p.x - at.x, p.z - at.z, scratch);
      if (scratch.distance >= clearance) continue;
      const push = clearance - scratch.distance;
      p.x += scratch.nx * push;
      p.z += scratch.nz * push;
      pushed = true;
    }
    if (!pushed) break;
    moved = true;
  }
  return moved;
}

/**
 * The spot to stand at when using the footprint from `from`: just outside the
 * nearest edge, `standoff` meters from the surface (measured to the unit's center).
 */
export function standPoint(footprint: Footprint, at: Vec2, from: Vec2, standoff: number): Vec2 {
  footprintSurface(footprint, at, from, surface);
  const p = {
    x: from.x - surface.nx * surface.distance + surface.nx * standoff,
    z: from.z - surface.nz * surface.distance + surface.nz * standoff,
  };
  pushOutOfFootprint(footprint, at, p, standoff);
  return p;
}
