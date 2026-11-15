/**
 * Visual-only ground styling (colors, dirt patches), driven by a GroundStyle.
 * Kept separate from the sim terrain because it has no gameplay meaning.
 */
import { Color } from 'three';
import { smoothstep } from '../sim/core/math';
import { fbm2, hash2Unit } from '../sim/core/noise';
import { terrainHeight, type TerrainSpec, terrainSlope, waterDepth } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';
import type { MountainStyle } from './catalog/mountains';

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
  /** Water above this point (m); 0 on dry land. */
  waterDepth?: number;
  /** Snow is drawn elsewhere (the terrain shader does it per pixel). */
  skipSnow?: boolean;
}

const FLAT: Relief = { slope: 0, hollow: 0 };
const BED_SAND = new Color(0xb7a17a);
const BED_MUD = new Color(0x5e5342);

interface MountainColors {
  rock: Color;
  rockDark: Color;
  cliff: Color;
  snow?: Color;
  strata?: Color;
  moss?: Color;
  gradLow?: Color;
  gradHigh?: Color;
}
const mountainCache = new WeakMap<MountainStyle, MountainColors>();

function mountainColorsOf(m: MountainStyle): MountainColors {
  let c = mountainCache.get(m);
  if (!c) {
    c = { rock: new Color(m.rock), rockDark: new Color(m.rockDark), cliff: new Color(m.cliff) };
    if (m.snow) c.snow = new Color(m.snow.color);
    if (m.strata) c.strata = new Color(m.strata.color);
    if (m.moss) c.moss = new Color(m.moss.color);
    if (m.gradient) {
      c.gradLow = new Color(m.gradient.low);
      c.gradHigh = new Color(m.gradient.high);
    }
    mountainCache.set(m, c);
  }
  return c;
}

/** How much of a point is mountain rock (high or very steep ground). */
export function mountainAmount(height: number, slope: number): number {
  return Math.max(smoothstep(5, 10, height), smoothstep(0.85, 1.3, slope));
}

/**
 * How much a steep slope shows bare bank (0–1) for this style. With
 * `bank.crisp`, the edge is narrow and broken by noise (pass x/z), so banks
 * read as solid ground instead of a soft gray haze over the grass.
 */
export function bankAmount(style: GroundStyle, slope: number, x = 0, z = 0, seed = 0): number {
  const bank = style.bank;
  if (!bank) return 0;
  if (!bank.crisp) return smoothstep(0.32, 0.75, slope) * bank.strength;
  const breakup = (fbm2(x * 0.45, z * 0.45, seed + 77, 2) - 0.5) * 0.3;
  return smoothstep(0.42, 0.52, slope + breakup) * bank.strength;
}

/** 0 = grass, 1 = bare ground (dirt, bank, rock, riverbed). Drives the terrain grit texture. */
export function bareAmount(
  spec: TerrainSpec,
  style: GroundStyle,
  x: number,
  z: number,
  height: number,
  slope: number,
  depth: number,
): number {
  if (depth > 0.02) return 1;
  return Math.max(
    dirtAmount(spec, style, x, z),
    bankAmount(style, slope, x, z, spec.seed),
    mountainAmount(height, slope),
  );
}

/**
 * 0 = grassy, 1 = bare (dirt patch, yard, steep bank, mountain rock or
 * underwater). Plants avoid bare ground.
 */
export function groundBareness(spec: TerrainSpec, style: GroundStyle, x: number, z: number): number {
  if (waterDepth(spec, x, z) > 0) return 1;
  const slope = terrainSlope(spec, x, z);
  const rock = mountainAmount(terrainHeight(spec, x, z), slope);
  return Math.max(dirtAmount(spec, style, x, z), bankAmount(style, slope, x, z, spec.seed), rock);
}

function applyMountain(
  spec: TerrainSpec,
  m: MountainStyle,
  x: number,
  z: number,
  height: number,
  slope: number,
  dirtMix: number,
  out: Color,
  skipSnow = false,
): void {
  const amount = mountainAmount(height, slope);
  if (amount <= 0) return;
  const c = mountainColorsOf(m);
  if (m.gradient && c.gradLow && c.gradHigh) {
    // Darker, warmer stone low, paler near the top; dirtMix only varies it a little.
    tmpB.lerpColors(c.gradLow, c.gradHigh, smoothstep(5, m.gradient.top, height));
    tmpB.lerp(c.rockDark, dirtMix * 0.3);
  } else {
    tmpB.lerpColors(c.rock, c.rockDark, dirtMix);
  }
  if (m.strata && c.strata) {
    const band = (height / m.strata.spacing) % 1;
    tmpB.lerp(c.strata, band < 0.35 ? 0.6 : 0);
  }
  tmpB.lerp(c.cliff, smoothstep(1.1, 1.8, slope));
  if (m.moss && c.moss) {
    const patch = smoothstep(0.4, 0.65, fbm2(x * 0.15, z * 0.15, spec.seed + 222, 2));
    tmpB.lerp(c.moss, m.moss.amount * patch * (1 - smoothstep(0.55, 1.05, slope)));
  }
  out.lerp(tmpB, amount);
  if (m.snow && c.snow && !skipSnow) {
    const edge = (fbm2(x * 0.2, z * 0.2, spec.seed + 333, 2) - 0.5) * 3;
    const snow =
      smoothstep(m.snow.level, m.snow.level + 2.5, height + edge) * (1 - smoothstep(1.0, 1.5, slope));
    out.lerp(c.snow, snow);
  }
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
  mountain?: MountainStyle,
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
  // Crisp patches get a short, ragged edge: a long half-blend of two very
  // different colors (purple heather over green) reads as gray haze.
  if (style.patches && c.patch) {
    const n = fbm2(x * style.patches.scale, z * style.patches.scale, spec.seed + 444, 3);
    const p = style.patches.crisp
      ? smoothstep(0.6, 0.63, n + (fbm2(x * 0.6, z * 0.6, spec.seed + 445, 2) - 0.5) * 0.08)
      : smoothstep(0.55, 0.72, n);
    if (style.patches.crisp && p > 0) {
      // Clumpy: dark and bright plants, with some grass showing through.
      const clump = fbm2(x * 0.9, z * 0.9, spec.seed + 446, 2);
      tmpB.copy(c.patch).multiplyScalar(0.55 + clump * 0.7);
      tmpA.lerp(tmpB, p * style.patches.amount * smoothstep(0.18, 0.4, clump));
    } else {
      tmpA.lerp(c.patch, p * style.patches.amount);
    }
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
  const bank = bankAmount(style, relief.slope, x, z, spec.seed);
  if (bank > 0 && c.bank && c.bankDark) {
    tmpB.lerpColors(c.bank, c.bankDark, dirtMix);
    out.lerp(tmpB, bank);
  }

  // Rocky high ground: the mountain style if given, else the ground's rock.
  if (mountain) {
    applyMountain(spec, mountain, x, z, height, relief.slope, dirtMix, out, relief.skipSnow);
  } else {
    const rocky = smoothstep(7, 12, height);
    if (rocky > 0) {
      tmpB.lerpColors(c.rock, c.rockDark, dirtMix);
      out.lerp(tmpB, rocky);
    }
  }

  // Riverbed: sand in the shallows, darker mud in the deep channel.
  const depth = relief.waterDepth ?? 0;
  if (depth > 0) {
    tmpB.lerpColors(BED_SAND, BED_MUD, smoothstep(0.2, 2, depth));
    out.lerp(tmpB, smoothstep(0, 0.12, depth));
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
