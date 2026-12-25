/**
 * The Proving Ground (user, seventh lab batch, on Gatehouse Yard: "the props of 8 are the best
 * one; the other ones, you are reusing stuff from other buildings… please think better on what
 * each one unlocks and how it affects, think better").
 *
 * The wallwright researches seven defenses (sim/tech.ts): Fences, Gates, Palisades, Wall-walks,
 * Watchtowers, Trenches, Staked Trenches. Here each one has its own station in the yard, made for
 * it (nothing borrowed from other buildings), that stands as survey pegs and a heap of material
 * until it is learned, then shows the real thing being proved by a crew at work, the way it
 * changes the game: a wattle fence being woven (blocks the way), a gate swinging open and shut
 * with a keeper (your people pass), a palisade being rammed (a stronger wall), a sentry walking a
 * wall-walk (men on the wall), a slinger on a tower frame (shoots from above), a trench being dug
 * with its spoil bank (slows the climb), sharpened stakes along its bank (slower still).
 *
 * The gatehouse across the back is the building itself, from #8: a surveyor's tent (I), stake
 * wings and a log gate frame (II), a timber gate tower (III), on stone with a hoarding (IV), a
 * stone gatehouse with battlements (V).
 */
import type { Object3D } from 'three';
import {
  banner,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import { tradeSign } from './signs';
import { type Has, type WallwrightModel, YardDressing } from './wallwrights';
import { enclosure, fenceFor, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const WICKER = 0xa8844e;
const WICKER_DARK = 0x8a6a3a;
const EARTH = 0x6a5236;
const EARTH_DARK = 0x4a3a28;
const ROPE = 0xe8dcc0;
const CANVAS = 0xe4d8b8;
const PLANK = 0xb08a58;
/** The yard's spread (its plot grew from 5.6 × 4.6 m to 7.2 × 6 m). */
const FX = 3.6 / 2.8;
const FZ = 3.0 / 2.3;
const BACK = -1.75 * FZ;

function crew(
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'labourer',
  y = 0,
): Object3D {
  const p = yardPerson({ job, look, x, z, yaw, seed, team });
  p.position.y = y;
  return p;
}

/** Survey pegs and a string square over a station's ground (before its defense is learned). */
function pegs(k: Kit, x: number, z: number, w: number, d: number): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.04, 0.35, 0.04, TIMBER_FRESH, x + (sx * w) / 2, 0.17, z + (sz * d) / 2);
  for (const sz of [-1, 1]) k.box(w, 0.01, 0.01, ROPE, x, 0.3, z + (sz * d) / 2);
  for (const sx of [-1, 1]) k.box(0.01, 0.01, d, ROPE, x + (sx * w) / 2, 0.3, z);
}

/** Pointed stakes in a row along x (the gatehouse wings, the palisade station). */
function stakeRow(k: Kit, x0: number, x1: number, z: number, h: number, base = 0): void {
  const n = Math.max(2, Math.round((x1 - x0) / 0.15));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const hh = h - ((i * 7) % 3) * 0.05;
    k.cyl(0.07, hh, LOGS[i % 3] ?? TIMBER, x, base + hh / 2, z, undefined, 6);
    k.cone(0.07, 0.17, TIMBER_DARK, x, base + hh + 0.08, z, 6);
  }
  k.box(x1 - x0, 0.06, 0.04, TIMBER_DARK, (x0 + x1) / 2, base + h * 0.65, z + 0.08);
}

// ------------------------------------------------------------------ the gatehouse, by level

