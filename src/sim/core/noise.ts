import { lerp } from './math';

/**
 * Stateless integer hash of a 2D lattice point. Returns a uint32.
 * Deterministic across platforms (integer math only).
 */
export function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Hash of a lattice point mapped to [0, 1). */
export function hash2Unit(ix: number, iz: number, seed: number): number {
  return hash2(ix, iz, seed) / 4294967296;
}

/** Smooth 2D value noise in [0, 1). Uses only + - * / so it stays deterministic. */
export function valueNoise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);

  const a = hash2Unit(ix, iz, seed);
  const b = hash2Unit(ix + 1, iz, seed);
  const c = hash2Unit(ix, iz + 1, seed);
  const d = hash2Unit(ix + 1, iz + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

/** Fractal (multi-octave) value noise, normalized to [0, 1). */
export function fbm2(x: number, z: number, seed: number, octaves: number): number {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * frequency, z * frequency, seed + i * 1013) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / norm;
}
