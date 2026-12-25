/**
 * Wallwright's Yard options (user: "a defenses building (walls, gates,
 * trenches, towers)"): where learners study the town's defenses, so every
 * look shows the work: sharpened stakes, a palisade panel, a gate on
 * trestles, a tower frame, wicker gabions, a spoil heap. Five levels each,
 * wood first (I–III timber, IV a stone footing, V stone). Everything stays
 * inside the sim footprint (3.8 x 3.2 m, `BUILDING_DEFS.wallwright`); door on +z.
 */
import { provingGround } from './provingGround';
import { CylinderGeometry, Group, type Object3D } from 'three';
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
import { PROPS } from '../prebuilt/data/fantasyProps';
import { paintedProp } from '../prebuilt/paintedProp';
import type { VariantMeta } from './types';
import { enclosure, fenceFor, type FenceKind, hoist, worker } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';
import { treadwheelCrane } from './workYards';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import type { PrebuiltData } from '../prebuilt/prebuilt';
import { DATA as SMITHY } from '../prebuilt/data/blacksmith';
import { DATA as TENT_DATA } from '../prebuilt/data/tent';
import { DATA as WALL_STRAIGHT } from '../prebuilt/data/wallStraight';
import { DATA as WALL_GATE_DATA } from '../prebuilt/data/wallGate';
import { DATA as TOWER_BASE } from '../prebuilt/data/towerBase';

export interface WallwrightModel {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
  /**
   * The owner's researched techs (sim TechIds): yards whose samples follow
   * the research show each defense once it is learned, better with each step.
   */
  setTechs?(techs: readonly string[]): void;
}

/** The yard's topics in a plausible order, for previews: what is known at each level (lab). */
export const SAMPLE_TECHS_BY_LEVEL: readonly (readonly string[])[] = [
  [],
  ['fences', 'trenches'],
  ['fences', 'trenches', 'palisades', 'watchtowers'],
  ['fences', 'trenches', 'palisades', 'watchtowers', 'gates', 'stakedTrenches'],
  ['fences', 'trenches', 'palisades', 'watchtowers', 'gates', 'stakedTrenches', 'wallWalks'],
];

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
function shedBody(k: Kit, level: number, w: number, d: number, cz: number, h: number, cx = 0): number {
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

// ---------------------------------------------------------------- round 2: the camp showing what is learned
// (user on the earthworks camp: "like this one but missing some more details
// related to what is made from this building's research"). The yard teaches
// Fences, Palisades, Wall-walks, Gates, Watchtowers, Trenches and Staked
// Trenches, so each one stands here as a sample.

const DITCH = 0x3b2b1c;

/** A ridge of earth along z (a triangular prism, apex up), `w` wide at the foot, `h` tall. */
function earthRidge(k: Kit, x: number, z0: number, z1: number, w: number, h: number): void {
  const g = new CylinderGeometry(w / 1.732, w / 1.732, z1 - z0, 3);
  g.scale(1, 1, h / (0.75 * (w / 1.732) * 2));
  k.add(g, EARTH, [x, h / 3, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]);
}

/** A ditch along z with stakes leaning out of its far side (a staked trench), `staked` or plain. */
function ditch(k: Kit, x: number, z0: number, z1: number, staked: boolean): void {
  k.box(0.42, 0.02, z1 - z0, DITCH, x, 0.012, (z0 + z1) / 2);
  for (const s of [-1, 1]) k.box(0.06, 0.06, z1 - z0, EARTH, x + s * 0.24, 0.03, (z0 + z1) / 2);
  if (!staked) return;
  for (let z = z0 + 0.15; z < z1; z += 0.22) {
    k.cyl(0.03, 0.6, LOGS[0], x + 0.05, 0.18, z, [0, 0, -0.75], 5);
    k.cone(0.03, 0.1, TIMBER_DARK, x + 0.26, 0.42, z, 5, [0, 0, -0.75]);
  }
}

/** A palisade along z standing at `base`, pointed logs, with a gap for a gate between `gate` z's. */
function palisadeAlongZ(
  k: Kit,
  x: number,
  z0: number,
  z1: number,
  base: number,
  gate: readonly [number, number] | null,
): void {
  let i = 0;
  for (let z = z0; z <= z1; z += 0.15, i++) {
    if (gate && z > gate[0] && z < gate[1]) continue;
    const h = 1.1 + (i % 2) * 0.1;
    k.cyl(0.07, h, LOGS[i % 3] ?? TIMBER, x, base + h / 2, z, undefined, 6);
    k.cone(0.07, 0.18, TIMBER_DARK, x, base + h + 0.09, z, 6);
  }
  k.box(0.05, 0.06, z1 - z0, TIMBER_DARK, x - 0.09, base + 0.75, (z0 + z1) / 2);
}

/** A wall-walk behind a palisade: a plank deck on posts along z with a ladder at its end. */
function wallWalk(k: Kit, x: number, z0: number, z1: number, h: number): void {
  for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 2) k.box(0.07, h, 0.07, TIMBER_DARK, x, h / 2, z);
  k.box(0.4, 0.05, z1 - z0 + 0.1, PLANKS, x + 0.1, h, (z0 + z1) / 2);
  // The ladder leaning on the deck's near end.
  for (const s of [-1, 1])
    k.box(0.04, h + 0.3, 0.04, TIMBER, x - 0.3, (h + 0.3) / 2, z1 + 0.1 + s * 0.13, [0, 0, -0.3]);
  for (let y = 0.2; y < h; y += 0.22)
    k.box(0.03, 0.03, 0.26, TIMBER, x - 0.3 + y * 0.31 - h * 0.15, y, z1 + 0.1);
}

/** A wattle hurdle (a woven fence panel) along x on stakes. */
function hurdle(k: Kit, x: number, z: number, w = 1.0): void {
  for (let i = 0; i <= 4; i++)
    k.cyl(0.025, 0.75, TIMBER_DARK, x - w / 2 + (i * w) / 4, 0.37, z, undefined, 5);
  for (let r = 0; r < 5; r++) k.box(w, 0.07, 0.05, WICKER, x, 0.12 + r * 0.12, z + (r % 2 ? 0.02 : -0.02));
}

/** A small watchtower frame: four posts, braces, a platform and a pointed roof. */
function towerFrame(k: Kit, x: number, z: number, h = 2.2, s = 0.6): void {
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    k.box(0.08, h, 0.08, TIMBER_DARK, x + (dx * s) / 2, h / 2, z + (dz * s) / 2);
  k.box(s + 0.2, 0.06, s + 0.2, PLANKS, x, h * 0.75, z);
  for (const dz of [-1, 1]) k.box(s, 0.05, 0.05, TIMBER, x, h * 0.4, z + (dz * s) / 2, [0, 0, 0.6]);
  k.cone((s + 0.3) * 0.75, 0.6, SHINGLE, x, h + 0.3, z, 4, [0, Math.PI / 4, 0]);
}

/** A hut at the back left for the round-2 camps; returns its front z. */
function campHut(k: Kit, level: number, team: number): number {
  const cx = -0.85;
  const cz = -0.8;
  const W = 2.0;
  const D = 1.5;
  const front = shedBody(k, level, W, D, cz, 1.5, cx);
  k.box(0.7, 1.15, 0.05, 0x2a1d12, cx - 0.4, 0.58, front + 0.06);
  k.window(cx + 0.45, 0.95, front + 0.06, 'z+', 0.35);
  k.gable(D + 0.45, W + 0.35, 1.5, 0.85, level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH, cx, cz, 'x');
  sign(k, team, cx + 0.45, 1.45 + 0.2, front + 0.1);
  return front;
}

function hutScaffold(d: Dressing): void {
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, 0.2, -1.6, 0.0, 2.2));
}

/**
 * The digger's camp beside a cut-through sample of the town's defenses along
 * its right side: a staked ditch, the bank, the palisade on it and the
 * wall-walk behind; a gate in it from III, a wattle fence from II, a tower frame at V.
 */
