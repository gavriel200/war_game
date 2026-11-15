/**
 * Procedural, tileable detail textures for the terrain. They multiply the
 * baked vertex colors, adding fine surface texture up close without more
 * geometry. Red holds the style's pattern (already scaled by strength);
 * green holds a raw 0–1 pebbly "grit" pattern the shader uses on bare
 * ground. Generated once per kind/strength and cached.
 */
import { DataTexture, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { hash2Unit } from '../sim/core/noise';

export type GroundTextureKind = 'speckle' | 'strokes' | 'mottled' | 'tufted';

const SIZE = 256;
const cache = new Map<string, DataTexture>();

/** Value noise that wraps every `period` lattice cells (so the texture tiles). */
function periodicNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = (i: number): number => ((i % period) + period) % period;
  const a = hash2Unit(w(ix), w(iy), seed);
  const b = hash2Unit(w(ix + 1), w(iy), seed);
  const c = hash2Unit(w(ix), w(iy + 1), seed);
  const d = hash2Unit(w(ix + 1), w(iy + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function pattern(kind: GroundTextureKind, u: number, v: number, px: number, py: number): number {
  switch (kind) {
    case 'speckle': {
      const base = periodicNoise(u * 16, v * 16, 16, 1) * 0.55 + periodicNoise(u * 48, v * 48, 48, 2) * 0.3;
      const dot = hash2Unit(px, py, 3);
      return base + (dot > 0.94 ? 0.5 : dot < 0.04 ? -0.25 : 0);
    }
    case 'strokes': {
      // Short directional dabs, like brush strokes, in two crossing layers.
      const warp = periodicNoise(u * 8, v * 8, 8, 4) * 0.6;
      const a = periodicNoise(u * 10 + warp, v * 42, 10, 5);
      const b = periodicNoise(u * 36, v * 9 + warp, 9, 6);
      return a * 0.6 + b * 0.35;
    }
    case 'mottled': {
      const blotch = periodicNoise(u * 6, v * 6, 6, 7);
      const fine = periodicNoise(u * 32, v * 32, 32, 8);
      return Math.min(1, Math.max(0, (blotch - 0.5) * 1.6 + 0.5)) * 0.65 + fine * 0.35;
    }
    case 'tufted': {
      // Mottled clumps, short blade-like dabs inside them, and a fine grain.
      const blotch = Math.min(1, Math.max(0, (periodicNoise(u * 7, v * 7, 7, 7) - 0.5) * 1.8 + 0.5));
      const warp = periodicNoise(u * 12, v * 12, 12, 9) * 0.8;
      const blades = periodicNoise(u * 64 + warp, v * 20, 64, 10);
      const tufts = periodicNoise(u * 24, v * 24, 24, 11);
      const dot = hash2Unit(px, py, 12);
      const n = blotch * 0.42 + blades * 0.28 + tufts * 0.22 + (dot > 0.95 ? 0.2 : 0) + 0.04;
      // Extra contrast so clumps still read when mipmapped at a distance.
      return Math.min(1, Math.max(0, (n - 0.5) * 1.7 + 0.55));
    }
  }
}

/**
 * Pebbles and gravel: a periodic cellular pattern (dark cracks between
 * stones, lighter stone tops) over fine grain. 0 = darkest, 1 = brightest.
 */
function grit(u: number, v: number, px: number, py: number): number {
  const cells = 26;
  const x = u * cells;
  const y = v * cells;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let top = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const wx = ((cx % cells) + cells) % cells;
      const wy = ((cy % cells) + cells) % cells;
      const fx = cx + hash2Unit(wx, wy, 21);
      const fy = cy + hash2Unit(wx, wy, 22);
      const d = Math.sqrt((x - fx) * (x - fx) + (y - fy) * (y - fy));
      if (d < d1) {
        d2 = d1;
        d1 = d;
        top = hash2Unit(wx, wy, 23);
      } else if (d < d2) d2 = d;
    }
  }
  const crack = Math.min(1, (d2 - d1) * 3.2);
  const fine = periodicNoise(u * 96, v * 96, 96, 24);
  const sand = hash2Unit(px, py, 25);
  return crack * (0.55 + top * 0.3) + fine * 0.15 + (sand > 0.93 ? 0.12 : 0);
}

/**
 * @param strength 0–1: how dark the darkest texels get (0.25 = up to 25% darker).
 */
export function groundDetailTexture(kind: GroundTextureKind, strength: number): DataTexture {
  const key = `${kind}|${strength}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const n = Math.min(1, Math.max(0, pattern(kind, px / SIZE, py / SIZE, px, py)));
      const value = Math.round(255 * (1 - strength * (1 - n)));
      const g = Math.min(1, Math.max(0, grit(px / SIZE, py / SIZE, px, py)));
      const i = (py * SIZE + px) * 4;
      data[i] = value;
      data[i + 1] = Math.round(255 * g);
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}
