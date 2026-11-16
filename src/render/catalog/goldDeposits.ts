/**
 * Gold deposit options: rock with gold in it, mined by miners. They must
 * read as "gold" from the game camera, so the gold parts are bright, warm
 * and slightly shiny (their own material, see GOLD_MATERIAL), and clearly
 * different from the plain stone deposits. Each fits the sim footprint
 * (radius ~0.85 m of solid rock, ~2 m across) and stands on y = 0.
 */
import {
  BoxGeometry,
  type BufferGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  MeshStandardMaterial,
  OctahedronGeometry,
} from 'three';
import { createRng, rngFloat, rngInt, rngRange, type Rng } from '../../sim/core/rng';
import { displace, mergeParts, painted, shadeVertical } from '../models/geometryKit';
import { boulder, chips, spin } from './stoneDeposits';
import type { VariantMeta } from './types';

/** The two meshes of a gold deposit: plain painted rock, and the shiny gold in it. */
export interface GoldDepositGeometry {
  rock: BufferGeometry;
  gold: BufferGeometry;
}

export interface GoldDepositStyle extends VariantMeta {
  build(seed: number): GoldDepositGeometry;
}

/** Shared material for the gold parts: vertex colors with a warm sheen. Never mutate. */
export const GOLD_MATERIAL = new MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.32,
  metalness: 0.45,
  emissive: 0x4a3200,
  emissiveIntensity: 0.55,
});

const GOLDS = [0xf2c23a, 0xe8b02a, 0xffd65a, 0xd99e1e];
const goldColor = (rng: Rng): number => GOLDS[rngInt(rng, 0, GOLDS.length)] ?? 0xf2c23a;

const finishRock = (parts: BufferGeometry[]): BufferGeometry =>
  shadeVertical(mergeParts(parts), { bottom: 0.65, top: 1.1, underside: 0.72 });
const finishGold = (parts: BufferGeometry[]): BufferGeometry =>
  shadeVertical(mergeParts(parts), { bottom: 0.85, top: 1.15, underside: 0.8 });

/** A point on a (roughly spherical) rock's upper surface, a little sunk in. */
function onSurface(
  rng: Rng,
  center: [number, number, number],
  r: number,
  sink = 0.85,
): [number, number, number] {
  const a = rngFloat(rng) * Math.PI * 2;
  const up = rngRange(rng, 0.15, 0.95);
  const side = Math.sqrt(1 - up * up);
  return [
    center[0] + Math.cos(a) * side * r * sink,
    center[1] + up * r * sink * 0.85,
    center[2] + Math.sin(a) * side * r * sink,
  ];
}

function nugget(rng: Rng, at: [number, number, number], size: number, seed: number): BufferGeometry {
  return painted(new DodecahedronGeometry(size, 0), goldColor(rng), {
    at,
    scale: [rngRange(rng, 1, 1.4), rngRange(rng, 0.6, 0.9), rngRange(rng, 0.9, 1.2)],
    rot: spin(rng),
    jitter: 0.12,
    seed,
  });
}

/** Gold nuggets embedded on a boulder's upper half. */
function studs(
  rng: Rng,
  center: [number, number, number],
  r: number,
  count: number,
  size: [number, number],
): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) =>
    nugget(rng, onSurface(rng, center, r), rngRange(rng, size[0], size[1]), 100 + i),
  );
}

/** Loose gold bits on the ground around the deposit. */
function groundBits(rng: Rng, count: number, spread: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) =>
    nugget(
      rng,
      [rngRange(rng, -spread, spread), 0.04, rngRange(rng, -spread, spread)],
      rngRange(rng, 0.05, 0.09),
      200 + i,
    ),
  );
}

// ---------------------------------------------------------------- options

