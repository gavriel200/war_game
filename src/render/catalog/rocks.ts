/** Rock styles. Each builds one painted cluster geometry standing on y = 0. */
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  SphereGeometry,
} from 'three';
import { createRng, rngFloat, rngInt, rngRange, type Rng } from '../../sim/core/rng';
import { displace, mergeParts, painted, shadeVertical } from '../models/geometryKit';
import type { VariantMeta } from './types';

export interface RockStyle extends VariantMeta {
  /** How many clusters to scatter across the map. */
  readonly count: number;
  build(seed: number): BufferGeometry;
}

const spin = (rng: Rng): [number, number, number] => [
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
];

/**
 * One stone for the low-poly boulders: a once-subdivided solid (80 or 144
 * faces instead of 20 or 36) with its corners pushed in and out, so it keeps
 * crisp facets without turning into a ball.
 */
function chunk(rng: Rng, r: number, seed: number): BufferGeometry {
  const shape = rngFloat(rng) < 0.6 ? new DodecahedronGeometry(r, 1) : new IcosahedronGeometry(r, 1);
  return displace(shape, r * 0.14, seed);
}

// ---------------------------------------------------------------- round 2 helpers

/** A lumpy faceted boulder: subdivided, displaced, shaded dark at the base. */
function boulder(rng: Rng, radius: number, color: number, seed: number, squash = 0.72): BufferGeometry {
  const geo = painted(new DodecahedronGeometry(radius, 1), color, {
    at: [0, radius * squash * 0.55, 0],
    scale: [rngRange(rng, 1.1, 1.35), squash, rngRange(rng, 0.9, 1.1)],
    rot: [0, rngFloat(rng) * 3, 0],
    jitter: 0.13,
    seed,
  });
  return displace(geo, radius * 0.16, seed);
}

/** Flat pale lichen spots sitting on top of a rock. */
function lichen(rng: Rng, radius: number, topY: number, count: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) =>
    painted(
      new CylinderGeometry(rngRange(rng, 0.04, 0.08), rngRange(rng, 0.05, 0.09), 0.012, 6),
      i % 2 ? 0xc2c27a : 0xa8b866,
      {
        at: [rngRange(rng, -radius, radius) * 0.45, topY, rngRange(rng, -radius, radius) * 0.45],
        jitter: 0.05,
        seed: 70 + i,
      },
    ),
  );
}

function pebbles(rng: Rng, spread: number, count: number, color: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rngFloat(rng) * Math.PI * 2;
    const d = spread * rngRange(rng, 0.85, 1.3);
    return painted(new IcosahedronGeometry(rngRange(rng, 0.05, 0.11), 0), color, {
      at: [Math.cos(a) * d, 0.03, Math.sin(a) * d],
      scale: [1.2, 0.6, 1],
      rot: spin(rng),
      jitter: 0.1,
      seed: 90 + i,
    });
  });
}

