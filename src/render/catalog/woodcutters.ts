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
import { woodlandSawmill } from './woodlandSawmill';
import { type Group, type Object3D, SphereGeometry, TorusGeometry } from 'three';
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
import { DATA as LUMBERMILL } from '../prebuilt/data/lumbermill';
import { DATA as LUMBER } from '../prebuilt/data/lumber';
import { DATA as WHEELBARROW } from '../prebuilt/data/wheelbarrow';
import { prebuiltModel } from '../prebuilt/prebuilt';
import { DATA as HOME_B } from '../prebuilt/data/homeB';
import { DATA as LADDER } from '../prebuilt/data/ladder';
import { DATA as CRATE_LONG } from '../prebuilt/data/crateLong';
import { DATA as TENT } from '../prebuilt/data/tent';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import { PROPS } from '../prebuilt/data/fantasyProps';
import { paintedProp } from '../prebuilt/paintedProp';
import { enclosure, fenceFor, hoist, walker, worker } from './yardKit';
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

// ---------------------------------------------------------------- round 3: a lived-in sawyers' camp
// (user on Camp & Sawpit: "like this one but it needs more natural placement of all the
// elements, maybe bigger houses and better placement for it, and animations"). The hut
// fills the back of the plot (bigger, a porch over the door), the yard's work is set down
// at easy angles instead of in rows, and the work moves: the pit saw saws, the grindstone
// turns, smoke rises from II on (and a hoisted log sways at the Timber Yard).

/** A grindstone's frame and trough; the wheel turns on its own (see `grindWheel`). */
function grindstoneFrame(k: Kit): void {
  for (const s of [-1, 1]) k.box(0.06, 0.55, 0.06, TIMBER_DARK, 0, 0.28, s * 0.14);
  k.box(0.46, 0.14, 0.2, TIMBER, 0, 0.1, 0);
  k.box(0.4, 0.03, 0.16, 0x4a6a7a, 0, 0.18, 0);
  k.box(0.03, 0.16, 0.03, IRON, 0, 0.38, 0.19);
  k.box(0.03, 0.03, 0.1, TIMBER_FRESH, 0, 0.31, 0.23);
}

/** The grindstone's wheel and axle, turning slowly (an apprentice at the crank). */
function grindWheel(k: Kit): void {
  k.moving(0, 0.45, 0, { kind: 'spin', axis: 'z', speed: 2.4 }, (w) => {
    w.cyl(0.24, 0.08, 0xa49d90, 0, 0, 0, [Math.PI / 2, 0, 0], 12);
    w.cyl(0.02, 0.36, IRON, 0, 0, 0, [Math.PI / 2, 0, 0], 5);
    // A dark notch so the turning shows.
    w.box(0.06, 0.1, 0.085, 0x7d776c, 0.18, 0, 0);
  });
}

/** A sawpit along x with its pit saw going up and down in the cut. */
function workingSawpit(k: Kit, length = 1.6, phase = 0): void {
  k.box(length, 0.02, 0.52, PIT, 0, 0.012, 0);
  for (const s of [-1, 1]) k.box(length + 0.1, 0.08, 0.08, EARTH_RIM, 0, 0.04, s * 0.3);
  for (const s of [-1, 1]) k.box(0.1, 0.1, 0.72, TIMBER_DARK, s * length * 0.38, 0.12, 0);
  k.log('x', -length / 2, length / 2, 0.3, 0, 0.13, LOGS[1]);
  k.box(0.55, 0.012, 0.26, SAWDUST, 0.35, 0.44, 0);
  k.moving(
    0.1,
    0.62,
    0,
    { kind: 'slide', axis: 'y', amp: 0.2, period: 1.2 },
    (saw) => {
      saw.box(0.02, 1.4, 0.12, STEEL, 0, 0, 0);
      saw.box(0.04, 0.04, 0.36, TIMBER, 0, 0.72, 0);
      saw.box(0.04, 0.2, 0.04, TIMBER, 0, -0.62, 0.12);
    },
    phase,
  );
  sawdust(k, length / 2 + 0.15, -0.32, 0.2);
}

/** Wood chips around a block. */
function chips(k: Kit, n = 6): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const r = 0.3 + (i % 3) * 0.12;
    k.box(0.1, 0.02, 0.05, TIMBER_FRESH, Math.cos(a) * r, 0.01, Math.sin(a) * r, [0, a, 0]);
  }
}

/**
 * The sawyers' hut: `w` x `d` log walls `h` high (stone footing IV, stone V), a
 * porch on two posts over the door, a chimney from II, saws on the side wall.
 * Built around (0, 0), door toward +z.
 */
function sawyersHut(k: Kit, level: number, team: number, w: number, d: number, h: number): void {
  const front = hutBody(k, level, w, d, 0, h);
  k.box(0.62, 1.25, 0.05, 0x2a1d12, -w * 0.18, 0.63, front + 0.06);
  k.window(w * 0.25, h * 0.6, front + 0.06, 'z+', 0.42);
  k.gable(w + 0.4, d + 0.45, h, 1.0, roofColor(level), 0, 0, 'z');
  // The porch: a little roof on two posts, a bench under it.
  for (const s of [-1, 1])
    k.cyl(0.05, h * 0.82, TIMBER_DARK, -w * 0.18 + s * 0.5, (h * 0.82) / 2, front + 0.62, undefined, 6);
  k.box(1.3, 0.06, 0.75, roofColor(level), -w * 0.18, h * 0.86, front + 0.34, [0.28, 0, 0]);
  sign(k, team, w * 0.25, h + 0.05, front + 0.1);
  sawRack(k, w / 2 + 0.03, 0);
  if (level >= 2) {
    // Taller at V, to clear the upper floor's roof.
    const top = h + (level >= 5 ? 2.3 : 1.0);
    k.box(0.34, top, 0.34, STONE, -w / 2 + 0.3, top / 2, -d * 0.2);
    k.box(0.4, 0.08, 0.4, STONE_DARK, -w / 2 + 0.3, top, -d * 0.2);
    k.smoke(-w / 2 + 0.3, top + 0.05, -d * 0.2, 0xc8c4bc, 0.7);
  }
}

/**
 * The sawyers' home growing with the hall (user: "there is no real evolution of
 * the buildings"): an open lean-to at I, a small log hut at II, the porch hut
 * with a chimney at III, taller on a stone footing with a dormer at IV, a
 * jettied plaster upper floor under slate at V. Built around (0, 0), door +z.
 */
