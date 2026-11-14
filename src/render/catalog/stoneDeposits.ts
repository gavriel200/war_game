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
  build(seed: number): BufferGeometry;
}

const spin = (rng: Rng): [number, number, number] => [
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
  rngFloat(rng) * 3,
];

function boulder(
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

function chips(rng: Rng, count: number, spread: number, color: number): BufferGeometry[] {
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

export const STONE_DEPOSIT_STYLES: readonly StoneDepositStyle[] = [
  {
    id: 'quarry-boulders',
    name: 'Quarry Boulders',
    description: 'A heap of big pale-gray angular boulders with chips around. Clear and readable.',
    round: 1,
    build(seed) {
      const rng = createRng(seed);
      return finish([
        boulder(rng, 0.75, 0xb8b4ab, [0, 0.55, 0], 1),
        boulder(rng, 0.55, 0xa9a59c, [0.75, 0.38, 0.35], 2),
        boulder(rng, 0.5, 0xc2beb5, [-0.7, 0.34, 0.25], 3),
        boulder(rng, 0.42, 0xb0aca3, [0.1, 0.3, -0.75], 4),
        ...chips(rng, 7, 1.3, 0xbdb9b0),
      ]);
    },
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
];
