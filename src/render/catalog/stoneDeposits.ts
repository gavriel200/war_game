/**
 * Stone deposit options: the resource nodes workers will quarry. They must
 * read as "a resource" at a glance, so they are bigger, lighter and more
 * structured than decorative rocks. Each builds one painted geometry
 * (~2.2 m across, sim radius 1.1) standing on y = 0.
 */
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
} from 'three';
import { createRng, rngFloat, rngInt, rngRange, type Rng } from '../../sim/core/rng';
import { displace, mergeParts, painted, shadeVertical } from '../models/geometryKit';
import type { VariantMeta } from './types';

export interface StoneDepositStyle extends VariantMeta {
  /** Deposit out in open ground. */
  build(seed: number): BufferGeometry;
  /**
   * Optional form for deposits at the foot of a mountain: faces +z
   * (downhill) and rises into the slope behind it (-z) so it blends in.
   */
  buildFoot?(seed: number): BufferGeometry;
  /**
   * How steeply (m per m) the foot form climbs behind z = -0.8, as built. The
   * game bends the model onto the real slope, so this built-in rise is taken
   * out first.
   */
  footRise?: number;
}

export const spin = (rng: Rng): [number, number, number] => [
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
];

export function boulder(
  rng: Rng,
  r: number,
  color: number,
  at: [number, number, number],
  seed: number,
): BufferGeometry {
  return displace(
    painted(new DodecahedronGeometry(r, 0), color, {
      at,
      scale: [rngRange(rng, 1, 1.3), rngRange(rng, 0.75, 1), rngRange(rng, 0.9, 1.15)],
      rot: spin(rng),
      jitter: 0.1,
      seed,
    }),
    r * 0.12,
    seed,
  );
}

export function chips(rng: Rng, count: number, spread: number, color: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) =>
    painted(new IcosahedronGeometry(rngRange(rng, 0.07, 0.14), 0), color, {
      at: [rngRange(rng, -spread, spread), 0.04, rngRange(rng, -spread, spread)],
      scale: [1.2, 0.6, 1],
      rot: spin(rng),
      seed: 50 + i,
    }),
  );
}

const RUBBLE = [0xa29e94, 0x96928a, 0xb0aca3];

const finish = (parts: BufferGeometry[]): BufferGeometry =>
  shadeVertical(mergeParts(parts), { bottom: 0.68, top: 1.12, underside: 0.75 });

/** The approved Quarry Boulders heap, as parts (shared by its round 2 forms). */
function quarryParts(rng: Rng): BufferGeometry[] {
  return [
    boulder(rng, 0.75, 0xb8b4ab, [0, 0.55, 0], 1),
    boulder(rng, 0.55, 0xa9a59c, [0.75, 0.38, 0.35], 2),
    boulder(rng, 0.5, 0xc2beb5, [-0.7, 0.34, 0.25], 3),
    boulder(rng, 0.42, 0xb0aca3, [0.1, 0.3, -0.75], 4),
    ...chips(rng, 7, 1.3, 0xbdb9b0),
  ];
}

const quarryBoulders = (seed: number): BufferGeometry => finish(quarryParts(createRng(seed)));

/** Mountain rock tones for the parts that merge into the slope. */
const MOUNTAIN_ROCK = [0x9c9c98, 0x8c8c88, 0xa8a8a4];

/** Rock rising behind a foot deposit (into -z), like the mountain's toe. */
function slopeRocks(rng: Rng, count: number, depth: number, height: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const r = rngRange(rng, 0.45, 0.8);
    return boulder(
      rng,
      r,
      MOUNTAIN_ROCK[i % MOUNTAIN_ROCK.length] ?? 0x9c9c98,
      [rngRange(rng, -1.3, 1.3), height * t * 0.9 + r * 0.3, -0.6 - depth * t],
      30 + i,
    );
  });
}