function growingHut(k: Kit, level: number, team: number): void {
  if (level === 1) {
    for (const [x, z, h] of [
      [-0.9, -0.6, 1.7],
      [0.6, -0.6, 1.7],
      [-0.9, 0.55, 1.25],
      [0.6, 0.55, 1.25],
    ] as const)
      k.cyl(0.06, h, LOGS[0], x, h / 2, z, undefined, 6);
    k.box(1.8, 0.08, 1.45, THATCH, -0.15, 1.5, 0, [-0.33, 0, 0]);
    k.box(1.4, 0.06, 0.3, TIMBER, -0.15, 0.4, -0.35);
    for (const x of [-0.65, 0.35]) k.box(0.06, 0.4, 0.26, TIMBER_DARK, x, 0.2, -0.35);
    axeRack(k, -0.15, -0.62, 2);
    sign(k, team, 0.35, 1.2, 0.6);
    return;
  }
  if (level === 2) {
    const front = hutBody(k, 2, 1.9, 1.5, -0.2, 1.5, -0.2);
    k.box(0.6, 1.2, 0.05, 0x2a1d12, -0.45, 0.6, front + 0.06);
    k.gable(1.9 + 0.35, 1.5 + 0.4, 1.5, 0.9, roofColor(2), -0.2, -0.2, 'z');
    sign(k, team, 0.25, 1.3, front + 0.08);
    sawRack(k, 0.78, -0.2);
    return;
  }
  const h = level >= 4 ? 2.0 : 1.8;
  sawyersHut(k, level, team, 2.4, 1.85, h);
  if (level === 4) {
    // A dormer window in the roof's front slope.
    k.box(0.5, 0.45, 0.4, PLANKS, 0.25, h + 0.45, 0.45);
    k.window(0.25, h + 0.45, 0.66, 'z+', 0.3);
    k.gable(0.6, 0.55, h + 0.67, 0.3, roofColor(level), 0.25, 0.48, 'z');
  }
  if (level >= 5) {
    // A jettied upper floor: plaster in a timber frame, out over the logs, slate on top.
    k.box(2.6, 1.0, 2.05, 0xece2c8, 0, h + 0.5, 0);
    for (const x of [-1.3, -0.45, 0.45, 1.3]) k.box(0.1, 1.0, 0.08, TIMBER_DARK, x, h + 0.5, 1.04);
    k.box(2.64, 0.1, 2.09, TIMBER_DARK, 0, h + 0.03, 0);
    k.window(-0.85, h + 0.55, 1.05, 'z+', 0.38);
    k.window(0.85, h + 0.55, 1.05, 'z+', 0.38);
    k.gable(2.6 + 0.4, 2.05 + 0.45, h + 1.0, 1.0, roofColor(level), 0, 0, 'z');
  }
}

/** A log store lean-to (open front toward +z), filling with the levels. */
function logStore(k: Kit, level: number, w = 1.2, d = 1.0): void {
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    k.box(
      0.08,
      sz < 0 ? 1.35 : 1.1,
      0.08,
      level >= 4 ? STONE_DARK : TIMBER_DARK,
      (sx * w) / 2,
      sz < 0 ? 0.68 : 0.55,
      (sz * d) / 2,
    );
  k.box(w + 0.25, 0.07, d + 0.3, roofColor(level), 0, 1.28, 0, [-0.22, 0, 0]);
  const rows = Math.min(1 + level, 5);
  for (let r = 0; r < rows; r++)
    for (let j = 0; j < 4; j++)
      k.log(
        'x',
        -w / 2 + 0.08,
        w / 2 - 0.08,
        0.1 + r * 0.19,
        -d / 2 + 0.2 + j * 0.2,
        0.095,
        LOGS[(r + j) % 3] ?? TIMBER,
      );
}

function sawyersScaffold(d: Dressing): void {
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, 0.6, -1.6, 0.1, 2.5));
}

/** Camp & Sawpit, lived in: a bigger hut at the back, the work set down at easy angles, moving. */
function sawyersLodge(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-0.5, -0.52, 0.06, (h) => growingHut(h, lv, team));
    k.group(1.38, -0.85, -0.05, (s) => logStore(s, lv, 0.85, 1.0));
    d.only(lv, k);
  }
  const one = new Kit();
  one.group(0.75, 0.95, 0.38, (k) => workingSawpit(k));
  one.group(-1.45, 0.98, 0.5, (k) => {
    choppingBlock(k, 0, 0);
    chips(k);
  });
  one.group(-0.45, 1.25, -0.3, (k) => {
    grindstoneFrame(k);
    grindWheel(k);
  });
  d.from(1, one);
  const two = new Kit();
  two.group(1.5, 0.05, -0.12, (k) => plankStack(k, 0, 0, 3, 0.8));
  d.from(2, two);
  const three = new Kit();
  // Firewood stacked under the porch.
  three.group(-1.42, 0.62, 0.1, (k) => cordwood(k, 0, 0, 0.6, 3));
  d.from(3, three);
  const four = new Kit();
  four.group(0.1, 1.2, 0.9, (k) => maulAndWedges(k, 0, 0));
  d.from(4, four);
  d.from(4, banner(new Kit(), team, 0.55, 1.55, 0.35, 0.22, 0.5));
  const five = new Kit();
  five.group(1.5, 0.05, -0.12, (k) => plankStack(k, 0, 0, 6, 0.8));
  d.from(5, five);
  sawyersScaffold(d);
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Sheerlegs with the hoisted log swaying a little on its rope. */
function swayingSheerlegs(k: Kit, h = 2.3): void {
  const R = 0.65;
  const L = Math.hypot(R, h);
  const t = Math.atan2(R, h);
  for (const a of [0.3, 0.3 + (2 * Math.PI) / 3, 0.3 + (4 * Math.PI) / 3]) {
    const dx = -Math.sin(t) * Math.cos(a);
    const dy = Math.cos(t);
    const dz = Math.sin(t) * Math.sin(a);
    k.cyl(0.05, L, LOGS[0], -(dx * L) / 2, h - (dy * L) / 2, -(dz * L) / 2, [0, a, t], 6);
  }
  k.moving(0, h, 0, { kind: 'swing', axis: 'x', amp: 0.08, period: 3.4 }, (rope) => {
    rope.cyl(0.015, h - 1.3, 0xc9b48a, 0, -(h - 1.3) / 2, 0, undefined, 4);
    rope.box(0.18, 0.08, 0.08, IRON, 0, -(h - 1.3), 0);
    rope.log('x', -0.6, 0.6, -(h - 1.18), 0, 0.12, LOGS[2]);
  });
}

