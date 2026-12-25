/**
 * Training Yard and Throwing Range options: the Wood Age's militia halls.
 * Both keep their walls and props inside the sim footprint (4.2 x 3.6 m,
 * `BUILDING_DEFS.trainingYard` / `throwingRange`), face +z and show the team
 * color. The yard has practice posts and weapon racks; the range has straw
 * targets and a throwing line.
 */
import { CylinderGeometry, type Group, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import type { MilitiaKind } from './militia';
import {
  banner,
  Dressing,
  IRON,
  Kit,
  LOGS,
  PLASTER,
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
import type { VariantMeta } from './types';
import {
  readyArcheryRange,
  readyBarracks,
  readyBody,
  readyProp,
  SHINGLE_ROOFS,
  SLATE_ROOFS,
} from './readyMade';
import { DATA as ARCHERY } from '../prebuilt/data/archeryrange';
import { DATA as BUCKET_ARROWS_DATA } from '../prebuilt/data/bucketArrows';
import type { PrebuiltData } from '../prebuilt/prebuilt';
import { drillYard, javelinField } from './workYards';
import { javelinGrounds, trainingCamp } from './trainingGrounds';
import { enclosure, fenceFor } from './yardKit';
import { yardPerson } from './yardPeople';

/** Where a soldier in training drills: a spot, the way they face, what they train as. */
export interface DrillSpot {
  x: number;
  z: number;
  yaw: number;
  kind: MilitiaKind;
}

export interface HallModel {
  root: Group;
  /** Halls that grow with their level. */
  setLevel?(level: number, upgrading: boolean): void;
  /** Spots where soldiers in training are shown drilling (first ones first). */
  drill?: readonly DrillSpot[];
}

export interface HallVariant extends VariantMeta {
  build(teamColor: number): HallModel;
}

const STRAW = 0xd9b765;
const STRAW_DARK = 0xb8963e;
const HIDE = 0x8a6a48;
const PLANK = 0xb08a58;
const WICKER = 0xb8925a;

/** A rail fence along a path of corners (posts every ~0.8 m, two rails). */
function railFence(k: Kit, corners: readonly [number, number][], h = 0.8): void {
  for (let i = 1; i < corners.length; i++) {
    const [x0, z0] = corners[i - 1] ?? [0, 0];
    const [x1, z1] = corners[i] ?? [0, 0];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 0.8));
    for (let j = i === 1 ? 0 : 1; j <= n; j++)
      k.box(0.08, h, 0.08, TIMBER_DARK, x0 + ((x1 - x0) * j) / n, h / 2, z0 + ((z1 - z0) * j) / n);
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (const y of [h * 0.45, h * 0.85])
      k.box(along ? len : 0.05, 0.05, along ? 0.05 : len, TIMBER, (x0 + x1) / 2, y, (z0 + z1) / 2);
  }
}

/** A practice post: a log with a straw-bound crossbar, for club and spear drill. */
function pell(k: Kit, x: number, z: number): void {
  k.cyl(0.11, 1.5, LOGS[1], x, 0.75, z);
  k.box(0.7, 0.08, 0.08, TIMBER, x, 1.1, z);
  k.add(new CylinderGeometry(0.16, 0.16, 0.4, 8), STRAW, [x, 0.95, z]);
  for (const y of [0.8, 1.1])
    k.add(new TorusGeometry(0.16, 0.02, 4, 10), STRAW_DARK, [x, y, z], [Math.PI / 2, 0, 0]);
}

/** A weapon rack facing +z: clubs and spears leaning on a rail. */
function weaponRack(k: Kit, x: number, z: number): void {
  for (const dx of [-0.45, 0.45]) k.box(0.06, 1.0, 0.06, TIMBER_DARK, x + dx, 0.5, z);
  k.box(1.0, 0.06, 0.06, TIMBER_DARK, x, 0.9, z);
  k.box(1.0, 0.06, 0.06, TIMBER_DARK, x, 0.15, z + 0.12);
  for (let i = 0; i < 4; i++) {
    const xx = x - 0.33 + i * 0.22;
    if (i % 2) k.box(0.025, 1.6, 0.025, 0x8a6a42, xx, 0.85, z + 0.06, [0.12, 0, 0]);
    else k.add(new CylinderGeometry(0.045, 0.02, 0.62, 6), 0x7a5232, [xx, 0.42, z + 0.08], [0.15, 0, 0]);
  }
}

/** A straw target on a tripod, its face toward +z. */
function target(k: Kit, x: number, z: number, team: number): void {
  for (const a of [-0.5, 0.5])
    k.box(0.05, 1.3, 0.05, TIMBER_DARK, x + a * 0.5, 0.6, z - 0.1, [0.15, 0, a * 0.4]);
  k.box(0.05, 1.3, 0.05, TIMBER_DARK, x, 0.6, z - 0.35, [-0.35, 0, 0]);
  k.add(new CylinderGeometry(0.42, 0.42, 0.18, 14), STRAW, [x, 0.95, z], [Math.PI / 2, 0, 0]);
  k.add(new CylinderGeometry(0.26, 0.26, 0.19, 14), team, [x, 0.95, z + 0.005], [Math.PI / 2, 0, 0]);
  k.add(new CylinderGeometry(0.1, 0.1, 0.2, 10), STRAW_DARK, [x, 0.95, z + 0.01], [Math.PI / 2, 0, 0]);
}

/** A small open shed with a pent roof against the back (-z). */
function backShed(k: Kit, x0: number, x1: number, team: number): void {
  for (const x of [x0, (x0 + x1) / 2, x1]) {
    k.cyl(0.07, 2.0, TIMBER_DARK, x, 1.0, -1.6);
    k.cyl(0.07, 1.6, TIMBER_DARK, x, 0.8, -0.6);
  }
  k.box(x1 - x0 + 0.3, 0.08, 1.3, SHINGLE, (x0 + x1) / 2, 1.85, -1.1, [-0.32, 0, 0]);
  k.box(x1 - x0 + 0.3, 0.1, 0.05, team, (x0 + x1) / 2, 1.62, -0.42);
  k.box(x1 - x0, 1.9, 0.06, PLANK, (x0 + x1) / 2, 0.95, -1.66);
}

// ---------------------------------------------------------------- training yards

/** A log barracks hut beside a sanded sparring ring with straw dummies. */
function barracksHut(team: number): HallModel {
  const k = new Kit();
  const cx = -1.1;
  const cz = -0.7;
  const w = 1.7;
  const d = 2.0;
  for (let row = 0; row < 6; row++) {
    const y = 0.11 + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    for (const s of [-1, 1]) k.log('z', cz - d / 2 - 0.1, cz + d / 2 + 0.1, y, cx + (s * w) / 2, 0.11, c);
    k.log('x', cx - w / 2 - 0.1, cx + w / 2 + 0.1, y + 0.1, cz - d / 2, 0.11, c);
    if (y > 1.0) k.log('x', cx - w / 2 - 0.1, cx + w / 2 + 0.1, y + 0.1, cz + d / 2, 0.11, c);
    else {
      k.log('x', cx - w / 2 - 0.1, cx - 0.3, y + 0.1, cz + d / 2, 0.11, c);
      k.log('x', cx + 0.3, cx + w / 2 + 0.1, y + 0.1, cz + d / 2, 0.11, c);
    }
  }
  k.gable(w + 0.4, d + 0.4, 1.3, 0.8, SHINGLE, cx, cz, 'z');
  k.box(0.5, 0.95, 0.05, 0x3a2616, cx, 0.48, cz + d / 2 + 0.06);
  k.box(0.7, 0.12, 0.1, team, cx, 1.05, cz + d / 2 + 0.08);
  // The sparring ring: a circle of sand inside a low log edge, dummies on posts.
  k.add(new CylinderGeometry(1.15, 1.15, 0.03, 18), 0xc9b08a, [0.85, 0.02, 0.3]);
  for (let a = 0; a < 12; a++) {
    const t = (a / 12) * Math.PI * 2;
    k.cyl(0.07, 0.25, LOGS[a % 3] ?? TIMBER, 0.85 + Math.cos(t) * 1.15, 0.12, 0.3 + Math.sin(t) * 1.15);
  }
  for (const [x, z] of [
    [0.55, 0.0],
    [1.25, 0.65],
  ] as const) {
    k.cyl(0.05, 1.5, TIMBER_DARK, x, 0.75, z);
    k.add(new CylinderGeometry(0.16, 0.14, 0.6, 8), STRAW, [x, 1.1, z]);
    k.add(new CylinderGeometry(0.11, 0.11, 0.18, 8), HIDE, [x, 1.5, z]);
    k.box(0.6, 0.06, 0.06, TIMBER, x, 1.25, z);
  }
  weaponRack(k, 1.0, -1.4);
  banner(k, team, cx + 0.62, 1.2, cz + d / 2 + 0.13, 0.28, 0.6);
  return { root: k.mesh() as Group };
}

