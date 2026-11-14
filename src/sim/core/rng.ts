/**
 * Seeded pseudo-random generator (mulberry32).
 *
 * The state is a plain object holding one uint32, so it can live inside the
 * World, be cloned, saved, or posted to a Web Worker. Never use Math.random()
 * in the simulation; it breaks determinism (replays, saves, multiplayer).
 */
export interface Rng {
  state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Uniform float in [0, 1). */
export function rngFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Uniform float in [min, max). */
export function rngRange(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rngFloat(rng);
}

/** Uniform integer in [min, maxExclusive). */
export function rngInt(rng: Rng, min: number, maxExclusive: number): number {
  return min + Math.floor(rngFloat(rng) * (maxExclusive - min));
}