/** The camp as a timber yard: the hut on the right, a covered sawpit on the left, sheerlegs at the back. */
function timberYardCamp(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(0.66, -0.58, -0.1, (h) => sawyersHut(h, lv, team, 2.2, 1.8, 1.75));
    // A shed roof on posts over the sawpit, open on all sides.
    k.group(-0.95, 0.55, 0.22, (r) => {
      for (const [x, z] of [
        [-0.85, -0.45],
        [0.85, -0.45],
        [-0.85, 0.5],
        [0.85, 0.5],
      ] as const)
        r.cyl(
          0.05,
          z < 0 ? 1.75 : 1.5,
          lv >= 4 ? STONE_DARK : TIMBER_DARK,
          x,
          z < 0 ? 0.88 : 0.75,
          z,
          undefined,
          6,
        );
      r.box(2.0, 0.07, 1.25, roofColor(lv), 0, 1.66, 0.03, [0.22, 0, 0]);
    });
    d.only(lv, k);
  }
  const one = new Kit();
  one.group(-0.95, 0.55, 0.22, (k) => workingSawpit(k, 1.5, 0.4));
  one.group(1.45, 1.1, -0.6, (k) => {
    grindstoneFrame(k);
    grindWheel(k);
  });
  one.group(0.35, 1.3, 0.3, (k) => {
    choppingBlock(k, 0, 0);
    chips(k, 5);
  });
  d.from(1, one);
  const two = new Kit();
  two.group(-1.35, -1.15, 0.08, (k) => logPile(k, 0, 0, 1.1, 2));
  d.from(2, two);
  const three = new Kit();
  three.group(-0.45, -1.05, 0, (k) => swayingSheerlegs(k));
  d.from(3, three);
  const four = new Kit();
  four.group(1.75, 0.2, Math.PI / 2 - 0.1, (k) => cordwood(k, 0, 0, 0.9, 3));
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -0.2, 1.6, 0.9, 0.22, 0.5));
  const five = new Kit();
  five.group(-1.35, -1.15, 0.08, (k) => logPile(k, 0, 0, 1.1, 3));
  five.group(-1.6, 1.35, 0.4, (k) => plankStack(k, 0, 0, 4, 0.7));
  d.from(5, five);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -0.5, 1.9, -1.6, 0.4, 2.5));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- ready-made (user: "check out
// prebuilt models… keep our style; take a prebuilt model and edit it"). KayKit's lumbermill (CC0)
// in our colours, its saw blade turning, with our level dressing on top: timber piles, a
// barrow, the banner, stone at the higher levels.

function readyLumbermill(team: number): WoodcuttersModel {
  const d = new Dressing();
  d.from(
    1,
    prebuiltModel(
      LUMBERMILL,
      team,
      { fit: { w: 3.3, d: 2.9 }, yaw: READY_YAW, swatches: SHINGLE_ROOFS },
      {
        building_lumbermill_saw_blue: { kind: 'spin', axis: 'x', speed: 5 },
      },
    ),
  );
  const pile = (x: number, z: number, yaw: number): Object3D => {
    const o = prebuiltModel(LUMBER, team, { scale: 1.4, yaw, swatches: SHINGLE_ROOFS });
    o.position.set(x, 0, z);
    return o;
  };
  d.from(2, pile(1.35, 1.15, 0.3));
  const barrow = prebuiltModel(WHEELBARROW, team, { scale: 1.5, yaw: -0.6, swatches: SHINGLE_ROOFS });
  barrow.position.set(-1.3, 0, 1.2);
  d.from(3, barrow);
  d.from(4, banner(new Kit(), team, -1.7, 1.4, 0.9, 0.22, 0.55));
  const footing = new Kit();
  footing.box(3.5, 0.12, 0.5, STONE, 0, 0.06, -1.3);
  d.from(4, footing);
  d.from(5, pile(-1.35, -1.15, -0.2));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.6, 1.6, -1.4, 0.6, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Turns KayKit's buildings so their front faces +z (our door side). */
const READY_YAW = 0;

// ---------------------------------------------------------------- more ideas that grow
// (user: "I like the ideas, please show more… the saw is not spinning right, and there is no
// real evolution of the buildings").

const SAW_TURNS = { building_lumbermill_saw_blue: { kind: 'spin', axis: 'x', speed: 5 } } as const;

/**
 * Forest Sawmill (ready-made, KayKit CC0, in our colours), a new building each level: a tent
 * camp (I), a log cabin with a sawpit (II), the sawmill with its blade turning (III), bigger
 * on a stone footing (IV), under slate with crates and a ladder (V).
 */
function forestSawmill(team: number): WoodcuttersModel {
  const d = new Dressing();
  const tent = readyProp(TENT, team, -0.9, -0.6, 0.3, 2.3);
  d.only(1, tent);
  const camp = new Kit();
  camp.group(0.6, 0.6, 0.4, (k) => {
    choppingBlock(k, 0, 0);
    chips(k);
  });
  camp.group(0.9, -0.9, 0.1, (k) => logPile(k, 0, 0, 1.2, 2));
  d.when((l) => l <= 2, camp);
  const cabin = readyBody(HOME_B, team, 2.2, 2.0, { roof: SHINGLE_ROOFS });
  cabin.position.set(-0.75, 0, -0.5);
  d.only(2, cabin);
  const pit = new Kit();
  pit.group(0.75, 0.95, 0.3, (k) => workingSawpit(k, 1.4));
  d.only(2, pit);
  const mill = (w: number, roof: readonly number[]): Object3D =>
    readyBody(LUMBERMILL, team, w, w * 0.88, { roof, motions: SAW_TURNS });
  d.only(3, mill(2.9, SHINGLE_ROOFS));
  d.only(4, mill(3.3, SHINGLE_ROOFS));
  d.from(5, mill(3.4, SLATE_ROOFS));
  const footing = new Kit();
  footing.box(3.5, 0.14, 3.0, STONE, 0, 0.07, 0);
  for (let x = -1.6; x <= 1.61; x += 0.4) footing.box(0.02, 0.15, 3.02, STONE_DARK, x, 0.075, 0);
  d.from(4, footing);
  d.from(3, readyProp(LUMBER, team, 1.4, 1.2, 0.3, 1.3));
  d.from(4, readyProp(WHEELBARROW, team, -1.35, 1.2, -0.5, 1.3));
  d.from(4, banner(new Kit(), team, -1.75, 1.55, -0.4, 0.22, 0.55));
  d.from(5, readyProp(CRATE_LONG, team, -1.35, -1.2, 0.1, 1.1));
  d.from(5, readyProp(LADDER, team, 1.5, -1.0, -0.4, 1.4));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.7, 1.7, -1.5, 1.0, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/**
 * Woodsmen's Longhouse: a log longhouse along the back that grows a bay longer every level
 * (and a stone footing at IV, a hoist and slate at V), an open sawing shed in front that
 * fills with work as the hall learns.
 */
function woodsmensLonghouse(team: number): WoodcuttersModel {
  const d = new Dressing();
  const lengths = [1.5, 2.1, 2.7, 3.2, 3.5];
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const w = lengths[lv - 1] ?? 2;
    const cx = -1.9 + 0.12 + w / 2;
    const h = lv >= 4 ? 1.7 : 1.5;
    const front = hutBody(k, lv, w, 1.5, -0.8, h, cx);
    k.box(0.6, 1.15, 0.05, 0x2a1d12, cx - w / 2 + 0.55, 0.58, front + 0.06);
    for (let x = cx - w / 2 + 1.2; x < cx + w / 2 - 0.3; x += 0.75)
      k.window(x, h * 0.6, front + 0.06, 'z+', 0.36);
    k.gable(1.5 + 0.45, w + 0.35, h, 0.95, roofColor(lv), cx, -0.8, 'x');
    sign(k, team, cx - w / 2 + 0.55, 1.35, front + 0.1);
    if (lv >= 5) {
      // A hoist beam over a loft door at the gable end.
      k.box(0.5, 0.4, 0.06, PLANKS, cx + w / 2 - 0.4, h + 0.35, front + 0.04);
      k.box(0.1, 0.1, 0.8, TIMBER_DARK, cx + w / 2 - 0.4, h + 0.75, front + 0.3);
      k.cyl(0.012, 0.6, 0xc9b48a, cx + w / 2 - 0.4, h + 0.42, front + 0.65, undefined, 4);
    }
    if (lv >= 2) k.smoke(cx - w / 2 + 0.35, h + 1.05, -1.0, 0xc8c4bc, 0.6);
    if (lv >= 2) {
      k.box(0.3, h + 1.0, 0.3, STONE, cx - w / 2 + 0.35, (h + 1.0) / 2, -1.0);
    }
    d.only(lv, k);
  }
  // The open sawing shed out front: posts and a roof from II, the work under it.
  const shed = (lv: number): Kit => {
    const k = new Kit();
    k.group(0.75, 0.85, 0.12, (g) => {
      for (const [x, z] of [
        [-0.85, -0.5],
        [0.85, -0.5],
        [-0.85, 0.5],
        [0.85, 0.5],
      ] as const)
        g.cyl(0.05, 1.45, lv >= 4 ? STONE_DARK : TIMBER_DARK, x, 0.72, z, undefined, 6);
      g.box(2.0, 0.07, 1.3, roofColor(lv), 0, 1.5, 0, [0.18, 0, 0]);
    });
    return k;
  };
  for (let lv = 2; lv <= 5; lv++) d.only(lv, shed(lv));
  const one = new Kit();
  one.group(0.75, 0.85, 0.12, (k) => sawhorse(k, -0.3, 0));
  one.group(-1.3, 1.1, 0.4, (k) => {
    choppingBlock(k, 0, 0);
    chips(k, 5);
  });
  d.from(1, one);
  const three = new Kit();
  three.group(0.75, 0.85, 0.12, (k) => workingSawpit(k, 1.3, 0.2));
  d.from(3, three);
  const four = new Kit();
  four.group(-0.45, 1.35, 0, (k) => cordwood(k, 0, 0, 0.8, 3));
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -1.75, 1.4, 0.2, 0.22, 0.5));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, 1.7, -1.6, 0.0, 2.3));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- the sawmill as a work yard
// (user on Forest Sawmill: "I really like this type, but like the wallwright's yard make it a
// yard of tools and working stations related to wood, and improve on that"). The mill stands
// at the back; the yard in front fills with stations as the hall grows, ready-made pieces
// (Quaternius Fantasy Props, CC0) beside our own moving ones.

