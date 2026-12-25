/**
 * Small plain houses for the Spider-web Town (user, ninth lab batch: "the huts are not good, just
 * make simple houses and more variants, but still should have evolution of it, right, clean and
 * nice").
 *
 * Every stage is a proper little house (walls, a gable roof, a door, windows), no huts; the
 * evolution is in size, roof and finish: 1 a one-room cottage under thatch; 2 a longer cottage
 * with a chimney; 3 a cottage with a lean-to or a porch, the first tiles; 4 a storey and a half
 * with a dormer; 5 a two-storey house. Five shapes each (wide or deep, ridge along or across,
 * the chimney and the lean-to on either side), in one of three looks: plaster, timber-framed or
 * stone. Each a single merged geometry, door toward +z, for the instanced town (render/townLife.ts).
 */
import type { BufferGeometry, Mesh } from 'three';
import { Kit, SLATE, STONE, STONE_DARK, TIMBER_DARK } from './levelKit';

export const WEB_TIERS = 5;
export const WEB_SHAPES = 5;

export type WebLook = 'plaster' | 'timber' | 'stone';

const THATCH = 0xc9a44e;
const TILE = 0xb0603a;
const TILE_DARK = 0x9a5032;
const DOOR = 0x4a3020;
const GLASS = 0x2e3a44;
const SHUTTER = 0x5a7a5a;

interface Palette {
  wall: number;
  base: number;
  trim: number;
  roofs: readonly number[];
}

const PALETTES: Record<WebLook, Palette> = {
  plaster: { wall: 0xeee6d0, base: 0x9d978c, trim: 0x8a6a48, roofs: [THATCH, THATCH, TILE, TILE, TILE_DARK] },
  timber: {
    wall: 0xe8dcc0,
    base: 0x8a8378,
    trim: TIMBER_DARK,
    roofs: [THATCH, THATCH, 0x5a4636, TILE, SLATE],
  },
  stone: {
    wall: 0xb8b2a6,
    base: 0x7d786f,
    trim: 0x6a5a48,
    roofs: [THATCH, 0x5a4636, SLATE, SLATE, 0x4a525a],
  },
};

/** A window on the +z face (or -x/+x when `side`), shuttered. */
function window(k: Kit, x: number, y: number, z: number, side: -1 | 0 | 1 = 0): void {
  if (side === 0) {
    k.box(0.26, 0.3, 0.04, GLASS, x, y, z);
    k.box(0.32, 0.05, 0.06, 0xd8d0bc, x, y - 0.17, z);
    for (const s of [-1, 1]) k.box(0.1, 0.32, 0.03, SHUTTER, x + s * 0.2, y, z + 0.01);
  } else {
    k.box(0.04, 0.3, 0.26, GLASS, x, y, z);
    k.box(0.06, 0.05, 0.32, 0xd8d0bc, x, y - 0.17, z);
  }
}

/** Walls of a box house `w` × `d` × `h` round (cx, cz), in the look's finish. */
function walls(
  k: Kit,
  p: Palette,
  look: WebLook,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
): void {
  k.box(w + 0.06, 0.16, d + 0.06, p.base, cx, 0.08, cz);
  k.box(w, h - 0.12, d, p.wall, cx, 0.12 + (h - 0.12) / 2, cz);
  if (look === 'timber') {
    // Corner posts, a rail at mid height, a brace each side of the door.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) k.box(0.07, h, 0.07, p.trim, cx + (sx * w) / 2, h / 2, cz + (sz * d) / 2);
    k.box(w + 0.02, 0.06, d + 0.02, p.trim, cx, h * 0.55, cz);
    k.box(w + 0.02, 0.07, d + 0.02, p.trim, cx, h - 0.03, cz);
    for (const s of [-1, 1])
      k.box(0.05, h * 0.5, 0.02, p.trim, cx + s * w * 0.3, h * 0.3, cz + d / 2 + 0.01, [0, 0, s * 0.5]);
  } else if (look === 'stone') {
    for (let y = 0.4; y < h; y += 0.3) k.box(w + 0.01, 0.025, d + 0.01, STONE_DARK, cx, y, cz);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) k.box(0.12, h, 0.12, STONE, cx + (sx * w) / 2, h / 2, cz + (sz * d) / 2);
  } else {
    k.box(w + 0.02, 0.05, d + 0.02, p.trim, cx, h - 0.02, cz);
  }
}