/** A palisaded court with a gate, a raised drill platform and spears stacked against the wall. */
function palisadeCourt(team: number): HallModel {
  const k = new Kit();
  k.box(4.0, 0.03, 3.4, 0x7a6244, 0, 0.015, 0);
  // Pointed stakes round the back and sides; a gap with gate posts at the front.
  const stakes = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.22);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const z = z0 + ((z1 - z0) * i) / n;
      const h = 1.3 + ((i * 7) % 3) * 0.06;
      k.cyl(0.1, h, LOGS[i % 3] ?? TIMBER, x, h / 2, z, undefined, 6);
      k.cone(0.1, 0.22, LOGS[i % 3] ?? TIMBER, x, h + 0.11, z, 6);
    }
  };
  stakes(-1.95, -1.65, 1.95, -1.65);
  stakes(-1.95, -1.65, -1.95, 1.55);
  stakes(1.95, -1.65, 1.95, 1.55);
  stakes(-1.95, 1.55, -0.8, 1.55);
  stakes(0.8, 1.55, 1.95, 1.55);
  for (const x of [-0.75, 0.75]) k.cyl(0.13, 2.1, TIMBER_DARK, x, 1.05, 1.55);
  k.box(1.8, 0.16, 0.16, TIMBER_DARK, 0, 2.05, 1.55);
  k.box(1.2, 0.3, 0.05, team, 0, 1.8, 1.6);
  // The drill platform with steps, and the captain's post.
  k.box(1.6, 0.4, 1.0, PLANK, -0.9, 0.2, -1.0);
  for (let i = 0; i < 2; i++) k.box(0.6, 0.12, 0.25, TIMBER, -0.9, 0.06 + i * 0.13, -0.38 + i * 0.0);
  k.cyl(0.05, 1.6, TIMBER_DARK, -1.5, 1.2, -1.3);
  k.box(0.5, 0.3, 0.02, team, -1.23, 1.85, -1.3);
  pell(k, 0.9, -0.5);
  pell(k, 1.1, 0.6);
  for (let i = 0; i < 5; i++) k.box(0.025, 1.6, 0.025, 0x8a6a42, 1.5 + i * 0.08, 0.8, -1.5, [0.18, 0, 0]);
  k.stone(0.15, -0.2, 0.1, 0.9, STONE);
  return { root: k.mesh() as Group };
}

// ---------------------------------------------------------------- throwing ranges

/** A covered throwing shed open to the front, its targets out on a straw bank. */
function throwingShed(team: number): HallModel {
  const k = new Kit();
  backShed(k, -1.9, 1.9, team);
  k.box(3.6, 0.04, 0.1, 0xe8dcc0, 0, 0.03, -0.4);
  // Targets set out in front on a bank of straw bales.
  for (const x of [-1.2, 1.2]) {
    k.box(0.9, 0.35, 0.45, STRAW, x, 0.18, 1.3);
    target(k, x, 1.0, team);
  }
  for (let i = 0; i < 4; i++) k.box(0.02, 1.2, 0.02, 0x9a7a4a, -0.2 + i * 0.12, 0.6, -1.3, [0.25, 0, 0]);
  k.add(new CylinderGeometry(0.18, 0.15, 0.3, 10), STRAW_DARK, [0.6, 0.15, -1.2]);
  return { root: k.mesh() as Group };
}

/** A raised throwing platform on posts (height helps), targets below on the grass. */
function towerRange(team: number): HallModel {
  const k = new Kit();
  // The platform: four posts, a plank deck, a rail and a ladder.
  const px = -0.9;
  const pz = -0.8;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.cyl(0.08, 1.7, LOGS[0], px + sx * 0.75, 0.85, pz + sz * 0.65);
  k.box(1.8, 0.1, 1.6, PLANK, px, 1.6, pz);
  for (const s of [-1, 1]) {
    k.box(1.8, 0.05, 0.05, TIMBER_DARK, px, 2.0, pz + s * 0.78);
    k.box(0.05, 0.05, 1.6, TIMBER_DARK, px + s * 0.88, 2.0, pz);
  }
  k.box(1.8, 0.1, 0.05, team, px, 1.9, pz + 0.8);
  for (let y = 0.25; y < 1.6; y += 0.3) k.box(0.4, 0.03, 0.03, TIMBER, px + 0.3, y, pz + 0.85);
  for (const dx of [0.12, 0.48]) k.box(0.04, 1.7, 0.04, TIMBER, px + dx, 0.85, pz + 0.85);
  target(k, 1.2, 0.9, team);
  target(k, 1.5, -0.8, team);
  k.stone(0.12, 0.3, 0.08, 1.3, STONE);
  for (let i = 0; i < 4; i++)
    k.box(0.02, 1.2, 0.02, 0x9a7a4a, px - 0.6 + i * 0.1, 2.2, pz - 0.5, [0.1, 0, 0]);
  k.box(0.3, 0.3, 0.3, TIMBER_FRESH, px + 0.5, 1.8, pz - 0.4);
  return { root: k.mesh() as Group };
}

/** A water barrel with hoops at (x, z). */
function barrel(k: Kit, x: number, z: number): void {
  k.add(new CylinderGeometry(0.2, 0.18, 0.5, 10), 0x8a5a34, [x, 0.25, z]);
  for (const y of [0.1, 0.4])
    k.add(new TorusGeometry(0.195, 0.015, 4, 12), IRON, [x, y, z], [Math.PI / 2, 0, 0]);
  k.add(new CylinderGeometry(0.17, 0.17, 0.02, 10), 0x4a7ab8, [x, 0.49, z]);
}

/** A log bench along x at (x, z). */
function bench(k: Kit, x: number, z: number, len = 1.0): void {
  k.box(len, 0.08, 0.26, TIMBER, x, 0.4, z);
  for (const dx of [-len / 2 + 0.12, len / 2 - 0.12]) k.box(0.1, 0.38, 0.22, TIMBER_DARK, x + dx, 0.19, z);
}

/** A rack of round wicker shields against a back wall facing +z. */
function shieldRack(k: Kit, team: number, x: number, z: number): void {
  k.box(1.0, 0.06, 0.06, TIMBER_DARK, x, 0.7, z);
  for (const dx of [-0.45, 0.45]) k.box(0.06, 0.75, 0.06, TIMBER_DARK, x + dx, 0.37, z);
  for (let i = 0; i < 3; i++) {
    const sx = x - 0.3 + i * 0.3;
    k.add(
      new CylinderGeometry(0.17, 0.17, 0.03, 12),
      i === 1 ? team : WICKER,
      [sx, 0.48, z + 0.05],
      [Math.PI / 2 - 0.15, 0, 0],
    );
    k.add(new SphereGeometry(0.04, 6, 4), IRON, [sx, 0.48, z + 0.08]);
  }
}

