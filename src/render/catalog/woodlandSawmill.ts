/**
 * The Woodland Sawmill (user, seventh lab batch, on Forest Sawmill: "you are still reusing too
 * much in between evolutions").
 *
 * Forest Sawmill's idea (a new building every level, from a camp to a mill) made by hand, and
 * this time nothing carried from one level to the next: each level is a different way of turning
 * trees into timber, with its own building, its own work stations and its own people.
 *
 * I a felling camp: a lean-to of poles and boughs, a fire, a woodcutter chopping a log on the
 * ground, axes in a stump, a few logs;
 * II a sawyers' cabin: a log cabin, a sawpit with the long saw going up and down, a split
 * firewood stack, a skid of logs, a man splitting rounds;
 * III a saw shed: an open-sided timbered shed over a frame saw whose blade goes up and down, a
 * log deck with a man rolling logs up it, boards stacked to dry;
 * IV a gin mill: a plank mill on stone with the saw driven by a horse-gin, a man walking the gin
 * round, a jib crane swinging logs onto the carriage, a carter;
 * V a timber hall: a stone and timber hall under slate with a smoking drying kiln, a cart loaded
 * with planks, a sign, banners, a clerk tallying the boards.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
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
import type { WoodcuttersModel } from './woodcutters';
import { enclosure, fenceFor, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const BOUGH = 0x4a6a32;
const BOUGH_DARK = 0x3a5528;
const ROPE = 0xc9b48a;
const CHIPS = 0xd8b880;
const BLADE = 0xb8c0c6;

function hand(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'labourer',
  y = 0,
): void {
  const p = yardPerson({ job, look, x, z, yaw, seed, team });
  p.position.y = y;
  k.attach(p);
}

function logsAlongX(k: Kit, x: number, z: number, len: number, rows: readonly number[], r = 0.12): void {
  rows.forEach((n, layer) => {
    for (let i = 0; i < n; i++)
      k.log(
        'x',
        x - len / 2,
        x + len / 2,
        r + layer * r * 1.75,
        z + (i - (n - 1) / 2) * r * 2.05,
        r,
        LOGS[(i + layer) % 3] ?? TIMBER,
      );
  });
}

/** Boards stacked on sticks to dry, under a little pent roof (`roof`). */
function stickeredStack(k: Kit, x: number, z: number, n: number, roof: boolean): void {
  for (let i = 0; i < n; i++) {
    k.box(1.3, 0.04, 0.7, i % 2 ? TIMBER_FRESH : PLANK, x, 0.1 + i * 0.08, z);
    for (const dx of [-0.5, 0, 0.5]) k.box(0.04, 0.04, 0.72, TIMBER_DARK, x + dx, 0.14 + i * 0.08, z);
  }
  if (roof) {
    for (const dx of [-0.65, 0.65])
      for (const dz of [-0.35, 0.35]) k.box(0.06, 1.0, 0.06, TIMBER_DARK, x + dx, 0.5, z + dz);
    k.box(1.5, 0.05, 0.9, SHINGLE, x, 1.02, z, [0.15, 0, 0]);
  }
}

// ------------------------------------------------------------------ I: the felling camp

