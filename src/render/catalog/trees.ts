/**
 * Tree styles. Each style is a small set of species; a forest mixes them by
 * weight. Every species builds a single painted geometry (one draw call).
 * Trees stand on y = 0 and are roughly 3.5–5 m tall.
 */
import {
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  SphereGeometry,
} from 'three';
import { createRng, rngFloat, rngRange } from '../../sim/core/rng';
import { mergeParts, painted, shadeVertical } from '../models/geometryKit';
import type { VariantMeta } from './types';

export interface TreeSpecies {
  readonly name: string;
  /** Relative frequency within the style. */
  readonly weight: number;
  /** Smooth shading instead of faceted. */
  readonly smooth?: boolean;
  /** `seed` varies shape and color slightly between trees of the same species. */
  build(seed: number): BufferGeometry;
}

export interface TreeStyle extends VariantMeta {
  readonly species: readonly TreeSpecies[];
  buildStump(): BufferGeometry;
}

const BARK = 0x6b4a2f;
const BARK_DARK = 0x4f3622;
const CUT_WOOD = 0xdcbc8a;

const cyl = (top: number, bottom: number, h: number, seg = 6): CylinderGeometry =>
  new CylinderGeometry(top, bottom, h, seg);

function pick<T>(items: readonly T[], t: number): T {
  return items[Math.floor(t * items.length) % items.length] as T;
}

function stump(bark = BARK, top = CUT_WOOD): BufferGeometry {
  return mergeParts([
    painted(cyl(0.19, 0.25, 0.3, 7), bark, { at: [0, 0.15, 0] }),
    painted(cyl(0.18, 0.18, 0.02, 7), top, { at: [0, 0.31, 0], jitter: 0 }),
  ]);
}

// ---------------------------------------------------------------- species

const classicPine: TreeSpecies = {
  name: 'Pine',
  weight: 0.6,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x2f6b3d, 0x3a7a44, 0x285f37], rngFloat(rng));
    return mergeParts([
      painted(cyl(0.13, 0.2, 1.1), BARK, { at: [0, 0.55, 0] }),
      painted(new ConeGeometry(1.15, 1.8, 7), green, { at: [0, 1.55, 0], seed: 1 }),
      painted(new ConeGeometry(0.88, 1.55, 7), green, { at: [0, 2.4, 0], seed: 2 }),
      painted(new ConeGeometry(0.56, 1.25, 7), green, { at: [0, 3.15, 0], seed: 3 }),
    ]);
  },
};

const classicBroadleaf: TreeSpecies = {
  name: 'Linden',
  weight: 0.4,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x5a9a3c, 0x6aaa44, 0x4c8a35], rngFloat(rng));
    return mergeParts([
      painted(cyl(0.14, 0.22, 1.7), BARK, { at: [0, 0.85, 0] }),
      painted(new IcosahedronGeometry(1.1, 0), green, { at: [0, 2.35, 0] }),
      painted(new IcosahedronGeometry(0.72, 0), green, { at: [0.62, 2.0, 0.3], rot: [0.4, 0.2, 0], seed: 4 }),
      painted(new IcosahedronGeometry(0.72, 0), green, {
        at: [-0.5, 2.7, -0.28],
        rot: [0.1, 0.9, 0.3],
        seed: 5,
      }),
    ]);
  },
};

const tallFir: TreeSpecies = {
  name: 'Fir',
  weight: 0.65,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x24583a, 0x2b6544, 0x1f4f34], rngFloat(rng));
    const height = rngRange(rng, 0.9, 1.15);
    // Taller visible trunk (user feedback): crown starts ~0.7 m higher.
    const trunk = 1.75;
    const parts = [painted(cyl(0.1, 0.17, trunk), BARK_DARK, { at: [0, trunk / 2, 0] })];
    for (let i = 0; i < 5; i++) {
      const r = 0.95 - i * 0.16;
      parts.push(
        painted(new ConeGeometry(r, 1.2, 8), green, {
          at: [0, (1.2 + i * 0.75) * height + 0.7, 0],
          rot: [0, i * 0.4, 0],
          seed: i,
        }),
      );
    }
    return mergeParts(parts);
  },
};