function rampartSection(team: number): WallwrightModel {
  const d = new YardDressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    campHut(k, lv, team);
    d.add((l) => l === lv, k);
  }
  const z0 = -0.6;
  const z1 = 1.45;
  // The cut-through grows with the research (user: "update with technology"): the ditch with
  // Trenches (staked with Staked Trenches), the bank and palisade with Palisades (a rail fence
  // before, with Fences), a gate with Gates, the wall-walk and the tower once learned.
  const marked = new Kit();
  pegLine(marked, 1.62, z0, z1);
  d.add((_l, _u, has) => !has('trenches'), marked);
  for (const staked of [false, true]) {
    const ditchKit = new Kit();
    ditch(ditchKit, 1.62, z0, z1, staked);
    d.add((_l, _u, has) => has('trenches') && has('stakedTrenches') === staked, ditchKit);
  }
  const one = new Kit();
  tools(one, -1.55, 0.55);
  one.add(new CylinderGeometry(0.12, 0.45, 0.35, 8), EARTH, [-0.2, 0.17, 0.45]);
  d.add(() => true, one);
  for (const gated of [false, true]) {
    const gap: [number, number] | null = gated ? [0.25, 0.85] : null;
    const fence = new Kit();
    railFence(fence, 1.12, z0, z1, gap);
    d.add((_l, _u, has) => has('fences') && !has('palisades') && has('gates') === gated, fence);
    const wall = new Kit();
    earthRidge(wall, 1.12, z0, z1, 0.6, 0.35);
    palisadeAlongZ(wall, 1.12, z0, z1, 0.25, gap);
    d.add((_l, _u, has) => has('palisades') && has('gates') === gated, wall);
  }
  const leaf = new Kit();
  swingingGate(leaf, 1.12, 0.85, 0.25, 0.58, 1.0);
  d.add((_l, _u, has) => has('gates') && (has('fences') || has('palisades')), leaf);
  const two = new Kit();
  hurdle(two, -1.1, 1.3, 1.1);
  gabion(two, 0.05, 1.3);
  d.add((l) => l >= 2, two);
  const walk = new Kit();
  wallWalk(walk, 0.72, z0, 0.15, 0.85);
  d.add((_l, _u, has) => has('wallWalks') && has('palisades'), walk);
  const four = new Kit();
  stakes(four, -0.35, 0.95, 3);
  d.add((l) => l >= 4, four);
  d.add((l) => l >= 4, banner(new Kit(), team, -1.7, 1.35, -0.02, 0.22, 0.55));
  const tower = new Kit();
  towerFrame(tower, 1.25, -1.15, 2.4, 0.6);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -1.9, 0.2, -1.6, 0.0, 2.2));
  return d.done();
}

/**
 * The digger's camp with its samples in a row along the front, one more each
 * level: a staked trench and spoil (I), a wattle fence (II), a palisade panel
 * (III), a gate leaf on trestles (IV), a model tower (V).
 */
function sampleRow(team: number): WallwrightModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    campHut(k, lv, team);
    d.only(lv, k);
  }
  const one = new Kit();
  // The trench runs along x here: turn the along-z helpers' job by hand.
  one.box(1.2, 0.02, 0.4, DITCH, -0.95, 0.012, 1.2);
  for (const s of [-1, 1]) one.box(1.2, 0.06, 0.06, EARTH, -0.95, 0.03, 1.2 + s * 0.23);
  for (let x = -1.45; x < -0.4; x += 0.22) {
    one.cyl(0.03, 0.6, LOGS[0], x, 0.18, 1.25, [0.75, 0, 0], 5);
    one.cone(0.03, 0.1, TIMBER_DARK, x, 0.42, 1.46, 5, [0.75, 0, 0]);
  }
  one.add(new CylinderGeometry(0.12, 0.45, 0.4, 8), EARTH, [1.45, 0.2, 1.2]);
  tools(one, 1.55, 0.35);
  d.from(1, one);
  const two = new Kit();
  hurdle(two, 0.25, 1.35, 0.9);
  d.from(2, two);
  const three = new Kit();
  palisadePanel(three, 1.2, -0.6, 5);
  d.from(3, three);
  const four = new Kit();
  gateOnTrestles(four, 0.55, 0.45);
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -1.7, 1.35, -0.02, 0.22, 0.55));
  const five = new Kit();
  towerFrame(five, 1.4, -1.2, 1.9, 0.5);
  d.from(5, five);
  hutScaffold(d);
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- following the research
// (user on Rampart Section: "it also needs to update the stuff it has around with
// technology, look better with each evolution, like what it unlocks to use, and move stuff
// around: it's all kinda stacked one after the other beside each other, think a bit more of
// design"). The samples show what the town has learned, not the yard's level: a fence becomes
// a palisade, gains a gate and a wall-walk; a marked line becomes a ditch, then a staked one.
// The yard's level still sets the hut and the materials (a stone footing at IV, stone at V).

const STONE_LIGHT_WALL = 0xb8b2a6;
const GLOW_FORGE = 0xff8a3a;

export type Has = (tech: string) => boolean;
type Show = (level: number, upgrading: boolean, has: Has) => boolean;

/** Like Dressing, with pieces that can also depend on the owner's research. */
export class YardDressing {
  readonly root = new Group();
  private readonly pieces: { obj: Object3D; show: Show }[] = [];
  private level = 1;
  private upgrading = false;
  private techs: readonly string[] = [];
  private readonly has: Has = (t) => this.techs.includes(t);

  add(show: Show, obj: Object3D | Kit): this {
    const o = obj instanceof Kit ? obj.mesh() : obj;
    this.root.add(o);
    this.pieces.push({ obj: o, show });
    return this;
  }

  private refresh(): void {
    for (const p of this.pieces) p.obj.visible = p.show(this.level, this.upgrading, this.has);
  }

  done(): WallwrightModel {
    this.refresh();
    return {
      root: this.root,
      setLevel: (level, upgrading) => {
        if (level === this.level && upgrading === this.upgrading) return;
        this.level = level;
        this.upgrading = upgrading;
        this.refresh();
      },
      setTechs: (techs) => {
        // Research only grows: the count tells whether anything changed.
        if (techs.length === this.techs.length) return;
        this.techs = [...techs];
        this.refresh();
      },
    };
  }
}

/** Survey pegs with a string line along z: where a wall will go, before any is learned. */
function pegLine(k: Kit, x: number, z0: number, z1: number): void {
  for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 3)
    k.cyl(0.025, 0.35, TIMBER_FRESH, x, 0.17, z, undefined, 5);
  k.box(0.01, 0.01, z1 - z0, ROPE, x, 0.3, (z0 + z1) / 2);
}

/** A split-rail fence along z (Fences). */
function railFence(k: Kit, x: number, z0: number, z1: number, gap: readonly [number, number] | null): void {
  for (let z = z0; z <= z1 + 0.01; z += 0.5) {
    if (gap && z > gap[0] + 0.05 && z < gap[1] - 0.05) continue;
    k.cyl(0.045, 0.85, TIMBER_DARK, x, 0.42, z, undefined, 6);
  }
  const runs: [number, number][] = gap
    ? [
        [z0, gap[0]],
        [gap[1], z1],
      ]
    : [[z0, z1]];
  for (const [a, b] of runs)
    for (const y of [0.35, 0.68]) k.box(0.05, 0.07, b - a, LOGS[1] ?? TIMBER, x + 0.03, y, (a + b) / 2);
}

/** A stone footing course under a wall along z (yard level IV+). */
function stoneFooting(k: Kit, x: number, z0: number, z1: number, h: number): void {
  k.box(0.36, h, z1 - z0, STONE, x, h / 2, (z0 + z1) / 2);
  for (let y = 0.12; y < h; y += 0.14) k.box(0.37, 0.02, z1 - z0 + 0.01, STONE_DARK, x, y, (z0 + z1) / 2);
}

/** A gate leaf hung on a hinge post at (x, zHinge), swinging slowly open and shut. */
function swingingGate(k: Kit, x: number, zHinge: number, base: number, width: number, h: number): void {
  k.cyl(0.06, h + 0.15, TIMBER_DARK, x, base + (h + 0.15) / 2, zHinge + 0.04, undefined, 6);
  k.cyl(0.06, h + 0.15, TIMBER_DARK, x, base + (h + 0.15) / 2, zHinge - width - 0.04, undefined, 6);
  k.moving(x, base, zHinge, { kind: 'swing', axis: 'y', amp: 0.5, period: 7, base: -0.55 }, (g) => {
    g.box(0.07, h, width, PLANKS, 0, h / 2 + 0.05, -width / 2);
    for (const y of [0.25, h - 0.2]) g.box(0.09, 0.05, width, IRON, 0, y, -width / 2);
    g.box(0.06, 0.05, width * 1.05, TIMBER_DARK, 0.01, h / 2, -width / 2, [0.6, 0, 0]);
  });
}

/**
 * The wall sample down the right side of the yard, along z from z0 to z1 at x,
 * as far as the research goes: pegs, a rail fence, a palisade on a bank (stone
 * footed from yard IV, a stone wall at V); a gate and a wall-walk once learned.
 */
