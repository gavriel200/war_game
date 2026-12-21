/**
 * Woodcutters' Hall options (user: "the wood research building and the
 * building that helps wood grow shouldn't be the same building"): where
 * learners study woodcutting (sharp axes, felling saws, sawpits), so every
 * look shows the work: a chopping block with an axe in it, an axe rack, a
 * log on trestles with a two-man saw, stacked logs and planks. The Forester's
 * Lodge keeps the planting and watering. Five levels each, wood first (I–III
 * timber, IV a stone footing, V stone). Everything stays inside the sim
 * footprint (3.8 x 3.2 m, `BUILDING_DEFS.woodcutters`); door on +z.
 */
import { type Group, type Object3D } from 'three';
import {
  banner,
  Dressing,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import type { VariantMeta } from './types';

export interface WoodcuttersModel {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
}

export interface WoodcuttersVariant extends VariantMeta {
  build(teamColor: number): WoodcuttersModel;
}

const PLANKS = 0x9a6e44;
const THATCH = 0xc9a24e;
const BARK = 0x5a4030;
const STEEL = 0x8a8f94;

/** An axe: haft along its length, head at the top, leaning by `tilt` (rad, about z). */
function axe(k: Kit, x: number, y: number, z: number, tilt = 0): void {
  k.box(0.035, 0.7, 0.035, TIMBER_FRESH, x, y + 0.35, z, [0, 0, tilt]);
  const hx = x - Math.sin(tilt) * 0.62;
  const hy = y + Math.cos(tilt) * 0.62;
  k.box(0.18, 0.09, 0.03, STEEL, hx + 0.06, hy, z, [0, 0, tilt]);
}

/** A chopping block with an axe bitten into it and a split log beside. */
function choppingBlock(k: Kit, x: number, z: number): void {
  k.cyl(0.24, 0.42, BARK, x, 0.21, z, undefined, 8);
  k.cyl(0.22, 0.02, TIMBER_FRESH, x, 0.43, z, undefined, 8);
  // The axe stuck in the top, haft up at a slant.
  k.box(0.035, 0.62, 0.035, TIMBER_FRESH, x + 0.12, 0.7, z, [0, 0, -0.55]);
  k.box(0.03, 0.08, 0.16, STEEL, x - 0.02, 0.46, z, [0, 0, -0.55]);
  k.box(0.1, 0.12, 0.34, TIMBER_FRESH, x - 0.35, 0.06, z + 0.05, [0, 0.4, Math.PI / 2]);
}

/** A rack of axes leaning on a rail against a wall facing +z. */
function axeRack(k: Kit, x: number, z: number, n = 3): void {
  k.box(0.9, 0.05, 0.05, TIMBER_DARK, x, 0.75, z);
  for (const s of [-1, 1]) k.box(0.05, 0.8, 0.05, TIMBER_DARK, x + s * 0.42, 0.4, z);
  for (let i = 0; i < n; i++) axe(k, x - 0.28 + i * 0.28, 0, z + 0.08, -0.12);
}

/** A stack of logs lying along x, pyramid-wise, centered on (x, z). */
function logPile(k: Kit, x: number, z: number, length = 1.2, rows = 3): void {
  let i = 0;
  for (let row = 0; row < rows; row++) {
    const n = rows - row;
    for (let j = 0; j < n; j++) {
      const dz = (j - (n - 1) / 2) * 0.2;
      k.log('x', x - length / 2, x + length / 2, 0.1 + row * 0.17, z + dz, 0.1, LOGS[i++ % 3] ?? TIMBER);
    }
  }
}

/** A stack of sawn planks along x on two bearers. */
function plankStack(k: Kit, x: number, z: number, layers = 4, length = 1.1): void {
  for (const s of [-1, 1]) k.box(0.08, 0.08, 0.5, TIMBER_DARK, x + s * length * 0.35, 0.04, z);
  for (let l = 0; l < layers; l++)
    k.box(length, 0.04, 0.42, l % 2 ? TIMBER_FRESH : PLANKS, x, 0.1 + l * 0.05, z);
}

/** A log on two trestles with a two-man saw half through it. */
function sawingLog(k: Kit, x: number, z: number, length = 1.4): void {
  for (const s of [-1, 1]) {
    const tx = x + s * length * 0.32;
    k.box(0.06, 0.6, 0.06, TIMBER_DARK, tx - 0.12, 0.3, z, [0, 0, 0.2]);
    k.box(0.06, 0.6, 0.06, TIMBER_DARK, tx + 0.12, 0.3, z, [0, 0, -0.2]);
  }
  k.log('x', x - length / 2, x + length / 2, 0.68, z, 0.13, LOGS[0]);
  // The saw stands across the log, its blade in the cut, a handle at each end.
  k.box(0.02, 0.9, 0.12, STEEL, x + 0.1, 0.72, z);
  k.box(0.04, 0.04, 0.24, TIMBER, x + 0.1, 1.17, z);
  k.box(0.04, 0.04, 0.24, TIMBER, x + 0.1, 0.27, z);
}

/** A hut body with the levels' walls: logs, then a stone footing (IV) and stone (V). */
function hutBody(k: Kit, level: number, w: number, d: number, cz: number, h: number, cx = 0): number {
  const front = cz + d / 2;
  const stone = level >= 5 ? h : level >= 4 ? 0.6 : 0;
  if (stone > 0) {
    k.box(w, stone, d, STONE, cx, stone / 2, cz);
    for (let y = 0.3; y < stone; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
  }
  if (stone < h) {
    for (let row = 0, y = stone + 0.1; y < h; y += 0.2, row++) {
      k.log('x', cx - w / 2, cx + w / 2, y, front, 0.1, LOGS[row % 3] ?? TIMBER);
      k.log('x', cx - w / 2, cx + w / 2, y, cz - d / 2, 0.1, LOGS[(row + 1) % 3] ?? TIMBER);
    }
    k.box(w - 0.1, h - stone, d - 0.1, PLANKS, cx, (h + stone) / 2, cz);
  }
  return front;
}

/** The hall's sign: crossed axes over a board in the team color. */
function sign(k: Kit, team: number, x: number, y: number, z: number): void {
  k.box(0.42, 0.32, 0.04, team, x, y, z);
  for (const s of [-1, 1]) {
    k.box(0.04, 0.4, 0.03, TIMBER_FRESH, x, y, z + 0.03, [0, 0, s * 0.6]);
    k.box(0.1, 0.06, 0.03, STEEL, x + s * 0.12, y + 0.15, z + 0.04, [0, 0, s * 0.6]);
  }
}

const roofColor = (level: number): number => (level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH);

// ---------------------------------------------------------------- 1: axe house

/** A log hut with a chopping block out front, an axe rack from II and a log pile from III. */
function axeHouse(team: number): WoodcuttersModel {
  const d = new Dressing();
  const W = 2.6;
  const D = 1.8;
  const cz = -0.6;
  const body = (level: number): Kit => {
    const k = new Kit();
    const top = level >= 3 ? 2.1 : 1.6;
    const front = hutBody(k, level, W, D, cz, top);
    k.box(0.8, 1.2, 0.05, 0x2a1d12, -0.5, 0.6, front + 0.06);
    k.window(0.6, 1.0, front + 0.06, 'z+', 0.4);
    k.gable(D + 0.5, W + 0.4, top, 0.9, roofColor(level), 0, cz, 'x');
    sign(k, team, 0.6, 1.5, front + 0.08);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  choppingBlock(yard, 0.9, 1.0);
  d.from(1, yard);
  const two = new Kit();
  axeRack(two, -0.95, 0.42);
  d.from(2, two);
  const three = new Kit();
  logPile(three, -0.8, 1.15, 1.3, 3);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -1.45, 1.4, cz + D / 2 + 0.08, 0.26, 0.7));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.5, 1.5, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.4));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 2: sawpit shed