function fellingCamp(k: Kit, team: number): void {
  // A lean-to of poles thatched with boughs.
  for (const x of [-2.4, -1.0]) {
    k.cyl(0.05, 1.5, TIMBER_DARK, x, 0.75, -1.9, undefined, 5);
    k.cyl(0.05, 1.6, TIMBER_DARK, x, 0.7, -1.2, [-0.5, 0, 0], 5);
  }
  k.box(1.6, 0.08, 1.0, BOUGH, -1.7, 1.1, -1.5, [-0.65, 0, 0]);
  for (let i = 0; i < 5; i++)
    k.add(new SphereGeometry(0.2, 5, 4), i % 2 ? BOUGH : BOUGH_DARK, [
      -2.3 + i * 0.3,
      1.25 - (i % 2) * 0.1,
      -1.7 + (i % 2) * 0.2,
    ]);
  k.box(1.2, 0.06, 0.5, 0x8a6a48, -1.7, 0.06, -1.6);
  // The fire, a pot on a stick.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.stone(0.08, -0.4 + Math.cos(a) * 0.26, 0.05, -1.3 + Math.sin(a) * 0.26, STONE_DARK);
  }
  k.box(0.18, 0.06, 0.18, 0xff8a3a, -0.4, 0.06, -1.3);
  k.smoke(-0.4, 0.15, -1.3, 0xbfb8aa, 0.6);
  k.cyl(0.02, 0.9, TIMBER_DARK, -0.6, 0.45, -1.3, [0, 0, -0.6], 4);
  // A felled log being cut up, the woodcutter at it; axes in a stump.
  k.log('x', -0.4, 1.6, 0.17, 0.6, 0.17, LOGS[0]);
  hand(k, team, 'chopLow', 0.9, 1.15, Math.PI, 301);
  litter(k, 0.9, 0.85, 0.45, CHIPS, 10, 2);
  k.cyl(0.22, 0.4, LOGS[1], 1.9, 0.2, -0.6, undefined, 8);
  for (const s of [-1, 1]) k.box(0.03, 0.5, 0.03, TIMBER, 1.9 + s * 0.08, 0.55, -0.6, [0, 0, s * 0.3]);
  for (const s of [-1, 1]) k.box(0.12, 0.08, 0.03, IRON, 1.9 + s * 0.14, 0.42, -0.6);
  logsAlongX(k, 1.4, -1.6, 1.6, [3, 2]);
}

// ------------------------------------------------------------------ II: the sawyers' cabin

function sawyersCabin(k: Kit, team: number): void {
  // A log cabin with a turf roof.
  const cx = -1.4;
  const cz = -1.4;
  const w = 2.2;
  const d = 1.4;
  for (let i = 0; i < 6; i++) {
    const y = 0.11 + i * 0.2;
    k.log('x', cx - w / 2 - 0.1, cx + w / 2 + 0.1, y, cz + d / 2, 0.11, LOGS[i % 3] ?? TIMBER);
    k.log('x', cx - w / 2 - 0.1, cx + w / 2 + 0.1, y, cz - d / 2, 0.11, LOGS[(i + 1) % 3] ?? TIMBER);
    k.log('z', cz - d / 2 - 0.1, cz + d / 2 + 0.1, y + 0.1, cx - w / 2, 0.11, LOGS[(i + 2) % 3] ?? TIMBER);
    k.log('z', cz - d / 2 - 0.1, cz + d / 2 + 0.1, y + 0.1, cx + w / 2, 0.11, LOGS[i % 3] ?? TIMBER);
  }
  k.box(0.5, 0.9, 0.05, 0x2a1d12, cx + 0.4, 0.45, cz + d / 2 + 0.1);
  k.gable(d + 0.4, w + 0.4, 1.25, 0.7, 0x5a6a3a, cx, cz, 'x');
  k.box(0.25, 0.6, 0.25, STONE, cx - 0.7, 1.9, cz - 0.2);
  k.smoke(cx - 0.7, 2.25, cz - 0.2, 0xc8c4bc, 0.6);
  // The sawpit: a framed pit, a log across on trestles, the saw going, the top sawyer on the log.
  const px = 0.9;
  const pz = 0.6;
  k.box(1.8, 0.03, 0.75, 0x3d2c1c, px, 0.015, pz);
  for (const s of [-1, 1]) k.box(1.9, 0.12, 0.1, TIMBER_DARK, px, 0.06, pz + s * 0.4);
  for (const dx of [-0.75, 0.75]) k.box(0.12, 0.35, 0.85, TIMBER_DARK, px + dx, 0.17, pz);
  k.log('x', px - 1.0, px + 1.0, 0.47, pz, 0.14, LOGS[0]);
  for (let i = 0; i < 3; i++)
    k.box(0.6, 0.03, 0.24, TIMBER_FRESH, px - 0.6, 0.38 - i * 0.04, pz + 0.14 - i * 0.03);
  k.moving(px + 0.2, 0.6, pz, { kind: 'slide', axis: 'y', amp: 0.25, period: 1.0 }, (g) => {
    g.box(0.03, 1.2, 0.16, BLADE, 0, 0, 0);
    g.box(0.25, 0.05, 0.05, TIMBER, 0, 0.6, 0);
  });
  hand(k, team, 'hammer', px + 0.55, pz, -Math.PI / 2, 302, 'labourer', 0.6);
  // Split firewood stacked between posts, a man splitting rounds.
  for (const x of [1.4, 2.5]) k.box(0.07, 1.0, 0.07, TIMBER_DARK, x, 0.5, -1.7);
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 6; i++)
      k.box(0.17, 0.15, 0.5, i % 2 ? LOGS[2] : LOGS[0], 1.5 + i * 0.18, 0.08 + r * 0.17, -1.7, [
        0,
        0,
        (i % 3) * 0.2,
      ]);
  k.cyl(0.2, 0.35, LOGS[1], 2.0, 0.17, -0.7, undefined, 8);
  hand(k, team, 'chop', 2.0, -0.25, Math.PI, 303);
  litter(k, 2.0, -0.6, 0.4, CHIPS, 8, 4);
  // A skid of logs (logs on two runners), ready to be dragged.
  for (const s of [-1, 1]) k.box(0.08, 0.08, 1.5, TIMBER_DARK, -1.9 + s * 0.4, 0.05, 1.1);
  logsAlongX(k, -1.9, 1.1, 1.3, [3, 2], 0.11);
}