function wallSample(d: YardDressing, x: number, z0: number, z1: number): void {
  const gate: [number, number] = [z0 + (z1 - z0) * 0.48, z0 + (z1 - z0) * 0.48 + 0.6];
  const pegs = new Kit();
  pegLine(pegs, x, z0, z1);
  stakes(pegs, x - 0.55, z0 + 0.4, 4);
  d.add((_l, _u, has) => !has('fences') && !has('palisades'), pegs);
  for (const gated of [false, true]) {
    const fence = new Kit();
    railFence(fence, x, z0, z1, gated ? gate : null);
    d.add((_l, _u, has) => has('fences') && !has('palisades') && has('gates') === gated, fence);
    for (const stone of [0, 1, 2]) {
      // 0 timber on a bank, 1 on a stone footing (yard IV), 2 a stone wall (yard V).
      const wall = new Kit();
      const base = stone === 0 ? 0.22 : 0.35;
      if (stone === 0) earthRidge(wall, x, z0, z1, 0.55, 0.3);
      else stoneFooting(wall, x, z0, z1, base);
      if (stone === 2) {
        const runs: [number, number][] = gated
          ? [
              [z0, gate[0]],
              [gate[1], z1],
            ]
          : [[z0, z1]];
        for (const [a, b] of runs) {
          wall.box(0.32, 0.95, b - a, STONE_LIGHT_WALL, x, base + 0.47, (a + b) / 2);
          for (let z = a + 0.1; z < b - 0.05; z += 0.3)
            wall.box(0.34, 0.18, 0.16, STONE_LIGHT_WALL, x, base + 1.03, z);
        }
      } else palisadeAlongZ(wall, x, z0, z1, base, gated ? gate : null);
      const show =
        stone === 0 ? (l: number) => l < 4 : stone === 1 ? (l: number) => l === 4 : (l: number) => l >= 5;
      d.add((l, _u, has) => has('palisades') && has('gates') === gated && show(l), wall);
    }
  }
  const leaf = new Kit();
  swingingGate(leaf, x, gate[1], 0.25, 0.58, 1.0);
  d.add((_l, _u, has) => has('gates') && (has('fences') || has('palisades')), leaf);
  const walk = new Kit();
  wallWalk(walk, x - 0.4, z0, gate[0] - 0.05, 0.85);
  d.add((_l, _u, has) => has('wallWalks') && has('palisades'), walk);
}

/** A ditch across the front (along x), the spoil bank behind it, stakes leaning out once learned. */
function trenchSample(d: YardDressing, xc: number, z: number, length: number): void {
  const line = new Kit();
  line.group(xc, z, -Math.PI / 2, (g) => pegLine(g, 0, -length / 2, length / 2));
  line.add(new CylinderGeometry(0.12, 0.45, 0.38, 8), EARTH, [xc + length / 2 - 0.2, 0.19, z - 0.45]);
  tools(line, xc - length / 2 + 0.25, z - 0.4);
  d.add((_l, _u, has) => !has('trenches'), line);
  for (const staked of [false, true]) {
    const t = new Kit();
    t.group(xc, z, -Math.PI / 2, (g) => {
      ditch(g, 0, -length / 2, length / 2, staked);
      earthRidge(g, -0.42, -length / 2 + 0.1, length / 2 - 0.1, 0.45, 0.22);
    });
    tools(t, xc + length / 2 + 0.1, z - 0.55);
    d.add((_l, _u, has) => has('trenches') && has('stakedTrenches') === staked, t);
  }
}

/** Defense Practice Yard: the hut at the back, the samples around the yard, as far as research goes. */
function practiceYard(team: number): WallwrightModel {
  const d = new YardDressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-1.0, -0.9, 0.06, (h) => {
      const front = shedBody(h, lv, 1.75, 1.3, 0, 1.6);
      h.box(0.62, 1.2, 0.05, 0x2a1d12, -0.35, 0.6, front + 0.06);
      h.window(0.45, 0.95, front + 0.06, 'z+', 0.35);
      h.gable(1.3 + 0.45, 1.75 + 0.35, 1.6, 0.9, lv >= 5 ? SLATE : lv >= 2 ? SHINGLE : THATCH, 0, 0, 'x');
      sign(h, team, 0.45, 1.75, front + 0.1);
    });
    d.add((l) => l === lv, k);
  }
  wallSample(d, 1.55, -0.7, 1.45);
  trenchSample(d, -0.55, 1.28, 1.9);
  // The tower sample in the back-right corner; beams waiting for it before Watchtowers.
  const beams = new Kit();
  beams.group(0.85, -1.15, 0.2, (g) => {
    for (let i = 0; i < 3; i++)
      g.log(
        'x',
        -0.55,
        0.55,
        0.09 + (i === 2 ? 0.16 : 0),
        (i === 2 ? 0 : i - 0.5) * 0.19,
        0.09,
        LOGS[i] ?? TIMBER,
      );
  });
  d.add((_l, _u, has) => !has('watchtowers'), beams);
  const tower = new Kit();
  towerFrame(tower, 0.85, -1.05, 2.3, 0.6);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  // Work about the hut door: gabions (II), a gate leaf being made on trestles (III), the banner (IV).
  const two = new Kit();
  two.group(-0.05, -0.35, 0.3, (g) => {
    gabion(g, 0, 0);
    gabion(g, 0.42, 0.12);
  });
  d.add((l) => l >= 2, two);
  const three = new Kit();
  three.group(0.35, 0.45, -0.35, (g) => gateOnTrestles(g, 0, 0));
  d.add((l) => l >= 3, three);
  d.add((l) => l >= 4, banner(new Kit(), team, -1.75, 1.4, -0.12, 0.22, 0.55));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -1.9, -0.1, -1.6, -0.2, 2.2));
  return d.done();
}

// ---------------------------------------------------------------- the building is a defense
// (user on Rampart Section: "see if you can make the building itself say more that it's about
// fences and stuff; maybe just a house isn't the right thing for it").

/** Vertical pointed stakes along x from x0 to x1 at z, `h` tall (a wall of the building itself). */
function stakeWallX(k: Kit, x0: number, x1: number, z: number, h: number, base = 0): void {
  let i = 0;
  for (let x = x0; x <= x1 + 0.01; x += 0.15, i++) {
    const hh = h + (i % 2) * 0.1;
    k.cyl(0.075, hh, LOGS[i % 3] ?? TIMBER, x, base + hh / 2, z, undefined, 6);
    k.cone(0.075, 0.18, TIMBER_DARK, x, base + hh + 0.09, z, 6);
  }
  k.box(x1 - x0, 0.06, 0.05, TIMBER_DARK, (x0 + x1) / 2, base + h * 0.7, z + 0.09);
}

/** The same along z at x. */
function stakeWallZ(k: Kit, x: number, z0: number, z1: number, h: number, base = 0): void {
  k.group(x, (z0 + z1) / 2, Math.PI / 2, (g) => stakeWallX(g, -(z1 - z0) / 2, (z1 - z0) / 2, 0, h, base));
}

/** Battlements on top of a stone block along x: merlons every 0.3 m. */
function merlonsX(k: Kit, x0: number, x1: number, z: number, y: number, color = STONE_LIGHT_WALL): void {
  for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.3) k.box(0.17, 0.2, 0.2, color, x, y + 0.1, z);
}

/**
 * Gatehouse Yard: the yard's building is a gatehouse in a stretch of palisade across the back.
 * I: bare stakes with the wall-builders' lean-to against them; II: a gate frame in the gap;
 * III: a gate tower with a fighting platform and roof; IV: on a stone footing; V: in stone with
 * battlements. The samples in front follow the research (a trench, a wall-walk, a tower frame).
 */
