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
    }
  /**
   * A rectangle turned to any angle (a building placed turned, sim/footprint.ts turnFootprint):
   * centre (cx, cz), half sizes along its own axes, and its turn's cos and sin. A point of its
   * own frame (u, v) sits at (c·u + s·v + cx, −s·u + c·v + cz), as three.js `rotation.y` turns.
   */
  | {
      readonly shape: 'orect';
      readonly cx: number;
      readonly cz: number;
      readonly hx: number;
      readonly hz: number;
      readonly c: number;
      readonly s: number;
    };

export type Footprint = readonly FootprintPart[];

/**
 * Steps in a full turn a building can face (user, 2026-12-26: "rotate the buildings… smooth… doesn't
 * have to be square"): 256, about 1.4° each. Building.turn counts them, clockwise seen from above.
 */
export const TURN_STEPS = 256;

/**
 * cos and sin of each step, from a series of + and * only (Math.sin is not bit-identical across
 * browsers); exact at the quarter turns.
 */
const COS_SIN: readonly (readonly [number, number])[] = (() => {
  const quarter = TURN_STEPS / 4;
  const sinQ: number[] = [];
  for (let k = 0; k <= quarter; k++) {
    const x = (k * 3.141592653589793) / (2 * quarter);
    // sin x = x − x³/3! + x⁵/5! − … (x ≤ π/2: 12 terms are far below a double's precision).
    let term = x;
    let sum = x;
    for (let n = 1; n < 12; n++) {
      term = (-term * x * x) / (2 * n * (2 * n + 1));
      sum += term;
    }
    sinQ.push(sum);
  }
  sinQ[0] = 0;
  sinQ[quarter] = 1;
  const out: [number, number][] = [];
  for (let t = 0; t < TURN_STEPS; t++) {
    const q = Math.floor(t / quarter);
    const r = t - q * quarter;
    const a = sinQ[r] ?? 0;
    const b = sinQ[quarter - r] ?? 0;
    // (cos, sin) of r steps is (b, a); each quarter turn maps (c, s) → (−s, c).
    out.push(q === 0 ? [b, a] : q === 1 ? [-a, b] : q === 2 ? [-b, -a] : [a, -b]);
  }
  return out;
})();

/** cos and sin of a building's turn (steps of TURN_STEPS). */
export function turnCosSin(turn: number): readonly [number, number] {
  return COS_SIN[((turn % TURN_STEPS) + TURN_STEPS) % TURN_STEPS] ?? [1, 0];
}

/**
 * A point of a building's local frame turned by `turn` steps: (x, z) → (c·x + s·z, −s·x + c·z), the
 * same as three.js `rotation.y = turn · 2π / TURN_STEPS`, so the model and its footprint agree.
 */
export function turnPoint(x: number, z: number, turn: number): { x: number; z: number } {
  const [c, s] = turnCosSin(turn);
  return { x: c * x + s * z, z: -s * x + c * z };
}

const turned = new WeakMap<Footprint, Map<number, Footprint>>();

/**
 * A footprint turned by `turn` steps (cached per footprint). At quarter turns rects stay
 * axis-aligned; in between they become turned rects ('orect').
 */
export function turnFootprint(footprint: Footprint, turn: number): Footprint {
  const t = ((turn % TURN_STEPS) + TURN_STEPS) % TURN_STEPS;
  if (t === 0) return footprint;
  let cache = turned.get(footprint);
  if (!cache) {
    cache = new Map();
    turned.set(footprint, cache);
  }
  const hit = cache.get(t);
  if (hit) return hit;
  const square = t % (TURN_STEPS / 4) === 0;
  const [c, s] = turnCosSin(t);
  const out: FootprintPart[] = footprint.map((part): FootprintPart => {
    if (part.shape === 'circle') {
      const p = turnPoint(part.x, part.z, t);
      return { shape: 'circle', x: p.x, z: p.z, r: part.r };
    }
    if (part.shape === 'orect') {
      const p = turnPoint(part.cx, part.cz, t);
      return { ...part, cx: p.x, cz: p.z, c: part.c * c - part.s * s, s: part.s * c + part.c * s };
    }
    if (square) {
      const a = turnPoint(part.minX, part.minZ, t);
      const b = turnPoint(part.maxX, part.maxZ, t);
      return {
        shape: 'rect',
        minX: Math.min(a.x, b.x),
        maxX: Math.max(a.x, b.x),
        minZ: Math.min(a.z, b.z),
        maxZ: Math.max(a.z, b.z),
      };
    }
    const p = turnPoint((part.minX + part.maxX) / 2, (part.minZ + part.maxZ) / 2, t);
    return {
      shape: 'orect',
      cx: p.x,
      cz: p.z,
      hx: (part.maxX - part.minX) / 2,
      hz: (part.maxZ - part.minZ) / 2,
      c,
      s,
    };
  });
  cache.set(t, out);
  return out;
}

/** The axis-aligned box around one part (local frame, m). */
export function partBox(part: FootprintPart): { minX: number; maxX: number; minZ: number; maxZ: number } {
  if (part.shape === 'rect') return part;
  if (part.shape === 'circle')
    return { minX: part.x - part.r, maxX: part.x + part.r, minZ: part.z - part.r, maxZ: part.z + part.r };
  const ex = Math.abs(part.c) * part.hx + Math.abs(part.s) * part.hz;
  const ez = Math.abs(part.s) * part.hx + Math.abs(part.c) * part.hz;
  return { minX: part.cx - ex, maxX: part.cx + ex, minZ: part.cz - ez, maxZ: part.cz + ez };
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
  if (part.shape === 'orect') {
    // Into the rect's own frame, measured there, and the normal turned back.
    const px = lx - part.cx;
    const pz = lz - part.cz;
    const u = part.c * px - part.s * pz;
    const v = part.s * px + part.c * pz;
    rectSurface(-part.hx, part.hx, -part.hz, part.hz, u, v, out);
    const nu = out.nx;
    const nv = out.nz;
    out.nx = part.c * nu + part.s * nv;
    out.nz = -part.s * nu + part.c * nv;
    return;
  }
  rectSurface(part.minX, part.maxX, part.minZ, part.maxZ, lx, lz, out);
}

/** Signed distance and outward normal of an axis-aligned rect, for a point in its frame. */
function rectSurface(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  lx: number,
  lz: number,
  out: SurfaceInfo,
): void {
  const part = { minX, maxX, minZ, maxZ };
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
    } else if (part.shape === 'orect') {
      r = Math.max(
        r,
        Math.sqrt(part.cx * part.cx + part.cz * part.cz) + Math.sqrt(part.hx * part.hx + part.hz * part.hz),
      );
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