export const ROCK_STYLES: readonly RockStyle[] = [
  {
    id: 'lowpoly-boulders',
    name: 'Low-Poly Boulders',
    description: 'Chunky faceted gray boulders, one or two together. The current look.',
    round: 1,
    count: 40,
    // User feedback: "more variety, angles and sizes". Same chunky faceted
    // look, but each cluster now picks a layout (lone boulder, pair, pile,
    // flat slab, leaning standing stone, rubble) with wide size ranges,
    // tilted pieces and slightly varied grays. Later: "a bit more polygons",
    // so each stone is a once-subdivided solid, displaced into lumpy facets.
    build(seed) {
      const rng = createRng(seed);
      const grays = [0x8e8b82, 0x7f7c74, 0x98948a, 0x86837b, 0x77746d];
      const gray = (): number => grays[rngInt(rng, 0, grays.length - 1)] ?? 0x8e8b82;
      const parts: BufferGeometry[] = [];
      let n = 0;
      const rock = (r: number, x: number, z: number, scale: [number, number, number], sink = 0.35): void => {
        parts.push(
          painted(chunk(rng, r, seed * 31 + n), gray(), {
            at: [x, r * scale[1] * (1 - sink), z],
            scale,
            // Squashed stones lie flat with a slight tilt; a free tumble stood
            // some on edge, thin and odd-looking (user feedback).
            rot: [rngRange(rng, -0.3, 0.3), rngFloat(rng) * Math.PI * 2, rngRange(rng, -0.3, 0.3)],
            jitter: 0.12,
            seed: n++,
          }),
        );
      };
      const lumpy = (): [number, number, number] => [
        rngRange(rng, 1, 1.35),
        rngRange(rng, 0.55, 0.85),
        rngRange(rng, 0.85, 1.1),
      ];
      const layout = rngInt(rng, 0, 5);
      if (layout === 0) {
        // One big lone boulder.
        rock(rngRange(rng, 0.7, 0.95), 0, 0, lumpy(), 0.3);
      } else if (layout === 1) {
        // A pair: big and small.
        rock(rngRange(rng, 0.45, 0.65), 0, 0, lumpy());
        rock(rngRange(rng, 0.22, 0.34), rngRange(rng, 0.5, 0.7), rngRange(rng, -0.3, 0.3), lumpy());
      } else if (layout === 2) {
        // A pile of three to four, one resting higher on the others.
        const count = rngInt(rng, 3, 4);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + rngFloat(rng);
          rock(rngRange(rng, 0.25, 0.45), Math.cos(a) * 0.45, Math.sin(a) * 0.45, lumpy());
        }
        rock(rngRange(rng, 0.22, 0.32), 0, 0, lumpy(), -0.6);
      } else if (layout === 3) {
        // A flat slab breaking the ground, with a chip beside it.
        rock(rngRange(rng, 0.6, 0.85), 0, 0, [rngRange(rng, 1.3, 1.6), 0.32, rngRange(rng, 0.9, 1.2)], 0.2);
        rock(rngRange(rng, 0.14, 0.22), rngRange(rng, 0.7, 0.9), 0.2, lumpy());
      } else if (layout === 4) {
        // An upright stone: stout rather than a thin blade ("some are really
        // thin and standing weird"), only slightly leaning.
        const r = rngRange(rng, 0.38, 0.5);
        const tall = rngRange(rng, 1.25, 1.5);
        parts.push(
          painted(chunk(rng, r, seed * 31 + n), gray(), {
            at: [0, r * tall * 0.8, 0],
            scale: [1, tall, 0.85],
            rot: [rngRange(rng, -0.12, 0.12), rngFloat(rng) * 3, rngRange(rng, -0.12, 0.12)],
            jitter: 0.12,
            seed: n++,
          }),
        );
        rock(rngRange(rng, 0.16, 0.24), 0.45, 0.15, lumpy());
      } else {
        // Scattered rubble: several small stones.
        const count = rngInt(rng, 4, 6);
        for (let i = 0; i < count; i++) {
          rock(rngRange(rng, 0.1, 0.24), rngRange(rng, -0.7, 0.7), rngRange(rng, -0.7, 0.7), lumpy(), 0.25);
        }
      }
      return mergeParts(parts);
    },
  },
  {
    id: 'river-stones',
    name: 'River Stones',
    description: 'Smooth, rounded stones in warm grays, gathered in little groups.',
    round: 1,
    count: 55,
    build(seed) {
      const rng = createRng(seed);
      const parts: BufferGeometry[] = [];
      const n = rngInt(rng, 3, 6);
      for (let i = 0; i < n; i++) {
        const r = rngRange(rng, 0.12, 0.32);
        const gray = [0xa39d93, 0x8f8a82, 0xb2aca1][i % 3] ?? 0xa39d93;
        parts.push(
          painted(new SphereGeometry(r, 9, 6), gray, {
            at: [rngRange(rng, -0.5, 0.5), r * 0.35, rngRange(rng, -0.5, 0.5)],
            scale: [1.3, 0.6, 1],
            rot: [0, rngFloat(rng) * 3, 0],
            jitter: 0.04,
            seed: i,
          }),
        );
      }
      return mergeParts(parts);
    },
  },
  {
    id: 'mossy-rocks',
    name: 'Mossy Rocks',
    description: 'Gray rocks with soft green moss on top. Ties the rocks into the meadow.',
    round: 1,
    count: 40,
    build(seed) {
      const rng = createRng(seed);
      const s = rngRange(rng, 0.8, 1.2);
      return mergeParts([
        painted(new IcosahedronGeometry(0.55 * s, 0), 0x86847c, {
          at: [0, 0.22 * s, 0],
          scale: [1.2, 0.75, 1],
          rot: [0, rngFloat(rng) * 3, 0],
          jitter: 0.08,
        }),
        painted(new IcosahedronGeometry(0.42 * s, 0), 0x5f9440, {
          at: [0.04, 0.42 * s, 0],
          scale: [1.25, 0.35, 1.05],
          rot: [0, rngFloat(rng) * 3, 0],
          jitter: 0.1,
          seed: 3,
        }),
        painted(new IcosahedronGeometry(0.25, 0), 0x7a786f, {
          at: [0.55, 0.08, 0.25],
          scale: [1, 0.6, 1],
          jitter: 0.08,
          seed: 4,
        }),
      ]);
    },
  },
  {
    id: 'standing-stones',
    name: 'Standing Stones',
    description: 'Upright stone slabs with rubble, like ancient markers. Fewer but striking.',
    round: 1,
    count: 14,
    build(seed) {
      const rng = createRng(seed);
      const parts: BufferGeometry[] = [];
      const n = rngInt(rng, 1, 4);
      for (let i = 0; i < n; i++) {
        const h = rngRange(rng, 0.9, 1.8);
        parts.push(
          painted(new BoxGeometry(0.45, h, 0.22), 0x8f8c84, {
            at: [i * 0.7 - (n - 1) * 0.35, h / 2 - 0.05, rngRange(rng, -0.2, 0.2)],
            rot: [rngRange(rng, -0.12, 0.12), rngRange(rng, -0.5, 0.5), rngRange(rng, -0.12, 0.12)],
            jitter: 0.06,
            seed: i,
          }),
        );
      }
      parts.push(
        painted(new DodecahedronGeometry(0.18, 0), 0x7d7a72, {
          at: [0.5, 0.05, 0.4],
          rot: spin(rng),
          seed: 9,
        }),
      );
      return mergeParts(parts);
    },
  },
  {
    id: 'sandstone',
    name: 'Sandstone Ledges',
    description: 'Warm ochre stone in flat stacked layers. Adds warmth to the landscape.',
    round: 1,
    count: 30,
    build(seed) {
      const rng = createRng(seed);
      const parts: BufferGeometry[] = [];
      const layers = rngInt(rng, 2, 4);
      for (let i = 0; i < layers; i++) {
        const w = 1.2 - i * 0.3;
        parts.push(
          painted(new BoxGeometry(w, 0.22, w * 0.8), i % 2 ? 0xc49a62 : 0xb5895a, {
            at: [rngRange(rng, -0.1, 0.1), 0.1 + i * 0.21, rngRange(rng, -0.1, 0.1)],
            rot: [0, rngFloat(rng) * 1.5, 0],
            jitter: 0.05,
            seed: i,
          }),
        );
      }
      return mergeParts(parts);
    },
  },
  {
    id: 'pebble-scatter',
    name: 'Pebble Scatter',
    description: 'One mid-size rock surrounded by small pebbles. Subtle, natural detail.',
    round: 1,
    count: 70,
    build(seed) {
      const rng = createRng(seed);
      const parts = [
        painted(new DodecahedronGeometry(0.28, 0), 0x8a877f, {
          at: [0, 0.12, 0],
          scale: [1.2, 0.8, 1],
          rot: spin(rng),
          jitter: 0.08,
        }),
      ];
      for (let i = 0; i < 7; i++) {
        parts.push(
          painted(new IcosahedronGeometry(rngRange(rng, 0.05, 0.1), 0), 0x9b978e, {
            at: [rngRange(rng, -0.7, 0.7), 0.03, rngRange(rng, -0.7, 0.7)],
            scale: [1, 0.6, 1],
            seed: i + 1,
          }),
        );
      }
      return mergeParts(parts);
    },
  },

  // ---------------------------------------------------------------- round 2
  {
    id: 'boulders-detailed',
    name: 'Boulders · Detailed',
    description: 'Your boulders with lumpier, many-faceted shapes, lichen spots and pebbles at the base.',
    round: 2,
    count: 40,
    build(seed) {
      const rng = createRng(seed);
      const r = rngRange(rng, 0.5, 0.65);
      const parts = [boulder(rng, r, 0x8e8b82, seed)];
      if (rngFloat(rng) < 0.6) {
        const side = boulder(rng, r * 0.5, 0x84817a, seed + 1);
        side.translate(r * 1.05, 0, r * 0.3);
        parts.push(side);
      }
      parts.push(...lichen(rng, r, r * 0.72 * 1.05, 3), ...pebbles(rng, r * 1.25, 6, 0x938f87));
      return shadeVertical(mergeParts(parts), { bottom: 0.62, top: 1.12, underside: 0.7 });
    },
  },
  {
    id: 'boulders-weathered',
    name: 'Boulders · Weathered',
    description: 'Stacked, sun-bleached boulders with darker layered bands, moss in the cracks.',
    round: 2,
    count: 34,
    build(seed) {
      const rng = createRng(seed);
      const r = rngRange(rng, 0.55, 0.7);
      const base = boulder(rng, r, 0x7f7b73, seed, 0.6);
      const top = boulder(rng, r * 0.6, 0xa29e94, seed + 2, 0.75);
      top.translate(rngRange(rng, -0.1, 0.1), r * 0.62, rngRange(rng, -0.1, 0.1));
      const band = painted(new CylinderGeometry(r * 1.12, r * 1.2, 0.07, 9), 0x6c6860, {
        at: [0, r * 0.32, 0],
        scale: [1.15, 1, 0.95],
        jitter: 0.12,
        seed: 5,
      });
      const moss = painted(new IcosahedronGeometry(r * 0.35, 0), 0x5d8f3e, {
        at: [r * 0.3, r * 0.62, r * 0.2],
        scale: [1.4, 0.3, 1],
        jitter: 0.12,
        seed: 6,
      });
      const parts = [
        base,
        top,
        band,
        moss,
        ...lichen(rng, r * 0.6, r * 1.05, 2),
        ...pebbles(rng, r * 1.3, 4, 0x8a867e),
      ];
      return shadeVertical(mergeParts(parts), { bottom: 0.6, top: 1.15, underside: 0.72 });
    },
  },
];
