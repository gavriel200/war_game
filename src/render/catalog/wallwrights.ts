/**
 * Wallwright's Yard options (user: "a defenses building (walls, gates,
 * trenches, towers)"): where learners study the town's defenses, so every
 * look shows the work: sharpened stakes, a palisade panel, a gate on
 * trestles, a tower frame, wicker gabions, a spoil heap. Five levels each,
 * wood first (I–III timber, IV a stone footing, V stone). Everything stays
 * inside the sim footprint (3.8 x 3.2 m, `BUILDING_DEFS.wallwright`); door on +z.
 */
import { CylinderGeometry, type Group, type Object3D } from 'three';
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
} from './levelKit';
import type { VariantMeta } from './types';

export interface WallwrightModel {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
}

export interface WallwrightVariant extends VariantMeta {
  build(teamColor: number): WallwrightModel;
}

const PLANKS = 0x9a6e44;
const THATCH = 0xc9a24e;
const EARTH = 0x7a5a3a;
const WICKER = 0xa8844e;
const ROPE = 0xc9b48a;

/** A bundle of sharpened stakes lying along x at (x, z). */
function stakes(k: Kit, x: number, z: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const y = 0.06 + (i % 2) * 0.1;
    const dz = (i - (n - 1) / 2) * 0.1;
    k.cyl(0.05, 0.9, LOGS[i % 3] ?? TIMBER, x, y, z + dz, [0, 0, Math.PI / 2], 5);
    k.cone(0.05, 0.16, TIMBER_DARK, x + 0.53, y, z + dz, 5, [0, 0, -Math.PI / 2]);
  }
}

/** A sample palisade panel: pointed logs on two rails, standing along x. */
function palisadePanel(k: Kit, x: number, z: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const px = x + (i - (n - 1) / 2) * 0.16;
    const h = 1.0 + (i % 2) * 0.1;
    k.cyl(0.07, h, LOGS[i % 3] ?? TIMBER, px, h / 2, z, undefined, 6);
    k.cone(0.07, 0.18, TIMBER_DARK, px, h + 0.09, z, 6);
  }
  k.box(n * 0.16, 0.06, 0.05, TIMBER_DARK, x, 0.35, z + 0.08);
  k.box(n * 0.16, 0.06, 0.05, TIMBER_DARK, x, 0.8, z + 0.08);
}

/** A gate leaf lying on two trestles, half made. */
function gateOnTrestles(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) {
    k.box(0.06, 0.5, 0.06, TIMBER_DARK, x + s * 0.45, 0.25, z - 0.25);
    k.box(0.06, 0.5, 0.06, TIMBER_DARK, x + s * 0.45, 0.25, z + 0.25);
    k.box(0.06, 0.06, 0.6, TIMBER, x + s * 0.45, 0.5, z);
  }
  k.box(1.2, 0.06, 0.8, PLANKS, x, 0.56, z);
  k.box(1.2, 0.03, 0.06, IRON, x, 0.6, z - 0.2);
  k.box(1.2, 0.03, 0.06, IRON, x, 0.6, z + 0.2);
}

/** A wicker gabion (a basket filled with earth) at (x, z). */
function gabion(k: Kit, x: number, z: number): void {
  k.add(new CylinderGeometry(0.22, 0.24, 0.5, 8, 1, true), WICKER, [x, 0.25, z]);
  k.cyl(0.21, 0.06, EARTH, x, 0.47, z, undefined, 8);
}

/** A shovel and a pick leaning together. */
function tools(k: Kit, x: number, z: number): void {
  k.box(0.04, 1.0, 0.04, TIMBER, x, 0.5, z, [0.2, 0, 0.12]);
  k.box(0.16, 0.2, 0.02, IRON, x + 0.06, 0.08, z + 0.09, [0.2, 0, 0.12]);
  k.box(0.04, 0.9, 0.04, TIMBER, x + 0.15, 0.45, z, [0.2, 0, -0.15]);
  k.box(0.34, 0.04, 0.04, IRON, x + 0.08, 0.88, z - 0.08, [0, 0, -0.15]);
}