const spruce: TreeSpecies = {
  name: 'Spruce',
  weight: 0.35,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x2d6a4f, 0x35745a], rngFloat(rng));
    // Taller visible trunk (user feedback): crown lifted 0.6 m.
    const lift = 0.6;
    return mergeParts([
      painted(cyl(0.12, 0.19, 0.9 + lift), BARK_DARK, { at: [0, (0.9 + lift) / 2, 0] }),
      painted(new ConeGeometry(1.3, 2.2, 6), green, { at: [0, 1.7 + lift, 0] }),
      painted(new ConeGeometry(0.95, 1.9, 6), green, { at: [0, 2.7 + lift, 0], rot: [0, 0.5, 0], seed: 1 }),
      painted(new ConeGeometry(0.55, 1.4, 6), green, { at: [0, 3.6 + lift, 0], seed: 2 }),
    ]);
  },
};

const lollipop: TreeSpecies = {
  name: 'Round Tree',
  weight: 0.5,
  smooth: true,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x6cbf4a, 0x5cb244, 0x7fcb55], rngFloat(rng));
    const h = rngRange(rng, 1.5, 2.0);
    return mergeParts([
      painted(cyl(0.13, 0.16, h, 10), 0x8a5a3a, { at: [0, h / 2, 0], jitter: 0 }),
      painted(new SphereGeometry(1.15, 16, 12), green, { at: [0, h + 0.8, 0], jitter: 0 }),
    ]);
  },
};

const doublePuff: TreeSpecies = {
  name: 'Puff Tree',
  weight: 0.3,
  smooth: true,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x4fa84a, 0x63b552], rngFloat(rng));
    return mergeParts([
      painted(cyl(0.13, 0.17, 1.9, 10), 0x8a5a3a, { at: [0, 0.95, 0], jitter: 0 }),
      painted(new SphereGeometry(0.95, 16, 12), green, { at: [0, 2.2, 0], jitter: 0 }),
      painted(new SphereGeometry(0.7, 16, 12), green, { at: [0, 3.3, 0], jitter: 0 }),
    ]);
  },
};

const smoothCone: TreeSpecies = {
  name: 'Cone Tree',
  weight: 0.2,
  smooth: true,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x3f9a5a, 0x46a862], rngFloat(rng));
    return mergeParts([
      painted(cyl(0.12, 0.15, 0.9, 10), 0x8a5a3a, { at: [0, 0.45, 0], jitter: 0 }),
      painted(new ConeGeometry(1.0, 3.2, 16), green, { at: [0, 2.4, 0], jitter: 0 }),
    ]);
  },
};

function autumnLeaf(name: string, colors: readonly number[], weight: number): TreeSpecies {
  return {
    name,
    weight,
    build(seed) {
      const rng = createRng(seed);
      const color = pick(colors, rngFloat(rng));
      return mergeParts([
        painted(cyl(0.14, 0.22, 1.6), BARK, { at: [0, 0.8, 0] }),
        painted(new IcosahedronGeometry(1.05, 0), color, { at: [0, 2.3, 0] }),
        painted(new IcosahedronGeometry(0.7, 0), color, {
          at: [0.55, 2.0, -0.3],
          rot: [0.3, 0.5, 0],
          seed: 2,
        }),
        painted(new IcosahedronGeometry(0.65, 0), color, {
          at: [-0.45, 2.75, 0.25],
          rot: [0.6, 0.1, 0.2],
          seed: 3,
        }),
      ]);
    },
  };
}

const birch: TreeSpecies = {
  name: 'Birch',
  weight: 1,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x9cc95a, 0x8bbd4e, 0xaed166], rngFloat(rng));
    const parts = [painted(cyl(0.09, 0.13, 3.0, 7), 0xeeeae0, { at: [0, 1.5, 0], jitter: 0.03 })];
    for (let i = 0; i < 4; i++) {
      parts.push(painted(cyl(0.105, 0.115, 0.06, 7), 0x3a3530, { at: [0, 0.5 + i * 0.6, 0], jitter: 0 }));
    }
    const blobs: [number, number, number, number][] = [
      [0, 3.3, 0, 0.75],
      [0.45, 2.7, 0.2, 0.55],
      [-0.4, 2.9, -0.25, 0.6],
      [0.1, 2.4, -0.45, 0.45],
    ];
    blobs.forEach(([x, y, z, r], i) =>
      parts.push(
        painted(new IcosahedronGeometry(r, 0), green, { at: [x, y, z], rot: [i, i * 0.7, 0], seed: i }),
      ),
    );
    return mergeParts(parts);
  },
};