function gatehouse(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // The surveyor's tent, a bundle of stakes, a plan pinned on a board.
    k.group(-1.6, BACK, 0, (g) => {
      for (const s of [-1, 1]) g.box(1.0, 0.04, 1.3, CANVAS, s * 0.32, 0.5, 0, [0, 0, -s * 1.0]);
      g.box(0.04, 1.05, 0.04, TIMBER_DARK, 0, 0.52, 0.66);
    });
    for (let i = 0; i < 9; i++)
      k.cyl(
        0.05,
        1.3,
        LOGS[i % 3] ?? TIMBER,
        0.2 + (i % 3) * 0.11,
        0.08 + Math.floor(i / 3) * 0.1,
        BACK,
        [0, 0, Math.PI / 2],
        6,
      );
    for (const s of [-1, 1]) k.box(0.04, 1.1, 0.04, TIMBER_DARK, 1.4 + s * 0.3, 0.55, BACK + 0.2);
    k.box(0.7, 0.5, 0.03, PLANK, 1.4, 0.85, BACK + 0.2);
    k.box(0.5, 0.35, 0.01, 0xf0e6cc, 1.4, 0.85, BACK + 0.22);
    k.box(0.3, 0.01, 0.01, team, 1.4, 0.85, BACK + 0.23);
    return;
  }
  const stone = level >= 5;
  const footing = level === 4 ? 0.35 : 0;
  // The wings: stakes (II–III), on a stone footing (IV), stone with battlements (V).
  for (const [a, b] of [
    [-2.6, -0.55],
    [0.55, 2.6],
  ] as const) {
    if (stone) {
      k.box(b - a, 1.35, 0.4, STONE_LIGHT, (a + b) / 2, 0.68, BACK);
      for (let y = 0.3; y < 1.35; y += 0.3)
        k.box(b - a + 0.02, 0.025, 0.42, STONE_DARK, (a + b) / 2, y, BACK);
      for (let x = a + 0.15; x < b; x += 0.36) k.box(0.2, 0.22, 0.42, STONE_LIGHT, x, 1.46, BACK);
    } else {
      if (footing > 0) k.box(b - a, footing, 0.38, STONE, (a + b) / 2, footing / 2, BACK);
      stakeRow(k, a, b, BACK, 1.3, footing);
    }
  }
  // The gate frame (II), a timber gate tower (III–IV), a stone gatehouse (V).
  if (level === 2) {
    for (const x of [-0.6, 0.6]) k.cyl(0.1, 1.9, LOGS[0], x, 0.95, BACK, undefined, 7);
    k.log('x', -0.8, 0.8, 1.85, BACK, 0.1, LOGS[1]);
    k.box(0.5, 0.3, 0.04, team, 0, 1.6, BACK + 0.12);
    return;
  }
  const top = 2.3 + footing;
  if (!stone) {
    for (const x of [-0.65, 0.65])
      for (const z of [BACK - 0.35, BACK + 0.35]) k.cyl(0.09, top, LOGS[1], x, top / 2, z, undefined, 7);
    if (footing > 0)
      for (const x of [-0.65, 0.65]) k.box(0.4, footing + 0.1, 1.0, STONE, x, (footing + 0.1) / 2, BACK);
    k.box(1.6, 0.1, 1.1, PLANK, 0, top, BACK);
    stakeRow(k, -0.75, 0.75, BACK + 0.52, 0.5, top);
    if (level === 4) {
      // A hoarding: a roofed timber gallery jutting out over the gate.
      k.box(1.9, 0.6, 0.06, TIMBER, 0, top + 0.4, BACK + 0.72);
      for (let i = 0; i < 5; i++) k.box(0.05, 0.6, 0.08, TIMBER_DARK, -0.8 + i * 0.4, top + 0.4, BACK + 0.74);
    }
    k.cone(1.15, 0.9, level >= 4 ? SLATE : SHINGLE, 0, top + 1.25, BACK, 4, [0, Math.PI / 4, 0]);
    for (const x of [-0.6, 0.6]) k.cyl(0.04, 0.85, TIMBER_DARK, x, top + 0.42, BACK, undefined, 5);
  } else {
    for (const x of [-0.75, 0.75]) {
      k.box(0.6, 2.9, 1.1, STONE, x, 1.45, BACK);
      for (let y = 0.35; y < 2.9; y += 0.35) k.box(0.62, 0.025, 1.12, STONE_DARK, x, y, BACK);
    }
    k.box(2.1, 0.8, 1.1, STONE, 0, 2.5, BACK);
    for (let i = 0; i < 6; i++) k.box(0.22, 0.28, 1.14, STONE_LIGHT, -0.95 + i * 0.38, 3.04, BACK);
    k.box(0.4, 0.5, 0.05, 0x241a12, 0, 2.5, BACK + 0.56);
    banner(k, team, -0.75, 2.6, BACK + 0.56, 0.32, 0.9);
    banner(k, team, 0.75, 2.6, BACK + 0.56, 0.32, 0.9);
    // The portcullis half up.
    for (let i = 0; i < 5; i++) k.box(0.04, 0.9, 0.04, IRON, -0.36 + i * 0.18, 1.65, BACK + 0.3);
    for (const y of [1.3, 1.7, 2.05]) k.box(0.8, 0.04, 0.04, IRON, 0, y, BACK + 0.3);
  }
  k.box(0.5, 0.3, 0.04, team, 0, top - 0.25, BACK + 0.57);
}