/** An open-fronted shed over a log on trestles with a two-man saw; planks stack up with the levels. */
function sawpitShed(team: number): WoodcuttersModel {
  const d = new Dressing();
  const W = 3.2;
  const D = 1.7;
  const cz = -0.7;
  const body = (level: number): Kit => {
    const k = new Kit();
    const h = level >= 3 ? 2.0 : 1.7;
    // Back wall and sides; the front stands open on posts.
    k.box(W, h, 0.15, level >= 4 ? STONE : PLANKS, 0, h / 2, cz - D / 2);
    for (const s of [-1, 1]) k.box(0.15, h, D, level >= 5 ? STONE : PLANKS, s * (W / 2), h / 2, cz);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) k.box(0.12, h, 0.12, TIMBER_DARK, x, h / 2, cz + D / 2);
    k.box(W + 0.3, 0.12, D + 0.5, roofColor(level), 0, h + 0.1, cz + 0.1, [-0.12, 0, 0]);
    sign(k, team, -1.0, h - 0.25, cz + D / 2 + 0.1);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const work = new Kit();
  sawingLog(work, 0.1, cz + 0.15);
  // The pit's rim under the log.
  work.box(1.6, 0.04, 0.6, 0x5a4330, 0.1, 0.02, cz + 0.15);
  d.from(1, work);
  const two = new Kit();
  plankStack(two, -0.9, 1.05, 3);
  d.from(2, two);
  const three = new Kit();
  plankStack(three, 0.75, 1.05, 5);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, 1.55, 1.5, cz + D / 2 + 0.1, 0.26, 0.7));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.75, 1.75, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.3));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 3: woodcutters' camp

