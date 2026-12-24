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
import { type YardJob, type YardLook, yardPerson } from './yardPeople';
import { paintedProp } from '../prebuilt/paintedProp';
import { Kit, LOGS, STONE, STONE_DARK, STONE_LIGHT, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';

const ROPE = 0xc9b48a;
const WICKER = 0xa8844e;
const WICKER_DARK = 0x8a6a3a;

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

/** The job and clothes of a worker busy with `task` (yardPeople.ts). */
const JOBS: Record<Task, { job: YardJob; look: YardLook }> = {
  hammer: { job: 'pound', look: 'smith' },
  axe: { job: 'chopLow', look: 'labourer' },
  saw: { job: 'hammer', look: 'labourer' },
  pick: { job: 'mine', look: 'labourer' },
  water: { job: 'tend', look: 'woman' },
  sweep: { job: 'pickup', look: 'woman' },
  write: { job: 'idle', look: 'scholar' },
  lift: { job: 'pickup', look: 'carter' },
};

/**
 * A worker at (x, z) facing `yaw` (0 = +z), busy with `task`: a real person on
 * our rig doing our animation (user: "workers not cubes please"), dressed for the
 * trade; `look` overrides the clothes.
 */
export function worker(
  k: Kit,
  x: number,
  z: number,
  yaw: number,
  task: Task,
  seed = 0,
  team = 0x3a6fd8,
  look?: YardLook,
): Kit {
  const j = JOBS[task];
  k.attach(yardPerson({ job: j.job, look: look ?? j.look, x, z, yaw, seed, team }));
  return k;
}

/** Someone walking a round of the yard (closed `path`), carrying a load when `carry`. */
export function walker(
  k: Kit,
  path: readonly (readonly [number, number])[],
  carry: boolean,
  seed = 0,
  team = 0x3a6fd8,
  look: YardLook = 'carter',
): Kit {
  k.attach(yardPerson({ job: carry ? 'carry' : 'walk', look, path, seed, team }));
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