export const STONE_DEPOSIT_STYLES: readonly StoneDepositStyle[] = [
  {
    id: 'quarry-boulders',
    name: 'Quarry Boulders',
    description: 'A heap of big pale-gray angular boulders with chips around. Clear and readable.',
    round: 1,
    build: quarryBoulders,
  },
  {
    id: 'slate-outcrop',
    name: 'Slate Outcrop',
    description: 'Tilted stacks of blue-gray slate slabs breaking out of the ground.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      const parts: BufferGeometry[] = [];
      for (let stack = 0; stack < 3; stack++) {
        const sx = (stack - 1) * 0.65 + rngRange(rng, -0.1, 0.1);
        const layers = rngInt(rng, 3, 6);
        for (let i = 0; i < layers; i++) {
          parts.push(
            painted(
              new BoxGeometry(rngRange(rng, 0.7, 1.0), 0.16, rngRange(rng, 0.9, 1.4)),
              i % 2 ? 0x7d8794 : 0x6c7581,
              {
                at: [sx, 0.1 + i * 0.15, rngRange(rng, -0.1, 0.1)],
                rot: [rngRange(rng, -0.08, 0.08), rngRange(rng, -0.3, 0.3), 0.35 + rngRange(rng, -0.1, 0.1)],
                jitter: 0.08,
                seed: stack * 10 + i,
              },
            ),
          );
        }
      }
      return finish([...parts, ...chips(rng, 6, 1.2, 0x7d8794)]);
    },
  },
  {
    id: 'granite-quartz',
    name: 'Granite & Quartz',
    description: 'Warm pinkish granite with white quartz crystals poking out. Looks valuable.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      const parts = [
        boulder(rng, 0.72, 0xb59e94, [0, 0.52, 0], 1),
        boulder(rng, 0.5, 0xa88f86, [0.72, 0.35, -0.3], 2),
        boulder(rng, 0.46, 0xbfa89c, [-0.62, 0.32, 0.4], 3),
      ];
      for (let i = 0; i < 6; i++) {
        parts.push(
          painted(new OctahedronGeometry(rngRange(rng, 0.09, 0.15), 0), i % 3 ? 0xf1f0ea : 0xdcd8f0, {
            at: [rngRange(rng, -0.6, 0.6), rngRange(rng, 0.5, 1.0), rngRange(rng, -0.5, 0.5)],
            scale: [0.6, 1.8, 0.6],
            rot: [rngRange(rng, -0.5, 0.5), rngFloat(rng) * 3, rngRange(rng, -0.5, 0.5)],
            jitter: 0.04,
            seed: 30 + i,
          }),
        );
      }
      return finish([...parts, ...chips(rng, 6, 1.2, 0xb59e94)]);
    },
  },
  {
    id: 'rubble-mound',
    name: 'Rubble Mound',
    description: 'A rounded mound piled with many loose stones of all sizes.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      const parts = [
        painted(new IcosahedronGeometry(0.95, 1), 0x8e8a80, {
          at: [0, 0.15, 0],
          scale: [1.15, 0.5, 1.05],
          jitter: 0.08,
        }),
      ];
      for (let i = 0; i < 22; i++) {
        const x = rngRange(rng, -0.95, 0.95);
        const z = rngRange(rng, -0.9, 0.9);
        const y = 0.12 + 0.45 * Math.max(0, 1 - (x * x + z * z) / 1.0);
        parts.push(
          painted(
            new DodecahedronGeometry(rngRange(rng, 0.12, 0.28), 0),
            RUBBLE[i % RUBBLE.length] ?? 0xa29e94,
            {
              at: [x, y, z],
              rot: spin(rng),
              jitter: 0.1,
              seed: i,
            },
          ),
        );
      }
      return finish(parts);
    },
  },
  {
    id: 'cliff-face',
    name: 'Cliff Face',
    description: 'A jagged little rock face standing tall, with scree spilling at its foot.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      const parts: BufferGeometry[] = [];
      for (let i = 0; i < 5; i++) {
        const h = rngRange(rng, 1.0, 1.7);
        parts.push(
          displace(
            painted(
              new BoxGeometry(rngRange(rng, 0.4, 0.6), h, rngRange(rng, 0.5, 0.8)),
              i % 2 ? 0x9a968c : 0x8a867d,
              {
                at: [(i - 2) * 0.38, h / 2, rngRange(rng, -0.25, 0.1)],
                rot: [rngRange(rng, -0.1, 0.1), rngRange(rng, -0.4, 0.4), rngRange(rng, -0.12, 0.12)],
                jitter: 0.1,
                seed: i,
              },
            ),
            0.06,
            i + 7,
          ),
        );
      }
      return finish([...parts, ...chips(rng, 12, 1.1, 0x9a968c).map((g) => g.translate(0, 0, 0.45))]);
    },
  },
  {
    id: 'cut-blocks',
    name: 'Cut Stone Blocks',
    description: 'A natural rock already being quarried: squared blocks cut and stacked beside it.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      const parts = [boulder(rng, 0.7, 0xb3ada2, [-0.25, 0.5, -0.15], 1)];
      const blocks: [number, number, number][] = [
        [0.65, 0.18, 0.35],
        [0.65, 0.18, -0.25],
        [0.65, 0.53, 0.05],
        [-0.2, 0.18, 0.75],
      ];
      blocks.forEach(([x, y, z], i) =>
        parts.push(
          painted(new BoxGeometry(0.52, 0.34, 0.52), i % 2 ? 0xc9c3b6 : 0xbdb7aa, {
            at: [x, y, z],
            rot: [0, rngRange(rng, -0.2, 0.2), 0],
            jitter: 0.05,
            seed: 20 + i,
          }),
        ),
      );
      parts.push(
        painted(new CylinderGeometry(0.03, 0.03, 0.7, 5), 0x6b4a2f, {
          at: [0.15, 0.55, 0.55],
          rot: [0.5, 0, 0.9],
        }),
        ...chips(rng, 8, 1.2, 0xc9c3b6),
      );
      return finish(parts);
    },
  },

  // ---------------------------------------------------------------- round 2
  // The approved Quarry Boulders in open ground, plus a form for deposits at
  // the foot of a mountain that merges into the slope behind it.
  {
    id: 'quarry-scree-foot',
    name: 'Quarry Boulders · Scree Foot',
    description: 'At mountains: boulders at the bottom of a fan of loose scree spilling down the slope.',
    round: 2,
    build: quarryBoulders,
    footRise: 0.65,
    buildFoot(seed) {
      const rng = createRng(seed);
      const parts = quarryParts(rng);
      // Scree: many small stones spread over a wedge that climbs the slope.
      for (let i = 0; i < 34; i++) {
        const back = rngFloat(rng);
        const width = 0.6 + back * 1.4;
        parts.push(
          painted(
            new DodecahedronGeometry(rngRange(rng, 0.1, 0.24), 0),
            RUBBLE[i % RUBBLE.length] ?? 0xa29e94,
            {
              at: [rngRange(rng, -width, width), 0.08 + back * 1.6, -0.9 - back * 2.6],
              rot: spin(rng),
              jitter: 0.1,
              seed: 60 + i,
            },
          ),
        );
      }
      parts.push(
        painted(new IcosahedronGeometry(1.4, 1), 0x8f8b83, {
          at: [0, 0.35, -2.2],
          scale: [1.3, 0.75, 1.5],
          rot: [0.35, 0, 0],
          jitter: 0.08,
        }),
        ...slopeRocks(rng, 3, 2.6, 2.2),
      );
      return finish(parts);
    },
  },
  {
    id: 'quarry-rock-shelf',
    name: 'Quarry Boulders · Rock Shelf',
    description:
      'At mountains: boulders on a ledge in front of a jagged rock face, the mountain breaking out.',
    round: 2,
    build: quarryBoulders,
    buildFoot(seed) {
      const rng = createRng(seed);
      const parts = quarryParts(rng);
      parts.push(
        painted(new BoxGeometry(3.2, 0.35, 2.2), 0x96968f, {
          at: [0, 0.12, -0.6],
          rot: [0.04, 0, 0],
          jitter: 0.08,
        }),
      );
      for (let i = 0; i < 6; i++) {
        const h = rngRange(rng, 1.4, 2.6);
        parts.push(
          displace(
            painted(
              new BoxGeometry(rngRange(rng, 0.5, 0.8), h, rngRange(rng, 0.6, 1.0)),
              MOUNTAIN_ROCK[i % MOUNTAIN_ROCK.length] ?? 0x9c9c98,
              {
                at: [(i - 2.5) * 0.55, h / 2, -1.5 - rngRange(rng, 0, 0.5)],
                rot: [rngRange(rng, -0.2, -0.05), rngRange(rng, -0.4, 0.4), rngRange(rng, -0.12, 0.12)],
                jitter: 0.1,
                seed: 80 + i,
              },
            ),
            0.07,
            80 + i,
          ),
        );
      }
      return finish([...parts, ...slopeRocks(rng, 2, 2, 2.6)]);
    },
  },
  {
    id: 'quarry-half-buried',
    name: 'Quarry Boulders · Half-Buried',
    description: 'At mountains: big boulders half sunk into a mound of mountain rock, with fresh pale cuts.',
    round: 2,
    build: quarryBoulders,
    buildFoot(seed) {
      const rng = createRng(seed);
      const parts = [
        painted(new IcosahedronGeometry(1.8, 1), 0x969690, {
          at: [0, 0.1, -1.6],
          scale: [1.25, 0.8, 1.35],
          jitter: 0.08,
        }),
        boulder(rng, 0.85, 0xb8b4ab, [-0.35, 0.4, -0.2], 1),
        boulder(rng, 0.7, 0xc2beb5, [0.65, 0.3, 0.1], 2),
        boulder(rng, 0.55, 0xa9a59c, [0.1, 1.0, -1.1], 3),
      ];
      // Fresh quarry cuts: flat, pale faces on the mound.
      for (let i = 0; i < 3; i++) {
        parts.push(
          painted(new BoxGeometry(0.7, 0.55, 0.06), 0xd6d1c6, {
            at: [(i - 1) * 0.8, 0.75 + (i % 2) * 0.3, -0.45 - (i % 2) * 0.3],
            rot: [-0.5, rngRange(rng, -0.3, 0.3), 0],
            jitter: 0.03,
            seed: 90 + i,
          }),
        );
      }
      return finish([...parts, ...chips(rng, 9, 1.4, 0xd0cbbf)]);
    },
  },
];
