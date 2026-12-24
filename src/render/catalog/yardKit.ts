/**
 * Work yards (user: "the style of the Woodcutters' Hall is very nice, see if
 * something similar can be done with the rest of the buildings… animations
 * where relevant are nice"; on the Wallwright: "more like a yard, a closed
 * area about the building of this stuff"). Shared pieces for the yard looks:
 * a fence round the yard that grows with the levels (rope and pegs → wattle
 * → rails → a palisade → stone), people at work with their tool moving,
 * hoists that sway, and the ready-made props (Quaternius, CC0) set down by name.
 *
 * Coordinates are the building's (door side +z); everything low must stay
 * inside the sim footprint, so fences run just inside its edge.
 */
import type { Object3D } from 'three';
import { PROPS } from '../prebuilt/data/fantasyProps';
import { paintedProp } from '../prebuilt/paintedProp';
import {
  IRON,
  Kit,
  LOGS,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';

const ROPE = 0xc9b48a;
const WICKER = 0xa8844e;
const WICKER_DARK = 0x8a6a3a;
const SKIN = 0xd9a87e;

/** A ready-made prop if the kit has it (an empty group otherwise, so a missing piece can't break a build). */
export function prop(name: string, x: number, z: number, yaw = 0, scale = 0.6, y = 0): Object3D {
  const data = PROPS[name];
  return data ? paintedProp(data, x, z, yaw, scale, y) : new Kit().mesh();
}

/** How a yard is closed at a level: marked out, woven, railed, staked, walled. */
export type FenceKind = 'rope' | 'wattle' | 'rail' | 'palisade' | 'stoneFoot' | 'stone';

/** The usual fence for a yard at `level` (I rope … V stone). */
export function fenceFor(level: number): FenceKind {
  return (
    (['rope', 'wattle', 'rail', 'palisade', 'stone'] as const)[Math.min(4, Math.max(0, level - 1))] ?? 'rope'
  );
}

/** One straight fence run along x from a to b at z = 0 (helpers turn it into place). */
function runAlongX(k: Kit, kind: FenceKind, a: number, b: number): void {
  const len = b - a;
  if (len < 0.05) return;
  const mid = (a + b) / 2;
  const posts = (step: number, h: number, r: number, color: number): void => {
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) k.cyl(r, h, color, a + (len * i) / n, h / 2, 0, undefined, 5);
  };
  switch (kind) {
    case 'rope':
      posts(0.9, 0.42, 0.03, TIMBER_FRESH);
      k.box(len, 0.012, 0.012, ROPE, mid, 0.36, 0);
      break;
    case 'wattle': {
      posts(0.55, 0.68, 0.035, TIMBER_DARK);
      k.box(len, 0.5, 0.05, WICKER, mid, 0.32, 0);
      for (const y of [0.18, 0.34, 0.5]) k.box(len + 0.01, 0.04, 0.06, WICKER_DARK, mid, y, 0);
      break;
    }
    case 'rail':
      posts(0.7, 0.85, 0.045, TIMBER_DARK);
      for (const y of [0.38, 0.7]) k.box(len, 0.06, 0.05, TIMBER, mid, y, 0.03);
      break;
    case 'palisade':
    case 'stoneFoot': {
      const base = kind === 'stoneFoot' ? 0.22 : 0;
      if (base > 0) {
        k.box(len + 0.04, base, 0.22, STONE, mid, base / 2, 0);
        k.box(len + 0.05, 0.02, 0.23, STONE_DARK, mid, base * 0.55, 0);
      }
      const n = Math.max(2, Math.round(len / 0.15));
      for (let i = 0; i <= n; i++) {
        const x = a + (len * i) / n;
        const h = 0.62 + ((i * 7) % 3) * 0.05;
        k.cyl(0.065, h, LOGS[i % 3] ?? TIMBER, x, base + h / 2, 0, undefined, 6);
        k.cone(0.065, 0.16, TIMBER_DARK, x, base + h + 0.08, 0, 6);
      }
      k.box(len, 0.06, 0.04, TIMBER_DARK, mid, base + 0.42, 0.07);
      break;
    }
    case 'stone': {
      k.box(len, 0.55, 0.2, STONE, mid, 0.275, 0);
      k.box(len + 0.04, 0.08, 0.24, STONE_LIGHT, mid, 0.59, 0);
      for (let x = a + 0.2; x < b - 0.1; x += 0.45)
        k.box(0.2, 0.1, 0.21, STONE_DARK, x, 0.15 + (Math.abs(x * 5) % 0.25), 0);
      break;
    }
  }
}

