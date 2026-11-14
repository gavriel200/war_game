/**
 * Visual-only ground styling (colors, dirt patches), driven by a GroundStyle.
 * Kept separate from the sim terrain because it has no gameplay meaning.
 */
import { Color } from 'three';
import { smoothstep } from '../sim/core/math';
import { fbm2, hash2Unit } from '../sim/core/noise';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';

interface GroundColors {
  grassDark: Color;
  grassMid: Color;
  grassLight: Color;
  grassDry: Color;
  dirt: Color;
  dirtDark: Color;
  rock: Color;
  rockDark: Color;
  bank?: Color;
  bankDark?: Color;
  altLow?: Color;
  altHigh?: Color;
  patch?: Color;
}

const colorCache = new WeakMap<GroundStyle, GroundColors>();

function colorsOf(style: GroundStyle): GroundColors {
  let colors = colorCache.get(style);
  if (!colors) {
    colors = {
      grassDark: new Color(style.grassDark),
      grassMid: new Color(style.grassMid),
      grassLight: new Color(style.grassLight),
      grassDry: new Color(style.grassDry),
      dirt: new Color(style.dirt),
      dirtDark: new Color(style.dirtDark),
      rock: new Color(style.rock),
      rockDark: new Color(style.rockDark),
    };
    if (style.bank) {
      colors.bank = new Color(style.bank.color);
      colors.bankDark = new Color(style.bank.dark);
    }
    if (style.altitude) {
      colors.altLow = new Color(style.altitude.low);
      colors.altHigh = new Color(style.altitude.high);
    }
    if (style.patches) colors.patch = new Color(style.patches.color);
    colorCache.set(style, colors);
  }
  return colors;
}

const tmpA = new Color();
const tmpB = new Color();

/** 0 = grass, 1 = bare dirt. Used for ground color and decoration placement. */
export function dirtAmount(spec: TerrainSpec, style: GroundStyle, x: number, z: number): number {
  const t = style.patchThreshold;
  const patches = smoothstep(t, t + 0.05, fbm2(x * 0.09, z * 0.09, spec.seed + 311, 3));

  const dx = x - spec.baseCenter.x;
  const dz = z - spec.baseCenter.z;
  const jitter = (fbm2(x * 0.3, z * 0.3, spec.seed + 5, 2) - 0.5) * 3.5;
  const yard = 1 - smoothstep(6.5, 9.5, Math.sqrt(dx * dx + dz * dz) + jitter);

  return Math.max(patches, yard);
}

/** Local terrain shape at a point, used for slope- and crease-aware coloring. */
export interface Relief {
  /** Height gradient magnitude (0 = flat, 1 = 45°). */
  slope: number;
  /** Meters below the neighbors' average: + in hollows/creases, − on ridges. */
  hollow: number;
}

const FLAT: Relief = { slope: 0, hollow: 0 };

/** How much a steep slope shows bare bank (0–1) for this style. */
export function bankAmount(style: GroundStyle, slope: number): number {
  return style.bank ? smoothstep(0.32, 0.75, slope) * style.bank.strength : 0;
}

/** Terrain slope at (x, z) from the height field (for placement decisions). */
export function terrainSlope(spec: TerrainSpec, x: number, z: number): number {
  const e = 0.5;
  const dx = (terrainHeight(spec, x + e, z) - terrainHeight(spec, x - e, z)) / (2 * e);
  const dz = (terrainHeight(spec, x, z + e) - terrainHeight(spec, x, z - e)) / (2 * e);
  return Math.sqrt(dx * dx + dz * dz);
}

/** 0 = grassy, 1 = bare (dirt patch, yard or steep bank). Plants avoid bare ground. */
export function groundBareness(spec: TerrainSpec, style: GroundStyle, x: number, z: number): number {
  const dirt = dirtAmount(spec, style, x, z);
  return style.bank ? Math.max(dirt, bankAmount(style, terrainSlope(spec, x, z))) : dirt;
}

/** Writes the ground color at (x, z) into `out`. */
export function groundColor(
  spec: TerrainSpec,
  style: GroundStyle,
  x: number,
  z: number,
  height: number,
  out: Color,
  relief: Relief = FLAT,
): Color {
  const c = colorsOf(style);
  const s = style.toneScale;

  // Large soft variation between grass shades.
  const tone = fbm2(x * s, z * s, spec.seed + 901, 3);
  tmpA.lerpColors(c.grassDark, c.grassMid, smoothstep(0.25, 0.55, tone));
  tmpA.lerp(c.grassLight, smoothstep(0.55, 0.8, tone));
  const dry = smoothstep(0.6, 0.8, fbm2(x * 0.04, z * 0.04, spec.seed + 37, 2));
  tmpA.lerp(c.grassDry, dry * style.dryAmount);

  // Secondary color patches (heather, clover…).
  if (style.patches && c.patch) {
    const p = smoothstep(
      0.55,
      0.72,
      fbm2(x * style.patches.scale, z * style.patches.scale, spec.seed + 444, 3),
    );
    tmpA.lerp(c.patch, p * style.patches.amount);
  }

  // Altitude: lush hollows, sunny hilltops.
  if (style.altitude && c.altLow && c.altHigh) {
    tmpB.lerpColors(c.altLow, c.altHigh, smoothstep(-2.5, 7, height));
    tmpA.lerp(tmpB, style.altitude.strength);
  }

  // Dirt.
  const dirtMix = fbm2(x * 0.2, z * 0.2, spec.seed + 13, 2);
  tmpB.lerpColors(c.dirt, c.dirtDark, dirtMix);
  out.lerpColors(tmpA, tmpB, dirtAmount(spec, style, x, z));

  // Earthy banks on steep slopes: this is what makes terrain levels readable.
  const bank = bankAmount(style, relief.slope);
  if (bank > 0 && c.bank && c.bankDark) {
    tmpB.lerpColors(c.bank, c.bankDark, dirtMix);
    out.lerp(tmpB, bank);
  }

  // Rocky high ground.
  const rocky = smoothstep(7, 12, height);
  if (rocky > 0) {
    tmpB.lerpColors(c.rock, c.rockDark, dirtMix);
    out.lerp(tmpB, rocky);
  }

  // Darker creases and hollows, slightly brighter ridges.
  if (style.ao) {
    const crease = Math.min(1, Math.max(-0.35, relief.hollow * 3));
    out.multiplyScalar(1 - style.ao * crease * 0.6);
  }

  // Fine per-vertex speckle so flat areas don't look like plastic.
  const grain = style.speckle ?? 0.08;
  const speckle = 1 - grain / 2 + hash2Unit(Math.floor(x * 1.5), Math.floor(z * 1.5), spec.seed) * grain;
  return out.multiplyScalar(speckle);
}