/** A lean shed body with the levels' walls: logs, then a stone footing (IV) and stone (V). */
function shedBody(k: Kit, level: number, w: number, d: number, cz: number, h: number): number {
  const front = cz + d / 2;
  const stone = level >= 5 ? h : level >= 4 ? 0.6 : 0;
  if (stone > 0) {
    k.box(w, stone, d, STONE, 0, stone / 2, cz);
    for (let y = 0.3; y < stone; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, 0, y, cz);
  }
  if (stone < h) {
    for (let row = 0, y = stone + 0.1; y < h; y += 0.2, row++) {
      k.log('x', -w / 2, w / 2, y, front, 0.1, LOGS[row % 3] ?? TIMBER);
      k.log('x', -w / 2, w / 2, y, cz - d / 2, 0.1, LOGS[(row + 1) % 3] ?? TIMBER);
    }
    k.box(w - 0.1, h - stone, d - 0.1, PLANKS, 0, (h + stone) / 2, cz);
  }
  return front;
}

/** The yard's sign: a crossed pair of stakes over a board in the team color. */
function sign(k: Kit, team: number, x: number, y: number, z: number): void {
  k.box(0.42, 0.32, 0.04, team, x, y, z);
  k.box(0.05, 0.42, 0.03, TIMBER_DARK, x, y, z + 0.03, [0, 0, 0.6]);
  k.box(0.05, 0.42, 0.03, TIMBER_DARK, x, y, z + 0.03, [0, 0, -0.6]);
}

// ---------------------------------------------------------------- 1: stake yard

/** A log shed with stacks of sharpened stakes and a sample palisade panel out front. */
function stakeYard(team: number): WallwrightModel {
  const d = new Dressing();
  const W = 2.6;
  const D = 1.8;
  const cz = -0.6;
  const body = (level: number): Kit => {
    const k = new Kit();
    const top = level >= 3 ? 2.2 : 1.6;
    const front = shedBody(k, level, W, D, cz, top);
    k.box(0.8, 1.2, 0.05, 0x2a1d12, -0.6, 0.6, front + 0.06);
    k.window(0.7, 1.0, front + 0.06, 'z+', 0.4);
    k.gable(D + 0.5, W + 0.4, top, 0.9, level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH, 0, cz, 'x');
    sign(k, team, 0.7, 1.55, front + 0.08);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  stakes(yard, -1.0, 0.85);
  palisadePanel(yard, 0.9, 1.05, 4);
  d.from(1, yard);
  const two = new Kit();
  stakes(two, -1.0, 1.25, 4);
  d.from(2, two);
  const three = new Kit();
  palisadePanel(three, 0.9, 1.35, 5);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -1.45, 1.4, cz + D / 2 + 0.08, 0.26, 0.7));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.5, 1.5, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.4));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 2: gatewright's shed

/** An open-fronted long shed where gates are made: a leaf on trestles, iron straps, a winch at III. */
function gatewrightsShed(team: number): WallwrightModel {
  const d = new Dressing();
  const W = 3.2;
  const D = 1.6;
  const cz = -0.75;
  const body = (level: number): Kit => {
    const k = new Kit();
    const h = level >= 3 ? 2.0 : 1.6;
    // Back wall and sides; the front stands open on posts.
    const stoneBack = level >= 4;
    k.box(W, h, 0.15, stoneBack ? STONE : PLANKS, 0, h / 2, cz - D / 2);
    for (const s of [-1, 1]) k.box(0.15, h, D, level >= 5 ? STONE : PLANKS, s * (W / 2), h / 2, cz);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) k.box(0.12, h, 0.12, TIMBER_DARK, x, h / 2, cz + D / 2);
    k.box(
      W + 0.3,
      0.12,
      D + 0.5,
      level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH,
      0,
      h + 0.1,
      cz + 0.1,
      [-0.12, 0, 0],
    );
    sign(k, team, -1.2, h - 0.25, cz + D / 2 + 0.1);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const work = new Kit();
  gateOnTrestles(work, 0.2, cz + 0.1);
  d.from(1, work);
  const two = new Kit();
  stakes(two, -1.0, 1.05, 4);
  d.from(2, two);
  // III: a winch on a frame for hanging the gates.
  const three = new Kit();
  for (const s of [-1, 1]) three.box(0.08, 1.4, 0.08, TIMBER_DARK, 1.2 + s * 0.3, 0.7, 1.0);
  three.box(0.7, 0.08, 0.08, TIMBER, 1.2, 1.4, 1.0);
  three.cyl(0.1, 0.5, ROPE, 1.2, 0.5, 1.0, [0, 0, Math.PI / 2], 8);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, 1.55, 1.5, cz + D / 2 + 0.1, 0.26, 0.7));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.75, 1.75, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.3));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 3: tower lodge