/** A building of the drill square's back at a level: an open shed, a plank shed, a framed barracks, stone-footed, stone. */
function drillBarracks(k: Kit, team: number, level: number): void {
  const x0 = -1.85;
  const x1 = 0.35;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  if (level === 1) {
    backShed(k, -1.8, 0.2, team);
    return;
  }
  const z0 = -1.7;
  const z1 = -0.65;
  const cz = (z0 + z1) / 2;
  const d = z1 - z0;
  const h = level >= 3 ? 1.6 : 1.4;
  if (level === 2) {
    k.box(w, h, d, PLANK, cx, h / 2, cz);
    for (let x = x0 + 0.2; x < x1; x += 0.22) k.box(0.025, h, d + 0.02, TIMBER_DARK, x, h / 2, cz);
  } else if (level === 3) {
    k.box(w, h, d, PLASTER, cx, h / 2, cz);
    for (const x of [x0, x0 + w / 3, x1 - w / 3, x1]) k.box(0.1, h, d + 0.04, TIMBER_DARK, x, h / 2, cz);
    k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, cx, h - 0.05, cz);
    k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, cx, 0.05, cz);
    for (const s of [-1, 1])
      k.box(0.07, 1.1, 0.06, TIMBER_DARK, cx + s * 0.75, h / 2, z1 + 0.03, [0, 0, s * 0.6]);
  } else {
    const stoneTop = level >= 5 ? h : 0.6;
    k.box(w, stoneTop, d, STONE, cx, stoneTop / 2, cz);
    for (let y = 0.3; y < stoneTop; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
    if (stoneTop < h) {
      k.box(w, h - stoneTop, d, PLASTER, cx, stoneTop + (h - stoneTop) / 2, cz);
      for (const x of [x0, x0 + w / 3, x1 - w / 3, x1])
        k.box(0.1, h - stoneTop, d + 0.04, TIMBER_DARK, x, stoneTop + (h - stoneTop) / 2, cz);
    }
  }
  // Door, a window, the roof, a team valance.
  k.box(0.5, 1.0, 0.05, 0x3a2616, cx - 0.4, 0.5, z1 + 0.03);
  k.box(0.6, 0.1, 0.08, team, cx - 0.4, 1.06, z1 + 0.05);
  k.window(cx + 0.5, 0.95, z1 + 0.03, 'z+', 0.4, level >= 5 ? STONE_DARK : TIMBER_DARK);
  // Eaves kept inside the footprint at the back (the roof's low edge is at body height).
  k.gable(d + 0.2, w + 0.3, h, 0.7, level >= 4 ? SLATE : SHINGLE, cx, cz + 0.08, 'x');
  if (level >= 5) {
    banner(k, team, x0 + 0.25, h - 0.05, z1 + 0.04, 0.3, 0.8);
    banner(k, team, x1 - 0.25, h - 0.05, z1 + 0.04, 0.3, 0.8);
  }
}

/**
 * A drill square in five levels (user: "more detail and more evolutions;
 * show training animation"): I a rail-fenced square with an open shed,
 * practice posts, racks of clubs, spears and wicker shields, a barrel and
 * a bench; II a closed plank shed; III a timber-framed barracks and a
 * sparring ring; IV a stone footing, a slate roof, a staked fence; V a
 * stone barracks with banners and a low stone wall round the square.
 * Soldiers in training drill at the posts (`drill`).
 */
function drillSquare(team: number): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(4.0, 0.03, 3.4, 0x7a6244, 0, 0.015, 0);
  // Trodden sand round the posts.
  for (const [x, z] of [
    [0.9, -0.1],
    [1.2, 1.1],
    [-0.3, 1.0],
  ] as const)
    ground.add(new CylinderGeometry(0.55, 0.55, 0.02, 12), 0xb8a07a, [x, 0.035, z]);
  weaponRack(ground, -0.8, -0.4);
  pell(ground, 0.9, -0.4);
  pell(ground, 1.2, 0.8);
  pell(ground, -0.3, 0.7);
  barrel(ground, 1.75, -1.35);
  bench(ground, 1.25, -1.5, 0.8);
  d.from(1, ground);
  // The fence: rails (I–III), stakes (IV), a low stone wall (V).
  const rails = new Kit();
  railFence(rails, [
    [-1.4, 1.65],
    [-2.0, 1.65],
    [-2.0, -1.7],
    [2.0, -1.7],
    [2.0, 1.65],
    [1.4, 1.65],
  ]);
  d.when((l) => l <= 3, rails);
  const stakes = new Kit();
  const stakeRow = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.2);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const z = z0 + ((z1 - z0) * i) / n;
      stakes.cyl(0.08, 1.0, LOGS[i % 3] ?? TIMBER, x, 0.5, z, undefined, 6);
      stakes.cone(0.08, 0.18, LOGS[i % 3] ?? TIMBER, x, 1.09, z, 6);
    }
  };
  stakeRow(-2.0, -1.7, -2.0, 1.65);
  stakeRow(2.0, -1.7, 2.0, 1.65);
  stakeRow(-2.0, 1.65, -1.3, 1.65);
  stakeRow(1.3, 1.65, 2.0, 1.65);
  d.only(4, stakes);
  const wall = new Kit();
  for (const [x, z, w, dd] of [
    [-2.0, 0, 0.3, 3.4],
    [2.0, 0, 0.3, 3.4],
    [-1.65, 1.65, 0.7, 0.3],
    [1.65, 1.65, 0.7, 0.3],
  ] as const) {
    wall.box(w, 0.8, dd, STONE, x, 0.4, z);
    wall.box(w + 0.06, 0.08, dd + 0.06, STONE_LIGHT, x, 0.82, z);
  }
  for (const x of [-1.3, 1.3]) {
    wall.box(0.35, 1.5, 0.35, STONE, x, 0.75, 1.65);
    wall.cone(0.22, 0.3, SLATE, x, 1.65, 1.65);
  }
  d.from(5, wall);
  // The barracks along the back, by level.
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    drillBarracks(k, team, level);
    d.only(level, k);
  }
  // From II: a shield rack; from III: a sparring ring of logs; from IV: an armour stand.
  const two = new Kit();
  shieldRack(two, team, 0.85, -1.45);
  d.from(2, two);
  const three = new Kit();
  for (let a = 0; a < 10; a++) {
    const t = (a / 10) * Math.PI * 2;
    if (Math.abs(t - Math.PI / 2) < 0.4) continue;
    three.cyl(0.06, 0.2, LOGS[a % 3] ?? TIMBER, -1.2 + Math.cos(t) * 0.55, 0.1, 0.75 + Math.sin(t) * 0.55);
  }
  banner(three, team, 1.75, 1.6, -1.62, 0.32, 0.8);
  d.from(3, three);
  const four = new Kit();
  four.cyl(0.04, 1.3, TIMBER_DARK, 1.65, 0.65, 0.3);
  four.box(0.4, 0.06, 0.06, TIMBER_DARK, 1.65, 1.15, 0.3);
  four.box(0.34, 0.45, 0.22, 0x8a8a8a, 1.65, 0.95, 0.3);
  four.add(new SphereGeometry(0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), IRON, [1.65, 1.3, 0.3]);
  d.from(4, four);
  d.only(1, banner(new Kit(), team, 1.0, 1.7, -1.62, 0.4, 0.9));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, 0.4, -1.75, -0.6, 2.2));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    // Facing the posts, a step in front of each.
    drill: [
      { x: 0.9, z: 0.2, yaw: Math.PI, kind: 'clubman' },
      { x: 1.2, z: 1.4, yaw: Math.PI, kind: 'spearman' },
      { x: -0.3, z: 1.3, yaw: Math.PI, kind: 'clubman' },
    ],
  };
}

/** A javelin (or two) stuck in a target's face at (x, z). */
function stuck(k: Kit, x: number, z: number): void {
  k.box(0.02, 0.02, 0.6, 0x9a7a4a, x + 0.12, 1.02, z + 0.3, [0.25, 0.2, 0]);
  k.box(0.02, 0.02, 0.6, 0x9a7a4a, x - 0.1, 0.88, z + 0.3, [-0.1, -0.25, 0]);
}

/**
 * A target lane in five levels: I a fenced grass lane with a chalked line,
 * three team-ringed straw targets with javelins stuck in them, a javelin
 * stand, a basket of stones, a bench; II a shelter roof over the line and
 * straw bales banked behind the targets; III a swinging target on a
 * frame and a raised instructor's stand; IV stone butts behind the targets
 * and the shelter on a stone footing; V a crenellated stone backstop, a
 * slate roof and banners. Throwers in training drill on the line (`drill`).
 */