/** A small hut beside a great stack of logs under a lean-to roof, a felling saw on the wall. */
function woodcuttersCamp(team: number): WoodcuttersModel {
  const d = new Dressing();
  const W = 2.0;
  const D = 1.8;
  const cx = -0.8;
  const cz = -0.5;
  const body = (level: number): Object3D => {
    const k = new Kit();
    const front = hutBody(k, level, W, D, cz, 1.6, cx);
    k.box(0.7, 1.2, 0.05, 0x2a1d12, cx - 0.3, 0.6, front + 0.06);
    k.gable(D + 0.4, W + 0.4, 1.6, 0.9, roofColor(level), cx, cz, 'z');
    sign(k, team, cx + 0.45, 1.35, front + 0.08);
    // A felling saw hung on the side wall facing +x.
    k.box(0.02, 0.1, 1.0, STEEL, cx + W / 2 + 0.03, 1.1, cz);
    // The log store: posts and a lean-to roof over stacked logs, deeper each level.
    const lx = 1.05;
    const rows = Math.min(2 + level, 6);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      k.box(0.08, 1.5, 0.08, level >= 4 ? STONE_DARK : TIMBER_DARK, lx + sx * 0.5, 0.75, cz + sz * 0.8);
    k.box(1.2, 0.08, 2.0, roofColor(level), lx, 1.55, cz, [0, 0, -0.15]);
    for (let r = 0; r < rows; r++)
      for (let j = 0; j < 4; j++)
        k.log(
          'z',
          cz - 0.75,
          cz + 0.75,
          0.1 + r * 0.19,
          lx - 0.33 + j * 0.22,
          0.095,
          LOGS[(r + j) % 3] ?? TIMBER,
        );
    return k.mesh();
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  choppingBlock(yard, -0.2, 1.05);
  d.from(1, yard);
  const two = new Kit();
  axe(two, -1.6, 0, 0.55, 0.1);
  axe(two, -1.45, 0, 0.55, -0.08);
  d.from(2, two);
  const three = new Kit();
  logPile(three, 1.0, 1.2, 1.2, 2);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -1.6, 1.4, cz + D / 2 + 0.08, 0.24, 0.6));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.8, 0.2, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.2));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 4: timber barn