function gatehouseYard(team: number): WallwrightModel {
  const d = new YardDressing();
  const back = -1.2;
  const gap: [number, number] = [-0.45, 0.45];
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const stone = lv >= 5;
    const footing = lv >= 4 ? 0.3 : 0;
    // The wings either side of the gate: palisade, on stone from IV, stone at V.
    if (stone) {
      for (const [a, b] of [
        [-1.85, gap[0]],
        [gap[1], 1.85],
      ] as const) {
        k.box(b - a, 1.25, 0.34, STONE_LIGHT_WALL, (a + b) / 2, 0.62, back);
        merlonsX(k, a, b, back, 1.25);
      }
    } else {
      if (footing > 0) {
        k.box(3.7, footing, 0.36, STONE, 0, footing / 2, back);
        k.box(3.71, 0.02, 0.37, STONE_DARK, 0, footing * 0.5, back);
      }
      stakeWallX(k, -1.85, gap[0], back, 1.25, footing);
      stakeWallX(k, gap[1], 1.85, back, 1.25, footing);
    }
    if (lv === 1) {
      // The wall-builders' lean-to against the stakes, left of the gap.
      for (const x of [-1.6, -0.75]) k.cyl(0.05, 1.05, TIMBER_DARK, x, 0.52, back + 0.85, undefined, 6);
      k.box(1.1, 0.07, 1.0, THATCH, -1.17, 1.12, back + 0.45, [0.3, 0, 0]);
    }
    if (lv >= 2) {
      // Gate posts and a lintel; the leaf stands open.
      for (const x of [gap[0] - 0.05, gap[1] + 0.05])
        k.cyl(0.09, 1.7 + footing, TIMBER_DARK, x, (1.7 + footing) / 2, back, undefined, 7);
      k.box(1.1, 0.12, 0.14, TIMBER_DARK, 0, 1.6 + footing, back);
    }
    if (lv >= 3) {
      // The gate tower: four posts (stone piers at V), a platform over the gate, a roof.
      const top = 2.0 + footing;
      for (const [x, z] of [
        [gap[0] - 0.12, back - 0.3],
        [gap[1] + 0.12, back - 0.3],
        [gap[0] - 0.12, back + 0.3],
        [gap[1] + 0.12, back + 0.3],
      ] as const)
        if (stone) k.box(0.3, top, 0.3, STONE_LIGHT_WALL, x, top / 2, z);
        else k.cyl(0.08, top, LOGS[1] ?? TIMBER, x, top / 2, z, undefined, 6);
      k.box(1.35, 0.08, 1.0, PLANKS, 0, top, back);
      // Breastwork round the platform: stakes, or merlons at V.
      if (stone) {
        merlonsX(k, -0.7, 0.7, back + 0.45, top);
        merlonsX(k, -0.7, 0.7, back - 0.45, top);
      } else {
        stakeWallX(k, -0.62, 0.62, back + 0.48, 0.45, top);
      }
      k.cone(0.95, 0.8, stone ? SLATE : SHINGLE, 0, top + 0.95, back, 4, [0, Math.PI / 4, 0]);
      for (const x of [-0.5, 0.5]) k.cyl(0.04, 0.55, TIMBER_DARK, x, top + 0.28, back, undefined, 5);
      sign(k, team, 0, 1.35 + footing, back + 0.12);
    } else sign(k, team, -1.17, 0.95, back + 0.12);
    d.add((l) => l === lv, k);
  }
  // A gate leaf swinging in the gateway once there's a frame (and Gates is learned).
  const leaf = new Kit();
  // The gate helper hangs a leaf in a wall along z; this wall runs along x, so turn it.
  leaf.group(0, back, Math.PI / 2, (g) => swingingGate(g, 0, 0.45, 0.02, 0.85, 1.35));
  d.add((l, _u, has) => l >= 2 && has('gates'), leaf);
  // The research samples in front, as in the Practice Yard.
  trenchSample(d, -0.4, 1.3, 2.1);
  const beams = new Kit();
  beams.group(1.3, 0.1, 0.25, (g) => {
    for (let i = 0; i < 3; i++)
      g.log(
        'x',
        -0.45,
        0.45,
        0.09 + (i === 2 ? 0.16 : 0),
        (i === 2 ? 0 : i - 0.5) * 0.19,
        0.09,
        LOGS[i] ?? TIMBER,
      );
  });
  d.add((_l, _u, has) => !has('watchtowers'), beams);
  const tower = new Kit();
  towerFrame(tower, 1.35, 0.05, 2.0, 0.55);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  const walk = new Kit();
  // Along the back wall (the helper runs along z: turned a quarter).
  walk.group(-1.15, back + 0.42, Math.PI / 2, (g) => wallWalk(g, 0, -0.55, 0.55, 0.85));
  d.add((_l, _u, has) => has('wallWalks'), walk);
  const tools2 = new Kit();
  tools(tools2, -1.5, 0.35);
  gabion(tools2, -1.05, 0.2);
  d.add((l) => l >= 2, tools2);
  d.add((l) => l >= 4, banner(new Kit(), team, 1.75, 1.45, 0.9, 0.22, 0.55));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -0.8, 0.8, -1.6, -0.9, 2.8));
  return d.done();
}

/**
 * Palisade Fort: the workshop is a little fort, its walls pointed stakes with a walkway behind,
 * a doorway in front. I: a stake ring round a tent; II: the stake-walled workshop with a roof;
 * III: a corner tower; IV: on a stone base; V: the tower rebuilt in stone with battlements.
 * The samples in front follow the research.
 */
function palisadeFort(team: number): WallwrightModel {
  const d = new YardDressing();
  const x0 = -1.85;
  const x1 = 0.55;
  const z0 = -1.5;
  const z1 = -0.05;
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const base = lv >= 4 ? 0.3 : 0;
    if (base > 0) {
      k.box(x1 - x0 + 0.1, base, z1 - z0 + 0.1, STONE, (x0 + x1) / 2, base / 2, (z0 + z1) / 2);
      for (let y = 0.12; y < base; y += 0.14)
        k.box(x1 - x0 + 0.12, 0.02, z1 - z0 + 0.12, STONE_DARK, (x0 + x1) / 2, y, (z0 + z1) / 2);
    }
    const h = lv === 1 ? 0.9 : 1.35;
    stakeWallX(k, x0, x1, z0, h, base);
    stakeWallZ(k, x0, z0, z1, h, base);
    stakeWallZ(k, x1, z0, z1, h, base);
    // The front, with a doorway.
    stakeWallX(k, x0, -0.95, z1, h, base);
    stakeWallX(k, -0.25, x1, z1, h, base);
    if (lv === 1) {
      k.cone(0.65, 1.1, 0xd9cdb0, -0.65, 0.55, -0.75, 6);
    } else {
      // A roof inside the stakes, and the walkway behind them.
      k.gable(
        z1 - z0 - 0.1,
        x1 - x0 - 0.1,
        base + h - 0.15,
        0.75,
        lv >= 5 ? SLATE : lv >= 2 ? SHINGLE : THATCH,
        (x0 + x1) / 2,
        (z0 + z1) / 2,
        'x',
      );
      k.box(0.6, 1.1, 0.05, 0x2a1d12, -0.6, base + 0.55, z1 - 0.05);
    }
    if (lv >= 3) {
      // The corner tower at the back right, stone with battlements at V.
      const tx = x1 + 0.05;
      const tz = z0 + 0.3;
      const top = 2.3 + base;
      if (lv >= 5) {
        k.box(0.75, top, 0.75, STONE_LIGHT_WALL, tx, top / 2, tz);
        merlonsX(k, tx - 0.38, tx + 0.38, tz + 0.3, top);
        merlonsX(k, tx - 0.38, tx + 0.38, tz - 0.3, top);
      } else {
        for (const [dx, dz] of [
          [-0.3, -0.3],
          [0.3, -0.3],
          [-0.3, 0.3],
          [0.3, 0.3],
        ] as const)
          k.cyl(0.07, top, LOGS[0], tx + dx, top / 2, tz + dz, undefined, 6);
        k.box(0.8, 0.07, 0.8, PLANKS, tx, top, tz);
        stakeWallX(k, tx - 0.35, tx + 0.35, tz + 0.38, 0.4, top);
        k.cone(0.65, 0.6, SHINGLE, tx, top + 0.75, tz, 4, [0, Math.PI / 4, 0]);
        for (const dx of [-0.3, 0.3]) k.cyl(0.035, 0.45, TIMBER_DARK, tx + dx, top + 0.22, tz, undefined, 5);
      }
    }
    sign(k, team, -0.6, base + h + 0.05, z1 + 0.08);
    d.add((l) => l === lv, k);
  }
  // The samples in front: the wall sample down the right side and the trench across the front.
  wallSample(d, 1.55, -0.2, 1.45);
  trenchSample(d, -0.75, 1.3, 1.6);
  const leaf = new Kit();
  leaf.group(0, z1, Math.PI / 2, (g) => swingingGate(g, 0, -0.25, 0, 0.62, 1.05));
  d.add((l, _u, has) => l >= 2 && has('gates'), leaf);
  d.add((l) => l >= 4, banner(new Kit(), team, -1.75, 1.45, 0.4, 0.22, 0.55));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -1.9, 0.6, -1.6, 0.0, 2.6));
  return d.done();
}

// ---------------------------------------------------------------- a yard where defenses are made
// (user on Gatehouse Yard: "like this, but just a gate in the middle looks weird; maybe a working
// yard where they are working on it, with parts of the relevant pieces"). The defenses are being
// made here, not standing finished: a palisade section going up, a gate leaf on the bench,
// stakes being sharpened, a beam on the sheerlegs; stone work from IV.

function yardProp(name: string, x: number, z: number, yaw = 0, scale = 0.6, y = 0): Object3D {
  const data = PROPS[name];
  return data ? paintedProp(data, x, z, yaw, scale, y) : new Kit().mesh();
}

