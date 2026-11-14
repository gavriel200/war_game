/**
 * Ground flora styles: grass tufts (tinted by the ground style) plus scatter
 * items such as flowers, ferns, bushes and mushrooms (fully colored).
 * Counts are for the whole map; previews scale them by area.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
} from 'three';
import { mergeParts, painted } from '../models/geometryKit';
import type { VariantMeta } from './types';

export interface ScatterItem {
  readonly build: () => BufferGeometry;
  readonly count: number;
  readonly scale: readonly [number, number];
  /** Items per cluster (flowers grow in patches). Default: single. */
  readonly cluster?: readonly [number, number];
}

export interface FloraStyle extends VariantMeta {
  /** Vertex colors are brightness multipliers; the ground style tints each tuft. */
  readonly tuft: () => BufferGeometry;
  readonly tuftCount: number;
  readonly tuftScale: readonly [number, number];
  readonly items: readonly ScatterItem[];
}

/** [angle, lean, height, width] per blade. */
type Blade = readonly [number, number, number, number];

/**
 * Thin blades with both windings and upward normals so they shade like the
 * ground. Darker at the root, lighter at the tip.
 */
function blades(spec: readonly Blade[], root = 0.6, tip = 1.05): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  for (const [angle, lean, height, width] of spec) {
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const px = -dz * width;
    const pz = dx * width;
    const t = [dx * lean * height, height, dz * lean * height];
    positions.push(px, 0, pz, -px, 0, -pz, ...t, -px, 0, -pz, px, 0, pz, ...t);
    for (let s = 0; s < 2; s++) colors.push(root, root, root, root, root, root, tip, tip, tip);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  return g;
}

/** Evenly spread blades around a circle. */
function ring(n: number, lean: number, height: number, width: number, jitter = 0.15): Blade[] {
  return Array.from({ length: n }, (_, i) => {
    const wobble = Math.sin(i * 12.9898) * jitter;
    return [(i / n) * Math.PI * 2 + wobble, lean, height * (1 + wobble), width] as const;
  });
}

const STEM = 0x4e8a34;
const stem = (h: number): BufferGeometry =>
  painted(new CylinderGeometry(0.008, 0.012, h, 4), STEM, { at: [0, h / 2, 0], jitter: 0 });

const dotFlower = (color: number) => (): BufferGeometry =>
  mergeParts([stem(0.22), painted(new IcosahedronGeometry(0.06, 0), color, { at: [0, 0.24, 0] })]);

const daisy = (petals: number, center: number) => (): BufferGeometry =>
  mergeParts([
    stem(0.2),
    painted(new CylinderGeometry(0.085, 0.085, 0.012, 8), petals, { at: [0, 0.21, 0], jitter: 0.02 }),
    painted(new IcosahedronGeometry(0.035, 0), center, { at: [0, 0.225, 0] }),
  ]);

const poppy = (color: number) => (): BufferGeometry =>
  mergeParts([
    stem(0.42),
    painted(new ConeGeometry(0.075, 0.08, 6), color, { at: [0, 0.45, 0], rot: [Math.PI, 0, 0] }),
    painted(new IcosahedronGeometry(0.025, 0), 0x2a2420, { at: [0, 0.44, 0] }),
  ]);

const bluebell = (): BufferGeometry =>
  mergeParts([
    stem(0.3),
    ...[0, 2.1, 4.2].map((a, i) =>
      painted(new ConeGeometry(0.035, 0.06, 5), 0x6f7ee0, {
        at: [Math.cos(a) * 0.05, 0.24 - i * 0.04, Math.sin(a) * 0.05],
        rot: [Math.PI, 0, 0],
        seed: i,
      }),
    ),
  ]);

const clover = (): BufferGeometry =>
  mergeParts(
    [0, 1.3, 2.5, 3.8, 5.1].map((a, i) =>
      painted(new CylinderGeometry(0.06, 0.06, 0.015, 7), i % 2 ? 0x4c9637 : 0x58a240, {
        at: [Math.cos(a) * 0.09, 0.05 + (i % 2) * 0.01, Math.sin(a) * 0.09],
        seed: i,
      }),
    ),
  );

/** Flattened fronds leaning outward, spread around the center. */
const fern = (): BufferGeometry =>
  mergeParts(
    Array.from({ length: 7 }, (_, i) =>
      painted(new ConeGeometry(0.07, 0.65, 4), i % 2 ? 0x3f8a3a : 0x4b9842, {
        at: [0.2, 0.2, 0],
        rot: [0, 0, -1.0],
        scale: [1, 1, 0.25],
        seed: i,
      }).rotateY((i / 7) * Math.PI * 2),
    ),
  );

const bush = (): BufferGeometry =>
  mergeParts([
    painted(new IcosahedronGeometry(0.42, 0), 0x4a8a38, { at: [0, 0.3, 0], scale: [1, 0.8, 1] }),
    painted(new IcosahedronGeometry(0.3, 0), 0x55963f, { at: [0.35, 0.22, 0.1], seed: 1 }),
    painted(new IcosahedronGeometry(0.28, 0), 0x427e33, { at: [-0.3, 0.2, -0.12], seed: 2 }),
  ]);