function targetLane(team: number): HallModel {
  const d = new Dressing();
  const base = new Kit();
  base.box(4.0, 0.03, 3.4, 0x6f8a46, 0, 0.012, 0);
  base.box(3.6, 0.04, 0.12, 0xe8dcc0, 0, 0.03, 1.15);
  // Distance marks down the lane.
  for (const z of [0.4, -0.3])
    for (const x of [-1.85, 1.85]) base.box(0.12, 0.04, 0.12, 0xe8dcc0, x * 0.97, 0.03, z);
  for (const x of [-1.3, 0, 1.3]) {
    target(base, x, -1.2, team);
    stuck(base, x, -1.2);
  }
  railFence(
    base,
    [
      [-2.0, 1.6],
      [-2.0, -1.7],
    ],
    0.7,
  );
  railFence(
    base,
    [
      [2.0, 1.6],
      [2.0, -1.7],
    ],
    0.7,
  );
  for (let i = 0; i < 5; i++)
    base.box(0.02, 1.2, 0.02, 0x9a7a4a, -1.5 + i * 0.07, 0.6, 1.4, [0.1, 0, (i - 2) * 0.05]);
  base.add(new CylinderGeometry(0.2, 0.16, 0.3, 10), STRAW_DARK, [1.5, 0.15, 1.35]);
  for (let i = 0; i < 4; i++) base.stone(0.05, 1.45 + (i % 2) * 0.1, 0.32, 1.3 + (i % 3) * 0.06, STONE);
  bench(base, 0.6, 1.5, 0.7);
  base.cyl(0.04, 2.8, TIMBER_DARK, 1.75, 1.4, -1.55);
  base.box(0.6, 0.3, 0.02, team, 1.45, 2.6, -1.55);
  d.from(1, base);
  // The backboard behind the targets: planks (I–III), stone butts (IV), crenellated (V).
  const board = new Kit();
  board.box(1.2, 1.6, 0.05, PLANK, 0, 0.8, -1.7);
  for (let x = -0.5; x <= 0.5; x += 0.2) board.box(0.02, 1.6, 0.06, TIMBER_DARK, x, 0.8, -1.7);
  banner(board, team, 0, 1.6, -1.65, 0.5, 0.8);
  d.when((l) => l <= 3, board);
  const butts = new Kit();
  butts.box(3.8, 1.3, 0.3, STONE, 0, 0.65, -1.62);
  for (let y = 0.3; y < 1.3; y += 0.3) butts.box(3.82, 0.025, 0.32, STONE_DARK, 0, y, -1.62);
  butts.box(3.86, 0.08, 0.36, STONE_LIGHT, 0, 1.32, -1.62);
  d.from(4, butts);
  const crenels = new Kit();
  for (let i = 0; i < 7; i++) crenels.box(0.32, 0.35, 0.3, STONE, -1.7 + i * 0.57, 1.55, -1.62);
  banner(crenels, team, -0.9, 1.35, -1.46, 0.36, 0.9);
  banner(crenels, team, 0.9, 1.35, -1.46, 0.36, 0.9);
  d.from(5, crenels);
  // From II: bales banked behind the targets; a shelter roof over the line.
  const bales = new Kit();
  for (const x of [-1.3, 0, 1.3])
    for (const s of [-1, 1]) bales.box(0.5, 0.35, 0.35, STRAW, x + s * 0.27, 0.18, -1.45);
  d.from(2, bales);
  const shelter = (k: Kit, stone: boolean, slate: boolean): Kit => {
    for (const x of [-1.9, -0.95, 0, 0.95, 1.9]) {
      if (stone) k.box(0.22, 0.5, 0.22, STONE, x, 0.25, 1.62);
      k.cyl(0.06, stone ? 1.6 : 2.1, TIMBER_DARK, x, stone ? 1.3 : 1.05, 1.62);
    }
    k.box(4.0, 0.1, 0.1, TIMBER, 0, 2.1, 1.62);
    k.box(4.1, 0.06, 0.8, slate ? SLATE : SHINGLE, 0, 2.15, 1.35, [0.3, 0, 0]);
    k.box(4.1, 0.1, 0.05, team, 0, 2.0, 1.68);
    return k;
  };
  d.when((l) => l === 2 || l === 3, shelter(new Kit(), false, false));
  d.only(4, shelter(new Kit(), true, false));
  d.from(5, shelter(new Kit(), true, true));
  // From III: a swinging target on a frame, and the instructor's stand.
  const three = new Kit();
  for (const s of [-1, 1]) three.box(0.07, 1.6, 0.07, TIMBER_DARK, 0.65 + s * 0.35, 0.8, -0.4);
  three.box(0.8, 0.07, 0.07, TIMBER_DARK, 0.65, 1.6, -0.4);
  three.box(0.01, 0.4, 0.01, 0xc9b48a, 0.65, 1.38, -0.4);
  three.add(new CylinderGeometry(0.2, 0.2, 0.1, 12), STRAW, [0.65, 1.1, -0.4], [Math.PI / 2, 0, 0]);
  three.add(new CylinderGeometry(0.1, 0.1, 0.11, 10), team, [0.65, 1.1, -0.39], [Math.PI / 2, 0, 0]);
  three.box(0.7, 0.08, 0.7, PLANK, -1.55, 0.7, 0.3);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) three.box(0.06, 0.7, 0.06, TIMBER_DARK, -1.55 + sx * 0.3, 0.35, 0.3 + sz * 0.3);
  for (let y = 0.15; y < 0.7; y += 0.18) three.box(0.3, 0.03, 0.03, TIMBER, -1.15, y, 0.3);
  d.from(3, three);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.9, 1.9, 1.3, 1.75, 2.2));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -1.3, z: 1.0, yaw: Math.PI, kind: 'slinger' },
      { x: 0, z: 1.0, yaw: Math.PI, kind: 'javelineer' },
      { x: 1.3, z: 1.0, yaw: Math.PI, kind: 'slinger' },
    ],
  };
}

export const TRAINING_YARD_VARIANTS: readonly HallVariant[] = [
  {
    id: 'drill-square',
    name: 'Drill Square',
    description:
      'A drill square where soldiers in training drill at straw-bound posts. I rails, an open shed, racks of clubs and spears, a barrel and bench; II a plank shed and wicker shields; III a timber-framed barracks and a sparring ring; IV a stone footing, slate roof, a staked fence and an armour stand; V stone barracks, banners, a low stone wall.',
    round: 1,
    levels: 5,
    build: drillSquare,
  },
  {
    id: 'barracks-hut',
    name: 'Barracks Hut',
    description:
      'A log hut beside a sanded sparring ring edged with logs, straw dummies on posts and a weapon rack.',
    round: 1,
    build: barracksHut,
  },
  {
    id: 'palisade-court',
    name: 'Palisade Court',
    description:
      'A court walled with pointed stakes and a team-lintelled gate: a drill platform, the captain’s post, practice posts.',
    round: 1,
    build: palisadeCourt,
  },
  {
    id: 'ready-barracks',
    name: 'Ready-made Barracks',
    description:
      'A finished barracks model (KayKit, free CC0) in our palette and roofs (slate from IV), with the banner, then a weapon rack (II), barrels (III) and crates (V). A try of building on finished models.',
    round: 2,
    levels: 5,
    build: readyBarracks,
  },
  {
    id: 'drill-yard',
    name: 'Drill Yard',
    description:
      'The Timber Yard recipe for training: a fenced drill yard, soldiers in training striking practice dummies (more each level). I tents; II a house and a weapon rack; III the barracks (ready-made), a weapon stand; IV shields, a barrel, the banner; V slate. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 3,
    levels: 5,
    build: drillYard,
  },
  {
    id: 'drill-ground',
    name: 'Drill Ground',
    description:
      'Your Drill Square on the bigger plot, combined and grown: the barracks across the back (a second block from III), a line of practice posts that gets one longer every level (two at I, six at V), soldiers in training at them, racks of clubs and spears and a water barrel; shields (II), a sparring ring with two men fighting (III), an obstacle run of logs and a balance beam with armour stands (IV), a turning quintain and banners (V); a sergeant walks the line from II. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 4,
    levels: 5,
    build: drillGround,
  },
  {
    id: 'palisade-barracks',
    name: 'Palisade Barracks',
    description:
      'Drill Square and Palisade Court combined: a court walled in stakes (stone footing at IV, stone at V) with barracks along the back and down the left side (II on), practice posts and racks in the court, a sparring ring with a spearman and a clubman going at it (III), and from IV a lookout tower each side of the gate with a sentry on it.',
    round: 4,
    levels: 5,
    build: palisadeBarracks,
  },
  {
    id: 'tilting-ground',
    name: 'Tilting Ground',
    description:
      'A long sanded list across the plot with quintains (a post with a turning arm, shield on one end, sandbag on the other) that swing round as they are struck: one at I, two at III, three at V, soldiers striking at them; a team-painted tilt rail (II), weapon racks and armour, a roofed stand for onlookers (IV), the barracks behind.',
    round: 4,
    levels: 5,
    build: tiltingGround,
  },
  {
    id: 'training-camp',
    name: 'Training Camp',
    description:
      'Drill Square on a bigger plot, every station a new kind each level: straw bundles → rope-bound pells → hide manikins with arms → a turning quintain → spinning wooden men; tents → log hut → framed barracks → barracks with a loft and porch → stone with a corner tower; a roped square → sand → log ring → plank ring → stone ring with sparring pairs; clubs by a log → pole rack → lean-to with a grindstone → armoury with armour stands and an armourer → stone armoury; log seats → bench → bench and trough → a stand with onlookers → a covered stand; a balance beam (II), hurdles and a runner (III), a climbing wall (IV), a rope swing (V). A sergeant walks the line from II.',
    round: 5,
    levels: 5,
    build: trainingCamp,
  },
  {
    id: 'training-camp-open',
    name: 'Training Camp: Open',
    description:
      'Training Camp without the house (your note: "a bit cramped… maybe lose the house"): the sparring ring moves into its corner at the back, so the middle of the yard is open ground between the striking posts, the armoury and the stand. Everything else levels up as before.',
    round: 9,
    levels: 5,
    build: (team) => trainingCamp(team, 'open'),
  },
  {
    id: 'training-camp-tents',
    name: 'Training Camp: Tent Lines',
    description:
      'Training Camp with the house swapped for tent lines along the back fence, low enough to see the drill over them: two tents and a fire (I), three (II), a cook’s awning with a pot (III), four and a banner pole (IV), striped pavilions round a stone hearth (V).',
    round: 9,
    levels: 5,
    build: (team) => trainingCamp(team, 'tents'),
  },
];

