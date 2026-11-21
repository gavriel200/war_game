/**
 * Training Yard and Throwing Range options: the Wood Age's militia halls.
 * Both keep their walls and props inside the sim footprint (4.2 x 3.6 m,
 * `BUILDING_DEFS.trainingYard` / `throwingRange`), face +z and show the team
 * color. The yard has practice posts and weapon racks; the range has straw
 * targets and a throwing line.
 */
import { CylinderGeometry, type Group, TorusGeometry } from 'three';
import { banner, Kit, LOGS, SHINGLE, STONE, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';

export interface HallModel {
  root: Group;
}

export interface HallVariant extends VariantMeta {
  build(teamColor: number): HallModel;
}

const STRAW = 0xd9b765;
const STRAW_DARK = 0xb8963e;
const HIDE = 0x8a6a48;
const PLANK = 0xb08a58;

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

/** A fenced drill square with practice posts, a weapon rack and an open shed. */
function drillSquare(team: number): HallModel {
  const k = new Kit();
  k.box(4.0, 0.03, 3.4, 0x7a6244, 0, 0.015, 0);
  railFence(k, [
    [-1.4, 1.65],
    [-2.0, 1.65],
    [-2.0, -1.7],
    [2.0, -1.7],
    [2.0, 1.65],
    [1.4, 1.65],
  ]);
  backShed(k, -1.8, 0.2, team);
  weaponRack(k, -0.8, -1.45);
  pell(k, 0.9, -0.4);
  pell(k, 1.2, 0.8);
  pell(k, -0.3, 0.7);
  banner(k, team, 1.0, 1.7, -1.62, 0.4, 0.9);
  return { root: k.mesh() as Group };
}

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

/** A long lane with a throwing line, three straw targets at the back and a stand of javelins. */
function targetLane(team: number): HallModel {
  const k = new Kit();
  k.box(4.0, 0.03, 3.4, 0x6f8a46, 0, 0.012, 0);
  k.box(3.6, 0.04, 0.12, 0xe8dcc0, 0, 0.03, 1.15);
  for (const x of [-1.3, 0, 1.3]) target(k, x, -1.2, team);
  railFence(
    k,
    [
      [-2.0, 1.6],
      [-2.0, -1.7],
    ],
    0.7,
  );
  railFence(
    k,
    [
      [2.0, 1.6],
      [2.0, -1.7],
    ],
    0.7,
  );
  // A javelin stand and a basket of sling stones by the line.
  for (let i = 0; i < 5; i++)
    k.box(0.02, 1.2, 0.02, 0x9a7a4a, -1.5 + i * 0.07, 0.6, 1.4, [0.1, 0, (i - 2) * 0.05]);
  k.add(new CylinderGeometry(0.2, 0.16, 0.3, 10), STRAW_DARK, [1.5, 0.15, 1.35]);
  for (let i = 0; i < 4; i++) k.stone(0.05, 1.45 + (i % 2) * 0.1, 0.32, 1.3 + (i % 3) * 0.06, STONE);
  banner(k, team, 0, 1.6, -1.65, 0.5, 0.8);
  k.box(1.2, 1.6, 0.05, PLANK, 0, 0.8, -1.7);
  // A tall pennant pole at the back corner: it shows from afar where the range is.
  k.cyl(0.04, 2.8, TIMBER_DARK, 1.75, 1.4, -1.55);
  k.box(0.6, 0.3, 0.02, team, 1.45, 2.6, -1.55);
  return { root: k.mesh() as Group };
}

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

export const TRAINING_YARD_VARIANTS: readonly HallVariant[] = [
  {
    id: 'drill-square',
    name: 'Drill Square',
    description:
      'A rail-fenced drill square: straw-bound practice posts, a rack of clubs and spears, an open shed with a team valance.',
    round: 1,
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
];

export const THROWING_RANGE_VARIANTS: readonly HallVariant[] = [
  {
    id: 'target-lane',
    name: 'Target Lane',
    description:
      'A fenced grass lane: a chalked throwing line, three team-ringed straw targets, a javelin stand and a basket of stones.',
    round: 1,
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
];