// ------------------------------------------------------------------ III: the saw shed

function sawShed(k: Kit, team: number): void {
  // An open-sided timbered shed over a frame saw.
  const cx = -0.9;
  const cz = -1.1;
  const w = 3.0;
  const d = 1.8;
  for (const x of [cx - w / 2, cx, cx + w / 2])
    for (const z of [cz - d / 2, cz + d / 2]) {
      k.box(0.14, 2.0, 0.14, TIMBER_DARK, x, 1.0, z);
      k.box(0.06, 0.5, 0.06, TIMBER_DARK, x + 0.2, 1.75, z, [0, 0, -0.75]);
    }
  for (const z of [cz - d / 2, cz + d / 2]) k.box(w + 0.1, 0.14, 0.14, TIMBER_DARK, cx, 2.0, z);
  k.box(w, 1.0, 0.06, PLANK, cx, 0.5, cz - d / 2);
  k.gable(d + 0.6, w + 0.4, 2.05, 0.9, SHINGLE, cx, cz, 'x');
  // The frame saw: a frame with the blade sliding up and down through a log on its carriage.
  for (const s of [-1, 1]) k.box(0.1, 1.8, 0.1, TIMBER, cx + s * 0.35, 0.9, cz);
  k.box(0.8, 0.1, 0.12, TIMBER_DARK, cx, 1.8, cz);
  k.box(0.4, 0.15, d + 0.4, TIMBER_DARK, cx, 0.35, cz + 0.2);
  k.log('z', cz - 0.9, cz + 1.3, 0.58, cx, 0.16, LOGS[0]);
  k.moving(cx, 1.0, cz, { kind: 'slide', axis: 'y', amp: 0.3, period: 0.7 }, (g) => {
    g.box(0.6, 0.06, 0.08, TIMBER, 0, 0.45, 0);
    g.box(0.6, 0.06, 0.08, TIMBER, 0, -0.45, 0);
    for (const dx of [-0.05, 0.05]) g.box(0.012, 0.9, 0.1, BLADE, dx, 0, 0);
  });
  hand(k, team, 'pickup', cx - 0.6, cz + 0.7, Math.PI / 2, 304);
  // The log deck: a ramp of skids with logs, a man rolling one up.
  for (const dz of [-0.4, 0.4]) k.box(0.1, 0.1, 1.6, TIMBER_DARK, 1.8, 0.3, 0.6 + dz, [0, Math.PI / 2, 0.25]);
  for (let i = 0; i < 3; i++)
    k.log('z', 0.1, 1.1, 0.2 + i * 0.13, 1.3 + i * 0.4, 0.14, LOGS[i % 3] ?? TIMBER);
  hand(k, team, 'pickup', 2.5, 0.6, -Math.PI / 2, 305);
  stickeredStack(k, 1.7, -1.6, 6, false);
}