// ------------------------------------------------------------------ the stations, one per defense

/** A station: survey pegs and its material until `tech` is learned, then the real thing. */
function station(
  d: YardDressing,
  tech: string,
  before: (k: Kit) => void,
  after: (k: Kit) => void,
  people: () => Object3D[],
  grow?: (k: Kit, stage: 2 | 3) => void,
): void {
  const pre = new Kit();
  before(pre);
  d.add((l, _u, has: Has) => l >= 1 && !has(tech), pre);
  const post = new Kit();
  after(post);
  for (const p of people()) post.attach(p);
  d.add((_l, _u, has: Has) => has(tech), post);
  // Once learned, the station itself grows with the yard (user: "make sure the elements themselves
  // evolve with the upgrades since they are unlocked"): better made at III, in stone at V.
  if (!grow) return;
  const mid = new Kit();
  grow(mid, 2);
  d.add((l, _u, has: Has) => has(tech) && l >= 3 && l < 5, mid);
  const top = new Kit();
  grow(top, 2);
  grow(top, 3);
  d.add((l, _u, has: Has) => has(tech) && l >= 5, top);
}

/** Fences: a wattle fence half woven between its stakes, rods in a bundle, a weaver at it. */
function fenceStation(d: YardDressing, team: number): void {
  const x = -2.0 * FX;
  const z = -0.55 * FZ;
  station(
    d,
    'fences',
    (k) => {
      pegs(k, x, z, 1.2, 0.3);
      for (let i = 0; i < 6; i++)
        k.cyl(
          0.02,
          1.2,
          WICKER,
          x - 0.1 + (i % 3) * 0.05,
          0.05 + Math.floor(i / 3) * 0.04,
          z + 0.4,
          [0, 0, Math.PI / 2],
          4,
        );
    },
    (k) => {
      for (let i = 0; i <= 5; i++) k.cyl(0.03, 0.8, TIMBER_DARK, x - 0.6 + i * 0.24, 0.4, z, undefined, 5);
      k.box(0.75, 0.45, 0.05, WICKER, x - 0.25, 0.3, z);
      for (const y of [0.15, 0.3, 0.45]) k.box(0.76, 0.04, 0.06, WICKER_DARK, x - 0.25, y, z);
      for (let i = 0; i < 5; i++)
        k.cyl(
          0.015,
          1.1,
          WICKER,
          x + 0.1 + (i % 2) * 0.05,
          0.05 + i * 0.03,
          z + 0.45,
          [0, 0.3, Math.PI / 2],
          4,
        );
    },
    () => [crew(team, 'tend', x + 0.35, z + 0.3, Math.PI + 0.4, 201, 'woman')],
    (k, stage) => {
      if (stage === 2) {
        // A finished panel beside the one being woven, bound along its top.
        for (let i = 0; i <= 3; i++)
          k.cyl(0.03, 0.85, TIMBER_DARK, x + 0.25 + i * 0.25, 0.42, z, undefined, 5);
        k.box(0.78, 0.6, 0.05, WICKER, x + 0.63, 0.36, z);
        k.box(0.82, 0.05, 0.07, WICKER_DARK, x + 0.63, 0.68, z);
      } else {
        // On a stone sill, a rail along the top.
        k.box(1.75, 0.18, 0.18, STONE, x + 0.02, 0.09, z);
        k.box(1.75, 0.06, 0.08, TIMBER, x + 0.02, 0.86, z);
      }
    },
  );
}

