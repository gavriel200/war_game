/**
 * Training Yard and Throwing Range options: the Wood Age's militia halls.
 * Both keep their walls and props inside the sim footprint (4.2 x 3.6 m,
 * `BUILDING_DEFS.trainingYard` / `throwingRange`), face +z and show the team
 * color. The yard has practice posts and weapon racks; the range has straw
 * targets and a throwing line.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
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
import { readyArcheryRange, readyBarracks } from './readyMade';
import { drillYard, javelinField } from './workYards';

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
];