// ------------------------------------------------------------------ IV: the gin mill

function ginMill(k: Kit, team: number): void {
  // A plank mill on a stone footing.
  const cx = -1.2;
  const cz = -1.3;
  const w = 2.8;
  const d = 1.6;
  k.box(w, 0.5, d, STONE, cx, 0.25, cz);
  k.box(w, 1.5, d, PLANK, cx, 1.25, cz);
  for (let x = cx - w / 2 + 0.15; x < cx + w / 2; x += 0.25)
    k.box(0.025, 1.5, d + 0.02, TIMBER_DARK, x, 1.25, cz);
  k.gable(d + 0.4, w + 0.3, 2.0, 0.85, SHINGLE, cx, cz, 'x');
  k.box(1.0, 1.0, 0.05, 0x2a1d12, cx + 0.5, 1.0, cz + d / 2 + 0.01);
  k.box(0.3, 0.8, 0.3, STONE_DARK, cx - 1.0, 3.0, cz - 0.3);
  // The horse-gin: a capstan with a long sweep, turned by a man walking round.
  const gx = 1.4;
  const gz = 0.5;
  k.add(new CylinderGeometry(0.95, 0.95, 0.02, 20), 0x8a7050, [gx, 0.02, gz]);
  k.cyl(0.12, 1.2, TIMBER_DARK, gx, 0.6, gz, undefined, 8);
  k.moving(gx, 0.95, gz, { kind: 'spin', axis: 'y', speed: 0.45 }, (g) => {
    g.box(1.8, 0.09, 0.09, TIMBER, 0.35, 0, 0);
    g.add(new TorusGeometry(0.22, 0.04, 5, 12), TIMBER_DARK, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
  });
  const ring: [number, number][] = Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * Math.PI * 2;
    return [gx + Math.cos(t) * 0.8, gz - Math.sin(t) * 0.8];
  });
  k.attach(yardPerson({ job: 'walk', look: 'labourer', path: ring, seed: 306, team }));
  // The drive shaft running to the mill, the jib crane swinging a log.
  k.box(2.0, 0.07, 0.07, TIMBER_DARK, 0.4, 0.4, -0.2, [0, 0.45, 0]);
  k.cyl(0.08, 2.4, TIMBER_DARK, 0.4, 1.2, -1.6, undefined, 7);
  k.moving(0.4, 2.35, -1.6, { kind: 'swing', axis: 'y', amp: 0.8, period: 7, base: 0.6 }, (g) => {
    g.box(0.08, 0.08, 1.4, TIMBER, 0, 0, 0.65);
    g.cyl(0.008, 1.2, ROPE, 0, -0.6, 1.3, undefined, 3);
    g.log('x', -0.45, 0.45, -1.25, 1.3, 0.1, LOGS[1]);
  });
  logsAlongX(k, 2.0, -1.6, 1.4, [3, 2]);
  stickeredStack(k, -1.5, 1.3, 7, true);
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-0.3, 1.9],
        [-0.3, 0.3],
        [0.2, 0.3],
        [0.2, 1.9],
      ],
      seed: 307,
      team,
    }),
  );
}

// ------------------------------------------------------------------ V: the timber hall