/** A palisade section half built: stakes of growing height, gaps still open, a rail tying them. */
function palisadeGoingUp(k: Kit, x0: number, x1: number, z: number, done: number): void {
  let i = 0;
  for (let x = x0; x <= x1 + 0.01; x += 0.15, i++) {
    const t = (x - x0) / (x1 - x0);
    if (t > done) {
      // Holes dug for the stakes still to come.
      k.box(0.12, 0.02, 0.12, DITCH, x, 0.011, z);
      continue;
    }
    const hh = 1.15 + (i % 2) * 0.1;
    k.cyl(0.07, hh, LOGS[i % 3] ?? TIMBER, x, hh / 2, z, undefined, 6);
    k.cone(0.07, 0.18, TIMBER_DARK, x, hh + 0.09, z, 6);
  }
  k.box((x1 - x0) * done, 0.06, 0.05, TIMBER_DARK, x0 + ((x1 - x0) * done) / 2, 0.8, z + 0.09);
}

function gatewrightsYard(team: number): WallwrightModel {
  const d = new YardDressing();
  // The workshop: a lean-to shed at the back left, growing with the levels.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-1.02, -0.97, 0.05, (h) => {
      const front = shedBody(h, lv, 1.4, 0.95, 0, lv >= 3 ? 1.6 : 1.35);
      h.box(0.55, 1.0, 0.05, 0x2a1d12, -0.25, 0.5, front + 0.06);
      h.gable(
        0.95 + 0.4,
        1.4 + 0.35,
        lv >= 3 ? 1.6 : 1.35,
        0.7,
        lv >= 5 ? SLATE : lv >= 2 ? SHINGLE : THATCH,
        0,
        0,
        'x',
      );
      sign(h, team, 0.35, 1.2, front + 0.08);
    });
    d.add((l) => l === lv, k);
  }
  // The palisade section going up at the back right: further along each level.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    palisadeGoingUp(k, 0.15, 1.75, -1.3, [0.35, 0.55, 0.75, 0.9, 1][lv - 1] ?? 1);
    if (lv >= 4) {
      // A stone footing being laid under it.
      k.box(1.65, 0.22, 0.32, STONE, 0.95, 0.11, -1.3);
      for (let x = 0.2; x < 1.75; x += 0.35) k.box(0.02, 0.23, 0.33, STONE_DARK, x, 0.115, -1.3);
    }
    d.add((l) => l === lv, k);
  }
  // A beam on the sheerlegs at the section's open end (from III), scaffold poles beside it.
  const lift = new Kit();
  lift.group(1.45, -0.75, 0, (g) => {
    const R = 0.5;
    const h = 2.0;
    for (const a of [0.3, 0.3 + (2 * Math.PI) / 3, 0.3 + (4 * Math.PI) / 3]) {
      const L = Math.hypot(R, h);
      const t = Math.atan2(R, h);
      g.cyl(
        0.04,
        L,
        LOGS[0],
        -(-Math.sin(t) * Math.cos(a) * L) / 2,
        h - (Math.cos(t) * L) / 2,
        -(Math.sin(t) * Math.sin(a) * L) / 2,
        [0, a, t],
        6,
      );
    }
    g.moving(0, h, 0, { kind: 'swing', axis: 'x', amp: 0.07, period: 3.6 }, (r) => {
      r.cyl(0.012, 0.9, ROPE, 0, -0.45, 0, undefined, 4);
      r.cyl(0.07, 1.25, LOGS[1] ?? TIMBER, 0, -0.95, 0, undefined, 7);
    });
  });
  d.add((l) => l >= 3, lift);
  // The gate leaf on trestles at the bench, front left (Gates learned: a finished leaf beside it).
  const gate = new Kit();
  gate.group(-0.95, 0.75, 0.15, (g) => gateOnTrestles(g, 0, 0));
  d.add(() => true, gate);
  d.add((l) => l >= 2, yardProp('Workbench', -1.35, 1.35, 0.1, 0.42));
  d.add((l) => l >= 2, yardProp('Axe_Bronze', -1.6, 1.3, 0.6, 0.5, 0.38));
  // Stakes: a bundle waiting, sharpened ones stacked, the chopping block they're pointed on.
  const stakesKit = new Kit();
  stakes(stakesKit, 0.45, 0.85, 5);
  stakesKit.cyl(0.18, 0.38, 0x5a4030, 0.0, 0.19, 0.25, undefined, 8);
  d.add(() => true, stakesKit);
  const more = new Kit();
  stakes(more, 0.55, 1.3, 4);
  d.add((l) => l >= 2, more);
  d.add((l) => l >= 3, yardProp('Rope_1', 1.15, 0.2, 0.3, 0.55));
  d.add((l) => l >= 3, yardProp('Bucket_Wooden_1', 1.55, 0.35, 0, 0.6));
  // IV–V: stone work, blocks waiting and a mason's bench; chain for the gate.
  const blocks = new Kit();
  for (const [x, z, y] of [
    [1.25, 1.05, 0.1],
    [1.55, 1.05, 0.1],
    [1.4, 1.05, 0.3],
    [1.6, 1.35, 0.1],
  ] as const)
    blocks.box(0.28, 0.2, 0.2, STONE_LIGHT_WALL, x, y, z);
  d.add((l) => l >= 4, blocks);
  d.add((l) => l >= 4, yardProp('Chain_Coil', 0.15, 1.35, 0.4, 0.45));
  d.add((l) => l >= 5, yardProp('Anvil', -0.15, -0.2, 0.3, 0.45));
  d.add((l) => l >= 4, banner(new Kit(), team, -1.75, 1.45, 0.1, 0.22, 0.55));
  // The research samples still show here: the tower frame in the back corner once learned.
  const tower = new Kit();
  towerFrame(tower, -0.15, -1.2, 1.8, 0.45);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -1.9, -0.4, -1.55, -0.5, 2.2));
  return d.done();
}

// ---------------------------------------------------------------- the wallwrights' compound
// (user on Gatehouse Yard: "needs to be more like a yard, a closed area about the building of this
// stuff, a workshop / research place with related stuff, improving, building blocks, tools;
// looking good, needs more improving"). The yard is walled in, its own wall the best the town
// knows (rails, a palisade once Palisades is learned, a stone footing at IV, stone at V), the
// gatehouse you liked is its entrance, and inside the forge, the mason and the carpenters work.

/** The compound's own wall at a level, as far as research goes. */
function compoundFence(level: number, has: Has): FenceKind {
  if (!has('palisades')) return level >= 2 ? (level >= 3 ? 'rail' : 'wattle') : 'rope';
  return level >= 5 ? 'stone' : level >= 4 ? 'stoneFoot' : 'palisade';
}

/** The gate tower over the compound's entrance (III on): posts or stone piers, a platform, a roof. */
function entranceTower(k: Kit, team: number, level: number, z: number, gap: readonly [number, number]): void {
  const stone = level >= 5;
  const top = 1.75;
  for (const x of [gap[0] - 0.1, gap[1] + 0.1])
    for (const dz of [-0.22, 0.22])
      if (stone) k.box(0.26, top, 0.26, STONE_LIGHT_WALL, x, top / 2, z + dz);
      else k.cyl(0.07, top, LOGS[1] ?? TIMBER, x, top / 2, z + dz, undefined, 6);
  const w = gap[1] - gap[0] + 0.5;
  const cx = (gap[0] + gap[1]) / 2;
  k.box(w, 0.08, 0.75, PLANKS, cx, top, z);
  if (stone) {
    merlonsX(k, cx - w / 2, cx + w / 2, z + 0.32, top);
  } else stakeWallX(k, cx - w / 2 + 0.05, cx + w / 2 - 0.05, z + 0.34, 0.38, top);
  k.cone(0.72, 0.65, stone ? SLATE : SHINGLE, cx, top + 0.78, z, 4, [0, Math.PI / 4, 0]);
  for (const x of [cx - 0.35, cx + 0.35]) k.cyl(0.035, 0.48, TIMBER_DARK, x, top + 0.24, z, undefined, 5);
  sign(k, team, cx, 1.35, z + 0.3);
}