export const THROWING_RANGE_VARIANTS: readonly HallVariant[] = [
  {
    id: 'target-lane',
    name: 'Target Lane',
    description:
      'A fenced grass lane where throwers in training practise from the chalked line at team-ringed straw targets. I javelins stuck in the targets, a stand, stones, a bench; II a shelter over the line, bales behind the targets; III a swinging target and an instructor’s stand; IV stone butts, a stone-footed shelter; V a crenellated backstop, slate roof and banners.',
    round: 1,
    levels: 5,
    build: targetLane,
  },
  {
    id: 'throwing-shed',
    name: 'Throwing Shed',
    description: 'A covered shed open to the front with the line under its roof; targets out on straw bales.',
    round: 1,
    build: throwingShed,
  },
  {
    id: 'platform-range',
    name: 'Platform Range',
    description:
      'A raised plank platform on posts (throwing from higher up reaches further), targets below on the grass.',
    round: 1,
    build: towerRange,
  },
  {
    id: 'ready-archery-range',
    name: 'Ready-made Archery Range',
    description:
      'A finished archery range model (KayKit, free CC0) in our palette and roofs (slate from IV), the banner, a straw target out front (II) and sacks of shot (IV). A try of building on finished models.',
    round: 2,
    levels: 5,
    build: readyArcheryRange,
  },
  {
    id: 'javelin-field',
    name: 'Javelin Field',
    description:
      'The Timber Yard recipe for throwing: a fenced range, throwers on a chalked line facing targets down the far side (one more each level), javelins in buckets. I a shelter; II the range house (ready-made); III a lad fetching javelins back; IV straw bale backstops, the banner; V slate, crates. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 3,
    levels: 5,
    build: javelinField,
  },
  {
    id: 'long-range',
    name: 'Long Range',
    description:
      'Your Target Lane on the bigger plot, with more each level: the throwing line along the front, straw men to throw at down the back (plainly targets: a straw figure on a post with a painted ring on the chest), two at I and one more each level, a near row from IV; bales behind (II), a swinging target (III), a target pulled across the lane on a rope (V); the shelter over the line (II), the range house on the right, an instructor on a railed stand (III, a real person, no more block man), a lad walking down to fetch the javelins; javelin racks and baskets of sling stones. Butts: planks, stone (IV), crenellated (V).',
    round: 3,
    levels: 5,
    build: longRange,
  },
  {
    id: 'range-and-shed',
    name: 'Range & Sling Shed',
    description:
      'Target Lane and Throwing Shed combined: the throwing shed down the left (open at I, boarded, stone-footed at IV, slate at V) with racks of javelins and sling stones, straw-man targets across the far side, one more each level, bales behind them (II), the instructor on his stand (III), a sliding target across the lane (IV), the banner (V).',
    round: 3,
    levels: 5,
    build: rangeAndShed,
  },
  {
    id: 'hunting-range',
    name: 'Hunting Range',
    description:
      'Throwing at game: painted plank deer and boar at the woodland edge (bushes, a stump), one more each level, and from III a deer running across the lane on a rope track; the line shelter (II on), the instructor on his stand, javelin racks and sling stones.',
    round: 3,
    levels: 5,
    build: huntingRange,
  },
  {
    id: 'javelin-grounds',
    name: 'Javelin Grounds',
    description:
      'Target Lane on a longer range, the targets a new kind each level and further out: straw bundles on stakes → painted straw bosses on tripods → a target swinging on a gallows and a hide deer → a boar running on a rail → pots on posts and a turning hoop; a pole with a stone bag → a thatched lean-to → an open shelter with a tally board → a range house with a gallery and its master on it → stone; bales (II), an earth bank (III), stone butts (IV), a crenellated backstop (V); the instructor walks the line (II), a lad fetches the javelins (III on), onlookers on a stand (IV on).',
    round: 4,
    levels: 5,
    build: javelinGrounds,
  },
];

// ---------------------------------------------------------------- round 4: the bigger plot
// (user on Drill Square: "love it, combine more of them… make it bigger so you could have more
// stuff inside, more training places and people and props, better sizes… now the place looks very
// small"). The plot is now 6.4 x 5.2 m: the barracks across the back, a yard of training places
// that fills as it grows, and people training in them.

const PLOT = { minX: -3.13, maxX: 3.13, minZ: -2.53, maxZ: 2.53 };
const SAND = 0xb8a07a;

/** Soldiers drilling in the yard (scenery: the real trainees stand on the drill spots). */
function trainee(
  k: Kit,
  team: number,
  job: 'strike' | 'thrust' | 'throw' | 'sling' | 'idle',
  x: number,
  z: number,
  yaw: number,
  seed: number,
): void {
  k.attach(yardPerson({ job, look: 'soldier', x, z, yaw, seed, team }));
}

/** A sanded ring with a log edge (a sparring ring), centre (x, z), radius r. */
function sparringRing(k: Kit, x: number, z: number, r: number): void {
  k.add(new CylinderGeometry(r, r, 0.02, 18), SAND, [x, 0.012, z]);
  for (let a = 0; a < 14; a++) {
    const t = (a / 14) * Math.PI * 2;
    if (Math.abs(t - Math.PI / 2) < 0.35) continue;
    k.cyl(0.06, 0.22, LOGS[a % 3] ?? TIMBER, x + Math.cos(t) * r, 0.11, z + Math.sin(t) * r);
  }
}

/** Logs laid across the ground to step over at a run, and a beam to balance on. */
function obstacleRun(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 4; i++)
    k.log('x', x - 0.45, x + 0.45, 0.1 + (i % 2) * 0.12, z - 0.6 + i * 0.4, 0.09, LOGS[i % 3] ?? TIMBER);
  k.box(0.12, 0.08, 1.6, TIMBER, x + 0.8, 0.35, z);
  for (const dz of [-0.7, 0, 0.7]) k.box(0.08, 0.35, 0.08, TIMBER_DARK, x + 0.8, 0.17, z + dz);
}

/** An armour stand: a post with a padded coat and a helm. */
function armourStand(k: Kit, x: number, z: number): void {
  k.cyl(0.04, 1.3, TIMBER_DARK, x, 0.65, z);
  k.box(0.4, 0.06, 0.06, TIMBER_DARK, x, 1.15, z);
  k.box(0.34, 0.45, 0.22, 0x8a8a8a, x, 0.95, z);
  k.add(new SphereGeometry(0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), IRON, [x, 1.3, z]);
}

/**
 * A quintain: a post with a turning arm, a shield on one end and a sandbag on the other,
 * that spins round when struck (it turns here by itself).
 */
function quintain(k: Kit, team: number, x: number, z: number): void {
  k.cyl(0.09, 1.5, LOGS[1] ?? TIMBER, x, 0.75, z);
  k.moving(x, 1.45, z, { kind: 'swing', axis: 'y', amp: 1.6, period: 3.2 }, (a) => {
    a.box(1.3, 0.07, 0.07, TIMBER_DARK, 0, 0, 0);
    a.box(0.05, 0.42, 0.34, team, 0.62, -0.12, 0);
    a.cyl(0.012, 0.3, 0xc9b48a, -0.62, -0.15, 0, undefined, 4);
    a.add(new SphereGeometry(0.11, 7, 5), 0xa08a62, [-0.62, -0.36, 0]);
  });
}