/** Gates: a gate frame in a short fence, its leaf swinging open and shut, a keeper beside it. */
function gateStation(d: YardDressing, team: number): void {
  const x = 1.6 * FX;
  const z = 1.3 * FZ;
  station(
    d,
    'gates',
    (k) => {
      pegs(k, x, z, 1.3, 0.3);
      for (let i = 0; i < 4; i++) k.box(0.9, 0.05, 0.14, PLANK, x, 0.04 + i * 0.05, z + 0.4);
      k.box(0.06, 0.04, 0.5, IRON, x - 0.2, 0.25, z + 0.4);
    },
    (k) => {
      for (const s of [-1, 1]) k.cyl(0.08, 1.4, LOGS[0], x + s * 0.5, 0.7, z, undefined, 7);
      k.box(1.2, 0.1, 0.12, TIMBER_DARK, x, 1.35, z);
      for (const s of [-1, 1]) k.box(0.4, 0.7, 0.05, PLANK, x + s * 0.75, 0.35, z);
      k.moving(x - 0.46, 0, z, { kind: 'swing', axis: 'y', amp: 0.75, period: 5, base: -0.75 }, (g) => {
        g.box(0.88, 1.0, 0.05, PLANK, 0.45, 0.55, 0);
        for (const y of [0.25, 0.85]) g.box(0.9, 0.08, 0.07, TIMBER_DARK, 0.45, y, 0.02);
        g.box(1.1, 0.06, 0.06, TIMBER_DARK, 0.45, 0.55, 0.03, [0, 0, 0.55]);
        for (const y of [0.25, 0.85]) g.box(0.25, 0.04, 0.08, IRON, 0.1, y, 0.04);
      });
    },
    () => [crew(team, 'idle', x + 0.8, z + 0.45, -0.5, 202, 'soldier')],
    (k, stage) => {
      if (stage === 2) k.gable(0.55, 1.5, 1.42, 0.4, SHINGLE, x, z, 'x');
      else
        for (const s of [-1, 1]) {
          k.box(0.34, 1.6, 0.34, STONE, x + s * 0.62, 0.8, z);
          k.box(0.4, 0.1, 0.4, STONE_LIGHT, x + s * 0.62, 1.65, z);
          banner(k, team, x + s * 0.62, 1.5, z + 0.18, 0.22, 0.5);
        }
    },
  );
}

/** Palisades: a stretch being rammed in, sharpened logs waiting, a man with a beetle. */
function palisadeStation(d: YardDressing, team: number): void {
  const x = -0.5 * FX;
  const z = -0.6 * FZ;
  station(
    d,
    'palisades',
    (k) => {
      pegs(k, x, z, 1.2, 0.3);
      for (let i = 0; i < 6; i++)
        k.log(
          'x',
          x - 0.6,
          x + 0.6,
          0.08 + Math.floor(i / 3) * 0.14,
          z + 0.35 + (i % 3) * 0.13,
          0.07,
          LOGS[i % 3] ?? TIMBER,
        );
    },
    (k) => {
      stakeRow(k, x - 0.6, x + 0.25, z, 1.2);
      // Two more waiting, points cut, chips about.
      for (let i = 0; i < 2; i++) {
        k.cyl(0.07, 1.1, LOGS[i] ?? TIMBER, x + 0.55, 0.1 + i * 0.14, z + 0.35, [0, 0, Math.PI / 2], 6);
        k.cone(0.07, 0.17, TIMBER_FRESH, x + 1.15, 0.1 + i * 0.14, z + 0.35, 6, [0, 0, -Math.PI / 2]);
      }
      litter(k, x + 0.7, z + 0.5, 0.3, TIMBER_FRESH, 6, 5);
    },
    () => [crew(team, 'pound', x + 0.45, z + 0.05, -Math.PI / 2, 203, 'labourer')],
    (k, stage) => {
      if (stage === 2) {
        // The row finished, braced from behind.
        stakeRow(k, x + 0.3, x + 0.65, z, 1.2);
        for (const bx of [x - 0.4, x + 0.3])
          k.box(0.06, 1.0, 0.06, TIMBER_DARK, bx, 0.45, z - 0.25, [-0.5, 0, 0]);
      } else {
        k.box(1.45, 0.3, 0.32, STONE, x + 0.02, 0.15, z);
        k.box(1.5, 0.06, 0.36, STONE_LIGHT, x + 0.02, 0.32, z);
      }
    },
  );
}