function wallwrightsCompound(team: number): WallwrightModel {
  const d = new YardDressing();
  const yard = { minX: -1.84, maxX: 1.84, minZ: -1.54, maxZ: 1.5 };
  const gap = [-0.4, 0.4] as const;
  // The wall round the yard: every level, with and without Palisades learned.
  for (let lv = 1; lv <= 5; lv++)
    for (const known of [false, true]) {
      const kind = compoundFence(lv, () => known);
      d.add((l, _u, has) => l === lv && has('palisades') === known, enclosure(new Kit(), kind, yard, gap));
    }
  for (let lv = 3; lv <= 5; lv++) {
    const k = new Kit();
    entranceTower(k, team, lv, yard.maxZ - 0.24, gap);
    d.add((l) => l === lv, k);
  }
  // The gate leaf swinging in the entrance once Gates is learned.
  const leaf = new Kit();
  leaf.group(0, yard.maxZ - 0.05, Math.PI / 2, (g) => swingingGate(g, 0, 0.4, 0.02, 0.78, 1.1));
  d.add((l, _u, has) => l >= 2 && has('gates'), leaf);
  // The forge at the back left: a lean-to (I), the smithy (II–IV), under slate (V); smoke from II.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-0.95, -0.92, 0, (h) => {
      const hh = lv >= 3 ? 1.5 : 1.3;
      const front = shedBody(h, lv, 1.5, 1.0, 0, hh);
      h.box(0.5, 0.95, 0.05, 0x2a1d12, -0.35, 0.48, front + 0.06);
      h.gable(1.35, 1.85, hh, 0.65, lv >= 5 ? SLATE : lv >= 2 ? SHINGLE : THATCH, 0, 0, 'x');
      if (lv >= 2) {
        h.box(0.32, hh + 0.9, 0.32, STONE, 0.55, (hh + 0.9) / 2, -0.25);
        h.smoke(0.55, hh + 1.0, -0.25, 0x8a847a, 0.55);
        // The hearth glowing in the open side.
        h.box(0.36, 0.3, 0.05, GLOW_FORGE, 0.4, 0.3, front + 0.07);
      }
      if (lv >= 3) h.window(0.05, hh * 0.62, front + 0.06, 'z+', 0.32);
    });
    d.add((l) => l === lv, k);
  }
  // The smith at the anvil before the forge (II on), the anvil itself a ready-made piece.
  d.add((l) => l >= 2, yardProp('Anvil', -0.45, -0.05, 0.2, 0.42));
  const smith = new Kit();
  worker(smith, -0.45, 0.32, Math.PI, 'hammer', 3, team);
  d.add((l) => l >= 2, smith);
  // The carpenters, front left: stakes pointed at the block (I on), a gate leaf on trestles (II on).
  const stakeWork = new Kit();
  stakes(stakeWork, -1.25, 1.05, 4);
  stakeWork.cyl(0.16, 0.34, 0x5a4030, -1.45, 0.17, 0.55, undefined, 8);
  worker(stakeWork, -1.05, 0.55, -Math.PI / 2, 'axe', 1, team);
  d.add(() => true, stakeWork);
  const trestles = new Kit();
  trestles.group(-0.95, 0.95, 0.12, (g) => gateOnTrestles(g, 0, 0));
  worker(trestles, -0.25, 0.95, -Math.PI / 2, 'saw', 2, team);
  d.add((l) => l >= 2, trestles);
  // The mason's corner, back right: blocks waiting, a mason dressing one (III on, more at IV–V).
  const mason = new Kit();
  for (const [x, z, y] of [
    [1.15, -1.25, 0.1],
    [1.45, -1.25, 0.1],
    [1.3, -1.25, 0.3],
  ] as const)
    mason.box(0.28, 0.2, 0.2, STONE_LIGHT_WALL, x, y, z);
  mason.box(0.36, 0.3, 0.3, STONE, 1.35, 0.15, -0.6);
  worker(mason, 0.95, -0.6, Math.PI / 2, 'hammer', 4, team);
  d.add((l) => l >= 3, mason);
  const moreStone = new Kit();
  for (const [x, z] of [
    [1.55, -0.95],
    [1.6, -0.25],
  ] as const)
    moreStone.box(0.3, 0.22, 0.22, STONE_LIGHT_WALL, x, 0.11, z);
  d.add((l) => l >= 4, moreStone);
  // A sample section of the wall going up down the right side, as far as research goes.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(1.45, 0.75, -Math.PI / 2, (g) =>
      palisadeGoingUp(g, -0.45, 0.45, 0, [0.3, 0.5, 0.7, 0.9, 1][lv - 1] ?? 1),
    );
    d.add((l, _u, has) => l === lv && has('palisades'), k);
  }
  const posts = new Kit();
  posts.group(1.45, 0.75, -Math.PI / 2, (g) => pegLine(g, 0, -0.45, 0.45));
  d.add((_l, _u, has) => !has('palisades'), posts);
  // Sheerlegs lifting a beam (III) or a stone block (IV on) in the middle of the yard.
  const beam = new Kit();
  hoist(beam, 0.5, 0.3, 1.8, (g, y) => g.log('x', -0.35, 0.35, y - 0.08, 0, 0.08, LOGS[1] ?? TIMBER));
  d.add((l) => l === 3, beam);
  const block = new Kit();
  hoist(block, 0.5, 0.3, 1.8, (g, y) => g.box(0.3, 0.22, 0.22, STONE_LIGHT_WALL, 0, y - 0.12, 0));
  d.add((l) => l >= 4, block);
  d.add((l) => l >= 3, yardProp('Rope_1', 0.95, 0.2, 0.3, 0.5));
  d.add((l) => l >= 4, yardProp('Chain_Coil', 0.85, 1.15, 0.4, 0.42));
  d.add((l) => l >= 5, yardProp('Workbench_Drawers', -1.45, -0.1, Math.PI / 2, 0.7));
  d.add((l) => l >= 4, banner(new Kit(), team, -1.8, 1.4, -0.2, 0.22, 0.5, Math.PI / 2));
  // The tower frame (Watchtowers learned) in the back middle.
  const tower = new Kit();
  towerFrame(tower, 0.3, -1.1, 1.7, 0.42);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -1.8, -0.15, -1.5, -0.35, 2.2));
  return d.done();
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
  {
    id: 'rampart-section',
    name: 'Rampart Section',
    description:
      "The digger's camp beside a cut-through sample of the town's defenses that follows your research: survey pegs, then a ditch (Trenches, staked with Staked Trenches), a rail fence (Fences) that becomes a palisade on its bank (Palisades), a gate swinging in it (Gates), a wall-walk behind (Wall-walks), a tower frame (Watchtowers). The lab shows each level with more research.",
    round: 2,
    levels: 5,
    build: rampartSection,
  },
  {
    id: 'sample-row',
    name: 'Sample Row',
    description:
      "The digger's camp with what it teaches set out in a row, one more each level: a staked trench (I), a wattle fence (II), a palisade panel (III), a gate leaf on trestles (IV), a model tower (V).",
    round: 2,
    levels: 5,
    build: sampleRow,
  },
  {
    id: 'practice-yard',
    name: 'Defense Practice Yard',
    description:
      'The samples follow your research, set around the yard instead of in a row: a wall down the right side (survey pegs → rail fence → palisade on a bank → stone footing at IV → stone wall at V), a gate in it that swings open and shut once Gates is learned, a wall-walk behind it; a ditch across the front (marked line → trench → staked trench); a tower frame in the back corner with Watchtowers. The lab shows each level with more research.',
    round: 3,
    levels: 5,
    build: practiceYard,
  },
  {
    id: 'gatehouse-yard',
    name: 'Gatehouse Yard',
    description:
      "The building is a gatehouse in a stretch of palisade, so it says walls at a glance: bare stakes with the wall-builders' lean-to (I), a gate frame (II), a gate tower with a fighting platform and roof (III), on a stone footing (IV), stone with battlements (V); the gate leaf swings once Gates is learned. In front, samples that follow research: a trench, a wall-walk, a tower frame.",
    round: 4,
    levels: 5,
    build: gatehouseYard,
  },
  {
    id: 'palisade-fort',
    name: 'Palisade Fort',
    description:
      'The workshop is a little fort: its own walls are pointed stakes, a doorway in front. A stake ring round a tent (I), the stake-walled workshop under a roof (II), a corner tower (III), on a stone base (IV), the tower in stone with battlements (V). The wall and trench samples in front follow research.',
    round: 4,
    levels: 5,
    build: palisadeFort,
  },
  {
    id: 'gatewrights-yard',
    name: "Gatewrights' Yard",
    description:
      "Your Gatehouse Yard as a working yard where the town's defenses are made, not a finished gate standing alone: a palisade section going up stake by stake (further each level, a stone footing at IV), a gate leaf on trestles by the workbench, bundles of sharpened stakes and the block they're pointed on, sheerlegs swinging a beam into place (III), rope and buckets, stone blocks, chain and an anvil for the stone work (IV–V); a tower frame once Watchtowers is learned. Ready-made props (Quaternius, CC0) in our colours.",
    round: 5,
    levels: 5,
    build: gatewrightsYard,
  },
  {
    id: 'wallwrights-compound',
    name: "Wallwrights' Compound",
    description:
      'Your Gatehouse Yard as a closed work compound: the yard is walled in with the best wall the town knows (pegs and rope, wattle, rails; a palisade once Palisades is learned, on a stone footing at IV, stone at V), and the gatehouse is its entrance (III on), the gate leaf swinging once Gates is learned. Inside, people at work: the forge with its smoke and glowing hearth and the smith at the anvil, carpenters pointing stakes and sawing a gate leaf on trestles, the mason dressing blocks in the back corner (III on), sheerlegs swinging a beam (III) or a stone block (IV–V), a sample wall going up stake by stake, a tower frame once Watchtowers is learned.',
    round: 6,
    levels: 5,
    build: wallwrightsCompound,
  },
  {
    id: 'rampart-works',
    name: 'Rampart Works',
    description:
      'Your Gatehouse Yard on the bigger plot, building a real stretch of town wall across the back, raised level by level round the gatehouse: pegged out with the first stakes (I), a palisade going up beside the gate posts (II, scaffolding on the right), the whole palisade with the gate tower (III), a stone footing and a wall-walk (IV), stone with battlements and stone gate piers (V); the gate leaf swings once Gates is learned. In the yard below: the masons’ lodge, a mason dressing blocks, carpenters at a gate on trestles and pointing stakes, a treadwheel crane lifting stone (III on), a carrier walking blocks to the wall, a trench sample in front and a tower frame (both follow research).',
    round: 7,
    levels: 5,
    build: rampartWorks,
  },
  {
    id: 'engineers-field',
    name: "Engineers' Field",
    description:
      'Every defense as a full sample round a big yard, as far as research goes: the wall down the right side (pegs → rail fence → palisade → stone footing at IV → stone at V, a swinging gate and wall-walk once learned), the ditch across the front (marked → dug → staked), a tower frame in the back corner (Watchtowers). The workshop at the back left grows a level at a time, smoke from its forge; people dig, hammer and carry; gabions, stakes and tools lie about.',
    round: 7,
    levels: 5,
    build: engineersField,
  },
  {
    id: 'stonemasons-lodge',
    name: "Stonemasons' Lodge",
    description:
      'The stone side of the defenses: a ready-made smithy as the masons’ lodge (a tent at I), a practice wall of ready-made wall pieces rising on the right (footing blocks at II, the wall at III), a tower base (IV) and a stone gateway (V); stone blocks stacked, masons dressing stone, a carrier walking blocks over, a treadwheel crane (III on), chain for the gates.',
    round: 7,
    levels: 5,
    build: stonemasonsLodge,
  },
  {
    id: 'proving-ground',
    name: 'Proving Ground',
    description:
      'Gatehouse Yard grown into a proving ground: each of the seven defenses the wallwright researches has its own station, made for it, that waits as survey pegs and a heap of material until it is learned, then shows the real thing being proved by a crew, the way it changes the game: a wattle fence being woven, a gate swinging open and shut with its keeper, a palisade being rammed in, a sentry walking a wall-walk, a slinger on a tower frame, a trench being dug with its spoil bank, sharpened stakes along its bank. The gatehouse across the back grows: a surveyor’s tent (I), stake wings and a log gate frame (II), a timber gate tower (III), on stone with a hoarding (IV), a stone gatehouse with battlements and a portcullis (V).',
    round: 8,
    levels: 5,
    build: provingGround,
  },
];

