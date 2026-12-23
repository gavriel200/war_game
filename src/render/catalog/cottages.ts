/**
 * Town houses (user: "more life, like small normal houses that start to be
 * built with time around the buildings… along paths too; they slowly build
 * and improve as the player improves the base"): the ordinary homes that grow
 * up around a town (render/townLife.ts). Four tiers each, from a first hut to
 * a two-storey townhouse; the town hall's level sets how far they go. One
 * merged geometry per tier, so the town draws every house of a tier at once.
 * Built from the shared material colors, so World Colors repaints them.
 */
import type { BufferGeometry, Mesh } from 'three';
import { Kit, LOGS, PLASTER, SHINGLE, SLATE, STONE, STONE_DARK, TIMBER, TIMBER_DARK } from './levelKit';
import type { VariantMeta } from './types';

export const COTTAGE_TIERS = 4;

export interface CottageStyle extends VariantMeta {
  /** The house at `tier` (1–4), standing on (0, 0), door toward +z. */
  build(tier: number): BufferGeometry;
}

const THATCH = 0xc9a24e;
const DOOR = 0x5a3a22;
const TILE = 0xb5452c;

/** A merged Kit as one geometry (houses are drawn instanced). */
function geometryOf(k: Kit): BufferGeometry {
  return (k.mesh() as Mesh).geometry;
}

/** Log walls of `w` x `d`, `h` high, around (0, 0). */
function logWalls(k: Kit, w: number, d: number, h: number): void {
  for (let row = 0, y = 0.1; y < h; y += 0.2, row++) {
    k.log('x', -w / 2, w / 2, y, d / 2, 0.1, LOGS[row % 3] ?? TIMBER);
    k.log('x', -w / 2, w / 2, y, -d / 2, 0.1, LOGS[(row + 1) % 3] ?? TIMBER);
  }
  k.box(w - 0.12, h, d - 0.12, TIMBER, 0, h / 2, 0);
}

/** Plaster walls with timber corner posts and a sill beam (the half-timber look). */
function plasterWalls(k: Kit, w: number, d: number, h: number, frame = true): void {
  k.box(w, h, d, PLASTER, 0, h / 2, 0);
  if (!frame) return;
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    k.box(0.12, h, 0.12, TIMBER_DARK, (x * w) / 2, h / 2, (z * d) / 2);
  k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, 0, h - 0.05, 0);
  k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, 0, 0.05, 0);
  // A diagonal brace on the front either side of the door.
  for (const s of [-1, 1])
    k.box(0.08, h * 0.9, 0.04, TIMBER_DARK, s * w * 0.3, h / 2, d / 2 + 0.03, [0, 0, s * 0.5]);
}

function door(k: Kit, d: number, h = 1.0, x = 0): void {
  k.box(0.5, h, 0.05, DOOR, x, h / 2, d / 2 + 0.03);
}

function windowsFront(k: Kit, d: number, xs: readonly number[], y: number): void {
  for (const x of xs) k.window(x, y, d / 2 + 0.03, 'z+', 0.38);
}

function chimney(k: Kit, x: number, z: number, top: number): void {
  k.box(0.34, top, 0.34, STONE, x, top / 2, z);
  k.box(0.4, 0.08, 0.4, STONE_DARK, x, top, z);
}

/** A little garden patch with a wattle fence in front of the door's side. */
function garden(k: Kit, x: number, z: number): void {
  k.box(1.0, 0.04, 0.7, 0x6b4f32, x, 0.02, z);
  for (let i = 0; i < 4; i++) k.box(0.12, 0.12, 0.12, 0x5f9a3c, x - 0.35 + i * 0.23, 0.1, z);
  for (const s of [-1, 1]) k.box(1.05, 0.2, 0.04, 0xa8844e, x, 0.15, z + s * 0.37);
}

/** The four tiers in one look: walls, roof and dressing per tier. */
function cottages(look: {
  roof: (tier: number) => number;
  walls: (k: Kit, tier: number, w: number, d: number, h: number) => void;
  steep: number;
}): (tier: number) => BufferGeometry {
  return (tier) => {
    const k = new Kit();
    const t = Math.min(COTTAGE_TIERS, Math.max(1, tier));
    const w = [2.0, 2.4, 2.8, 3.0][t - 1] ?? 2.4;
    const d = [1.6, 1.9, 2.2, 2.4][t - 1] ?? 1.9;
    const h = [1.1, 1.4, 1.8, 1.2][t - 1] ?? 1.4;
    look.walls(k, t, w, d, h);
    let top = h;
    if (t === 4) {
      // A timber upper floor jutting out over the stone ground floor.
      k.box(w + 0.3, 1.3, d + 0.3, PLASTER, 0, h + 0.65, 0);
      for (const x of [-1, 0, 1])
        k.box(0.12, 1.3, 0.1, TIMBER_DARK, (x * (w + 0.3)) / 2, h + 0.65, (d + 0.3) / 2 + 0.03);
      k.box(w + 0.34, 0.12, d + 0.34, TIMBER_DARK, 0, h + 0.02, 0);
      windowsFront(k, d + 0.3, [-0.75, 0.75], h + 0.7);
      top = h + 1.3;
    }
    door(k, d, Math.min(1.0, h - 0.05));
    if (t >= 2) windowsFront(k, d, [w * 0.3], Math.min(0.75, h * 0.55));
    k.gable(w + 0.45, d + 0.5, top, look.steep * (0.8 + t * 0.15), look.roof(t), 0, 0, 'x');
    if (t >= 3) chimney(k, w * 0.3, -d * 0.2, top + look.steep + 0.3);
    if (t >= 2) garden(k, -w / 2 - 0.7, d / 2 + 0.2);
    if (t >= 3) k.cyl(0.18, 0.4, TIMBER, w / 2 + 0.3, 0.2, d / 2 - 0.2, undefined, 8);
    return geometryOf(k);
  };
}

export const COTTAGE_STYLES: readonly CottageStyle[] = [
  {
    id: 'thatched-cottages',
    name: 'Thatched Cottages',
    description:
      'Homely: log huts that become plaster cottages under thick golden thatch, a chimney and a garden patch as the town grows; shingles and a timber upper floor at the top.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages({
      roof: (t) => (t >= 4 ? SHINGLE : THATCH),
      walls: (k, t, w, d, h) =>
        t === 1 ? logWalls(k, w, d, h) : t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, t >= 3),
      steep: 0.95,
    }),
  },
  {
    id: 'timber-homes',
    name: 'Timber Homes',
    description:
      'Half-timbered from the start: dark beams on cream plaster, wood shingle roofs, slate on the townhouses; a tidy town of craftsmen.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages({
      roof: (t) => (t >= 4 ? SLATE : SHINGLE),
      walls: (k, t, w, d, h) => (t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, true)),
      steep: 0.85,
    }),
  },
  {
    id: 'storybook-houses',
    name: 'Storybook Houses',
    description:
      'Steep red tile roofs over cream and timber walls, tall chimneys: the bright storybook village of your reference pictures, getting grander with every town hall level.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages({
      roof: (t) => (t === 1 ? THATCH : TILE),
      walls: (k, t, w, d, h) =>
        t === 1 ? logWalls(k, w, d, h) : t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, true),
      steep: 1.25,
    }),
  },
];

/** A stone ground floor (the townhouse tier). */
function stoneFloor(k: Kit, w: number, d: number, h: number): void {
  k.box(w, h, d, STONE, 0, h / 2, 0);
  for (let y = 0.3; y < h; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, 0, y, 0);
}