/** A ready-made prop if the kit has it (an empty group otherwise, so a missing piece can't break a build). */
function prop(name: string, x: number, z: number, yaw = 0, scale = 0.6, y = 0): Object3D {
  const data = PROPS[name];
  return data ? paintedProp(data, x, z, yaw, scale, y) : new Kit().mesh();
}

function forestSawmillYard(team: number): WoodcuttersModel {
  const d = new Dressing();
  // The building, a new one each level, at the back of the yard.
  const tent = readyProp(TENT, team, -0.9, -0.95, 0.3, 2.0);
  d.only(1, tent);
  const cabin = readyBody(HOME_B, team, 1.9, 1.7, { roof: SHINGLE_ROOFS });
  cabin.position.set(-0.85, 0, -0.75);
  d.only(2, cabin);
  const mill = (w: number, roof: readonly number[]): Object3D => {
    const o = readyBody(LUMBERMILL, team, w, w * 0.88, { roof, motions: SAW_TURNS });
    o.position.set(-0.55, 0, -0.55);
    return o;
  };
  d.only(3, mill(2.3, SHINGLE_ROOFS));
  d.only(4, mill(2.5, SHINGLE_ROOFS));
  d.from(5, mill(2.6, SLATE_ROOFS));
  // Stations, from the first camp on: the chopping block and logs waiting.
  const camp = new Kit();
  camp.group(-1.45, 1.1, 0.5, (k) => {
    choppingBlock(k, 0, 0);
    chips(k);
  });
  camp.group(1.3, -1.15, 0.12, (k) => logPile(k, 0, 0, 1.0, 2));
  d.from(1, camp);
  // II: the sawpit with its saw going, a carpenter's workbench.
  const pit = new Kit();
  pit.group(0.55, 1.05, 0.12, (k) => workingSawpit(k, 1.3));
  d.from(2, pit);
  d.from(2, prop('Workbench', 1.45, 0.05, -Math.PI / 2, 0.55));
  d.from(2, prop('Axe_Bronze', 1.42, 0.1, 0.3, 0.55, 0.5));
  // III: sharpening (the grindstone) and an axe rack on pegs.
  d.from(3, prop('Whetstone', -0.25, 1.35, 0.4, 0.5));
  d.from(3, prop('Peg_Rack', 1.75, -0.45, -Math.PI / 2, 0.6, 0.85));
  const posts = new Kit();
  for (const z of [-0.8, -0.1]) posts.cyl(0.04, 1.0, TIMBER_DARK, 1.82, 0.5, z, undefined, 5);
  d.from(3, posts);
  // IV: a log cart, rope and a barrel; the banner.
  d.from(4, prop('Stall_Cart_Empty', -1.45, 0.1, Math.PI / 2, 0.38));
  d.from(4, readyProp(LUMBER, team, -1.45, 0.15, Math.PI / 2, 0.9));
  d.from(4, prop('Rope_1', 0.35, 0.45, 0.3, 0.6));
  d.from(4, prop('Barrel', 1.6, 1.25, 0, 0.5));
  d.from(4, banner(new Kit(), team, 1.0, 1.55, -1.35, 0.22, 0.55));
  // V: a second bench with drawers of tools, crates of finished boards.
  d.from(5, prop('Workbench_Drawers', 1.45, 0.05, -Math.PI / 2, 0.9, 0.5));
  d.from(5, prop('Crate_Wooden', 1.55, -1.25, 0.2, 0.45));
  d.from(5, readyProp(LUMBER, team, 0.4, -1.3, 0.05, 1.0));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.8, 0.7, -1.55, 0.4, 2.4));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- the timber yard, grown step by step
// (user on Forest Sawmill: "do more steps in the evolution and make it more like a yard… something
// around it that is wood related, and more changes from 3 to 5"). A fenced yard whose fence and
// building grow every level, with people at work and a new wood trade at each step.

const CHARCOAL = 0x3a3028;
const TURF = 0x6a7a3a;

/** A charcoal clamp: a turf-covered mound of stacked wood, smoking (V). */
function charcoalClamp(k: Kit, x: number, z: number): void {
  k.add(new SphereGeometry(0.42, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), TURF, [x, 0, z], undefined, 0.1);
  k.box(0.18, 0.14, 0.05, CHARCOAL, x, 0.08, z + 0.4);
  k.smoke(x, 0.45, z, 0x9a948a, 0.5);
  for (let i = 0; i < 4; i++)
    k.box(
      0.1,
      0.05,
      0.08,
      CHARCOAL,
      x + 0.5 + (i % 2) * 0.1,
      0.03 + Math.floor(i / 2) * 0.05,
      z + 0.2 - i * 0.08,
    );
}