/** Wall-walks: a palisade with its walkway behind, a sentry walking it. */
function wallWalkStation(d: YardDressing, team: number): void {
  const x = 0.75 * FX;
  const z = -0.85 * FZ;
  station(
    d,
    'wallWalks',
    (k) => {
      pegs(k, x, z + 0.25, 1.2, 0.6);
      for (let i = 0; i < 5; i++) k.box(1.1, 0.05, 0.18, PLANK, x, 0.04 + i * 0.05, z + 0.55);
    },
    (k) => {
      stakeRow(k, x - 0.65, x + 0.65, z, 1.55);
      k.box(1.3, 0.07, 0.4, PLANK, x, 0.85, z + 0.25);
      for (const s of [-1, 1]) k.box(0.07, 0.85, 0.07, TIMBER_DARK, x + s * 0.6, 0.42, z + 0.42);
      for (let y = 0.2; y < 0.85; y += 0.22)
        k.box(0.3, 0.04, 0.05, TIMBER_DARK, x + 0.85, y, z + 0.5 - y * 0.3);
    },
    () => {
      const p = yardPerson({
        job: 'walk',
        look: 'soldier',
        path: [
          [x - 0.5, z + 0.25],
          [x + 0.5, z + 0.25],
          [x + 0.5, z + 0.3],
          [x - 0.5, z + 0.3],
        ],
        seed: 204,
        team,
      });
      p.position.y = 0.88;
      return [p];
    },
    (k, stage) => {
      if (stage === 2) {
        // A hoarding roof over the walk.
        for (const s of [-1, 1]) k.box(0.06, 0.9, 0.06, TIMBER_DARK, x + s * 0.6, 1.3, z + 0.42);
        k.box(1.45, 0.05, 0.7, SHINGLE, x, 1.78, z + 0.2, [-0.3, 0, 0]);
      } else for (let i = 0; i < 4; i++) k.box(0.24, 0.3, 0.16, STONE_LIGHT, x - 0.5 + i * 0.33, 1.65, z);
    },
  );
}

/** Watchtowers: a tower frame on four legs, a slinger on its platform. */
function towerStation(d: YardDressing, team: number): void {
  const x = 2.15 * FX;
  const z = -0.55 * FZ;
  station(
    d,
    'watchtowers',
    (k) => {
      pegs(k, x, z, 0.9, 0.9);
      for (let i = 0; i < 4; i++)
        k.log('z', z - 0.5, z + 0.5, 0.08 + i * 0.15, x, 0.07, LOGS[i % 3] ?? TIMBER);
    },
    (k) => {
      const h = 2.3;
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) k.cyl(0.06, h, LOGS[1], x + sx * 0.38, h / 2, z + sz * 0.38, undefined, 6);
      for (const y of [0.8, 1.6])
        for (const s of [-1, 1]) k.box(0.85, 0.05, 0.05, TIMBER, x, y, z + s * 0.38, [0, 0, s * 0.5]);
      k.box(1.0, 0.08, 1.0, PLANK, x, h, z);
      for (const s of [-1, 1]) {
        k.box(1.0, 0.4, 0.05, TIMBER, x, h + 0.24, z + s * 0.48);
        k.box(0.05, 0.4, 1.0, TIMBER, x + s * 0.48, h + 0.24, z);
      }
      for (let y = 0.3; y < h; y += 0.3) k.box(0.3, 0.03, 0.04, TIMBER_DARK, x - 0.5, y, z + 0.1);
    },
    () => [crew(team, 'sling', x, z, 0.2, 205, 'soldier', 2.34)],
    (k, stage) => {
      if (stage === 2) {
        // A pyramid roof on corner posts over the platform.
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) k.box(0.05, 1.0, 0.05, TIMBER_DARK, x + sx * 0.45, 2.85, z + sz * 0.45);
        k.cone(0.85, 0.55, SHINGLE, x, 3.62, z, 4, [0, Math.PI / 4, 0]);
      } else {
        k.box(1.0, 0.9, 1.0, STONE, x, 0.45, z);
        for (let y = 0.3; y < 0.9; y += 0.3) k.box(1.02, 0.03, 1.02, STONE_DARK, x, y, z);
      }
    },
  );
}