/** The barracks across the back at a level (the Drill Square's, wider), at x = cx. */
function backBarracks(k: Kit, team: number, level: number, cx: number): void {
  k.group(cx + 0.75, -0.8, 0, (g) => drillBarracks(g, team, level));
}

function drillGround(team: number): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.2, 0.03, 5.0, 0x7a6244, 0, 0.015, 0);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), PLOT, [-0.5, 0.5]));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    backBarracks(k, team, lv, -1.6);
    // A second block on the right from III, the barracks of a bigger garrison.
    if (lv >= 3) backBarracks(k, team, lv, 1.75);
    d.only(lv, k);
  }
  // The post line: two posts at I, one more each level, on trodden sand.
  for (let n = 2; n <= 6; n++) {
    const k = new Kit();
    for (let i = 0; i < n; i++) {
      const x = -2.6 + i * 0.75;
      k.add(new CylinderGeometry(0.4, 0.4, 0.02, 12), SAND, [x, 0.035, 0.5]);
      pell(k, x, 0.5);
    }
    d.only(n - 1, k);
  }
  // Racks and a water barrel from the start; shields (II); the sparring ring with two at it (III);
  // the obstacle run and armour (IV); a quintain and banners (V).
  const racks = new Kit();
  weaponRack(racks, 2.4, 0.4);
  barrel(racks, 2.85, -0.3);
  bench(racks, -2.6, 2.1, 1.0);
  d.from(1, racks);
  const two = new Kit();
  shieldRack(two, team, 2.45, 1.4);
  d.from(2, two);
  const three = new Kit();
  sparringRing(three, 1.2, 1.4, 0.85);
  trainee(three, team, 'strike', 0.95, 1.4, Math.PI / 2, 3);
  trainee(three, team, 'strike', 1.45, 1.4, -Math.PI / 2, 4);
  d.from(3, three);
  const four = new Kit();
  obstacleRun(four, -1.9, 1.75);
  armourStand(four, 2.85, 0.95);
  armourStand(four, 2.85, 2.0);
  d.from(4, four);
  const five = new Kit();
  quintain(five, team, -0.1, 1.9);
  banner(five, team, -0.55, 1.6, 2.45, 0.3, 0.7);
  banner(five, team, 0.55, 1.6, 2.45, 0.3, 0.7);
  d.from(5, five);
  // A sergeant walking the line from II.
  const sergeant = new Kit();
  sergeant.attach(
    yardPerson({
      job: 'walk',
      look: 'soldier',
      path: [
        [-2.7, 1.1],
        [1.6, 1.1],
        [1.6, -0.1],
        [-2.7, -0.1],
      ],
      seed: 7,
      team,
    }),
  );
  d.from(2, sergeant);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.0, 3.0, -2.45, -0.6, 2.3));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -2.6, z: 1.05, yaw: Math.PI, kind: 'clubman' },
      { x: -1.85, z: 1.05, yaw: Math.PI, kind: 'spearman' },
      { x: -1.1, z: 1.05, yaw: Math.PI, kind: 'clubman' },
      { x: -0.35, z: 1.05, yaw: Math.PI, kind: 'spearman' },
    ],
  };
}

/** Palisade Barracks: a court walled in stakes, barracks along the back and the left, corner towers (IV). */
function palisadeBarracks(team: number): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.2, 0.03, 5.0, 0x7a6244, 0, 0.015, 0);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++)
    d.only(
      lv,
      enclosure(
        new Kit(),
        lv <= 2 ? fenceFor(lv) : lv >= 5 ? 'stone' : lv === 4 ? 'stoneFoot' : 'palisade',
        PLOT,
        [-0.55, 0.55],
      ),
    );
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    backBarracks(k, team, lv, 0.6);
    // The side block along the left wall, turned to face the court (II on).
    if (lv >= 2) k.group(-1.3, -1.25, Math.PI / 2, (g) => drillBarracks(g, team, Math.max(2, lv - 1)));
    d.only(lv, k);
  }
  // Corner towers from IV: a log lookout each side of the gate.
  for (const lv of [4, 5]) {
    const k = new Kit();
    for (const x of [-1.25, 1.25]) {
      for (const [dx, dz] of [
        [-0.3, -0.3],
        [0.3, -0.3],
        [-0.3, 0.3],
        [0.3, 0.3],
      ] as const)
        if (lv >= 5) k.box(0.18, 2.0, 0.18, STONE, x + dx, 1.0, 2.05 + dz);
        else k.cyl(0.07, 2.0, LOGS[1] ?? TIMBER, x + dx, 1.0, 2.05 + dz);
      k.box(0.85, 0.08, 0.85, PLANK, x, 2.0, 2.05);
      k.cone(0.6, 0.5, lv >= 5 ? SLATE : SHINGLE, x, 2.5, 2.05, 4, [0, Math.PI / 4, 0]);
      k.attach(yardPerson({ job: 'idle', look: 'soldier', x, z: 2.05, yaw: 0, seed: x > 0 ? 11 : 12, team }));
    }
    d.only(lv, k);
  }
  // In the court: posts, a sparring ring, spearmen drilling, racks.
  const court = new Kit();
  pell(court, 0.6, 0.6);
  pell(court, 1.5, 0.6);
  weaponRack(court, 2.4, -0.2);
  d.from(1, court);
  const three = new Kit();
  sparringRing(three, 1.0, 1.55, 0.7);
  trainee(three, team, 'thrust', 0.75, 1.55, Math.PI / 2, 5);
  trainee(three, team, 'strike', 1.25, 1.55, -Math.PI / 2, 6);
  d.from(3, three);
  const two = new Kit();
  shieldRack(two, team, 2.45, 0.8);
  barrel(two, 2.85, 1.6);
  d.from(2, two);
  d.from(4, banner(new Kit(), team, 0, 2.0, 2.5, 0.45, 0.9));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.0, 3.0, -2.45, -0.6, 2.3));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: 0.6, z: 1.15, yaw: Math.PI, kind: 'clubman' },
      { x: 1.5, z: 1.15, yaw: Math.PI, kind: 'spearman' },
      { x: -0.4, z: 0.4, yaw: Math.PI / 2, kind: 'clubman' },
    ],
  };
}

/** Tilting Ground: a long sanded list with quintains (turning targets), a stand, the barracks behind. */
function tiltingGround(team: number): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.2, 0.03, 5.0, 0x7a6244, 0, 0.015, 0);
  ground.box(5.4, 0.035, 1.4, SAND, 0, 0.02, 0.8);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), PLOT, [2.0, 2.9]));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    backBarracks(k, team, lv, -1.4);
    d.only(lv, k);
  }
  // A tilt rail down the list (II), quintains: one at I, two at III, three at V.
  const rail = new Kit();
  for (let x = -2.5; x <= 2.5; x += 0.7) rail.box(0.07, 0.8, 0.07, TIMBER_DARK, x, 0.4, 0.8);
  rail.box(5.0, 0.07, 0.07, team, 0, 0.78, 0.8);
  d.from(2, rail);
  for (const [lv, x] of [
    [1, -1.2],
    [3, 0.3],
    [5, 1.8],
  ] as const) {
    const k = new Kit();
    quintain(k, team, x, 1.4);
    d.from(lv, k);
  }
  // A stand for onlookers on the right (IV), striking soldiers at the quintains.
  const four = new Kit();
  four.group(2.2, -0.9, 0, (g) => {
    for (const [x, z] of [
      [-0.7, -0.5],
      [0.7, -0.5],
      [-0.7, 0.5],
      [0.7, 0.5],
    ] as const)
      g.box(0.08, 1.3, 0.08, TIMBER_DARK, x, 0.65, z);
    for (let i = 0; i < 3; i++) g.box(1.5, 0.08, 0.3, PLANK, 0, 0.3 + i * 0.3, 0.35 - i * 0.3);
    g.box(1.7, 0.06, 1.2, team, 0, 1.55, 0, [0.15, 0, 0]);
  });
  d.from(4, four);
  const fighters = new Kit();
  trainee(fighters, team, 'strike', -1.2, 2.05, Math.PI, 8);
  d.from(1, fighters);
  const more = new Kit();
  trainee(more, team, 'thrust', 0.3, 2.05, Math.PI, 9);
  d.from(3, more);
  const racks = new Kit();
  weaponRack(racks, -2.6, 2.1);
  armourStand(racks, 2.85, 0.4);
  d.from(2, racks);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.0, 0.2, -2.45, -0.6, 2.3));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -1.2, z: 0.6, yaw: 0, kind: 'clubman' },
      { x: 0.3, z: 0.6, yaw: 0, kind: 'spearman' },
      { x: 1.8, z: 0.6, yaw: 0, kind: 'clubman' },
    ],
  };
}