/** A tall plank barn with wide doors, logs and a sawn-plank stack out front, a hoist beam from III. */
function timberBarn(team: number): WoodcuttersModel {
  const d = new Dressing();
  const W = 2.4;
  const D = 2.0;
  const cz = -0.5;
  const body = (level: number): Kit => {
    const k = new Kit();
    const h = level >= 3 ? 2.3 : 1.9;
    const front = cz + D / 2;
    const stone = level >= 5 ? h : level >= 4 ? 0.6 : 0;
    if (stone > 0) k.box(W, stone, D, STONE, 0, stone / 2, cz);
    if (stone < h) {
      k.box(W, h - stone, D, PLANKS, 0, (h + stone) / 2, cz);
      // Vertical boards and battens.
      for (let x = -W / 2 + 0.2; x < W / 2; x += 0.3)
        k.box(0.04, h - stone, 0.03, TIMBER_DARK, x, (h + stone) / 2, front + 0.02);
    }
    // Wide double doors, one ajar.
    k.box(0.5, 1.4, 0.05, TIMBER_DARK, -0.27, 0.7, front + 0.05);
    k.box(0.5, 1.4, 0.05, TIMBER_DARK, 0.4, 0.7, front + 0.22, [0, -0.7, 0]);
    k.box(0.06, 0.04, 0.5, IRON, -0.27, 1.1, front + 0.08, [0, Math.PI / 2, 0]);
    k.gable(W + 0.4, D + 0.4, h, 1.1, roofColor(level), 0, cz, 'z');
    sign(k, team, 0.8, 1.6, front + 0.06);
    if (level >= 3) {
      // A hoist beam over the loft door.
      k.box(0.1, 0.1, 0.7, TIMBER_DARK, 0, h + 0.55, front + 0.2);
      k.box(0.4, 0.4, 0.05, 0x2a1d12, 0, h + 0.3, front + 0.03);
      k.cyl(0.012, 0.5, 0xc9b48a, 0, h + 0.28, front + 0.5, undefined, 4);
    }
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  logPile(yard, -1.15, 1.0, 1.1, 2);
  d.from(1, yard);
  const two = new Kit();
  plankStack(two, 1.2, 0.9, 3, 0.9);
  d.from(2, two);
  const three = new Kit();
  choppingBlock(three, 1.35, 1.35);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -0.85, 1.6, cz + D / 2 + 0.06, 0.24, 0.6));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.4, 1.4, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- round 2: the camp with its trade around it
// (user on the camp: "don't just update the house, add a bit more stuff around
// related to wood cutting, maybe a saw, think more creatively"). Each research
// topic shows: Sharp Axes → a grindstone, Felling Saws → a saw rack, Sawpits → a sawpit.

const SAWDUST = 0xd9c08a;
const PIT = 0x2b2016;
const EARTH_RIM = 0x6a5038;

/** A grindstone for the axes: a wheel on a frame over a water trough, a crank. */
function grindstone(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) k.box(0.06, 0.55, 0.06, TIMBER_DARK, x, 0.28, z + s * 0.14);
  k.box(0.46, 0.14, 0.2, TIMBER, x, 0.1, z);
  k.box(0.4, 0.03, 0.16, 0x4a6a7a, x, 0.18, z);
  k.cyl(0.24, 0.08, 0xa49d90, x, 0.45, z, [Math.PI / 2, 0, 0], 12);
  k.cyl(0.02, 0.36, IRON, x, 0.45, z, [Math.PI / 2, 0, 0], 5);
  k.box(0.03, 0.16, 0.03, IRON, x, 0.38, z + 0.19);
  k.box(0.03, 0.03, 0.1, TIMBER_FRESH, x, 0.31, z + 0.23);
}

/** Two crosscut saws and a bow saw hung on a wall facing +x at (x, z). */
function sawRack(k: Kit, x: number, z: number): void {
  for (const [y, len] of [
    [1.15, 1.1],
    [0.85, 0.9],
  ] as const) {
    k.box(0.02, 0.13, len, STEEL, x, y, z);
    k.box(0.022, 0.03, len, IRON, x, y - 0.07, z);
    for (const s of [-1, 1])
      k.box(0.03, 0.2, 0.04, TIMBER_FRESH, x + 0.02, y + 0.05, z + s * (len / 2 + 0.02));
  }
  // The bow saw: a wooden frame with a thin blade.
  k.box(0.03, 0.03, 0.55, TIMBER, x + 0.02, 0.45, z - 0.1);
  k.box(0.02, 0.02, 0.55, STEEL, x + 0.02, 0.3, z - 0.1);
  for (const s of [-1, 1]) k.box(0.03, 0.2, 0.03, TIMBER, x + 0.02, 0.38, z - 0.1 + s * 0.27);
}

