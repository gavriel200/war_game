/**
 * Terrain: height field, mountains, the river and its water. Everything is a
 * pure function of a TerrainSpec (plain data built from the seed and a map
 * layout; see MAP_LAYOUTS), shared by
 * the simulation (walkability, placement) and the renderer, so units always
 * stand exactly on the ground and water sits exactly in its channel.
 *
 * Only + - * / sqrt in here (no trig): results must be bit-identical everywhere.
 */
import { BARBARIANS, RAIDS, DEFAULT_MAP_LAYOUT, MAP_LAYOUTS, type MapLayoutId } from './config';
import { clamp, lerp, smoothstep } from './core/math';
import { fbm2, valueNoise2 } from './core/noise';
import { createRng, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';

export interface Massif {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Peak height above the surrounding land (m). */
  readonly height: number;
}

export interface RiverSpec {
  /** Mean z of the centerline; the river runs along x across the whole map. */
  readonly baseZ: number;
  /** How far the meanders swing north/south (m). */
  readonly amplitude: number;
  /** Meander frequency along x. */
  readonly frequency: number;
  readonly halfWidth: number;
  /** Depth of the main channel below the surface (m). */
  readonly depth: number;
  /** x positions of the fords (shallow crossings). */
  readonly fords: readonly number[];
  readonly fordHalfWidth: number;
}

export interface TerrainSpec {
  readonly seed: number;
  readonly layout: MapLayoutId;
  /** Side length of the terrain mesh (m). */
  readonly size: number;
  /** Units and the camera stay within [-h, h] on both axes. */
  readonly playableHalfSize: number;
  /** Height of the ridge past the playable edge (m). */
  readonly edgeRise: number;
  /** Center of the flat starting area. */
  readonly baseCenter: Vec2;
  readonly baseFlatRadius: number;
  readonly massifs: readonly Massif[];
  /** null on layouts without a river. */
  readonly river: RiverSpec | null;
  /** Flat ground for enemy villages. */
  readonly camps: readonly Vec2[];
  /** Flat ground for small barbarian camps. */
  readonly barbarianCamps: readonly Vec2[];
}

/** Water deeper than this cannot be waded (see sim navigation). */
export const WADE_DEPTH = 0.65;
/** Rounds mountain crests (soft abs in the ridged noise); 0 = knife edge. */
const RIDGE_SOFTNESS = 0.12;

export function createTerrainSpec(seed: number, layoutId: MapLayoutId = DEFAULT_MAP_LAYOUT): TerrainSpec {
  const layout = MAP_LAYOUTS[layoutId];
  const rng = createRng((seed ^ 0x7e44a1) >>> 0);
  const baseCenter = { x: 0, z: 0 };

  // Drawn even when the layout has no river, so the frontier map's random
  // sequence (and so its mountains) stays the same.
  const riverDraw: RiverSpec = {
    baseZ: -44 + rngRange(rng, -3, 3),
    amplitude: 8,
    frequency: 0.022,
    halfWidth: 5.5,
    depth: 2.3,
    fords: [-48 + rngRange(rng, -6, 6), -4 + rngRange(rng, -6, 6), 40 + rngRange(rng, -6, 6)],
    fordHalfWidth: 7,
  };

  // A layout may set where its river runs and its fords (the draw above still happens, so
  // the frontier map's sequence is unchanged).
  const placed: RiverSpec = {
    ...riverDraw,
    ...(layout.riverZ !== undefined ? { baseZ: layout.riverZ } : {}),
    ...(layout.fords ? { fords: [...layout.fords] } : {}),
  };
  const river = layout.river ? placed : null;

  // Mountain massifs: ring around the base, clear of the river and each other.
  // (The ring is sized for the frontier map; small layouts have none.)
  const massifs: Massif[] = [];
  const [ringMin, ringMax] = layout.mountainRing ?? [46, 68];
  const reach = ringMax - 2;
  for (let attempt = 0; attempt < 500 && massifs.length < layout.mountains; attempt++) {
    const p = { x: rngRange(rng, -reach, reach), z: rngRange(rng, -reach, reach) };
    const d2 = distanceSq(p, baseCenter);
    if (d2 < ringMin * ringMin || d2 > ringMax * ringMax) continue;
    if (river && Math.abs(p.z - river.baseZ) < river.amplitude + 24) continue;
    // Clear of the enemy camps (their village needs flat ground and a way out).
    if (layout.camps.some((c) => distanceSq(p, c) < 40 * 40)) continue;
    if (massifs.some((m) => distanceSq(p, m) < 46 * 46)) continue;
    massifs.push({ x: p.x, z: p.z, radius: rngRange(rng, 15, 21), height: rngRange(rng, 18, 26) });
  }

  return {
    seed,
    layout: layoutId,
    size: layout.size,
    playableHalfSize: layout.playableHalfSize,
    edgeRise: layout.edgeRise,
    baseCenter,
    baseFlatRadius: layout.baseFlatRadius,
    massifs,
    river,
    camps: layout.camps.map((c) => ({ x: c.x, z: c.z })),
    barbarianCamps: (layout.barbarianCamps ?? []).map((c) => ({ x: c.x, z: c.z })),
  };
}

// ---------------------------------------------------------------- river geometry

/** Centerline z of the river at x (smooth noise meander, no trig); Infinity without a river. */
export function riverCenterZ(spec: TerrainSpec, x: number): number {
  const r = spec.river;
  if (!r) return Infinity;
  return r.baseZ + (valueNoise2(x * r.frequency, 0.37, spec.seed + 401) - 0.5) * 2 * r.amplitude;
}

/** Perpendicular distance from (x, z) to the river centerline (approximate); Infinity without a river. */
export function riverDistance(spec: TerrainSpec, x: number, z: number): number {
  if (!spec.river) return Infinity;
  const c = riverCenterZ(spec, x);
  const slope = (riverCenterZ(spec, x + 0.5) - riverCenterZ(spec, x - 0.5)) / 1.0;
  return Math.abs(z - c) / Math.sqrt(1 + slope * slope);
}

/** 1 at the middle of a ford, 0 away from fords. */
export function fordFactor(spec: TerrainSpec, x: number): number {
  const r = spec.river;
  if (!r) return 0;
  let f = 0;
  for (const fx of r.fords)
    f = Math.max(f, 1 - smoothstep(r.fordHalfWidth * 0.35, r.fordHalfWidth, Math.abs(x - fx)));
  return f;
}

/** Height of the water surface along the river at x (follows the land gently downhill). */
export function riverSurface(spec: TerrainSpec, x: number): number {
  const cz = riverCenterZ(spec, x);
  const broad = (fbm2(x * 0.012, cz * 0.012, spec.seed + 3, 2) - 0.5) * 2;
  return broad * 2.2 - 0.8;
}

// ---------------------------------------------------------------- height field

function massifHeight(spec: TerrainSpec, x: number, z: number): number {
  let h = 0;
  for (let i = 0; i < spec.massifs.length; i++) {
    const m = spec.massifs[i] as Massif;
    const dx = x - m.x;
    const dz = z - m.z;
    const q2 = (dx * dx + dz * dz) / (m.radius * m.radius);
    if (q2 >= 1) continue;
    const falloff = (1 - q2) * (1 - q2);
    // Ridged noise: crests and gullies instead of smooth domes. Three octaves
    // (a fourth made ~3 m crags, finer than the render grid) and a soft abs
    // so crests are rounded over a few cells: a knife-edge crest crossing the
    // grid diagonally rendered as a staircase ("pixelated" mountains).
    const v = 2 * fbm2(x * 0.045, z * 0.045, spec.seed + 600 + i, 3) - 1;
    const ridge = 1 + RIDGE_SOFTNESS - Math.sqrt(v * v + RIDGE_SOFTNESS * RIDGE_SOFTNESS);
    h += m.height * falloff * (0.4 + 0.8 * ridge * ridge);
  }
  return h;
}

/** Land before the river is carved (hills, terraces, mountains). */
function landHeight(
  spec: TerrainSpec,
  x: number,
  z: number,
  distFromBase: number,
): { height: number; detail: number } {
  // Broad rolling hills that get taller away from the start area.
  const broad = (fbm2(x * 0.018, z * 0.018, spec.seed, 4) - 0.5) * 2;
  // The starter map (the town map) stays gentle all over: room for a walled town.
  const farHills = spec.layout === 'starter' ? 4.5 : 12;
  const hillAmplitude = lerp(3.2, farHills, smoothstep(22, 80, distFromBase));
  // Mid-size mounds and dips: the "levels" you see near the base.
  const mounds = (fbm2(x * 0.045, z * 0.045, spec.seed + 55, 3) - 0.5) * 2;
  const moundAmplitude = lerp(0.6, 1.8, smoothstep(14, 40, distFromBase));
  // Small bumps so flat ground doesn't look like a table.
  const detail = (fbm2(x * 0.09, z * 0.09, spec.seed + 77, 2) - 0.5) * 0.5;

  let height = broad * hillAmplitude + mounds * moundAmplitude + detail;

  // Soft terraces on hills and valleys: flat shelves joined by short, steeper banks.
  const depth = Math.abs(height);
  if (depth > 0.6) {
    const step = 1.8;
    const k = height / step;
    const base = Math.floor(k);
    const terraced = (base + smoothstep(0.6, 0.9, k - base)) * step;
    height = lerp(height, terraced, 0.8 * smoothstep(0.6, 2.5, depth));
  }

  // Mountains rise on top (not terraced).
  height += massifHeight(spec, x, z);
  return { height, detail };
}

/** Ground height (meters) at a world position. */
export function terrainHeight(spec: TerrainSpec, x: number, z: number): number {
  const dx = x - spec.baseCenter.x;
  const dz = z - spec.baseCenter.z;
  const distFromBase = Math.sqrt(dx * dx + dz * dz);
  const land = landHeight(spec, x, z, distFromBase);
  let height = land.height;

  // River: a broad, flattened valley around a channel that is deep in the
  // middle, rises to the banks, and is shallow at the fords.
  const r = spec.river;
  const d = riverDistance(spec, x, z);
  if (r && d < r.halfWidth + 14) {
    const surface = riverSurface(spec, x);
    const bankTop = surface + 0.5;
    const valley = 1 - smoothstep(r.halfWidth + 2, r.halfWidth + 14, d);
    // Low ground is filled up to the bank (no flooded meadows); high ground
    // is pulled down toward it (a valley, not a canyon).
    const target = height < bankTop ? bankTop : bankTop + (height - bankTop) * 0.2;
    height = lerp(height, target, valley);
    if (d < r.halfWidth * 1.15) {
      const t = clamp(d / r.halfWidth, 0, 1.15);
      const depth = r.depth * (1 - 0.82 * fordFactor(spec, x));
      const bed = surface - depth * Math.max(0, 1 - t * t) + 0.55 * t * t;
      height = Math.min(height, bed);
    }
  }

  // Flatten the start area so buildings sit nicely (and the enemy camps).
  const flatness = smoothstep(spec.baseFlatRadius, spec.baseFlatRadius + 12, distFromBase);
  height = lerp(land.detail * 0.25, height, flatness);
  for (const c of spec.camps) {
    const d = Math.sqrt((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z));
    height = lerp(land.detail * 0.25, height, smoothstep(RAIDS.campFlatRadius, RAIDS.campFlatRadius + 10, d));
  }
  for (const c of spec.barbarianCamps ?? []) {
    const d = Math.sqrt((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z));
    height = lerp(
      land.detail * 0.25,
      height,
      smoothstep(BARBARIANS.flatRadius, BARBARIANS.flatRadius + 8, d),
    );
  }

  // Raise a ridge around the map edge so the world doesn't end abruptly.
  const edge = Math.max(Math.abs(x), Math.abs(z));
  height += smoothstep(spec.playableHalfSize - 2, spec.size / 2, edge) * spec.edgeRise;

  return height;
}

/** True inside the river channel (where there may be water). */
export function inRiverChannel(spec: TerrainSpec, x: number, z: number): boolean {
  return spec.river !== null && riverDistance(spec, x, z) < spec.river.halfWidth * 1.2;
}

/** Water depth at (x, z) over ground at `groundHeight`: 0 on dry land. */
export function waterDepthOver(spec: TerrainSpec, x: number, z: number, groundHeight: number): number {
  return inRiverChannel(spec, x, z) ? Math.max(0, riverSurface(spec, x) - groundHeight) : 0;
}

/** Water depth at (x, z): 0 on dry land. */
export function waterDepth(spec: TerrainSpec, x: number, z: number): number {
  if (!inRiverChannel(spec, x, z)) return 0;
  return waterDepthOver(spec, x, z, terrainHeight(spec, x, z));
}

/** Height gradient magnitude at (x, z): 0 = flat, 1 = 45°. */
export function terrainSlope(spec: TerrainSpec, x: number, z: number): number {
  const e = 0.5;
  const dx = (terrainHeight(spec, x + e, z) - terrainHeight(spec, x - e, z)) / (2 * e);
  const dz = (terrainHeight(spec, x, z + e) - terrainHeight(spec, x, z - e)) / (2 * e);
  return Math.sqrt(dx * dx + dz * dz);
}

export function clampToPlayableArea(spec: TerrainSpec, pos: Vec2): Vec2 {
  const h = spec.playableHalfSize;
  return { x: clamp(pos.x, -h, h), z: clamp(pos.z, -h, h) };
}