function timberHall(k: Kit, team: number): void {
  // A hall of stone below and timber above, under slate, with a hoist door.
  const cx = -0.8;
  const cz = -1.4;
  const w = 3.6;
  const d = 1.6;
  k.box(w, 1.3, d, STONE, cx, 0.65, cz);
  for (let y = 0.3; y < 1.3; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
  k.box(w + 0.1, 1.2, d + 0.1, PLASTER, cx, 1.9, cz);
  for (let i = 0; i <= 6; i++)
    k.box(0.09, 1.2, 0.04, TIMBER_DARK, cx - (w + 0.1) / 2 + ((w + 0.1) * i) / 6, 1.9, cz + d / 2 + 0.06);
  k.gable(d + 0.5, w + 0.4, 2.5, 1.0, SLATE, cx, cz, 'x');
  for (const x of [cx - 1.0, cx + 0.6]) {
    k.box(0.9, 1.1, 0.05, 0x2a1d12, x, 0.55, cz + d / 2 + 0.01);
    k.box(1.0, 0.1, 0.08, STONE_LIGHT, x, 1.15, cz + d / 2 + 0.03);
  }
  k.window(cx - 1.2, 1.9, cz + d / 2 + 0.07, 'z+', 0.45);
  k.window(cx + 0.2, 1.9, cz + d / 2 + 0.07, 'z+', 0.45);
  banner(k, team, cx + 1.4, 2.4, cz + d / 2 + 0.08, 0.32, 0.8);
  // The drying kiln: a stone oven house with its chimney smoking, boards racked in its door.
  const kx = 2.0;
  const kz = -1.5;
  k.box(1.2, 1.4, 1.1, STONE, kx, 0.7, kz);
  k.gable(1.3, 1.4, 1.4, 0.5, SLATE, kx, kz, 'x');
  k.box(0.35, 1.2, 0.35, STONE_DARK, kx + 0.35, 2.0, kz - 0.25);
  k.smoke(kx + 0.35, 2.65, kz - 0.25, 0xb8b2a8, 0.9);
  k.box(0.6, 0.8, 0.05, 0x241a12, kx, 0.4, kz + 0.56);
  for (let i = 0; i < 4; i++) k.box(0.5, 0.03, 0.2, TIMBER_FRESH, kx, 0.2 + i * 0.15, kz + 0.6);
  k.box(0.25, 0.1, 0.25, 0xff8a3a, kx - 0.3, 0.1, kz + 0.6);
  // A cart loaded with planks at the gate, the clerk tallying, a sign on a post.
  k.group(1.35, 0.45, -0.3, (g) => {
    g.box(0.9, 0.08, 1.5, PLANK, 0, 0.55, 0);
    for (const s of [-1, 1])
      g.add(new TorusGeometry(0.33, 0.04, 5, 14), TIMBER_DARK, [s * 0.5, 0.34, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 5; i++) g.box(0.8, 0.05, 1.45, i % 2 ? PLANK : TIMBER_FRESH, 0, 0.62 + i * 0.06, 0);
    for (const s of [-1, 1]) g.box(0.04, 0.04, 0.9, TIMBER, s * 0.2, 0.45, 1.15);
  });
  hand(k, team, 'idle', 0.3, 1.0, 0.9, 308, 'scholar');
  for (const s of [-1, 1]) k.box(0.05, 1.6, 0.05, TIMBER_DARK, -2.2 + s * 0.35, 0.8, 1.9);
  k.box(0.8, 0.4, 0.05, team, -2.2, 1.35, 1.9);
  k.box(0.6, 0.06, 0.02, BLADE, -2.2, 1.35, 1.94, [0, 0, 0.5]);
  k.box(0.6, 0.06, 0.02, TIMBER, -2.2, 1.35, 1.94, [0, 0, -0.5]);
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'labourer',
      path: [
        [-1.0, 0.6],
        [1.5, 0.3],
        [1.6, 0.4],
        [-0.9, 0.7],
      ],
      seed: 309,
      team,
    }),
  );
  hand(k, team, 'pickup', 2.0, -0.6, Math.PI, 310);
}

/** The Woodland Sawmill (see the module comment). */
export function woodlandSawmill(team: number): WoodcuttersModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(5.5, 0.03, 4.5, 0x8a7458, 0, 0.012, 0);
  d.from(1, ground);
  const builders = [fellingCamp, sawyersCabin, sawShed, ginMill, timberHall];
  builders.forEach((make, i) => {
    const k = new Kit();
    enclosure(k, fenceFor(i + 1), { minX: -2.72, maxX: 2.72, minZ: -2.22, maxZ: 2.22 }, [-0.4, 0.6]);
    make(k, team);
    d.only(i + 1, k);
    if (i > 0) d.building(i + 1, scaffold(new Kit(), -2.6, 0.9, -2.2, -0.4, 2.8));
  });
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