/** An open drying shed on four posts, boards stacked to season under it (more each level). */
function dryingShed(k: Kit, level: number): void {
  for (const [x, z] of [
    [-0.4, -0.45],
    [0.4, -0.45],
    [-0.4, 0.45],
    [0.4, 0.45],
  ] as const)
    k.cyl(0.04, 1.3, level >= 5 ? STONE_DARK : TIMBER_DARK, x, 0.65, z, undefined, 6);
  k.box(1.0, 0.06, 1.1, roofColor(level), 0, 1.33, 0, [0, 0, 0.2]);
  for (let layer = 0; layer < (level >= 5 ? 6 : 4); layer++) {
    for (let j = 0; j < 3; j++)
      k.box(0.68, 0.035, 0.14, TIMBER_FRESH, 0, 0.1 + layer * 0.075, -0.25 + j * 0.25);
    k.box(0.05, 0.03, 0.8, TIMBER_DARK, -0.25, 0.08 + layer * 0.075, 0);
    k.box(0.05, 0.03, 0.8, TIMBER_DARK, 0.25, 0.08 + layer * 0.075, 0);
  }
}

function timberYard(team: number): WoodcuttersModel {
  const d = new Dressing();
  const yard = { minX: -1.84, maxX: 1.84, minZ: -1.54, maxZ: 1.54 };
  const gate = [-0.15, 0.55] as const;
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), yard, gate));
  // The building at the back, a new one each level.
  d.only(1, readyProp(TENT, team, -1.0, -0.95, 0.3, 1.9));
  const cabin = readyBody(HOME_B, team, 1.8, 1.6, { roof: SHINGLE_ROOFS });
  cabin.position.set(-0.95, 0, -0.75);
  d.only(2, cabin);
  const mill = (w: number, roof: readonly number[], x: number): Object3D => {
    const o = readyBody(LUMBERMILL, team, w, w * 0.88, { roof, motions: SAW_TURNS });
    o.position.set(x, 0, -0.62);
    return o;
  };
  d.only(3, mill(2.1, SHINGLE_ROOFS, -0.75));
  d.only(4, mill(2.3, SHINGLE_ROOFS, -0.65));
  d.from(5, mill(2.4, SLATE_ROOFS, -0.6));
  const footing = new Kit();
  footing.box(2.5, 0.12, 2.1, STONE, -0.62, 0.06, -0.62);
  d.from(4, footing);
  // I: felling camp — the chopping block with a man splitting, logs waiting.
  const camp = new Kit();
  camp.group(-1.35, 1.0, 0.5, (k) => {
    choppingBlock(k, 0, 0);
    chips(k);
  });
  worker(camp, -0.95, 0.95, -Math.PI / 2, 'axe', 1, team);
  d.from(1, camp);
  const logs = new Kit();
  logs.group(1.3, -1.1, 0.1, (k) => logPile(k, 0, 0, 0.9, 2));
  d.when((l) => l <= 4, logs);
  // II: the sawpit with its saw going, a carpenter's bench.
  const pit = new Kit();
  pit.group(0.75, 1.0, 0.08, (k) => workingSawpit(k, 1.2));
  d.from(2, pit);
  d.from(2, prop('Workbench', 1.5, 0.1, -Math.PI / 2, 0.5));
  const bench = new Kit();
  worker(bench, 1.05, 0.1, Math.PI / 2, 'hammer', 2, team);
  d.from(2, bench);
  // III: sharpening at the grindstone, axes on pegs, planks stacked by the mill.
  const grind = new Kit();
  grind.group(-0.3, 0.45, 0.2, (k) => {
    grindstoneFrame(k);
    grindWheel(k);
  });
  worker(grind, -0.3, 0.88, Math.PI, 'lift', 3, team);
  d.from(3, grind);
  const rack = new Kit();
  axeRack(rack, 1.3, -0.2, 3);
  d.from(3, rack);
  const planks = new Kit();
  plankStack(planks, 0.55, -1.25, 4, 0.9);
  d.from(3, planks);
  // IV: a drying shed for the boards, sheerlegs lifting a log onto the pit, the banner, a log cart.
  const shed = new Kit();
  shed.group(1.3, -0.85, 0, (k) => dryingShed(k, 4));
  d.only(4, shed);
  const shed5 = new Kit();
  shed5.group(1.3, -0.85, 0, (k) => dryingShed(k, 5));
  d.from(5, shed5);
  const lift = new Kit();
  hoist(lift, 0.25, 1.05, 1.9, (g, y) => g.log('x', -0.4, 0.4, y - 0.1, 0, 0.1, LOGS[0]));
  d.from(4, lift);
  d.from(4, banner(new Kit(), team, -1.75, 1.45, -1.35, 0.22, 0.55, Math.PI / 2));
  d.only(4, prop('Stall_Cart_Empty', -1.4, 0.2, Math.PI / 2, 0.34));
  d.only(4, readyProp(LUMBER, team, -1.4, 0.25, Math.PI / 2, 0.8));
  // V: charcoal burning in a smoking clamp, crates of finished boards, a tool bench, a fourth hand.
  const clamp = new Kit();
  charcoalClamp(clamp, -1.45, 0.2);
  d.from(5, clamp);
  d.from(5, prop('Workbench_Drawers', 1.35, 0.95, -Math.PI / 2, 0.6, 0));
  d.from(5, prop('Crate_Wooden', -1.55, -1.3, 0.2, 0.4));
  const sweeper = new Kit();
  worker(sweeper, -0.7, 1.25, 0.6, 'sweep', 4, team);
  d.from(5, sweeper);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.8, 0.55, -1.5, 0.35, 2.4));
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
  {
    id: 'sawyers-lodge',
    name: "Sawyers' Lodge",
    description:
      'Camp & Sawpit lived in, and the hut grows: an open lean-to (I), a small log hut (II), the porch hut with a smoking chimney (III), taller on stone with a dormer (IV), a jettied upper floor under slate (V); the work set down at easy angles (sawpit, chopping block and chips, grindstone), and it moves: the pit saw saws and the grindstone turns. Planks, cordwood, a maul and the banner come with the levels.',
    round: 3,
    levels: 5,
    build: sawyersLodge,
  },
  {
    id: 'timber-yard-camp',
    name: 'Timber Yard Camp',
    description:
      'The camp turned round: the hut on the right, the sawpit under its own shed roof on the left with the saw going, the grindstone turning by the door, and sheerlegs at the back (III) with a hoisted log swaying on its rope. Logs, cordwood and planks pile up with the levels.',
    round: 3,
    levels: 5,
    build: timberYardCamp,
  },
  {
    id: 'ready-lumbermill',
    name: 'Ready-made Lumbermill',
    description:
      'A finished lumbermill model (KayKit, free CC0) repainted in our palette, its big saw blade turning, with our level dressing added: a timber pile (II), a barrow (III), the banner and a stone footing (IV), a second pile (V). A first try of building on finished models.',
    round: 4,
    levels: 5,
    build: readyLumbermill,
  },
  {
    id: 'forest-sawmill',
    name: 'Forest Sawmill',
    description:
      'Ready-made (KayKit, CC0) in our colours, and a new building every level: a tent camp with a chopping block (I), a log cabin with a sawpit (II), the sawmill with its blade turning (III), bigger on a stone footing with the banner (IV), under slate with crates and a ladder (V).',
    round: 4,
    levels: 5,
    build: forestSawmill,
  },
  {
    id: 'woodsmens-longhouse',
    name: "Woodsmen's Longhouse",
    description:
      'A log longhouse along the back that grows a bay longer every level (a stone footing at IV, a hoist over the loft door and slate at V), and an open sawing shed in front: a sawhorse at I, the roof at II, a working sawpit at III, cordwood and the banner at IV.',
    round: 4,
    levels: 5,
    build: woodsmensLonghouse,
  },
  {
    id: 'forest-sawmill-yard',
    name: 'Forest Sawmill Yard',
    description:
      'Your Forest Sawmill as a work yard: the building (tent, cabin, then the mill with its saw turning) at the back, and wood stations in front that come with the levels: chopping block and logs (I), a working sawpit and a carpenter’s workbench (II), a grindstone and an axe rack (III), a log cart, rope and barrel with the banner (IV), a tool bench and crates of boards (V). Ready-made props (Quaternius, CC0) in our colours.',
    round: 5,
    levels: 5,
    build: forestSawmillYard,
  },
  {
    id: 'timber-yard',
    name: 'Timber Yard',
    description:
      'Your Forest Sawmill grown into a fenced timber yard, a clear step every level and people at work: I a tent camp, pegged out with rope, a man splitting at the chopping block; II the log cabin, a wattle fence, the sawpit with its saw going and a carpenter hammering at the bench; III the sawmill (blade turning), a rail fence with gate posts, a grindstone being turned, axes on pegs, planks stacked; IV the mill on a stone footing behind a palisade, a drying shed of seasoning boards, sheerlegs swinging a log onto the pit, a log cart and the banner; V slate roofs, a stone wall, a smoking charcoal clamp where the cart stood, a tool bench and crates of boards, someone sweeping.',
    round: 6,
    levels: 5,
    build: timberYard,
  },
  {
    id: 'water-sawmill',
    name: 'Water Sawmill',
    description:
      'Built onto your Forest Sawmill on the bigger plot: a mill race along the back with a big waterwheel turning on the mill’s side (II on; a sluice gate at IV), a log deck with skids up to the saw floor and a jib crane swinging logs onto it (III on), a log landing, stacks of boards, a drying shed (IV), the mill bigger each level, on stone at IV, slate at V. People at work: a woodsman splitting, carriers walking logs in and boards out, a sawyer at the deck.',
    round: 7,
    levels: 5,
    build: waterSawmill,
  },
  {
    id: 'timber-hall',
    name: 'Timber Hall',
    description:
      'A great timber-framed hall of our own, raised across the levels: the bare frame with braces and king posts (I), the roof on (II), boarded back and half walls with a frame saw working inside (III), a stone plinth and a travelling crane running a log along its beam (IV), slate, a loft door and banner with a jib crane in the yard (V). In front: the log landing, a woodsman, carriers with boards, the sawpit, a log cart.',
    round: 7,
    levels: 5,
    build: timberHall,
  },
  {
    id: 'log-landing',
    name: 'Log Landing',
    description:
      'The yard is a log landing: great piles of logs on the left that grow every level (a second pile from III), a log slide down to the mill with a log sliding down it (II on), a derrick swinging logs off the pile (III on), the sawmill at the back right (a tent at I), woodsmen splitting and hauling, boards stacked and loaded (IV).',
    round: 7,
    levels: 5,
    build: logLanding,
  },
  {
    id: 'woodland-sawmill',
    name: 'Woodland Sawmill',
    description:
      'Forest Sawmill made by hand, and nothing carried from one level to the next: each level a different way of turning trees into timber, with its own building, stations and people. I a felling camp (a lean-to of boughs, a fire, a woodcutter cutting up a felled log, axes in a stump); II a sawyers’ cabin (a log cabin with a turf roof, a sawpit with the long saw going, a firewood stack, a man splitting rounds, a skid of logs); III a saw shed (an open timbered shed over a frame saw with its blade going, a log deck, boards drying); IV a gin mill (a plank mill on stone, the saw driven by a gin a man walks round, a jib crane swinging logs, a carter); V a timber hall (stone and timber under slate, a smoking drying kiln, a cart loaded with planks, a clerk tallying, the sign).',
    round: 8,
    levels: 5,
    build: woodlandSawmill,
  },
];