// ---------------------------------------------------------------- round 7: the bigger plot
// (user on Gatehouse Yard: "make bigger and improve more, still not my tempo"). 5.6 x 4.6 m. The
// wall the yard is building is a real stretch of town wall across the back, raised level by level
// round your gatehouse; masons, carpenters and carriers work in the yard below it.

const WW_PLOT = { minX: -2.73, maxX: 2.73, minZ: -2.23, maxZ: 2.23 };

/** A crowd-free person at work in the yard (yardPeople). */
function wright(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  look: YardLook,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** The wall across the back at a level, round a gateway at x 0: stakes → palisade → stone footing → stone. */
function backWall(k: Kit, team: number, level: number): void {
  const z = -1.75;
  const gap: [number, number] = [-0.55, 0.55];
  const runs: [number, number][] = [
    [-2.7, gap[0]],
    [gap[1], 2.7],
  ];
  if (level === 1) {
    // Pegged out, the first stakes going in on the left.
    k.group(0, z, Math.PI / 2, (g) => pegLine(g, 0, -2.6, 2.6));
    stakeWallX(k, -2.7, -1.5, z, 1.1);
    stakes(k, -0.9, z + 0.6, 6);
    return;
  }
  const footing = level >= 4 ? 0.4 : 0;
  for (const [a, b] of runs) {
    if (level >= 5) {
      k.box(b - a, 1.5, 0.4, STONE_LIGHT_WALL, (a + b) / 2, 0.75, z);
      merlonsX(k, a, b, z, 1.5);
      for (let x = a + 0.3; x < b; x += 0.6) k.box(0.02, 1.5, 0.41, STONE, x, 0.75, z);
    } else {
      if (footing > 0) {
        k.box(b - a, footing, 0.42, STONE, (a + b) / 2, footing / 2, z);
        k.box(b - a + 0.01, 0.02, 0.43, STONE_DARK, (a + b) / 2, footing * 0.5, z);
      }
      // II: the palisade half built on the right; III on: whole.
      const end = level === 2 ? a + (b - a) * (a < 0 ? 1 : 0.4) : b;
      stakeWallX(k, a, end, z, 1.3, footing);
    }
  }
  // The gatehouse in the gap (your Gatehouse Yard's tower): posts (II), the tower (III on).
  const top = 2.1 + footing;
  if (level >= 2)
    for (const x of [gap[0] - 0.1, gap[1] + 0.1])
      for (const dz of [-0.3, 0.3])
        if (level >= 5) k.box(0.32, top, 0.32, STONE_LIGHT_WALL, x, top / 2, z + dz);
        else
          k.cyl(
            0.08,
            level >= 3 ? top : 1.7,
            LOGS[1] ?? TIMBER,
            x,
            (level >= 3 ? top : 1.7) / 2,
            z + dz,
            undefined,
            6,
          );
  if (level >= 3) {
    k.box(1.6, 0.08, 1.0, PLANKS, 0, top, z);
    if (level >= 5) {
      merlonsX(k, -0.75, 0.75, z + 0.45, top);
      merlonsX(k, -0.75, 0.75, z - 0.45, top);
    } else stakeWallX(k, -0.72, 0.72, z + 0.48, 0.45, top);
    k.cone(1.0, 0.85, level >= 5 ? SLATE : SHINGLE, 0, top + 1.0, z, 4, [0, Math.PI / 4, 0]);
    sign(k, team, 0, 1.45 + footing, z + 0.2);
  }
  // A wall-walk behind the left run from IV.
  if (level >= 4) k.group(-1.65, z + 0.42, Math.PI / 2, (g) => wallWalk(g, 0, -0.9, 0.9, footing + 0.95));
}

function rampartWorks(team: number): WallwrightModel {
  const d = new YardDressing();
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    backWall(k, team, lv);
    enclosure(k, fenceFor(Math.min(lv, 3)), WW_PLOT, [-0.4, 0.5], ['back']);
    d.add((l) => l === lv, k);
  }
  // Scaffolding against the wall on the right while it goes up (II–IV).
  d.add((l) => l >= 2 && l <= 4, scaffold(new Kit(), 0.9, 2.5, -1.5, -1.25, 1.8));
  // The leaf swinging in the gateway once Gates is learned.
  const leaf = new Kit();
  leaf.group(0, -1.75, -Math.PI / 2, (g) => swingingGate(g, 0, 0.5, 0.02, 0.95, 1.4));
  d.add((l, _u, has) => l >= 2 && has('gates'), leaf);
  // The yard: the mason's lodge on the left (II on), the carpenters on the right.
  const lodge = new Kit();
  lodge.group(-1.85, 0.0, Math.PI / 2, (h) => {
    const front = shedBody(h, 3, 1.4, 0.95, 0, 1.4);
    h.box(0.5, 0.95, 0.05, 0x2a1d12, -0.25, 0.48, front + 0.06);
    h.gable(1.35, 1.75, 1.4, 0.6, SHINGLE, 0, 0, 'x');
  });
  d.add((l) => l >= 2, lodge);
  const masons = new Kit();
  for (const [x, z, y] of [
    [-1.2, 1.3, 0.1],
    [-0.9, 1.3, 0.1],
    [-1.05, 1.3, 0.3],
    [-0.7, 1.7, 0.1],
  ] as const)
    masons.box(0.3, 0.2, 0.22, STONE_LIGHT_WALL, x, y, z);
  masons.box(0.4, 0.32, 0.32, STONE, -0.4, 0.16, 0.9);
  wright(masons, team, 'pound', -0.4, 1.3, Math.PI, 'smith', 1);
  d.add((l) => l >= 2, masons);
  const carp = new Kit();
  carp.group(1.4, 0.9, 0.1, (g) => gateOnTrestles(g, 0, 0));
  wright(carp, team, 'hammer', 1.4, 1.5, Math.PI, 'labourer', 2);
  stakes(carp, 2.1, -0.3, 5);
  wright(carp, team, 'chopLow', 1.6, -0.2, -Math.PI / 2, 'labourer', 3);
  d.add(() => true, carp);
  // The crane lifting blocks onto the wall (III on), carriers bringing them (II on).
  const crane = new Kit();
  treadwheelCrane(crane, 1.6, -0.9, Math.PI);
  d.add((l) => l >= 3, crane);
  const carry = new Kit();
  carry.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-1.0, 1.6],
        [0.2, 0.6],
        [1.0, -0.7],
        [0.2, 0.2],
      ],
      seed: 4,
      team,
    }),
  );
  d.add((l) => l >= 2, carry);
  // Research samples: a trench outside the gate line in front (follows research), a tower frame.
  trenchSample(d, 0.2, 1.85, 1.9);
  const tower = new Kit();
  towerFrame(tower, -2.2, 1.6, 1.9, 0.45);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  d.add((l) => l >= 4, banner(new Kit(), team, 2.65, 1.45, 0.6, 0.22, 0.55, -Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -0.8, 0.8, -2.15, -1.35, 2.8));
  return d.done();
}