const mushroom = (cap: number) => (): BufferGeometry =>
  mergeParts([
    painted(new CylinderGeometry(0.025, 0.035, 0.12, 6), 0xf1e8d6, { at: [0, 0.06, 0], jitter: 0 }),
    painted(new SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), cap, { at: [0, 0.11, 0] }),
  ]);

const fallenLog = (): BufferGeometry =>
  mergeParts([
    painted(new CylinderGeometry(0.16, 0.18, 1.4, 7), 0x6b4a2f, {
      at: [0, 0.15, 0],
      rot: [0, 0, Math.PI / 2],
    }),
    painted(new CylinderGeometry(0.15, 0.15, 0.02, 7), 0xdcbc8a, {
      at: [0.71, 0.15, 0],
      rot: [0, 0, Math.PI / 2],
      jitter: 0,
    }),
  ]);

/** Three faceted cones; gray so the ground style's tint shows through. */
const clump = (): BufferGeometry => {
  const cones: readonly [x: number, z: number, h: number, r: number][] = [
    [0, 0, 0.32, 0.12],
    [0.12, 0.05, 0.24, 0.09],
    [-0.1, -0.06, 0.26, 0.1],
  ];
  return mergeParts(
    cones.map(([x, z, h, r], i) =>
      painted(new ConeGeometry(r, h, 5), new Color(0.85, 0.85, 0.85), {
        at: [x, h / 2, z],
        rot: [0, i, 0],
        jitter: 0.1,
        seed: i,
      }),
    ),
  );
};

// ---------------------------------------------------------------- round 2 parts

/**
 * Curved two-segment blades (base quad + leaning tip), both windings, normals
 * up. Root dark, tip light with a hint of straw, so tufts read as layered.
 */
function curvedBlades(count: number, height: number, width: number): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const tri = (a: number[], b: number[], c: number[], ca: number, cb: number, cc: number): void => {
    positions.push(...a, ...b, ...c, ...b, ...a, ...c);
    for (const k of [ca, cb, cc, cb, ca, cc]) colors.push(k, k, k * 0.98);
  };
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.sin(i * 7.3) * 0.5;
    const h = height * (0.75 + 0.5 * Math.abs(Math.sin(i * 3.7)));
    const lean = 0.25 + 0.2 * Math.abs(Math.cos(i * 5.1));
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const px = -dz * width;
    const pz = dx * width;
    const mx = dx * lean * h * 0.35;
    const my = h * 0.55;
    const mz = dz * lean * h * 0.35;
    const tip = [dx * lean * h, h, dz * lean * h];
    const l0 = [px, 0, pz];
    const r0 = [-px, 0, -pz];
    const l1 = [mx + px * 0.6, my, mz + pz * 0.6];
    const r1 = [mx - px * 0.6, my, mz - pz * 0.6];
    tri(l0, r0, l1, 0.55, 0.55, 0.85);
    tri(r0, r1, l1, 0.55, 0.85, 0.85);
    tri(l1, r1, tip, 0.85, 0.85, 1.15);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  return g;
}

/** Five-petal flower on a stem, with a contrasting center. */
const petalFlower = (petal: number, center: number) => (): BufferGeometry =>
  mergeParts([
    stem(0.24),
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2;
      return painted(new IcosahedronGeometry(0.03, 0), petal, {
        at: [Math.cos(a) * 0.035, 0.25, Math.sin(a) * 0.035],
        scale: [1.5, 0.35, 0.9],
        rot: [0, -a, 0],
        jitter: 0.06,
        seed: i,
      });
    }),
    painted(new IcosahedronGeometry(0.022, 0), center, { at: [0, 0.255, 0] }),
  ]);

const dandelion = (): BufferGeometry =>
  mergeParts([
    stem(0.3),
    painted(new SphereGeometry(0.045, 8, 6), 0xf6f3ea, { at: [0, 0.32, 0], jitter: 0.03 }),
  ]);

/** Tall grass stalk with an oat-like seed head. */
const seedHead = (): BufferGeometry =>
  mergeParts([
    painted(new CylinderGeometry(0.006, 0.01, 0.55, 4), 0x8fa152, { at: [0, 0.275, 0], jitter: 0 }),
    painted(new SphereGeometry(0.022, 6, 4), 0xcdb87e, {
      at: [0.02, 0.6, 0],
      scale: [1, 3, 1],
      rot: [0, 0, -0.25],
    }),
  ]);

