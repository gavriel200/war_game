/**
 * Terrain height field. Pure function of (spec, x, z), shared by the
 * simulation and the renderer so units always stand exactly on the ground.
 */
import { MAP } from './config';
import { clamp, lerp, smoothstep } from './core/math';
import { fbm2 } from './core/noise';
import type { Vec2 } from './core/vec2';

export interface TerrainSpec {
  readonly seed: number;
  readonly size: number;
  /** Center of the flat starting area. */
  readonly baseCenter: Vec2;
  readonly baseFlatRadius: number;
}

export function createTerrainSpec(seed: number): TerrainSpec {
  return { seed, size: MAP.size, baseCenter: { x: 0, z: 0 }, baseFlatRadius: MAP.baseFlatRadius };
}

/** Ground height (meters) at a world position. */
export function terrainHeight(spec: TerrainSpec, x: number, z: number): number {
  const dx = x - spec.baseCenter.x;
  const dz = z - spec.baseCenter.z;
  const distFromBase = Math.sqrt(dx * dx + dz * dz);

  // Broad rolling hills that get taller away from the start area.
  const broad = (fbm2(x * 0.018, z * 0.018, spec.seed, 4) - 0.5) * 2;
  const hillAmplitude = lerp(3.2, 12, smoothstep(22, 80, distFromBase));
  // Mid-size mounds and dips: the "levels" you see near the base.
  const mounds = (fbm2(x * 0.045, z * 0.045, spec.seed + 55, 3) - 0.5) * 2;
  const moundAmplitude = lerp(0.6, 1.8, smoothstep(14, 40, distFromBase));
  // Small bumps so flat ground doesn't look like a table.
  const detail = (fbm2(x * 0.09, z * 0.09, spec.seed + 77, 2) - 0.5) * 0.5;

  let height = broad * hillAmplitude + mounds * moundAmplitude + detail;

  // Soft terraces on hills and valleys alike: flat shelves joined by short,
  // steeper banks. This is what gives the land visible "levels".
  const depth = Math.abs(height);
  if (depth > 0.6) {
    const step = 1.8;
    const k = height / step;
    const base = Math.floor(k);
    const terraced = (base + smoothstep(0.6, 0.9, k - base)) * step;
    height = lerp(height, terraced, 0.8 * smoothstep(0.6, 2.5, depth));
  }

  // Flatten the start area so buildings sit nicely.
  const flatness = smoothstep(spec.baseFlatRadius, spec.baseFlatRadius + 12, distFromBase);
  height = lerp(detail * 0.25, height, flatness);

  // Raise a ridge around the map edge so the world doesn't end abruptly.
  const edge = Math.max(Math.abs(x), Math.abs(z));
  height += smoothstep(MAP.playableHalfSize - 2, spec.size / 2, edge) * 14;

  return height;
}

/** Height gradient magnitude at (x, z): 0 = flat, 1 = 45°. */
export function terrainSlope(spec: TerrainSpec, x: number, z: number): number {
  const e = 0.5;
  const dx = (terrainHeight(spec, x + e, z) - terrainHeight(spec, x - e, z)) / (2 * e);
  const dz = (terrainHeight(spec, x, z + e) - terrainHeight(spec, x, z - e)) / (2 * e);
  return Math.sqrt(dx * dx + dz * dz);
}

export function clampToPlayableArea(pos: Vec2): Vec2 {
  const h = MAP.playableHalfSize;
  return { x: clamp(pos.x, -h, h), z: clamp(pos.z, -h, h) };
}
