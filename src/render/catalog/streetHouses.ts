/**
 * Street Town houses (user, 2026-12-25: "it should grow slow with like dirt houses slowly and be
 * capped at the level of the base… there should be a lot more evolution for this"). Six stages,
 * each a different kind of home, three shapes of each so a street never repeats:
 * 1 a round wattle-and-daub hut under a cone of thatch;
 * 2 a little log hut, thatched;
 * 3 a whitewashed cottage under thatch;
 * 4 a timber-framed cottage under shingles;
 * 5 a two-storey house with a jettied upper floor;
 * 6 a stone townhouse under slate with a timbered top floor.
 * Each a single merged geometry, door toward +z, for the instanced town (render/townLife.ts).
 */
import { type BufferGeometry, ConeGeometry, CylinderGeometry, type Mesh } from 'three';
import {
  Kit,
  LOGS,
  PLASTER,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
  WINDOW,
} from './levelKit';

/** How many stages a Street Town house goes through. */
export const STREET_TIERS = 6;

const THATCH = 0xc9a44e;
const THATCH_DARK = 0xa8853a;
const DAUB = 0xa88a62;
const WHITEWASH = 0xeee6d0;
const DOOR = 0x4a3020;
const TILE = 0xb0603a;

function door(k: Kit, x: number, z: number, w: number, h: number): void {
  k.box(w, h, 0.05, DOOR, x, h / 2, z);
}

function hut(k: Kit, shape: number): void {
  const r = shape === 1 ? 0.85 : 0.75;
  k.add(new CylinderGeometry(r, r * 1.05, 1.0, 10), DAUB, [0, 0.5, 0]);
  for (const y of [0.3, 0.65]) k.add(new CylinderGeometry(r + 0.01, r + 0.01, 0.05, 10), 0x8a6a48, [0, y, 0]);
  k.add(new ConeGeometry(r * 1.35, 1.0 + shape * 0.1, 10), THATCH, [0, 1.45, 0]);
  k.add(new CylinderGeometry(0.06, 0.12, 0.2, 6), THATCH_DARK, [0, 2.0 + shape * 0.05, 0]);
  door(k, 0, r + 0.02, 0.38, 0.7);
  if (shape === 2) {
    // A lean-to wood store against the side.
    k.box(0.5, 0.6, 0.6, 0x8a6a48, r + 0.15, 0.3, -0.2);
    k.box(0.6, 0.05, 0.7, THATCH, r + 0.2, 0.65, -0.2, [0, 0, -0.35]);
  }
}

function logHut(k: Kit, shape: number): void {
  const w = shape === 1 ? 2.0 : 1.6;
  const d = 1.4;
  for (let i = 0; i < 5; i++) {
    const y = 0.1 + i * 0.19;
    const c = LOGS[i % 3] ?? TIMBER;
    k.log('x', -w / 2 - 0.08, w / 2 + 0.08, y, d / 2, 0.1, c);
    k.log('x', -w / 2 - 0.08, w / 2 + 0.08, y, -d / 2, 0.1, c);
    k.log('z', -d / 2 - 0.08, d / 2 + 0.08, y + 0.09, -w / 2, 0.1, c);
    k.log('z', -d / 2 - 0.08, d / 2 + 0.08, y + 0.09, w / 2, 0.1, c);
  }
  k.gable(d + 0.5, w + 0.4, 1.0, 0.85, THATCH, 0, 0, 'x');
  door(k, shape === 2 ? -0.35 : 0, d / 2 + 0.11, 0.42, 0.78);
  k.box(0.22, 0.7, 0.22, STONE_DARK, w / 2 - 0.3, 1.7, -0.2);
}

function cottage(k: Kit, shape: number, timbered: boolean): void {
  const w = shape === 1 ? 2.6 : 2.1;
  const d = 1.7;
  const h = 1.25;
  k.box(w, 0.2, d, STONE, 0, 0.1, 0);
  k.box(w, h, d, timbered ? PLASTER : WHITEWASH, 0, 0.2 + h / 2, 0);
  if (timbered) {
    for (let i = 0; i <= 4; i++)
      k.box(0.08, h, 0.04, TIMBER_DARK, -w / 2 + (w * i) / 4, 0.2 + h / 2, d / 2 + 0.01);
    k.box(w + 0.02, 0.08, 0.05, TIMBER_DARK, 0, 0.2 + h - 0.04, d / 2 + 0.02);
    for (const s of [-1, 1])
      k.box(0.06, h * 0.9, 0.04, TIMBER_DARK, s * w * 0.3, 0.2 + h / 2, d / 2 + 0.02, [0, 0, s * 0.55]);
  }
  k.gable(d + 0.45, w + 0.35, 0.2 + h, timbered ? 0.9 : 1.05, timbered ? SHINGLE : THATCH, 0, 0, 'x');
  door(k, shape === 2 ? w * 0.25 : -w * 0.15, d / 2 + 0.03, 0.45, 0.9);
  k.window(shape === 2 ? -w * 0.2 : w * 0.25, 0.85, d / 2 + 0.03, 'z+', 0.35);
  k.box(0.28, 0.9, 0.28, STONE, -w / 2 + 0.25, 1.9, -0.2);
  if (shape === 1 && timbered) {
    // A porch roof over the door.
    k.box(0.9, 0.05, 0.5, SHINGLE, -w * 0.15, 1.2, d / 2 + 0.25, [0.3, 0, 0]);
    for (const s of [-1, 1]) k.box(0.05, 1.1, 0.05, TIMBER_DARK, -w * 0.15 + s * 0.38, 0.55, d / 2 + 0.45);
  }
}