/** Engineers' Field: every defense as a full sample round a big yard, as far as research goes. */
function engineersField(team: number): WallwrightModel {
  const d = new YardDressing();
  for (let lv = 1; lv <= 5; lv++)
    d.add((l) => l === lv, enclosure(new Kit(), fenceFor(lv), WW_PLOT, [-2.6, -1.8]));
  // The workshop at the back left, a new one each level.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-1.5, -1.5, 0, (h) => {
      const hh = lv >= 3 ? 1.6 : 1.4;
      const front = shedBody(h, lv, 2.0, 1.1, 0, hh);
      h.box(0.55, 1.0, 0.05, 0x2a1d12, -0.45, 0.5, front + 0.06);
      h.window(0.45, hh * 0.6, front + 0.06, 'z+', 0.36);
      h.gable(1.5, 2.35, hh, 0.7, lv >= 5 ? SLATE : lv >= 2 ? SHINGLE : THATCH, 0, 0, 'x');
      if (lv >= 2) h.smoke(0.8, hh + 1.0, -0.3, 0x8a847a, 0.5);
      if (lv >= 2) h.box(0.3, hh + 0.9, 0.3, STONE, 0.8, (hh + 0.9) / 2, -0.3);
      sign(h, team, 0.2, 1.2, front + 0.08);
    });
    d.add((l) => l === lv, k);
  }
  // Samples: the wall down the right side, the ditch across the front, a tower frame back right.
  wallSample(d, 2.2, -1.9, 1.3);
  trenchSample(d, 0.2, 1.75, 2.6);
  const tower = new Kit();
  towerFrame(tower, 1.2, -1.5, 2.1, 0.55);
  d.add((_l, _u, has) => has('watchtowers'), tower);
  const beams = new Kit();
  beams.group(1.2, -1.5, 0.2, (g) => {
    for (let i = 0; i < 3; i++)
      g.log(
        'x',
        -0.5,
        0.5,
        0.09 + (i === 2 ? 0.16 : 0),
        (i === 2 ? 0 : i - 0.5) * 0.19,
        0.09,
        LOGS[i] ?? TIMBER,
      );
  });
  d.add((_l, _u, has) => !has('watchtowers'), beams);
  // In the middle: people at work on the samples.
  const people = new Kit();
  wright(people, team, 'mine', 0.4, 1.1, Math.PI, 'labourer', 1);
  wright(people, team, 'hammer', 1.6, 0.4, Math.PI / 2, 'labourer', 2);
  people.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-1.2, -0.4],
        [1.4, -0.4],
        [1.4, 0.6],
        [-1.2, 0.6],
      ],
      seed: 3,
      team,
    }),
  );
  d.add((l) => l >= 2, people);
  const tools2 = new Kit();
  tools(tools2, -2.3, 0.3);
  gabion(tools2, -2.0, 0.9);
  gabion(tools2, -2.4, 1.0);
  stakes(tools2, -0.8, 0.0, 5);
  d.add(() => true, tools2);
  d.add((l) => l >= 3, yardProp('Workbench', -0.5, -0.6, 0, 0.5));
  d.add((l) => l >= 4, banner(new Kit(), team, -2.65, 1.45, -0.3, 0.22, 0.55, Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), -2.6, -0.4, -2.15, -0.8, 2.4));
  return d.done();
}

/** Stonemasons' Lodge: the stone side of defenses: a ready-made wall and tower base going up, the lodge, the crane. */
function stonemasonsLodge(team: number): WallwrightModel {
  const d = new YardDressing();
  for (let lv = 1; lv <= 5; lv++)
    d.add((l) => l === lv, enclosure(new Kit(), fenceFor(lv), WW_PLOT, [-0.5, 0.5]));
  // The lodge: a KayKit smithy as the masons' lodge (II on), a tent at I.
  d.add((l) => l === 1, readyProp(TENT_DATA, team, -1.8, -1.4, 0.2, 1.9));
  d.add((l) => l >= 2 && l <= 4, readyBodyAt(SMITHY, team, -1.7, -1.35, 1.8, 1.6, false));
  d.add((l) => l >= 5, readyBodyAt(SMITHY, team, -1.7, -1.35, 1.9, 1.65, true));
  // The practice wall: ready-made wall pieces rising on the right (III on), a tower base (IV), the gate (V).
  const wall = (scale: number): Object3D =>
    readyBodyAt(WALL_STRAIGHT, team, 1.6, -1.6, 2.0 * scale, 0.6, false);
  d.add(
    (l) => l === 2,
    (() => {
      const k = new Kit();
      for (let x = 0.7; x < 2.5; x += 0.32) k.box(0.28, 0.2, 0.4, STONE_LIGHT_WALL, x, 0.1, -1.6);
      return k;
    })(),
  );
  d.add((l) => l >= 3, wall(1));
  d.add((l) => l >= 4, readyBodyAt(TOWER_BASE, team, 2.2, -0.6, 1.0, 1.0, false));
  d.add((l) => l >= 5, readyBodyAt(WALL_GATE_DATA, team, 0.2, -1.75, 1.6, 0.6, false));
  // Blocks, the crane, masons dressing stone, carriers.
  const yard = new Kit();
  for (let i = 0; i < 8; i++)
    yard.box(
      0.3,
      0.2,
      0.22,
      i % 3 ? STONE_LIGHT_WALL : STONE,
      -0.6 + (i % 4) * 0.34,
      0.1 + Math.floor(i / 4) * 0.2,
      1.4,
    );
  wright(yard, team, 'pound', -0.1, 0.85, 0, 'smith', 1);
  d.add(() => true, yard);
  const crane = new Kit();
  treadwheelCrane(crane, 1.2, 0.6, Math.PI);
  d.add((l) => l >= 3, crane);
  const carry = new Kit();
  carry.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-0.6, 1.0],
        [1.8, 1.0],
        [1.8, 0.0],
        [-0.6, 0.0],
      ],
      seed: 5,
      team,
    }),
  );
  d.add((l) => l >= 2, carry);
  const two = new Kit();
  wright(two, team, 'pound', -1.9, 0.6, Math.PI / 2, 'smith', 6);
  two.box(0.4, 0.3, 0.3, STONE, -1.5, 0.15, 0.6);
  d.add((l) => l >= 4, two);
  d.add((l) => l >= 4, yardProp('Chain_Coil', 0.6, 1.8, 0.4, 0.45));
  d.add((l) => l >= 3, banner(new Kit(), team, -2.65, 1.45, 0.4, 0.22, 0.55, Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++)
    d.add((l, up) => up && l === lv - 1, scaffold(new Kit(), 0.5, 2.6, -2.15, -1.2, 2.4));
  return d.done();
}

/** A ready-made model at (x, z) fitted to w x d. */
function readyBodyAt(
  data: PrebuiltData,
  team: number,
  x: number,
  z: number,
  w: number,
  dd: number,
  slate: boolean,
): Object3D {
  const o = readyBody(data, team, w, dd, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS });
  o.position.set(x, 0, z);
  return o;
}