// ---------------------------------------------------------------- round 7: the bigger plot
// (user on Forest Sawmill: "if needed make bigger; it doesn't seem like you changed much of the
// structure you kept reusing, please think how you can build something like that or on it to
// improve even more, and add some crane for wood… workers not cubes"). 5.6 x 4.6 m. These build
// onto the mill (a waterwheel on its race, a log deck up to its saw floor, wings) or raise a
// timber hall of our own, with cranes that swing logs and people at work.

const WOOD_PLOT = { minX: -2.73, maxX: 2.73, minZ: -2.23, maxZ: 2.23 };
const WATER = 0x4a7a9a;

/** A mill race (a plank-lined channel of water) along x at z, and a waterwheel turning in it at x. */
function millRace(k: Kit, x0: number, x1: number, z: number, wheelX: number, r = 0.7): void {
  k.box(x1 - x0, 0.05, 0.5, WATER, (x0 + x1) / 2, 0.02, z);
  for (const s of [-1, 1]) k.box(x1 - x0, 0.18, 0.06, PLANKS, (x0 + x1) / 2, 0.09, z + s * 0.28);
  for (const s of [-1, 1]) k.box(0.1, r + 0.4, 0.1, TIMBER_DARK, wheelX, (r + 0.4) / 2, z + s * 0.32);
  k.moving(wheelX, r + 0.15, z, { kind: 'spin', axis: 'z', speed: -1.1 }, (w) => {
    for (const s of [-1, 1]) w.add(new TorusGeometry(r, 0.035, 5, 18), TIMBER, [0, 0, s * 0.14]);
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * Math.PI * 2;
      w.box(0.08, 0.22, 0.32, PLANKS, Math.cos(t) * r, Math.sin(t) * r, 0, [0, 0, t]);
      w.box(r * 2, 0.04, 0.04, TIMBER_DARK, 0, 0, 0, [0, 0, t]);
    }
    w.cyl(0.08, 0.4, TIMBER_DARK, 0, 0, 0, [Math.PI / 2, 0, 0], 8);
  });
}

/**
 * A jib crane: a mast with a boom that turns to and fro, a log swinging from its tip (the boom
 * reach `reach`, the log `len` long). Built round (x, z).
 */
function jibCrane(k: Kit, x: number, z: number, h: number, reach: number, len = 0.9, yaw = 0): void {
  k.group(x, z, yaw, (c) => {
    c.cyl(0.09, h, TIMBER_DARK, 0, h / 2, 0, undefined, 8);
    for (const s of [-1, 1]) c.box(0.06, h * 0.55, 0.06, TIMBER, s * 0.28, h * 0.27, 0, [0, 0, s * 0.35]);
    c.moving(0, h, 0, { kind: 'swing', axis: 'y', amp: 1.1, period: 7 }, (b) => {
      b.box(reach + 0.3, 0.1, 0.1, TIMBER, reach / 2 - 0.15, 0, 0);
      b.box(0.08, 0.5, 0.08, TIMBER_DARK, 0, 0.2, 0);
      b.box(reach, 0.02, 0.02, 0xc9b48a, reach / 2, 0.22, 0, [0, 0, -0.38]);
      b.moving(reach - 0.1, -0.05, 0, { kind: 'swing', axis: 'x', amp: 0.12, period: 2.6 }, (r) => {
        r.cyl(0.012, h * 0.45, 0xc9b48a, 0, -h * 0.22, 0, undefined, 4);
        r.log('z', -len / 2, len / 2, -h * 0.46, 0, 0.11, LOGS[0]);
      });
    });
  });
}