const oak: TreeSpecies = {
  name: 'Oak',
  weight: 1,
  build(seed) {
    const rng = createRng(seed);
    const green = pick([0x3e7a32, 0x4a8638, 0x356c2c], rngFloat(rng));
    const parts = [
      painted(cyl(0.22, 0.34, 1.5, 7), BARK_DARK, { at: [0, 0.75, 0] }),
      painted(cyl(0.08, 0.12, 0.9, 5), BARK_DARK, { at: [0.35, 1.5, 0], rot: [0, 0, -0.8] }),
      painted(cyl(0.08, 0.12, 0.8, 5), BARK_DARK, { at: [-0.3, 1.55, 0.1], rot: [0.2, 0, 0.8] }),
    ];
    const crown: [number, number, number, number][] = [
      [0, 2.4, 0, 1.15],
      [0.9, 2.15, 0.2, 0.8],
      [-0.85, 2.2, -0.1, 0.8],
      [0.1, 2.3, 0.85, 0.75],
      [-0.1, 2.25, -0.85, 0.75],
      [0.2, 3.0, 0.1, 0.7],
    ];
    crown.forEach(([x, y, z, r], i) =>
      parts.push(
        painted(new DodecahedronGeometry(r, 0), green, {
          at: [x, y, z],
          scale: [1, 0.8, 1],
          rot: [i * 0.5, i, 0],
          seed: i,
        }),
      ),
    );
    return mergeParts(parts);
  },
};

// ---------------------------------------------------------------- round 2: detailed firs

/** Trunk with a little root flare where it meets the ground. */
function trunkWithRoots(height: number, radius: number, color: number, rng: ReturnType<typeof createRng>) {
  const parts = [
    painted(cyl(radius * 0.55, radius, height, 7), color, { at: [0, height / 2, 0], jitter: 0.1 }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rngFloat(rng);
    parts.push(
      painted(new ConeGeometry(radius * 0.55, radius * 2.2, 5), color, {
        at: [Math.cos(a) * radius * 0.8, radius * 0.5, Math.sin(a) * radius * 0.8],
        rot: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1],
        seed: 20 + i,
      }),
    );
  }
  return parts;
}

/**
 * A fir built from many slightly irregular tiers. Each tier is a cone plus a
 * drooping lower skirt, alternating two greens, with baked shading (darker
 * inside and underneath, lighter at the tips).
 */
function detailedFirGeometry(
  seed: number,
  tiers: number,
  width: number,
  trunkHeight: number,
): BufferGeometry {
  const rng = createRng(seed);
  const palettes: readonly (readonly [number, number])[] = [
    [0x24583a, 0x2f6a46],
    [0x1f5034, 0x2a6040],
    [0x2a5f3e, 0x357050],
  ];
  const greens = pick(palettes, rngFloat(rng));
  const parts = trunkWithRoots(trunkHeight, 0.17, BARK_DARK, rng);
  const spacing = 0.52;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = width * (1 - t * 0.82) * rngRange(rng, 0.92, 1.08);
    const y = trunkHeight * 0.75 + i * spacing;
    const tilt: [number, number, number] = [
      rngRange(rng, -0.07, 0.07),
      rngFloat(rng) * 3,
      rngRange(rng, -0.07, 0.07),
    ];
    const color = i % 2 === 0 ? greens[0] : greens[1];
    parts.push(
      painted(new ConeGeometry(r, 0.95, 9), color, {
        at: [0, y + 0.35, 0],
        rot: tilt,
        jitter: 0.09,
        seed: i,
      }),
    );
    parts.push(
      painted(new ConeGeometry(r * 1.08, 0.32, 9, 1, true), color, {
        at: [0, y, 0],
        rot: tilt,
        jitter: 0.12,
        seed: 40 + i,
      }),
    );
  }
  parts.push(
    painted(new ConeGeometry(0.16, 0.5, 6), greens[1], {
      at: [0, trunkHeight * 0.75 + tiers * spacing + 0.35, 0],
    }),
  );
  return shadeVertical(mergeParts(parts), { bottom: 0.62, top: 1.12, underside: 0.72 });
}

const detailedFir: TreeSpecies = {
  name: 'Fir',
  weight: 0.65,
  build: (seed) => detailedFirGeometry(seed, 7, 1.1, 1.0),
};

const detailedSpruce: TreeSpecies = {
  name: 'Spruce',
  weight: 0.35,
  build: (seed) => detailedFirGeometry(seed + 99, 6, 1.4, 0.8),
};

const sapling: TreeSpecies = {
  name: 'Young Fir',
  weight: 0.15,
  build: (seed) => detailedFirGeometry(seed + 7, 4, 0.75, 0.5),
};