/** A gable roof over `w` × `d` from eaves height `y`, ridge along x (`alongX`) or z. */
function roof(
  k: Kit,
  color: number,
  cx: number,
  cz: number,
  w: number,
  d: number,
  y: number,
  rise: number,
  alongX: boolean,
  wall: number,
): void {
  // The gable ends filled in the wall's colour, then the roof slabs.
  if (alongX) k.gable(d + 0.3, w + 0.25, y, rise, color, cx, cz, 'x');
  else k.gable(w + 0.3, d + 0.25, y, rise, color, cx, cz, 'z');
  const span = alongX ? d : w;
  for (const s of [-1, 1]) {
    const gx = alongX ? cx + (s * w) / 2 : cx;
    const gz = alongX ? cz : cz + (s * d) / 2;
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      const hw = span * (1 - t) * 0.98;
      if (alongX) k.box(0.04, rise / 3, hw, wall, gx, y + rise * (i / 3) + rise / 6, gz);
      else k.box(hw, rise / 3, 0.04, wall, gx, y + rise * (i / 3) + rise / 6, gz);
    }
  }
}

function chimney(k: Kit, p: Palette, x: number, z: number, top: number): void {
  k.box(0.26, top, 0.26, p.base, x, top / 2, z);
  k.box(0.32, 0.07, 0.32, STONE_DARK, x, top, z);
}

/** A Spider-web Town house at `tier` (1–5), `shape` 0–4, in `look`. */
export function webHouse(look: WebLook, tier: number, shape = 0): BufferGeometry {
  const k = new Kit();
  const p = PALETTES[look];
  const t = Math.min(WEB_TIERS, Math.max(1, tier));
  const sh = ((shape % WEB_SHAPES) + WEB_SHAPES) % WEB_SHAPES;
  const mirror = sh % 2 ? -1 : 1;
  // Size: wider or deeper by shape, bigger by stage.
  const w = ([1.3, 1.6, 1.8, 1.9, 2.0][t - 1] ?? 1.6) + (sh === 2 ? 0.25 : sh === 3 ? -0.15 : 0);
  const d = ([1.1, 1.2, 1.3, 1.45, 1.5][t - 1] ?? 1.3) + (sh === 3 ? 0.3 : 0);
  const h = [0.95, 1.05, 1.15, 1.35, 2.1][t - 1] ?? 1.1;
  const alongX = sh !== 3 && sh !== 4;
  const roofColor = p.roofs[t - 1] ?? THATCH;
  walls(k, p, look, 0, 0, w, d, h);
  const rise = (alongX ? d : w) * (roofColor === THATCH ? 0.62 : 0.5);
  roof(k, roofColor, 0, 0, w, d, h, rise, alongX, p.wall);
  // The door, off-centre on most shapes; a step.
  const dx = sh === 0 ? 0 : mirror * w * 0.18;
  k.box(0.3, 0.6, 0.04, DOOR, dx, 0.42, d / 2 + 0.01);
  k.box(0.38, 0.07, 0.05, p.trim, dx, 0.74, d / 2 + 0.02);
  k.box(0.4, 0.08, 0.18, p.base, dx, 0.04, d / 2 + 0.1);
  window(k, dx - mirror * (w * 0.28 + 0.1), 0.6, d / 2 + 0.02);
  if (t >= 2) window(k, -mirror * (w / 2 + 0.01), 0.6, 0, -1);
  if (t >= 2) chimney(k, p, mirror * (w / 2 - 0.2), alongX ? -d * 0.15 : -d / 2 + 0.25, h + rise + 0.15);
  if (t >= 3) {
    // A lean-to on one side (shapes 0–2) or a little porch over the door (3–4).
    if (sh <= 2) {
      const lx = -mirror * (w / 2 + 0.3);
      k.box(0.6, h * 0.7, d * 0.7, p.wall, lx, (h * 0.7) / 2, -d * 0.1);
      k.box(0.75, 0.05, d * 0.8, roofColor, lx, h * 0.72, -d * 0.1, [0, 0, mirror * 0.35]);
    } else {
      for (const s of [-1, 1]) k.box(0.05, 0.75, 0.05, p.trim, dx + s * 0.25, 0.37, d / 2 + 0.38);
      k.box(0.7, 0.05, 0.5, roofColor, dx, 0.8, d / 2 + 0.22, [0.3, 0, 0]);
    }
  }
  if (t === 4) {
    // A dormer in the roof over the door.
    const dz = alongX ? d / 4 : d / 2 - 0.3;
    k.box(0.42, 0.4, 0.42, p.wall, dx, h + 0.22, dz);
    for (const sd of [-1, 1])
      k.box(0.3, 0.05, 0.52, roofColor, dx + sd * 0.13, h + 0.48, dz + 0.02, [0, 0, -sd * 0.6]);
    window(k, dx, h + 0.24, dz + 0.22);
  }
  if (t === 5) {
    // Upper-floor windows over the ground floor's; a string course.
    k.box(w + 0.03, 0.06, d + 0.03, p.trim, 0, 1.05, 0);
    for (const x of [-w * 0.25, w * 0.25]) window(k, x, 1.55, d / 2 + 0.02);
    if (sh % 2 === 0) chimney(k, p, -mirror * (w / 2 - 0.2), -d * 0.15, h + rise + 0.15);
  }
  return (k.mesh() as Mesh).geometry;
}