export const FLORA_STYLES: readonly FloraStyle[] = [
  {
    id: 'fine-blades',
    name: 'Fine Blades',
    description: 'Thin grass blades with colorful dot flowers in patches. The current look.',
    round: 1,
    tuft: () => blades(ring(5, 0.28, 0.42, 0.065)),
    tuftCount: 16_000,
    tuftScale: [0.7, 1.5],
    items: [0xfff6d6, 0xffd85a, 0xf2a0c0, 0xb9a6ff].map((c) => ({
      build: dotFlower(c),
      count: 220,
      scale: [0.8, 1.3] as const,
      cluster: [3, 9] as const,
    })),
  },
  {
    id: 'chunky-clumps',
    name: 'Chunky Clumps',
    description: 'Low-poly grass clumps with white and yellow daisies. Solid, toy-like.',
    round: 1,
    tuft: clump,
    tuftCount: 9_000,
    tuftScale: [0.8, 1.4],
    items: [
      { build: daisy(0xfaf6ee, 0xf2c230), count: 600, scale: [0.9, 1.4], cluster: [4, 10] },
      { build: daisy(0xf7d54a, 0xc77a22), count: 300, scale: [0.9, 1.3], cluster: [3, 7] },
    ],
  },
  {
    id: 'tall-wild-grass',
    name: 'Tall Wild Grass',
    description: 'Tall, swaying wild grass with red poppies. Untamed countryside.',
    round: 1,
    tuft: () => blades(ring(7, 0.35, 0.8, 0.05, 0.25), 0.55, 1.15),
    tuftCount: 11_000,
    tuftScale: [0.7, 1.3],
    items: [
      { build: poppy(0xd8342a), count: 650, scale: [0.9, 1.3], cluster: [3, 12] },
      { build: poppy(0xee7a2a), count: 150, scale: [0.9, 1.2], cluster: [2, 5] },
    ],
  },
  {
    id: 'soft-lawn-clover',
    name: 'Soft Lawn & Clover',
    description: 'Short, dense lawn tufts with clover patches and tiny white flowers.',
    round: 1,
    tuft: () => blades(ring(9, 0.2, 0.22, 0.045, 0.2), 0.7, 1.05),
    tuftCount: 22_000,
    tuftScale: [0.8, 1.4],
    items: [
      { build: clover, count: 900, scale: [0.8, 1.4], cluster: [3, 8] },
      { build: dotFlower(0xfffaf0), count: 500, scale: [0.5, 0.8], cluster: [4, 10] },
    ],
  },
  {
    id: 'ferns-bushes',
    name: 'Ferns & Bushes',
    description: 'Grass with ferns, round bushes, fallen logs and bluebells. Rich and wild.',
    round: 1,
    tuft: () => blades(ring(5, 0.3, 0.45, 0.06)),
    tuftCount: 10_000,
    tuftScale: [0.7, 1.4],
    items: [
      { build: fern, count: 500, scale: [0.8, 1.4], cluster: [2, 5] },
      { build: bush, count: 140, scale: [0.7, 1.3] },
      { build: fallenLog, count: 25, scale: [0.8, 1.2] },
      { build: bluebell, count: 400, scale: [0.9, 1.3], cluster: [4, 9] },
    ],
  },
  {
    id: 'clean-minimal',
    name: 'Clean & Minimal',
    description: 'Sparse small tufts and the odd mushroom. Lets units and buildings stand out.',
    round: 1,
    tuft: () => blades(ring(4, 0.25, 0.32, 0.06)),
    tuftCount: 5_000,
    tuftScale: [0.8, 1.2],
    items: [
      { build: mushroom(0xc8402e), count: 120, scale: [0.9, 1.4], cluster: [2, 4] },
      { build: mushroom(0xa8784a), count: 120, scale: [0.9, 1.3], cluster: [2, 5] },
    ],
  },

  // ---------------------------------------------------------------- round 2
  {
    id: 'fine-blades-rich',
    name: 'Fine Blades · Rich',
    description: 'Your fine blades, now curved and layered, with real five-petal flowers and dandelions.',
    round: 2,
    tuft: () => curvedBlades(5, 0.42, 0.06),
    tuftCount: 15_000,
    tuftScale: [0.7, 1.45],
    items: [
      ...[
        [0xfff6e0, 0xf2c230],
        [0xffd85a, 0xd88a22],
        [0xf2a0c0, 0xfff0a0],
        [0xb9a6ff, 0xfff0a0],
      ].map(([petal, center]) => ({
        build: petalFlower(petal ?? 0xffffff, center ?? 0xf2c230),
        count: 200,
        scale: [0.85, 1.3] as const,
        cluster: [3, 9] as const,
      })),
      { build: dandelion, count: 150, scale: [0.9, 1.2], cluster: [2, 5] },
    ],
  },
  {
    id: 'fine-blades-meadow',
    name: 'Fine Blades · Meadow',
    description: 'Curved blades with tall seed-head grasses, clover patches and scattered flowers.',
    round: 2,
    tuft: () => curvedBlades(6, 0.4, 0.055),
    tuftCount: 13_000,
    tuftScale: [0.7, 1.4],
    items: [
      { build: seedHead, count: 900, scale: [0.8, 1.3], cluster: [3, 8] },
      { build: clover, count: 500, scale: [0.8, 1.3], cluster: [3, 7] },
      { build: petalFlower(0xfff6e0, 0xf2c230), count: 300, scale: [0.85, 1.25], cluster: [3, 8] },
      { build: petalFlower(0xb9a6ff, 0xfff0a0), count: 200, scale: [0.85, 1.25], cluster: [3, 7] },
    ],
  },
];