// ---------------------------------------------------------------- round 3 ranges: the bigger plot
// (user on Target Lane: "combine both somehow, with evolutions more targets… what is the cube man
// there, remove or make it better understood that it's a target… more relevant props with
// evolutions"). 6.8 x 4.8 m: the line at the front, targets down the back, more each level.

const RANGE = { minX: -3.33, maxX: 3.33, minZ: -2.33, maxZ: 2.33 };

/** A straw man on a post, a painted ring on his chest: plainly a target. */
function strawMan(k: Kit, team: number, x: number, z: number): void {
  k.cyl(0.04, 1.5, TIMBER_DARK, x, 0.75, z);
  k.add(new CylinderGeometry(0.17, 0.2, 0.62, 9), STRAW, [x, 1.0, z]);
  k.add(new SphereGeometry(0.13, 8, 6), STRAW, [x, 1.45, z]);
  k.box(0.7, 0.07, 0.07, TIMBER, x, 1.18, z);
  for (const s of [-1, 1]) k.add(new SphereGeometry(0.07, 6, 5), STRAW_DARK, [x + s * 0.35, 1.18, z]);
  k.add(new CylinderGeometry(0.12, 0.12, 0.02, 12), team, [x, 1.05, z + 0.18], [Math.PI / 2, 0, 0]);
  k.add(new CylinderGeometry(0.05, 0.05, 0.025, 10), 0xf0eee0, [x, 1.05, z + 0.19], [Math.PI / 2, 0, 0]);
}

/** A deer cut from planks and painted, standing on stakes: the hunters' target. */
function deerTarget(k: Kit, team: number, x: number, z: number, boar = false): void {
  const c = boar ? 0x5a4030 : 0x9a6a3a;
  const h = boar ? 0.45 : 0.75;
  k.box(boar ? 0.75 : 0.85, boar ? 0.4 : 0.38, 0.05, c, x, h, z);
  k.box(0.22, boar ? 0.25 : 0.4, 0.05, c, x + (boar ? 0.45 : 0.48), h + (boar ? 0 : 0.28), z);
  for (const dx of [-0.3, 0.3]) k.box(0.06, h - 0.1, 0.05, c, x + dx, (h - 0.1) / 2, z);
  if (!boar) for (const s of [-1, 1]) k.box(0.03, 0.22, 0.03, 0xd9c8a8, x + 0.48 + s * 0.06, h + 0.58, z);
  k.add(new CylinderGeometry(0.1, 0.1, 0.02, 10), team, [x - 0.05, h, z + 0.035], [Math.PI / 2, 0, 0]);
}

/** A raised instructor's stand with a rail, and the instructor on it (a real person, not a block). */
function instructorStand(k: Kit, team: number, x: number, z: number): void {
  k.box(0.8, 0.08, 0.8, PLANK, x, 0.55, z);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.07, 1.25, 0.07, TIMBER_DARK, x + sx * 0.35, 0.62, z + sz * 0.35);
  for (const sz of [-1, 1]) k.box(0.8, 0.05, 0.05, TIMBER, x, 1.05, z + sz * 0.35);
  for (let y = 0.12; y < 0.55; y += 0.14) k.box(0.3, 0.03, 0.03, TIMBER, x, y, z + 0.47);
  k.attach(yardPerson({ job: 'idle', look: 'soldier', x, z, yaw: Math.PI, seed: 21, team }));
}

/** A target that slides across the lane on a rope between two posts (a running deer, a pulled shield). */
function slidingTarget(k: Kit, team: number, z: number, deer: boolean): void {
  for (const x of [-2.4, 2.4]) k.cyl(0.06, 1.4, TIMBER_DARK, x, 0.7, z);
  k.box(4.8, 0.015, 0.015, 0xc9b48a, 0, 1.3, z);
  k.moving(0, 0, z, { kind: 'slide', axis: 'x', amp: 1.8, period: 6 }, (t) => {
    if (deer) deerTarget(t, team, 0, 0);
    else {
      t.cyl(0.008, 0.3, 0xc9b48a, 0, 1.15, 0, undefined, 4);
      t.add(new CylinderGeometry(0.25, 0.25, 0.06, 12), STRAW, [0, 0.85, 0], [Math.PI / 2, 0, 0]);
      t.add(new CylinderGeometry(0.12, 0.12, 0.07, 10), team, [0, 0.85, 0.01], [Math.PI / 2, 0, 0]);
    }
  });
}

/** Javelins standing in a rack, and a basket of sling stones. */
function throwersKit(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 6; i++)
    k.box(0.02, 1.25, 0.02, 0x9a7a4a, x - 0.2 + i * 0.08, 0.62, z, [0.08, 0, (i - 2.5) * 0.04]);
  k.box(0.6, 0.06, 0.06, TIMBER_DARK, x, 0.5, z);
  k.add(new CylinderGeometry(0.2, 0.16, 0.3, 10), STRAW_DARK, [x + 0.55, 0.15, z]);
  for (let i = 0; i < 4; i++) k.stone(0.05, x + 0.5 + (i % 2) * 0.1, 0.32, z - 0.05 + (i % 3) * 0.05, STONE);
}

/** The throwing line's shelter along the front (roof from II, stone piers IV, slate V). */
function lineShelter(k: Kit, team: number, level: number, x0: number, x1: number): void {
  if (level < 2) return;
  const stone = level >= 4;
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) {
    if (stone) k.box(0.22, 0.5, 0.22, STONE, x, 0.25, 2.1);
    k.cyl(0.06, stone ? 1.6 : 2.1, TIMBER_DARK, x, stone ? 1.3 : 1.05, 2.1);
  }
  k.box(x1 - x0 + 0.1, 0.1, 0.1, TIMBER, (x0 + x1) / 2, 2.1, 2.1);
  k.box(x1 - x0 + 0.2, 0.06, 0.8, level >= 5 ? SLATE : SHINGLE, (x0 + x1) / 2, 2.15, 1.85, [0.3, 0, 0]);
  k.box(x1 - x0 + 0.2, 0.1, 0.05, team, (x0 + x1) / 2, 2.0, 2.16);
}

/** The butts behind the targets: planks, then stone (IV), crenellated (V). */
function butts(d: Dressing, team: number, x0: number, x1: number): void {
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const board = new Kit();
  board.box(w, 1.3, 0.06, PLANK, cx, 0.65, -2.2);
  for (let x = x0 + 0.2; x < x1; x += 0.3) board.box(0.02, 1.3, 0.07, TIMBER_DARK, x, 0.65, -2.2);
  d.when((l) => l <= 3, board);
  const stone = new Kit();
  stone.box(w, 1.2, 0.26, STONE, cx, 0.6, -2.18);
  stone.box(w + 0.04, 0.08, 0.3, STONE_LIGHT, cx, 1.22, -2.18);
  d.from(4, stone);
  const cren = new Kit();
  for (let x = x0 + 0.2; x < x1; x += 0.6) cren.box(0.3, 0.32, 0.26, STONE, x, 1.42, -2.18);
  banner(cren, team, cx, 1.25, -2.02, 0.4, 0.9);
  d.from(5, cren);
}