function jettied(k: Kit, shape: number): void {
  const w = shape === 1 ? 2.8 : 2.3;
  const d = 1.9;
  const h1 = 1.25;
  const h2 = 1.05;
  k.box(w, 0.2, d, STONE, 0, 0.1, 0);
  k.box(w, h1, d, PLASTER, 0, 0.2 + h1 / 2, 0);
  for (let i = 0; i <= 4; i++)
    k.box(0.08, h1, 0.04, TIMBER_DARK, -w / 2 + (w * i) / 4, 0.2 + h1 / 2, d / 2 + 0.01);
  // The upper floor jutting out over the street.
  const y2 = 0.2 + h1;
  k.box(w + 0.1, 0.1, d + 0.3, TIMBER_DARK, 0, y2, 0.15);
  k.box(w + 0.1, h2, d + 0.25, shape === 2 ? 0xe8d8b0 : PLASTER, 0, y2 + 0.05 + h2 / 2, 0.12);
  for (let i = 0; i <= 5; i++)
    k.box(
      0.08,
      h2,
      0.04,
      TIMBER_DARK,
      -(w + 0.1) / 2 + ((w + 0.1) * i) / 5,
      y2 + 0.05 + h2 / 2,
      d / 2 + 0.26,
    );
  k.gable(d + 0.7, w + 0.45, y2 + 0.05 + h2, 1.0, shape === 1 ? TILE : SHINGLE, 0, 0.1, 'x');
  door(k, -w * 0.2, d / 2 + 0.03, 0.5, 1.0);
  k.window(w * 0.25, 0.85, d / 2 + 0.03, 'z+', 0.4);
  k.window(-w * 0.22, y2 + 0.55, d / 2 + 0.27, 'z+', 0.38);
  k.window(w * 0.22, y2 + 0.55, d / 2 + 0.27, 'z+', 0.38);
  k.box(0.3, 1.0, 0.3, STONE, w / 2 - 0.3, y2 + h2 + 0.7, -0.3);
}

function townhouse(k: Kit, shape: number): void {
  const w = shape === 1 ? 2.9 : 2.4;
  const d = 2.0;
  const h1 = 1.45;
  const h2 = 1.0;
  k.box(w, h1, d, STONE, 0, h1 / 2, 0);
  for (let y = 0.35; y < h1; y += 0.35) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, 0, y, 0);
  for (const s of [-1, 1]) k.box(0.18, h1, 0.18, 0xb8b2a6, s * (w / 2), h1 / 2, d / 2);
  k.box(w, h2, d, PLASTER, 0, h1 + h2 / 2, 0);
  for (let i = 0; i <= 5; i++)
    k.box(0.08, h2, 0.04, TIMBER_DARK, -w / 2 + (w * i) / 5, h1 + h2 / 2, d / 2 + 0.01);
  k.gable(d + 0.45, w + 0.35, h1 + h2, 1.15, SLATE, 0, 0, 'x');
  // A dormer, an arched door, a shop window or a second door.
  k.box(0.6, 0.5, 0.5, PLASTER, 0, h1 + h2 + 0.3, d / 2 - 0.1);
  k.gable(0.7, 0.55, h1 + h2 + 0.55, 0.3, SLATE, 0, d / 2 - 0.05, 'z');
  k.window(0, h1 + h2 + 0.3, d / 2 + 0.16, 'z+', 0.3);
  door(k, shape === 2 ? 0 : -w * 0.22, d / 2 + 0.02, 0.55, 1.1);
  k.box(0.7, 0.1, 0.08, 0xb8b2a6, shape === 2 ? 0 : -w * 0.22, 1.18, d / 2 + 0.03);
  if (shape !== 2) {
    k.box(0.8, 0.6, 0.05, WINDOW, w * 0.22, 0.75, d / 2 + 0.02);
    k.box(0.95, 0.06, 0.3, shape === 1 ? 0x3a6fd8 : 0xb0603a, w * 0.22, 1.15, d / 2 + 0.15, [0.3, 0, 0]);
  }
  for (const x of [-w * 0.25, w * 0.25]) k.window(x, h1 + h2 / 2, d / 2 + 0.02, 'z+', 0.4);
  k.box(0.32, 1.2, 0.32, STONE, -w / 2 + 0.3, h1 + h2 + 0.9, -0.3);
}

/** A Street Town house at `tier` (1–6), `shape` 0–2. */
export function streetHouse(tier: number, shape = 0): BufferGeometry {
  const k = new Kit();
  const t = Math.min(STREET_TIERS, Math.max(1, tier));
  const sh = ((shape % 3) + 3) % 3;
  if (t === 1) hut(k, sh);
  else if (t === 2) logHut(k, sh);
  else if (t === 3) cottage(k, sh, false);
  else if (t === 4) cottage(k, sh, true);
  else if (t === 5) jettied(k, sh);
  else townhouse(k, sh);
  return (k.mesh() as Mesh).geometry;
}
