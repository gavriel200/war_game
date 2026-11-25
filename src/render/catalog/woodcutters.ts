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
];