/** A sawpit along x: the dark pit, a frame over it, a log on it and the long pit saw standing in the cut. */
function sawpit(k: Kit, x: number, z: number, length = 1.5): void {
  k.box(length, 0.02, 0.5, PIT, x, 0.012, z);
  for (const s of [-1, 1]) k.box(length + 0.1, 0.08, 0.08, EARTH_RIM, x, 0.04, z + s * 0.29);
  for (const s of [-1, 1]) k.box(0.1, 0.1, 0.7, TIMBER_DARK, x + s * length * 0.38, 0.12, z);
  k.log('x', x - length / 2, x + length / 2, 0.3, z, 0.12, LOGS[1]);
  // A cut line already sawn into the log, the saw in it: blade, a tiller on top, a box handle below.
  k.box(0.5, 0.012, 0.25, SAWDUST, x + 0.35, 0.43, z);
  k.box(0.02, 1.4, 0.12, STEEL, x + 0.1, 0.55, z);
  k.box(0.04, 0.04, 0.34, TIMBER, x + 0.1, 1.27, z);
}

/** A pale heap of sawdust. */
function sawdust(k: Kit, x: number, z: number, r = 0.3): void {
  k.cone(r, r * 0.6, SAWDUST, x, r * 0.3, z, 8);
}

/** Split firewood stacked between end posts, ends out (+z), along x. */
function cordwood(k: Kit, x: number, z: number, length = 1.1, rows = 3): void {
  for (const s of [-1, 1])
    k.box(0.06, 0.2 + rows * 0.14, 0.06, TIMBER_DARK, x + s * (length / 2 + 0.04), 0.3, z);
  const n = Math.floor(length / 0.15);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < n; i++)
      k.log(
        'z',
        z - 0.18,
        z + 0.18,
        0.08 + r * 0.14,
        x - length / 2 + 0.08 + i * 0.15 + (r % 2) * 0.03,
        0.065,
        LOGS[(r + i) % 3] ?? TIMBER,
      );
}

/** A maul leaning on a split round, with iron wedges beside. */
function maulAndWedges(k: Kit, x: number, z: number): void {
  k.cyl(0.2, 0.3, BARK, x, 0.15, z, undefined, 8);
  k.box(0.05, 0.31, 0.4, TIMBER_FRESH, x, 0.155, z);
  k.box(0.04, 0.75, 0.04, TIMBER_FRESH, x + 0.24, 0.36, z, [0, 0, 0.25]);
  k.box(0.16, 0.12, 0.1, IRON, x + 0.15, 0.72, z, [0, 0, 0.25]);
  for (const dz of [-0.06, 0.06]) k.cone(0.04, 0.12, IRON, x - 0.3, 0.03, z + dz, 4, [0, 0, Math.PI / 2]);
}

/** Sheerlegs: three poles meeting at the top with a rope and a log lifted off the ground. */
function sheerlegs(k: Kit, x: number, z: number, h = 2.4): void {
  const R = 0.7;
  const L = Math.hypot(R, h);
  const t = Math.atan2(R, h);
  for (const a of [0.3, 0.3 + (2 * Math.PI) / 3, 0.3 + (4 * Math.PI) / 3]) {
    // Rotate the post by t about z, then by a about y: its top leans in toward the apex.
    const dx = -Math.sin(t) * Math.cos(a);
    const dy = Math.cos(t);
    const dz = Math.sin(t) * Math.sin(a);
    k.cyl(0.05, L, LOGS[0], x - (dx * L) / 2, h - (dy * L) / 2, z - (dz * L) / 2, [0, a, t], 6);
  }
  k.cyl(0.015, h - 1.3, 0xc9b48a, x, (h + 1.3) / 2, z, undefined, 4);
  k.box(0.18, 0.08, 0.08, IRON, x, 1.3, z);
  k.log('x', x - 0.6, x + 0.6, 1.18, z, 0.12, LOGS[2]);
}