function veinedBoulders(seed: number): GoldDepositGeometry {
  const rng = createRng(seed);
  const rocks: [number, [number, number, number], number][] = [
    [0.62, [0, 0.48, 0], 0x8f877c],
    [0.45, [0.62, 0.32, 0.3], 0x857d72],
    [0.4, [-0.58, 0.3, 0.22], 0x9a9286],
    [0.34, [0.1, 0.25, -0.62], 0x8a8277],
  ];
  const rock = rocks.map(([r, at, color], i) => boulder(rng, r, color, at, 1 + i));
  const gold = rocks.flatMap(([r, at]) => studs(rng, at, r, Math.round(r * 9), [0.06, 0.11]));
  return {
    rock: finishRock([...rock, ...chips(rng, 6, 1.1, 0x9a9286)]),
    gold: finishGold([...gold, ...groundBits(rng, 5, 1.1)]),
  };
}

function quartzLode(seed: number): GoldDepositGeometry {
  const rng = createRng(seed);
  const rock: BufferGeometry[] = [
    boulder(rng, 0.6, 0x7f7a73, [0, 0.42, 0], 1),
    boulder(rng, 0.42, 0x76716a, [0.55, 0.3, -0.35], 2),
  ];
  // White quartz chunks breaking out of the dark rock, each flecked with gold.
  const gold: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const at = onSurface(rng, [0, 0.42, 0], 0.6, 0.95);
    const size = rngRange(rng, 0.16, 0.26);
    rock.push(
      painted(new OctahedronGeometry(size, 0), i % 2 ? 0xf1eee6 : 0xe4e0d6, {
        at,
        scale: [1, rngRange(rng, 1.2, 1.7), 1],
        rot: spin(rng),
        jitter: 0.06,
        seed: 20 + i,
      }),
    );
    for (let k = 0; k < 3; k++) {
      gold.push(
        nugget(
          rng,
          [
            at[0] + rngRange(rng, -size, size) * 0.7,
            at[1] + rngRange(rng, -size, size) * 0.8,
            at[2] + rngRange(rng, -size, size) * 0.7,
          ],
          rngRange(rng, 0.035, 0.06),
          40 + i * 3 + k,
        ),
      );
    }
  }
  rock.push(...chips(rng, 6, 1.0, 0xe9e5dc));
  return { rock: finishRock(rock), gold: finishGold([...gold, ...groundBits(rng, 4, 1.0)]) };
}

function nuggetScree(seed: number): GoldDepositGeometry {
  const rng = createRng(seed);
  // A low mound of rubble with many bright nuggets lying on top.
  const rock: BufferGeometry[] = [
    displace(
      painted(new IcosahedronGeometry(0.85, 1), 0x8e8576, {
        at: [0, 0.05, 0],
        scale: [1.15, 0.42, 1],
        jitter: 0.08,
      }),
      0.08,
      3,
    ),
  ];
  for (let i = 0; i < 16; i++) {
    const a = rngFloat(rng) * Math.PI * 2;
    const d = rngRange(rng, 0.2, 1.0);
    rock.push(
      painted(new DodecahedronGeometry(rngRange(rng, 0.12, 0.24), 0), i % 3 ? 0x978e80 : 0x83796b, {
        at: [Math.cos(a) * d, 0.2 + (1 - d) * 0.22, Math.sin(a) * d],
        rot: spin(rng),
        jitter: 0.1,
        seed: 10 + i,
      }),
    );
  }
  const gold: BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = rngFloat(rng) * Math.PI * 2;
    const d = rngRange(rng, 0, 0.9);
    gold.push(
      nugget(
        rng,
        [Math.cos(a) * d, 0.32 + (1 - d) * 0.12, Math.sin(a) * d],
        rngRange(rng, 0.07, 0.13),
        60 + i,
      ),
    );
  }
  return { rock: finishRock(rock), gold: finishGold([...gold, ...groundBits(rng, 6, 1.2)]) };
}