/** A fence run from (x0, z0) to (x1, z1) (straight; any direction). */
export function fenceRun(k: Kit, kind: FenceKind, x0: number, z0: number, x1: number, z1: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const yaw = -Math.atan2(z1 - z0, x1 - x0);
  k.group((x0 + x1) / 2, (z0 + z1) / 2, yaw, (g) => runAlongX(g, kind, -len / 2, len / 2));
}

export interface YardBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * A fence round the yard, with a gateway in the front (+z) from `gate[0]` to
 * `gate[1]` (x); `open` sides are left out (where a building closes the yard).
 * Gate posts stand either side of the gateway from the rails on, a lintel and
 * a sign board over it from the palisade on.
 */
export function enclosure(
  k: Kit,
  kind: FenceKind,
  b: YardBounds,
  gate: readonly [number, number],
  open: readonly ('back' | 'left' | 'right' | 'front')[] = [],
): Kit {
  const has = (s: 'back' | 'left' | 'right' | 'front'): boolean => !open.includes(s);
  if (has('back')) fenceRun(k, kind, b.minX, b.minZ, b.maxX, b.minZ);
  if (has('left')) fenceRun(k, kind, b.minX, b.minZ, b.minX, b.maxZ);
  if (has('right')) fenceRun(k, kind, b.maxX, b.minZ, b.maxX, b.maxZ);
  if (has('front')) {
    fenceRun(k, kind, b.minX, b.maxZ, gate[0], b.maxZ);
    fenceRun(k, kind, gate[1], b.maxZ, b.maxX, b.maxZ);
  }
  if (kind !== 'rope' && kind !== 'wattle') {
    const stone = kind === 'stone' || kind === 'stoneFoot';
    const h = kind === 'rail' ? 1.0 : 1.3;
    for (const x of gate) {
      if (stone) k.box(0.28, h, 0.28, STONE_LIGHT, x, h / 2, b.maxZ);
      else k.cyl(0.08, h, TIMBER_DARK, x, h / 2, b.maxZ, undefined, 7);
    }
    if (kind !== 'rail') {
      k.box(
        gate[1] - gate[0] + 0.3,
        0.12,
        0.14,
        stone ? STONE : TIMBER_DARK,
        (gate[0] + gate[1]) / 2,
        h,
        b.maxZ,
      );
      k.box(0.6, 0.22, 0.04, TIMBER, (gate[0] + gate[1]) / 2, h - 0.2, b.maxZ + 0.08);
    }
  }
  return k;
}

/** Tools a worker can be busy with: each moves its own way. */
export type Task = 'hammer' | 'axe' | 'saw' | 'pick' | 'water' | 'sweep' | 'write' | 'lift';

const TUNICS = [0x8a6a48, 0x6f7a4a, 0x7a5a6a, 0x9a7a4a, 0x5a6a7a] as const;

/**
 * A small worker (the town villagers' size, 1.35 m) at (x, z) facing `yaw`
 * (0 = +z), busy with `task`: the working arm and its tool move by themselves
 * (one draw), the body is merged into the kit. `seed` picks the tunic and
 * desyncs neighbours.
 */