/** A trunk on skids, half stripped of its bark (the stripped end pale), bark curls beside it. */
function debarkedTrunk(k: Kit, x0: number, x1: number, z: number): void {
  const mid = (x0 + x1) / 2;
  for (const x of [x0 + 0.3, x1 - 0.3]) k.box(0.12, 0.08, 0.6, TIMBER_DARK, x, 0.04, z);
  k.log('x', x0, mid, 0.24, z, 0.17, BARK);
  k.log('x', mid, x1, 0.24, z, 0.155, TIMBER_FRESH);
  // A drawknife on the stripped end.
  k.box(0.32, 0.02, 0.04, STEEL, mid + 0.35, 0.4, z);
  for (const s of [-1, 1]) k.box(0.03, 0.03, 0.12, TIMBER, mid + 0.35 + s * 0.17, 0.41, z + 0.05);
  for (let i = 0; i < 4; i++)
    k.box(0.28, 0.025, 0.08, BARK, mid + 0.1 + i * 0.22, 0.015, z + 0.3 + (i % 2) * 0.1, [0, i * 0.7, 0]);
}

/** A sawhorse with a log across it and a bow saw in the cut. */
function sawhorse(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) {
    k.box(0.05, 0.6, 0.05, TIMBER_DARK, x + s * 0.12, 0.28, z - 0.2, [0, 0, s * 0.35]);
    k.box(0.05, 0.6, 0.05, TIMBER_DARK, x + s * 0.12, 0.28, z + 0.2, [0, 0, s * 0.35]);
  }
  k.log('z', z - 0.5, z + 0.5, 0.6, x, 0.09, LOGS[0]);
  k.box(0.02, 0.02, 0.5, STEEL, x, 0.62, z + 0.2, [Math.PI / 2, 0, 0]);
  k.box(0.03, 0.45, 0.03, TIMBER, x, 0.85, z + 0.2);
}

/** The camp's hut at the back left with its saw rack on the side wall (all round-2 camps share it). */
function campHut(k: Kit, level: number, team: number): { front: number } {
  const W = 1.7;
  const D = 1.5;
  const cx = -1.05;
  const cz = -0.8;
  const front = hutBody(k, level, W, D, cz, 1.5, cx);
  k.box(0.6, 1.15, 0.05, 0x2a1d12, cx - 0.35, 0.58, front + 0.06);
  k.gable(W + 0.35, D + 0.4, 1.5, 0.85, roofColor(level), cx, cz, 'z');
  sign(k, team, cx + 0.4, 1.3, front + 0.08);
  sawRack(k, cx + W / 2 + 0.03, cz);
  return { front };
}

function campScaffold(d: Dressing): void {
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, -0.2, -1.55, -0.05, 2.1));
}