function crystalOutcrop(seed: number): GoldDepositGeometry {
  const rng = createRng(seed);
  const rock = [
    boulder(rng, 0.65, 0x5f5a55, [0, 0.45, 0], 1),
    boulder(rng, 0.42, 0x6a645e, [-0.5, 0.3, 0.42], 2),
    boulder(rng, 0.38, 0x57524d, [0.55, 0.26, 0.3], 3),
    ...chips(rng, 5, 1.0, 0x6a645e),
  ];
  // Clusters of gold crystals pushing out of the dark rock.
  const gold: BufferGeometry[] = [];
  for (let c = 0; c < 4; c++) {
    const base = onSurface(rng, [0, 0.45, 0], 0.65, 0.8);
    for (let k = 0; k < 4; k++) {
      const h = rngRange(rng, 0.2, 0.42);
      gold.push(
        painted(new OctahedronGeometry(0.08, 0), goldColor(rng), {
          at: [
            base[0] + rngRange(rng, -0.12, 0.12),
            base[1] + h * 0.35,
            base[2] + rngRange(rng, -0.12, 0.12),
          ],
          scale: [1, h / 0.08 / 2, 1],
          rot: [rngRange(rng, -0.5, 0.5), rngFloat(rng) * 3, rngRange(rng, -0.5, 0.5)],
          jitter: 0.1,
          seed: 30 + c * 4 + k,
        }),
      );
    }
  }
  return { rock: finishRock(rock), gold: finishGold([...gold, ...groundBits(rng, 4, 1.0)]) };
}

function bandedSeam(seed: number): GoldDepositGeometry {
  const rng = createRng(seed);
  // Stacked rock slabs with thin gold seams showing between the layers.
  const rock: BufferGeometry[] = [];
  const gold: BufferGeometry[] = [];
  let y = 0;
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const w = 1.5 - i * 0.22 + rngRange(rng, -0.08, 0.08);
    const d = 1.2 - i * 0.18 + rngRange(rng, -0.08, 0.08);
    const h = rngRange(rng, 0.2, 0.28);
    const rotY = rngRange(rng, -0.25, 0.25);
    rock.push(
      displace(
        painted(new BoxGeometry(w, h, d, 2, 1, 2), i % 2 ? 0x8b8378 : 0x7b7469, {
          at: [rngRange(rng, -0.06, 0.06), y + h / 2, rngRange(rng, -0.06, 0.06)],
          rot: [rngRange(rng, -0.05, 0.05), rotY, rngRange(rng, -0.05, 0.05)],
          jitter: 0.07,
          seed: 10 + i,
        }),
        0.05,
        20 + i,
      ),
    );
    y += h;
    if (i < layers - 1) {
      gold.push(
        painted(new BoxGeometry(w * 0.92, 0.045, d * 0.92), goldColor(rng), {
          at: [0, y, 0],
          rot: [0, rotY, 0],
          jitter: 0.12,
          seed: 40 + i,
        }),
      );
      y += 0.03;
    }
  }
  gold.push(...studs(rng, [0, y, 0], 0.4, 4, [0.05, 0.09]));
  rock.push(...chips(rng, 6, 1.0, 0x8b8378));
  return { rock: finishRock(rock), gold: finishGold([...gold, ...groundBits(rng, 5, 1.1)]) };
}

export const GOLD_DEPOSIT_STYLES: readonly GoldDepositStyle[] = [
  {
    id: 'gold-veined-boulders',
    name: 'Gold-Studded Boulders',
    description: 'A heap of warm gray boulders with gold nuggets set into them and bits on the ground.',
    round: 1,
    build: veinedBoulders,
  },
  {
    id: 'quartz-lode',
    name: 'Quartz Lode',
    description: 'Dark rock with white quartz breaking out, flecked with gold. The classic gold ore.',
    round: 1,
    build: quartzLode,
  },
  {
    id: 'nugget-scree',
    name: 'Nugget Scree',
    description: 'A low mound of rubble with lots of shiny nuggets lying on top. Reads as "gold" from far.',
    round: 1,
    build: nuggetScree,
  },
  {
    id: 'crystal-outcrop',
    name: 'Gold Crystal Outcrop',
    description: 'Near-black rock with clusters of gold crystals pushing out. The boldest option.',
    round: 1,
    build: crystalOutcrop,
  },
  {
    id: 'banded-seam',
    name: 'Banded Seam',
    description: 'Stacked rock slabs with thin glittering gold seams between the layers.',
    round: 1,
    build: bandedSeam,
  },
];