export function worker(k: Kit, x: number, z: number, yaw: number, task: Task, seed = 0): Kit {
  const tunic = TUNICS[seed % TUNICS.length] ?? TUNICS[0];
  const bend = task === 'pick' || task === 'water' || task === 'sweep' ? 0.25 : task === 'saw' ? 0.15 : 0;
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.box(0.1, 0.55, 0.12, 0x3b3029, s * 0.07, 0.28, 0);
    g.box(0.32, 0.5, 0.2, tunic, 0, 0.8, 0.02, [bend, 0, 0]);
    g.box(0.34, 0.06, 0.22, 0x4a3426, 0, 0.6, 0.02);
    // The idle arm, a little forward (steadying the work).
    g.box(0.08, 0.42, 0.1, tunic, 0.2, 0.84, 0.08, [-0.4, 0, 0]);
    g.box(0.2, 0.22, 0.2, SKIN, 0, 1.18, 0.04 + bend * 0.3);
    g.box(0.22, 0.07, 0.22, seed % 2 ? 0x6a4428 : 0xb89a6a, 0, 1.31, 0.04 + bend * 0.3);
    const motion =
      task === 'saw'
        ? ({ kind: 'slide', axis: 'z', amp: 0.12, period: 1.1 } as const)
        : task === 'sweep'
          ? ({ kind: 'swing', axis: 'y', amp: 0.6, period: 1.6, base: 0 } as const)
          : task === 'water'
            ? ({ kind: 'swing', axis: 'x', amp: 0.18, period: 2.4, base: -1.0 } as const)
            : task === 'write'
              ? ({ kind: 'swing', axis: 'y', amp: 0.25, period: 0.9, base: 0 } as const)
              : task === 'lift'
                ? ({ kind: 'swing', axis: 'x', amp: 0.35, period: 2.2, base: -0.9 } as const)
                : task === 'axe' || task === 'pick'
                  ? ({ kind: 'swing', axis: 'x', amp: 0.85, period: 1.3, base: -1.75 } as const)
                  : ({ kind: 'swing', axis: 'x', amp: 0.6, period: 0.75, base: -1.6 } as const);
    const shoulder: [number, number, number] = task === 'saw' ? [-0.2, 0.95, 0.12] : [-0.2, 1.02, 0.04];
    g.moving(
      ...shoulder,
      motion,
      (arm) => {
        const down = task === 'saw' || task === 'write' ? [-1.3, 0, 0] : [0, 0, 0];
        arm.box(0.08, 0.42, 0.1, tunic, 0, -0.2, 0, down as [number, number, number]);
        const hand =
          task === 'saw' || task === 'write' ? ([0, -0.12, 0.38] as const) : ([0, -0.42, 0] as const);
        arm.box(0.07, 0.07, 0.07, SKIN, hand[0], hand[1], hand[2]);
        switch (task) {
          case 'hammer':
            arm.box(0.03, 0.03, 0.3, TIMBER_DARK, 0, -0.42, 0.12);
            arm.box(0.06, 0.12, 0.06, IRON, 0, -0.42, 0.28);
            break;
          case 'axe':
            arm.box(0.035, 0.035, 0.55, TIMBER, 0, -0.42, 0.24);
            arm.box(0.02, 0.16, 0.12, IRON, 0, -0.38, 0.48);
            break;
          case 'pick':
            arm.box(0.035, 0.035, 0.5, TIMBER, 0, -0.42, 0.22);
            arm.box(0.03, 0.34, 0.04, IRON, 0, -0.42, 0.45, [0.25, 0, 0]);
            break;
          case 'saw':
            arm.box(0.02, 0.1, 0.5, IRON, 0, -0.16, 0.62);
            break;
          case 'water':
            arm.cyl(0.07, 0.14, 0x6a7680, 0, -0.48, 0.06, undefined, 7);
            arm.box(0.02, 0.02, 0.2, 0x6a7680, 0, -0.45, 0.2, [-0.5, 0, 0]);
            break;
          case 'sweep':
            arm.box(0.03, 0.75, 0.03, TIMBER, 0, -0.55, 0.12, [0.5, 0, 0]);
            arm.box(0.16, 0.08, 0.06, 0xc9a24e, 0, -0.88, 0.3);
            break;
          case 'write':
            arm.box(0.01, 0.12, 0.01, 0xf0eee0, 0, -0.06, 0.4, [0.5, 0, 0]);
            break;
          case 'lift':
            arm.box(0.28, 0.2, 0.2, 0xc8b48a, 0.1, -0.45, 0.1);
            break;
        }
      },
      seed * 0.37,
    );
  });
  return k;
}

/**
 * Sheerlegs (an A-frame of two poles and a back leg) over (x, z) facing +z,
 * `h` tall, with a load swaying on its rope; `load` builds the load at the
 * rope's end (centred on x = z = 0, its top at `y`).
 */
export function hoist(
  k: Kit,
  x: number,
  z: number,
  h: number,
  load: (g: Kit, y: number) => void,
  yaw = 0,
): Kit {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.cyl(0.04, h * 1.02, TIMBER_DARK, s * 0.32, h / 2, 0.1, [0.1, 0, s * 0.14], 5);
    g.cyl(0.035, h, TIMBER_DARK, 0, h / 2 - 0.05, -0.35, [-0.3, 0, 0], 5);
    g.cyl(0.05, 0.12, TIMBER, 0, h - 0.05, 0.14, [0, 0, Math.PI / 2], 6);
    g.moving(0, h - 0.08, 0.15, { kind: 'swing', axis: 'z', amp: 0.12, period: 3.2 }, (r) => {
      const drop = h * 0.55;
      r.cyl(0.01, drop, ROPE, 0, -drop / 2, 0, undefined, 4);
      load(r, -drop);
    });
  });
  return k;
}

/** Scatter of work litter (chips, straw, small stones) over a patch, from a seed. */
export function litter(k: Kit, cx: number, cz: number, r: number, color: number, n = 6, seed = 1): Kit {
  for (let i = 0; i < n; i++) {
    const a = (i * 2.399 + seed) % (Math.PI * 2);
    const d = r * (0.3 + ((i * 0.618 + seed * 0.13) % 0.7));
    k.box(0.08, 0.02, 0.05, color, cx + Math.cos(a) * d, 0.01, cz + Math.sin(a) * d, [0, a, 0]);
  }
  return k;
}