/** A small lodge beside a practice tower frame that rises with the levels. */
function towerLodge(team: number): WallwrightModel {
  const d = new Dressing();
  const W = 2.0;
  const D = 1.8;
  const cx = -0.8;
  const cz = -0.5;
  const body = (level: number): Object3D => {
    const k = new Kit();
    const g = new Kit();
    const front = shedBody(g, level, W, D, cz, 1.6);
    g.box(0.7, 1.2, 0.05, 0x2a1d12, 0, 0.6, front + 0.06);
    g.gable(D + 0.4, W + 0.4, 1.6, 0.9, level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH, 0, cz, 'z');
    sign(g, team, 0.55, 1.4, front + 0.08);
    const m = g.mesh();
    m.position.x = cx;
    // The practice tower: four posts, braces, a platform; taller each level.
    const th = 1.4 + level * 0.35;
    const tx = 1.05;
    const tz = -0.2;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      k.box(0.09, th, 0.09, level >= 4 ? STONE_DARK : TIMBER_DARK, tx + sx * 0.4, th / 2, tz + sz * 0.4);
    for (let y = 0.6; y < th - 0.2; y += 0.7) {
      k.box(0.88, 0.05, 0.05, TIMBER, tx, y, tz + 0.42);
      k.box(0.88, 0.05, 0.05, TIMBER, tx, y, tz - 0.42);
    }
    k.box(1.0, 0.08, 1.0, PLANKS, tx, th, tz);
    if (level >= 2) k.cone(0.75, 0.6, level >= 5 ? SLATE : SHINGLE, tx, th + 0.6, tz, 4, [0, Math.PI / 4, 0]);
    const out = k.mesh();
    out.add(m);
    return out;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  stakes(yard, -0.8, 0.95, 4);
  d.from(1, yard);
  const two = new Kit();
  tools(two, 0.35, 0.9);
  d.from(2, two);
  d.from(4, banner(new Kit(), team, -1.6, 1.4, cz + D / 2 + 0.08, 0.24, 0.6));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.8, 0.2, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.2));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 4: earthworks camp

/** A digger's hut by a spoil heap, gabions and tools: trenches and earthworks are learned here. */
function earthworksCamp(team: number): WallwrightModel {
  const d = new Dressing();
  const W = 2.4;
  const D = 1.8;
  const cz = -0.6;
  const body = (level: number): Kit => {
    const k = new Kit();
    const front = shedBody(k, level, W, D, cz, 1.5);
    k.box(0.75, 1.15, 0.05, 0x2a1d12, -0.4, 0.58, front + 0.06);
    k.window(0.7, 0.95, front + 0.06, 'z+', 0.35);
    k.gable(D + 0.5, W + 0.4, 1.5, 0.9, level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH, 0, cz, 'x');
    sign(k, team, 0.75, 1.35, front + 0.08);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const yard = new Kit();
  // A spoil heap and the tools that dug it.
  yard.add(new CylinderGeometry(0.15, 0.6, 0.45, 8), EARTH, [1.35, 0.22, 0.95]);
  tools(yard, -1.35, 0.75);
  d.from(1, yard);
  const two = new Kit();
  gabion(two, -0.6, 1.2);
  gabion(two, -0.1, 1.25);
  d.from(2, two);
  const three = new Kit();
  gabion(three, 0.4, 1.25);
  stakes(three, 1.0, 1.4, 3);
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -1.4, 1.35, cz + D / 2 + 0.08, 0.26, 0.7));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.4, 1.4, cz - D / 2 - 0.1, cz + D / 2 + 0.1, 2.2));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

export const WALLWRIGHT_VARIANTS: readonly WallwrightVariant[] = [
  {
    id: 'stake-yard',
    name: 'Stake Yard',
    description:
      'A log shed with stacks of sharpened stakes and a sample palisade panel out front; a loft at III, a stone footing at IV, stone at V.',
    round: 1,
    levels: 5,
    build: stakeYard,
  },
  {
    id: 'gatewrights-shed',
    name: "Gatewright's Shed",
    description:
      'An open-fronted long shed where gates are made: a gate leaf on trestles with iron straps, a winch for hanging them from III.',
    round: 1,
    levels: 5,
    build: gatewrightsShed,
  },
  {
    id: 'tower-lodge',
    name: 'Tower Lodge',
    description:
      'A small lodge beside a practice tower frame that rises a little with every level and gets a roof from II, stone posts from IV.',
    round: 1,
    levels: 5,
    build: towerLodge,
  },
  {
    id: 'earthworks-camp',
    name: 'Earthworks Camp',
    description:
      "A digger's hut by a spoil heap with shovels and picks, wicker gabions filling up from II: where trenches and earthworks are learned.",
    round: 1,
    levels: 5,
    build: earthworksCamp,
  },
];