/** Trenches: a trench along x being dug, its spoil bank, a digger in it (and the stakes once learned). */
function trenchStation(d: YardDressing, team: number): void {
  const x = -1.0 * FX;
  const z = 1.35 * FZ;
  const len = 2.6;
  station(
    d,
    'trenches',
    (k) => {
      pegs(k, x, z, len, 0.6);
      k.box(0.05, 0.9, 0.18, IRON, x + 1.0, 0.45, z + 0.5, [0.3, 0, 0.2]);
    },
    (k) => {
      k.box(len, 0.02, 0.6, EARTH_DARK, x, 0.012, z);
      for (const s of [-1, 1]) k.box(len, 0.14, 0.12, EARTH, x, 0.07, z + s * 0.32);
      // The spoil bank behind, turfs stacked.
      k.box(len, 0.32, 0.4, EARTH, x, 0.12, z - 0.6, [0.3, 0, 0]);
      for (let i = 0; i < 6; i++) k.box(0.3, 0.08, 0.2, 0x5a7a3a, x - 1.0 + i * 0.4, 0.3, z - 0.62);
    },
    () => [crew(team, 'mine', x + 0.6, z, -Math.PI / 2, 206, 'labourer')],
    (k, stage) => {
      if (stage === 2) {
        // Plank revetment along the sides, a plank bridge across.
        for (const s of [-1, 1]) k.box(len, 0.2, 0.04, PLANK, x, 0.1, z + s * 0.27);
        k.box(0.5, 0.06, 0.9, PLANK, x - 0.7, 0.16, z);
      } else for (const s of [-1, 1]) k.box(len + 0.1, 0.22, 0.14, STONE, x, 0.11, z + s * 0.36);
    },
  );
  // Staked Trenches: sharpened stakes along the bank, one being pointed.
  station(
    d,
    'stakedTrenches',
    () => {},
    (k) => {
      for (let i = 0; i < 9; i++) {
        const sx = x - len / 2 + 0.15 + i * 0.29;
        k.cyl(0.035, 0.55, TIMBER_FRESH, sx, 0.25, z + 0.42, [0.5, 0, 0], 5);
        k.cone(0.035, 0.1, TIMBER_DARK, sx, 0.5, z + 0.55, 5, [0.5, 0, 0]);
      }
      k.cyl(0.15, 0.35, LOGS[0], x + 1.6, 0.17, z + 0.65, undefined, 7);
    },
    () => [crew(team, 'chopLow', x + 1.15, z + 0.65, Math.PI / 2, 207, 'labourer')],
  );
}

/**
 * The Proving Ground (see the module comment). The fence round the yard grows as usual (rope,
 * wattle, rails, palisade, stone).
 */
export function provingGround(team: number): WallwrightModel {
  const d = new YardDressing();
  const ground = new Kit();
  ground.box(7.1, 0.03, 5.9, 0x8a7a5a, 0, 0.012, 0);
  ground.box(1.0, 0.02, 4.9, 0xa39a88, 0, 0.025, 0.5);
  // The sign of the trade: a tower board hanging out over the corner.
  tradeSign(ground, 'tower', { x: 3.55, z: 2.95, height: 3.6, team });
  d.add(() => true, ground);
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    enclosure(k, fenceFor(lv), { minX: -3.52, maxX: 3.52, minZ: -2.92, maxZ: 2.92 }, [-0.5, 0.5], ['back']);
    gatehouse(k, team, lv);
    d.add((l) => l === lv, k);
  }
  fenceStation(d, team);
  gateStation(d, team);
  palisadeStation(d, team);
  wallWalkStation(d, team);
  towerStation(d, team);
  trenchStation(d, team);
  // The master wright walking his rounds from II, a tally of what's been proved from III.
  const master = new Kit();
  master.attach(
    yardPerson({
      job: 'walk',
      look: 'carter',
      path: [
        [-0.25, 2.6],
        [-0.25, 0.3],
        [0.25, 0.3],
        [0.25, 2.6],
      ],
      seed: 208,
      team,
    }),
  );
  d.add((l) => l >= 2, master);
  const tally = new Kit();
  for (const s of [-1, 1]) tally.box(0.05, 1.3, 0.05, TIMBER_DARK, -3.0 + s * 0.3, 0.65, 0.4);
  tally.box(0.7, 0.5, 0.04, PLANK, -3.0, 1.0, 0.4, [0, 0.5, 0]);
  for (let i = 0; i < 5; i++) tally.box(0.5, 0.02, 0.01, 0xf0e6cc, -3.0, 0.82 + i * 0.08, 0.42, [0, 0.5, 0]);
  d.add((l) => l >= 3, tally);
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -0.9, 0.9, BACK - 0.6, BACK + 0.6, 3.0));
  return d.done();
}