/** A log deck: a ramp of planks up to a raised floor at `y`, logs waiting on it. */
function logDeck(k: Kit, x: number, z: number, w: number, y: number): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.1, y, 0.1, TIMBER_DARK, x + sx * (w / 2 - 0.05), y / 2, z + sz * 0.45);
  k.box(w, 0.08, 1.0, PLANKS, x, y, z);
  // Skids down to the ground for rolling logs up.
  for (const s of [-1, 1])
    k.box(0.08, 0.08, 1.4, TIMBER, x + s * (w / 2 - 0.2), y / 2, z + 1.15, [Math.atan2(y, 1.4), 0, 0]);
  for (let i = 0; i < 2; i++)
    k.log('x', x - w / 2 + 0.15, x + w / 2 - 0.15, y + 0.13, z - 0.2 + i * 0.3, 0.11, LOGS[i] ?? TIMBER);
}

/** A great stack of logs (the landing). */
function bigLogPile(k: Kit, x: number, z: number, len: number, rows: number): void {
  for (let r = 0; r < rows; r++)
    for (let j = 0; j < rows - r + 1; j++)
      k.log(
        'x',
        x - len / 2,
        x + len / 2,
        0.14 + r * 0.24,
        z - (rows - r) * 0.13 + j * 0.26,
        0.13,
        LOGS[(r + j) % 3] ?? TIMBER,
      );
}

function waterSawmill(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), WOOD_PLOT, [0.6, 1.5]));
  // The building: a cabin by the stream (I), the sawmill (II on) bigger each level, slate at V.
  const cabin = readyBody(HOME_B, team, 1.8, 1.6, { roof: SHINGLE_ROOFS });
  cabin.position.set(-1.0, 0, -0.9);
  d.only(1, cabin);
  const mill = (w: number, roof: readonly number[]): Object3D => {
    const o = readyBody(LUMBERMILL, team, w, w * 0.88, { roof, motions: SAW_TURNS });
    o.position.set(-1.0, 0, -0.9);
    return o;
  };
  d.when((l) => l === 2 || l === 3, mill(2.4, SHINGLE_ROOFS));
  d.only(4, mill(2.7, SHINGLE_ROOFS));
  d.from(5, mill(2.8, SLATE_ROOFS));
  d.from(
    4,
    (() => {
      const k = new Kit();
      k.box(2.9, 0.14, 2.5, STONE, -1.0, 0.07, -0.9);
      return k;
    })(),
  );
  // The race along the back and its wheel on the mill's side (II on); a sluice gate at IV.
  const race = new Kit();
  millRace(race, -2.7, 2.7, -2.0, 0.55);
  d.from(2, race);
  const stream = new Kit();
  stream.box(5.4, 0.04, 0.5, WATER, 0, 0.02, -2.0);
  d.only(1, stream);
  const sluice = new Kit();
  for (const s of [-1, 1]) sluice.box(0.08, 0.9, 0.08, TIMBER_DARK, 1.8, 0.45, -2.0 + s * 0.3);
  sluice.box(0.08, 0.5, 0.56, PLANKS, 1.8, 0.4, -2.0);
  d.from(4, sluice);
  // The log deck up to the saw floor (III), the jib crane swinging logs onto it (III on).
  const deck = new Kit();
  logDeck(deck, 1.0, -0.6, 1.4, 0.55);
  jibCrane(deck, 2.15, 0.35, 2.2, 1.3, 0.9, Math.PI);
  d.from(3, deck);
  // Logs in, boards out: the landing (I on), board stacks (II on), a drying shed (IV).
  const landing = new Kit();
  bigLogPile(landing, 1.6, 1.55, 1.6, 3);
  landing.group(-2.1, 1.3, 0.5, (g) => {
    choppingBlock(g, 0, 0);
    chips(g);
  });
  d.from(1, landing);
  const boards = new Kit();
  plankStack(boards, -0.6, 1.4, 4, 1.0);
  plankStack(boards, -0.6, 1.85, 3, 1.0);
  d.from(2, boards);
  const shed = new Kit();
  shed.group(-2.2, -0.1, Math.PI / 2, (g) => dryingShed(g, 5));
  d.from(4, shed);
  // People: a woodsman splitting (I), carriers walking logs in and boards out (II, IV), a sawyer at the deck (III).
  const people = new Kit();
  worker(people, -1.75, 1.2, -Math.PI / 2, 'axe', 1, team);
  d.from(1, people);
  const carry = new Kit();
  walker(
    carry,
    [
      [1.6, 0.9],
      [0.9, 0.3],
      [-0.2, 0.7],
      [-0.6, 1.0],
    ],
    true,
    2,
    team,
  );
  d.from(2, carry);
  const sawyer = new Kit();
  worker(sawyer, 1.0, 0.35, Math.PI, 'lift', 3, team);
  d.from(3, sawyer);
  const carry2 = new Kit();
  walker(
    carry2,
    [
      [-0.6, 1.6],
      [0.2, 2.0],
      [2.4, 2.0],
      [2.4, 0.9],
    ],
    true,
    4,
    team,
  );
  d.from(4, carry2);
  d.from(4, banner(new Kit(), team, -2.65, 1.5, 0.5, 0.24, 0.6, Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.5, 0.5, -2.2, 0.5, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** A timber-framed hall raised across the levels: frame, roof, half walls, stone plinth, full walls and loft. */
function timberHallBody(k: Kit, team: number, level: number): void {
  const x0 = -2.5;
  const x1 = 1.1;
  const z0 = -2.05;
  const z1 = -0.35;
  const h = 1.9;
  const stone = level >= 4;
  if (stone) k.box(x1 - x0 + 0.1, 0.35, z1 - z0 + 0.1, STONE, (x0 + x1) / 2, 0.17, (z0 + z1) / 2);
  const base = stone ? 0.35 : 0;
  const bays = 4;
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays;
    for (const z of [z0, z1]) k.box(0.14, h - base, 0.14, TIMBER_DARK, x, base + (h - base) / 2, z);
    // Braces.
    k.box(0.07, 0.6, 0.07, TIMBER_DARK, x + 0.18, h - 0.3, z0 + 0.02, [0, 0, -0.7]);
  }
  for (const z of [z0, z1]) k.box(x1 - x0 + 0.2, 0.14, 0.14, TIMBER_DARK, (x0 + x1) / 2, h, z);
  // Tie beams and king posts.
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays;
    k.box(0.12, 0.12, z1 - z0, TIMBER_DARK, x, h, (z0 + z1) / 2);
    k.box(0.08, 0.6, 0.08, TIMBER_DARK, x, h + 0.3, (z0 + z1) / 2);
  }
  if (level >= 2)
    k.gable(
      z1 - z0 + 0.5,
      x1 - x0 + 0.4,
      h,
      0.85,
      level >= 5 ? SLATE : SHINGLE,
      (x0 + x1) / 2,
      (z0 + z1) / 2,
      'x',
    );
  if (level >= 3) {
    // Back wall boarded, half walls at the front.
    k.box(x1 - x0, h - base, 0.06, PLANKS, (x0 + x1) / 2, base + (h - base) / 2, z0);
    k.box(x1 - x0, 0.6, 0.06, PLANKS, (x0 + x1) / 2, base + 0.3, z1);
  }
  if (level >= 5) {
    // A loft with a hoist door in the gable.
    k.box(0.5, 0.5, 0.05, 0x2a1d12, x1 + 0.03, h + 0.25, (z0 + z1) / 2, [0, Math.PI / 2, 0]);
    banner(k, team, (x0 + x1) / 2, h - 0.1, z1 + 0.05, 0.4, 0.8);
  }
}