function longRange(team: number): HallModel {
  const d = new Dressing();
  const base = new Kit();
  base.box(6.6, 0.03, 4.6, 0x6f8a46, 0, 0.012, 0);
  base.box(5.6, 0.04, 0.12, 0xe8dcc0, -0.4, 0.03, 1.6);
  for (const z of [0.6, -0.4]) for (const x of [-3.1, 2.3]) base.box(0.12, 0.04, 0.12, 0xe8dcc0, x, 0.03, z);
  throwersKit(base, -2.6, 2.0);
  d.from(1, base);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), RANGE, [2.7, 3.3]));
  butts(d, team, -3.2, 2.0);
  // Targets: straw men at the back, two at I and one more each level (six at V), a near row from IV.
  const spots: [number, number][] = [
    [-2.3, -1.6],
    [-0.3, -1.6],
    [1.4, -1.6],
    [-1.3, -1.6],
    [-1.8, -0.5],
    [0.6, -0.5],
  ];
  spots.forEach(([x, z], i) => {
    const k = new Kit();
    strawMan(k, team, x, z);
    stuck(k, x, z);
    d.from(Math.max(1, i), k);
  });
  // Bales behind (II), a swinging target (III), a sliding target across the lane (V).
  const bales = new Kit();
  for (const x of [-2.3, -0.3, 1.4])
    for (const s of [-1, 1]) bales.box(0.5, 0.35, 0.35, STRAW, x + s * 0.27, 0.18, -1.95);
  d.from(2, bales);
  const swing = new Kit();
  for (const s of [-1, 1]) swing.box(0.07, 1.7, 0.07, TIMBER_DARK, 1.4 + s * 0.4, 0.85, -0.4);
  swing.box(0.9, 0.07, 0.07, TIMBER_DARK, 1.4, 1.7, -0.4);
  swing.moving(1.4, 1.68, -0.4, { kind: 'swing', axis: 'z', amp: 0.5, period: 2.4 }, (t) => {
    t.box(0.01, 0.55, 0.01, 0xc9b48a, 0, -0.28, 0);
    t.add(new CylinderGeometry(0.2, 0.2, 0.1, 12), STRAW, [0, -0.6, 0], [Math.PI / 2, 0, 0]);
    t.add(new CylinderGeometry(0.1, 0.1, 0.11, 10), team, [0, -0.6, 0.01], [Math.PI / 2, 0, 0]);
  });
  d.from(3, swing);
  const slide = new Kit();
  slidingTarget(slide, team, 0.25, false);
  d.from(5, slide);
  // The shelter over the line, the range house on the right (II on), the instructor (III on).
  for (let lv = 2; lv <= 5; lv++) {
    const k = new Kit();
    lineShelter(k, team, lv, -3.1, 1.9);
    d.only(lv, k);
  }
  d.when((l) => l >= 2 && l <= 4, readyBodyAt(ARCHERY, team, 2.75, -0.9, 1.3, 2.4, false, -Math.PI / 2));
  d.from(5, readyBodyAt(ARCHERY, team, 2.75, -0.9, 1.3, 2.4, true, -Math.PI / 2));
  const stand = new Kit();
  instructorStand(stand, team, 2.5, 1.3);
  d.from(3, stand);
  // A lad walking down to fetch the javelins and back (II on).
  const fetch = new Kit();
  fetch.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-2.8, 1.0],
        [-2.8, -1.0],
        [1.8, -1.0],
        [1.8, 1.0],
      ],
      seed: 23,
      team,
    }),
  );
  d.from(2, fetch);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.2, 2.0, 1.8, 2.3, 2.2));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -2.3, z: 1.4, yaw: Math.PI, kind: 'slinger' },
      { x: -1.0, z: 1.4, yaw: Math.PI, kind: 'javelineer' },
      { x: 0.3, z: 1.4, yaw: Math.PI, kind: 'slinger' },
      { x: 1.4, z: 1.4, yaw: Math.PI, kind: 'javelineer' },
    ],
  };
}

/** Range & Sling Shed: the throwing shed down the left, the target lane across the right. */
function rangeAndShed(team: number): HallModel {
  const d = new Dressing();
  const base = new Kit();
  base.box(6.6, 0.03, 4.6, 0x6f8a46, 0, 0.012, 0);
  base.box(0.12, 0.04, 4.2, 0xe8dcc0, -1.2, 0.03, 0);
  d.from(1, base);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), RANGE, [-2.9, -1.8]));
  // The shed: an open lean-to (I), boarded (II–III), stone-footed (IV), slate (V); throwers face +x.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-2.4, 0, -Math.PI / 2, (g) => backShed(g, -2.0, 2.0, team));
    if (lv >= 4) k.box(0.3, 0.4, 4.2, STONE, -3.1, 0.2, 0);
    if (lv >= 2) for (const z of [-1.4, 1.4]) throwersKit(k, -2.5, z);
    d.only(lv, k);
  }
  // Targets across the far side (+x), facing the shed: one more each level.
  const spots: [number, number][] = [
    [2.6, -0.8],
    [2.6, 0.8],
    [1.6, 0],
    [2.6, -1.8],
    [2.6, 1.8],
    [1.6, 1.3],
  ];
  spots.forEach(([x, z], i) => {
    const k = new Kit();
    k.group(x, z, -Math.PI / 2, (g) => strawMan(g, team, 0, 0));
    d.from(Math.max(1, i), k);
  });
  const bales = new Kit();
  for (const z of [-1.3, 0, 1.3]) bales.box(0.35, 0.35, 0.9, STRAW, 3.05, 0.18, z);
  d.from(2, bales);
  const slide = new Kit();
  slide.group(0.6, 0, -Math.PI / 2, (g) => slidingTarget(g, team, 0, false));
  d.from(4, slide);
  const stand = new Kit();
  instructorStand(stand, team, -0.6, -1.7);
  d.from(3, stand);
  d.from(3, readyProp(BUCKET_ARROWS_DATA, team, -0.8, 1.9, 0.3, 1.1));
  d.from(5, banner(new Kit(), team, 0.5, 1.6, -2.25, 0.4, 0.9));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.2, -1.6, -2.2, 2.2, 2.2));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -1.6, z: -0.8, yaw: Math.PI / 2, kind: 'slinger' },
      { x: -1.6, z: 0.4, yaw: Math.PI / 2, kind: 'javelineer' },
      { x: -1.6, z: 1.4, yaw: Math.PI / 2, kind: 'slinger' },
    ],
  };
}

/** Hunting Range: painted deer and boar to throw at, one running across on a track (III on). */
function huntingRange(team: number): HallModel {
  const d = new Dressing();
  const base = new Kit();
  base.box(6.6, 0.03, 4.6, 0x6f8a46, 0, 0.012, 0);
  base.box(5.6, 0.04, 0.12, 0xe8dcc0, 0, 0.03, 1.6);
  // A few bushes and a stump: a woodland edge to hunt at.
  for (const [x, z, r] of [
    [-2.9, -1.9, 0.35],
    [2.9, -1.6, 0.3],
    [-0.2, -2.0, 0.28],
  ] as const)
    base.add(new SphereGeometry(r, 7, 5), 0x4f7a3a, [x, r * 0.7, z]);
  base.cyl(0.18, 0.3, LOGS[0] ?? TIMBER, 1.0, 0.15, -1.95);
  throwersKit(base, 2.4, 2.0);
  d.from(1, base);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), RANGE, [-3.3, -2.6]));
  const spots: [number, number, boolean][] = [
    [-1.6, -1.5, false],
    [0.6, -1.5, true],
    [2.0, -0.9, false],
    [-2.4, -0.7, true],
    [1.6, -1.8, false],
  ];
  spots.forEach(([x, z, boar], i) => {
    const k = new Kit();
    deerTarget(k, team, x, z, boar);
    d.from(i + 1, k);
  });
  const run = new Kit();
  slidingTarget(run, team, 0.2, true);
  d.from(3, run);
  for (let lv = 2; lv <= 5; lv++) {
    const k = new Kit();
    lineShelter(k, team, lv, -2.0, 2.4);
    d.only(lv, k);
  }
  const stand = new Kit();
  instructorStand(stand, team, -2.6, 1.4);
  d.from(2, stand);
  d.from(4, banner(new Kit(), team, 0, 1.4, -2.3, 0.4, 0.8));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 2.5, 1.8, 2.3, 2.2));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    drill: [
      { x: -1.2, z: 1.4, yaw: Math.PI, kind: 'javelineer' },
      { x: 0.2, z: 1.4, yaw: Math.PI, kind: 'slinger' },
      { x: 1.6, z: 1.4, yaw: Math.PI, kind: 'javelineer' },
    ],
  };
}

/** A ready-made building at (x, z) fitted to w x d (KayKit, our roofs). */
function readyBodyAt(
  data: PrebuiltData,
  team: number,
  x: number,
  z: number,
  w: number,
  dd: number,
  slate: boolean,
  yaw = 0,
): Object3D {
  const o = readyBody(data, team, w, dd, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS, yaw });
  o.position.set(x, 0, z);
  return o;
}