/** The camp with a log store, a grindstone and a sawpit out front; planks, cordwood and a maul come with the levels. */
function campSawpit(team: number): WoodcuttersModel {
  const d = new Dressing();
  const body = (level: number): Object3D => {
    const k = new Kit();
    campHut(k, level, team);
    // The log store at the back right, filling with every level.
    const lx = 1.15;
    const cz = -0.8;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      k.box(0.08, 1.4, 0.08, level >= 4 ? STONE_DARK : TIMBER_DARK, lx + sx * 0.6, 0.7, cz + sz * 0.6);
    k.box(1.4, 0.08, 1.5, roofColor(level), lx, 1.45, cz, [0.15, 0, 0]);
    const rows = Math.min(1 + level, 6);
    for (let r = 0; r < rows; r++)
      for (let j = 0; j < 5; j++)
        k.log(
          'x',
          lx - 0.55,
          lx + 0.55,
          0.1 + r * 0.19,
          cz - 0.4 + j * 0.2,
          0.095,
          LOGS[(r + j) % 3] ?? TIMBER,
        );
    return k.mesh();
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const one = new Kit();
  sawpit(one, 0.9, 0.55);
  sawdust(one, 1.65, 1.05, 0.22);
  choppingBlock(one, -1.35, 0.75);
  grindstone(one, -0.5, 0.45);
  d.from(1, one);
  const two = new Kit();
  plankStack(two, 0.75, 1.3, 3, 1.0);
  d.from(2, two);
  const three = new Kit();
  cordwood(three, -1.0, 1.35, 1.1, 3);
  d.from(3, three);
  const four = new Kit();
  maulAndWedges(four, -0.15, 1.2);
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -1.75, 1.35, -0.03, 0.22, 0.55));
  const five = new Kit();
  plankStack(five, 0.75, 1.3, 6, 1.0);
  sawdust(five, 1.7, 0.2, 0.18);
  d.from(5, five);
  campScaffold(d);
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** The camp where trunks come in: sheerlegs lifting a log, a trunk being stripped, a sawhorse and a grindstone. */
function fellingCamp(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    campHut(k, lv, team);
    d.only(lv, k);
  }
  const one = new Kit();
  debarkedTrunk(one, -0.4, 1.8, 0.75);
  sawhorse(one, -1.45, 0.95);
  logPile(one, 1.1, -1.15, 1.3, 2);
  d.from(1, one);
  const two = new Kit();
  grindstone(two, -0.65, 1.35);
  d.from(2, two);
  const three = new Kit();
  sheerlegs(three, 1.1, -0.85, 2.4);
  d.from(3, three);
  const four = new Kit();
  cordwood(four, 0.55, -0.1, 0.9, 2);
  sawdust(four, -0.95, 1.4, 0.16);
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -1.75, 1.35, -0.03, 0.22, 0.55));
  const five = new Kit();
  logPile(five, 1.1, -1.15, 1.3, 3);
  maulAndWedges(five, 1.5, 1.35);
  d.from(5, five);
  campScaffold(d);
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

export const WOODCUTTERS_VARIANTS: readonly WoodcuttersVariant[] = [
  {
    id: 'axe-house',
    name: 'Axe House',
    description:
      'A log hut with a chopping block and an axe bitten into it, an axe rack from II and a log pile from III; a loft at III, a stone footing at IV, stone at V.',
    round: 1,
    levels: 5,
    build: axeHouse,
  },
  {
    id: 'sawpit-shed',
    name: 'Sawpit Shed',
    description:
      'An open-fronted shed over a sawpit: a log on trestles with a two-man saw in the cut, stacks of sawn planks growing with the levels.',
    round: 1,
    levels: 5,
    build: sawpitShed,
  },
  {
    id: 'woodcutters-camp',
    name: "Woodcutters' Camp",
    description:
      'A small hut beside a lean-to log store that fills up with every level, a felling saw hung on the wall, a chopping block out front.',
    round: 1,
    levels: 5,
    build: woodcuttersCamp,
  },
  {
    id: 'timber-barn',
    name: 'Timber Barn',
    description:
      'A tall plank barn with wide doors, logs and sawn planks stacked out front, a hoist beam over the loft door from III.',
    round: 1,
    levels: 5,
    build: timberBarn,
  },
  {
    id: 'camp-sawpit',
    name: 'Camp & Sawpit',
    description:
      'The camp with its trade around it: a sawpit with a pit saw in the cut and sawdust, a grindstone for the axes, saws racked on the wall, a log store; planks, cordwood and a maul and wedges come with the levels.',
    round: 2,
    levels: 5,
    build: campSawpit,
  },
  {
    id: 'felling-camp',
    name: 'Felling Camp',
    description:
      'The camp where trunks come in: a trunk on skids half stripped of its bark, a sawhorse with a bow saw, saws on the wall, a grindstone from II, sheerlegs lifting a log from III, cordwood from IV.',
    round: 2,
    levels: 5,
    build: fellingCamp,
  },
];
