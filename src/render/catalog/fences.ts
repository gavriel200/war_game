/**
 * Fence options: wooden fences the player lays as lines. Each style builds
 * one panel (a post at the start plus what spans to the next post) along +z,
 * `length` meters long, standing on y = 0; the game repeats panels along the
 * fence, each set on the ground. About knee to chest high, clearly a barrier.
 */
import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry } from 'three';
import { mergeParts, painted, shadeVertical } from '../models/geometryKit';
import type { VariantMeta } from './types';

export interface FenceStyle extends VariantMeta {
  /** Meters between posts. */
  readonly panel: number;
  build(length: number, seed: number): BufferGeometry;
}

const WOOD = 0x8a5e36;
const WOOD_DARK = 0x5c3b22;
const WOOD_PALE = 0xa8763f;
const BARK = 0x6b4a2f;

const finish = (parts: BufferGeometry[]): BufferGeometry =>
  shadeVertical(mergeParts(parts), { bottom: 0.7, top: 1.1, underside: 0.8 });

function post(h: number, r: number, color: number, seed: number): BufferGeometry {
  return painted(new CylinderGeometry(r * 0.9, r, h, 6), color, { at: [0, h / 2, 0], jitter: 0.08, seed });
}

export const FENCE_STYLES: readonly FenceStyle[] = [
  {
    id: 'split-rail',
    name: 'Split Rail',
    description: 'Rough posts with two split rails between them. Simple farm fence.',
    round: 1,
    panel: 1.6,
    build(length, seed) {
      return finish([
        post(1.05, 0.07, WOOD_DARK, seed),
        painted(new BoxGeometry(0.06, 0.08, length), WOOD, {
          at: [0, 0.45, length / 2],
          jitter: 0.1,
          seed: seed + 1,
        }),
        painted(new BoxGeometry(0.06, 0.08, length), WOOD, {
          at: [0, 0.85, length / 2],
          jitter: 0.1,
          seed: seed + 2,
        }),
      ]);
    },
  },
  {
    id: 'wattle',
    name: 'Wattle',
    description: 'Woven branches between stakes: a dense, very medieval hurdle fence.',
    round: 1,
    panel: 1.2,
    build(length, seed) {
      const parts = [post(1.0, 0.05, WOOD_DARK, seed)];
      // Woven rows weave in and out between three thin uprights.
      for (let row = 0; row < 6; row++) {
        parts.push(
          painted(new BoxGeometry(0.05, 0.1, length), row % 2 ? BARK : WOOD_PALE, {
            at: [row % 2 ? 0.02 : -0.02, 0.18 + row * 0.13, length / 2],
            jitter: 0.12,
            seed: seed + row,
          }),
        );
      }
      for (const t of [0.33, 0.66]) {
        parts.push(
          painted(new CylinderGeometry(0.025, 0.03, 0.95, 5), WOOD_DARK, { at: [0, 0.48, length * t], seed }),
        );
      }
      return finish(parts);
    },
  },
  {
    id: 'picket',
    name: 'Picket',
    description: 'Pointed pales nailed to two rails: a neat village fence.',
    round: 1,
    panel: 1.4,
    build(length, seed) {
      const parts = [post(1.0, 0.06, WOOD_DARK, seed)];
      for (const y of [0.3, 0.75]) {
        parts.push(
          painted(new BoxGeometry(0.05, 0.06, length), WOOD, { at: [0.04, y, length / 2], seed: seed + 1 }),
        );
      }
      const count = Math.max(2, Math.round(length / 0.2));
      for (let i = 0; i < count; i++) {
        const z = ((i + 0.5) / count) * length;
        parts.push(
          painted(new BoxGeometry(0.03, 0.85, 0.11), WOOD_PALE, {
            at: [0.08, 0.45, z],
            jitter: 0.1,
            seed: seed + i,
          }),
          painted(new ConeGeometry(0.075, 0.12, 4), WOOD_PALE, {
            at: [0.08, 0.93, z],
            rot: [0, Math.PI / 4, 0],
            seed,
          }),
        );
      }
      return finish(parts);
    },
  },
  {
    id: 'stake-palisade',
    name: 'Stake Palisade',
    description: 'A row of sharpened logs, chest high. Reads as a defense more than a fence.',
    round: 1,
    panel: 1.0,
    build(length, seed) {
      const parts: BufferGeometry[] = [];
      const count = Math.max(2, Math.round(length / 0.22));
      for (let i = 0; i < count; i++) {
        const z = ((i + 0.5) / count) * length;
        const h = 1.15 + ((i * 7 + seed) % 5) * 0.04;
        parts.push(
          painted(new CylinderGeometry(0.09, 0.1, h, 6), BARK, {
            at: [0, h / 2, z],
            jitter: 0.1,
            seed: seed + i,
          }),
          painted(new ConeGeometry(0.09, 0.22, 6), WOOD_PALE, { at: [0, h + 0.11, z], seed: seed + i }),
        );
      }
      // Bound together (audit 2026-12-29, lab rule "more detail"): two rails behind and a rope
      // lashing wound round the stakes near the top, as palisades were tied.
      parts.push(
        painted(new BoxGeometry(0.06, 0.08, length), WOOD_DARK, { at: [0.1, 0.55, length / 2], seed }),
        painted(new BoxGeometry(0.06, 0.07, length), WOOD_DARK, {
          at: [0.1, 0.98, length / 2],
          seed: seed + 1,
        }),
        painted(new BoxGeometry(0.19, 0.025, length), 0xc9b48a, { at: [0, 0.9, length / 2], seed: seed + 2 }),
        painted(new BoxGeometry(0.19, 0.025, length), 0xb8a276, {
          at: [0, 0.95, length / 2],
          seed: seed + 3,
        }),
      );
      return finish(parts);
    },
  },
];