/** Tall pine with a bare lower trunk and a high, ragged crown. */
const tallPine: TreeSpecies = {
  name: 'Pine',
  weight: 0.2,
  build(seed) {
    const rng = createRng(seed);
    const parts = trunkWithRoots(3.2, 0.16, 0x7a4e30, rng);
    for (let i = 0; i < 2; i++) {
      const a = rngFloat(rng) * Math.PI * 2;
      parts.push(
        painted(cyl(0.02, 0.04, 0.5, 4), 0x5c3b22, {
          at: [Math.cos(a) * 0.2, 1.6 + i * 0.6, Math.sin(a) * 0.2],
          rot: [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2],
        }),
      );
    }
    const crown: [number, number, number, number][] = [
      [0, 3.4, 0, 0.95],
      [0.35, 3.9, 0.15, 0.75],
      [-0.3, 4.2, -0.2, 0.7],
      [0.05, 4.6, 0.05, 0.55],
    ];
    crown.forEach(([x, y, z, r], i) =>
      parts.push(
        painted(new IcosahedronGeometry(r, 0), i % 2 ? 0x2a6040 : 0x24583a, {
          at: [x, y, z],
          scale: [1, 0.6, 1],
          rot: [i, i * 0.8, 0],
          jitter: 0.1,
          seed: i,
        }),
      ),
    );
    return shadeVertical(mergeParts(parts), { bottom: 0.65, top: 1.1, underside: 0.75 });
  },
};

function detailedStump(): BufferGeometry {
  const rng = createRng(5);
  const parts = trunkWithRoots(0.32, 0.22, BARK_DARK, rng);
  parts.push(painted(cyl(0.12, 0.12, 0.02, 7), CUT_WOOD, { at: [0, 0.33, 0], jitter: 0 }));
  parts.push(painted(cyl(0.07, 0.07, 0.025, 7), 0xc9a06a, { at: [0, 0.335, 0], jitter: 0 }));
  return shadeVertical(mergeParts(parts), { bottom: 0.7, top: 1.05 });
}

// ---------------------------------------------------------------- styles

export const TREE_STYLES: readonly TreeStyle[] = [
  {
    id: 'classic-lowpoly',
    name: 'Classic Low-Poly',
    description: 'Layered pines mixed with faceted round trees. The current look.',
    round: 1,
    species: [classicPine, classicBroadleaf],
    buildStump: () => stump(),
  },
  {
    id: 'tall-firs',
    name: 'Tall Firs',
    description: 'Dense, tall evergreen forest in deep blue-greens. Northern feel.',
    round: 1,
    species: [tallFir, spruce],
    buildStump: () => stump(BARK_DARK),
  },
  {
    id: 'toy-lollipop',
    name: 'Toy Lollipop',
    description: 'Smooth, rounded, toy-like trees in bright greens. Very cute and clean.',
    round: 1,
    species: [lollipop, doublePuff, smoothCone],
    buildStump: () => stump(0x8a5a3a),
  },
  {
    id: 'autumn-woods',
    name: 'Autumn Woods',
    description: 'Orange, red and gold broadleaf trees with a few dark pines.',
    round: 1,
    species: [
      autumnLeaf('Maple', [0xd9622b, 0xc74a26], 0.35),
      autumnLeaf('Beech', [0xe0a12f, 0xd88c26], 0.35),
      autumnLeaf('Elm', [0xc9b23a, 0xb8a032], 0.15),
      { ...classicPine, weight: 0.15 },
    ],
    buildStump: () => stump(),
  },
  {
    id: 'birch-grove',
    name: 'Birch Grove',
    description: 'Slender white trunks with airy light-green crowns. Bright and elegant.',
    round: 1,
    species: [birch],
    buildStump: () => stump(0xe6e1d6, 0xe8d3a8),
  },
  {
    id: 'old-oaks',
    name: 'Old Oaks',
    description: 'Thick trunks with wide, lumpy crowns. Old-world medieval forest.',
    round: 1,
    species: [oak, { ...classicBroadleaf, weight: 0.4 }],
    buildStump: () => stump(BARK_DARK),
  },
  {
    id: 'tall-firs-detailed',
    name: 'Tall Firs · Detailed',
    description: 'Your Tall Firs with many irregular drooping tiers, root flares and baked shading.',
    round: 2,
    species: [detailedFir, detailedSpruce],
    buildStump: detailedStump,
  },
  {
    id: 'tall-firs-wild',
    name: 'Tall Firs · Wild Mix',
    description: 'Detailed firs mixed with young saplings and tall bare-trunk pines. More natural.',
    round: 2,
    species: [detailedFir, { ...detailedSpruce, weight: 0.2 }, tallPine, sapling],
    buildStump: detailedStump,
  },
];