function timberHall(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), WOOD_PLOT, [-0.4, 0.5]));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    timberHallBody(k, team, lv);
    d.only(lv, k);
  }
  // Inside the hall: a frame saw with its blade going (II on), a log on the travelling crane (IV on).
  const saw = new Kit();
  saw.group(-1.2, -1.2, 0, (g) => {
    for (const s of [-1, 1]) g.box(0.08, 1.4, 0.08, TIMBER_DARK, s * 0.4, 0.7, 0);
    g.box(0.9, 0.08, 0.08, TIMBER_DARK, 0, 1.4, 0);
    g.log('x', -0.9, 0.9, 0.35, 0, 0.15, LOGS[1]);
    g.moving(0, 0.75, 0, { kind: 'slide', axis: 'y', amp: 0.18, period: 0.9 }, (b) => {
      b.box(0.7, 0.06, 0.04, TIMBER, 0, 0.35, 0);
      b.box(0.02, 0.7, 0.03, STEEL, 0, 0, 0);
    });
  });
  worker(saw, -0.5, -1.2, -Math.PI / 2, 'saw', 1, team);
  d.from(2, saw);
  const crane = new Kit();
  crane.box(3.6, 0.1, 0.12, TIMBER, -0.7, 1.75, -0.8);
  crane.moving(-0.7, 1.7, -0.8, { kind: 'slide', axis: 'x', amp: 1.2, period: 8 }, (t) => {
    t.box(0.3, 0.12, 0.25, TIMBER_DARK, 0, 0, 0);
    t.cyl(0.012, 0.7, 0xc9b48a, 0, -0.35, 0, undefined, 4);
    t.log('z', -0.4, 0.4, -0.75, 0, 0.11, LOGS[0]);
  });
  d.from(4, crane);
  // The yard in front: a log landing and sawhorses (I), board stacks (II), the sawpit (III), cart (IV).
  const yard = new Kit();
  bigLogPile(yard, 1.9, -1.4, 1.4, 3);
  yard.group(0.2, 1.2, 0.3, (g) => sawhorse(g, 0, 0));
  worker(yard, -2.0, 1.0, Math.PI / 2, 'axe', 2, team);
  yard.group(-2.4, 1.0, 0, (g) => choppingBlock(g, 0, 0));
  d.from(1, yard);
  const two = new Kit();
  plankStack(two, 1.9, 0.4, 4, 1.0);
  plankStack(two, 1.9, 0.9, 3, 1.0);
  walker(
    two,
    [
      [1.6, -0.9],
      [1.6, 0.6],
      [0.4, 0.4],
      [0.4, -0.2],
    ],
    true,
    3,
    team,
  );
  d.from(2, two);
  const pit = new Kit();
  pit.group(-0.3, 1.6, 0.05, (g) => workingSawpit(g, 1.4));
  d.from(3, pit);
  d.from(4, prop('Stall_Cart_Empty', 2.2, 1.6, Math.PI / 2, 0.34));
  d.from(4, readyProp(LUMBER, team, 2.2, 1.65, Math.PI / 2, 0.8));
  const five = new Kit();
  jibCrane(five, 1.4, -0.3, 2.2, 1.0);
  d.from(5, five);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.65, 1.25, -2.2, -0.2, 2.7));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

function logLanding(team: number): WoodcuttersModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), WOOD_PLOT, [1.4, 2.4]));
  // The mill at the back right, growing; the landing fills the left.
  const mill = (w: number, roof: readonly number[]): Object3D => {
    const o = readyBody(LUMBERMILL, team, w, w * 0.88, { roof, motions: SAW_TURNS });
    o.position.set(1.3, 0, -1.0);
    return o;
  };
  d.only(1, readyProp(TENT, team, 1.4, -1.2, 0.2, 2.0));
  d.when((l) => l >= 2 && l <= 4, mill(2.2, SHINGLE_ROOFS));
  d.from(5, mill(2.4, SLATE_ROOFS));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    bigLogPile(k, -1.6, -1.4, 1.8, Math.min(5, 2 + lv));
    if (lv >= 3) bigLogPile(k, -1.6, 0.2, 1.8, lv);
    d.only(lv, k);
  }
  // A log slide down from the landing to the mill (II on), a log sliding down it.
  const chute = new Kit();
  chute.box(2.2, 0.06, 0.5, TIMBER, -0.1, 0.5, -0.4, [0, 0, -0.25]);
  for (const s of [-1, 1])
    chute.box(2.2, 0.15, 0.05, TIMBER_DARK, -0.1, 0.56, -0.4 + s * 0.26, [0, 0, -0.25]);
  for (const x of [-1.0, 0.8]) chute.box(0.08, 0.8, 0.08, TIMBER_DARK, x, 0.4, -0.4);
  chute.moving(-0.1, 0.62, -0.4, { kind: 'slide', axis: 'x', amp: 0.9, period: 3.5 }, (l) => {
    l.log('x', -0.35, 0.35, 0, 0, 0.1, LOGS[0]);
  });
  d.from(2, chute);
  // The derrick swinging logs off the pile (III on).
  const derrick = new Kit();
  jibCrane(derrick, -0.2, 0.9, 2.4, 1.5, 1.1);
  d.from(3, derrick);
  const people = new Kit();
  worker(people, -0.5, 1.6, Math.PI, 'axe', 1, team);
  people.group(-0.5, 1.2, 0, (g) => {
    choppingBlock(g, 0, 0);
    chips(g);
  });
  d.from(1, people);
  const haul = new Kit();
  walker(
    haul,
    [
      [-2.3, 1.3],
      [-0.9, 1.0],
      [0.6, 1.4],
      [0.6, 2.0],
      [-2.3, 2.0],
    ],
    true,
    2,
    team,
  );
  d.from(2, haul);
  const four = new Kit();
  plankStack(four, 2.0, 1.4, 4, 1.0);
  worker(four, 1.2, 1.4, Math.PI / 2, 'lift', 5, team);
  d.from(4, four);
  d.from(4, banner(new Kit(), team, 2.68, 1.5, 0.4, 0.24, 0.6, -Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), 0.0, 2.6, -2.2, 0.2, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
