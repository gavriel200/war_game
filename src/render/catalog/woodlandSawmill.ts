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
  enlarged,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import { tradeSign } from './signs';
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

/**
 * A chopping block: a stump with a round on it, split billets heaped beside it, and a woodcutter
 * splitting (user: "the woodcutter hall also needs to chop wood"). The block at (x, z), the
 * woodcutter in front of it (+z), facing it.
 */
function choppingBlock(
  k: Kit,
  team: number,
  x: number,
  z: number,
  seed: number,
  from: 'front' | 'left' = 'front',
): void {
  k.cyl(0.22, 0.42, LOGS[2], x, 0.21, z, undefined, 9);
  k.cyl(0.21, 0.02, CHIPS, x, 0.43, z, undefined, 9);
  k.cyl(0.11, 0.32, LOGS[1], x, 0.6, z, undefined, 7);
  for (let i = 0; i < 6; i++)
    k.box(
      0.08,
      0.08,
      0.42,
      LOGS[i % 3] ?? TIMBER,
      x + 0.5 + (i % 3) * 0.1,
      0.05 + Math.floor(i / 3) * 0.08,
      z - 0.1,
      [0, 0.3 + i * 0.2, 0],
    );
  k.cyl(0.35, 0.015, CHIPS, x + 0.15, 0.01, z + 0.25, undefined, 8);
  if (from === 'front') hand(k, team, 'chop', x, z + 0.72, Math.PI, seed);
  else hand(k, team, 'chop', x - 0.72, z, Math.PI / 2, seed);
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
  hand(k, team, 'saw', px + 0.5, pz, -Math.PI / 2, 302, 'labourer', 0.6);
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
  choppingBlock(k, team, 0.4, 1.3, 321);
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
  choppingBlock(k, team, 1.0, 1.7, 322, 'left');
}

// ------------------------------------------------------------------ V: the timber hall

function timberHall(k: Kit, team: number): void {
  // The great timber hall: walls of huge logs on a stone footing, a steep shingle roof with crossed
  // horns at the gables, and an open bay in front where the frame saw works.
  const cx = -0.9;
  const cz = -1.45;
  const w = 3.4;
  const d = 1.5;
  k.box(w + 0.3, 0.4, d + 0.3, STONE, cx, 0.2, cz);
  k.box(w + 0.34, 0.06, d + 0.34, STONE_DARK, cx, 0.42, cz);
  const bayL = cx - 0.2;
  const bayR = cx + 1.2;
  for (let i = 0; i < 8; i++) {
    const y = 0.56 + i * 0.2;
    const c = LOGS[i % 3] ?? TIMBER;
    k.log('x', cx - w / 2 - 0.12, cx + w / 2 + 0.12, y, cz - d / 2, 0.12, c);
    k.log('z', cz - d / 2 - 0.12, cz + d / 2 + 0.12, y + 0.1, cx - w / 2, 0.12, c);
    k.log('z', cz - d / 2 - 0.12, cz + d / 2 + 0.12, y + 0.1, cx + w / 2, 0.12, c);
    // The front wall leaves the saw bay open.
    k.log('x', cx - w / 2 - 0.12, bayL, y, cz + d / 2, 0.12, c);
    k.log('x', bayR, cx + w / 2 + 0.12, y, cz + d / 2, 0.12, c);
  }
  k.box(bayR - bayL + 0.3, 0.22, 0.24, TIMBER_DARK, (bayL + bayR) / 2, 2.2, cz + d / 2);
  k.gable(d + 0.7, w + 0.5, 2.25, 1.5, SHINGLE, cx, cz, 'x');
  for (const s2 of [-1, 1])
    for (const t of [-1, 1])
      k.box(0.1, 0.9, 0.1, TIMBER_DARK, cx + s2 * (w / 2 + 0.25), 3.75, cz + t * 0.2, [t * 0.6, 0, 0]);
  k.box(0.3, 0.9, 0.3, STONE, cx - 1.1, 3.1, cz - 0.3);
  k.smoke(cx - 1.1, 3.6, cz - 0.3, 0xc8c4bc, 0.8);
  k.box(0.6, 1.0, 0.05, 0x2a1d12, cx - 1.0, 1.0, cz + d / 2 + 0.13);
  banner(k, team, cx + 1.55, 2.0, cz + d / 2 + 0.14, 0.3, 0.75);
  // The frame saw in the bay: a tall frame, its blade sliding through a log on the carriage.
  const sx = (bayL + bayR) / 2;
  const sz = cz + d / 2 - 0.1;
  for (const s2 of [-1, 1]) k.box(0.12, 1.8, 0.12, TIMBER_DARK, sx + s2 * 0.4, 0.9, sz);
  k.box(0.95, 0.12, 0.14, TIMBER_DARK, sx, 1.8, sz);
  k.log('z', sz - 0.6, sz + 0.9, 0.62, sx, 0.17, LOGS[0]);
  k.moving(sx, 1.0, sz + 0.2, { kind: 'slide', axis: 'y', amp: 0.25, period: 0.8 }, (g) => {
    g.box(0.7, 0.07, 0.07, TIMBER, 0, 0.5, 0);
    for (const s2 of [-0.25, 0.25]) g.box(0.025, 1.0, 0.12, BLADE, s2, 0, 0);
  });
  hand(k, team, 'saw', sx + 0.15, sz + 0.95, Math.PI, 311);
  // The log gantry: two A-frames and a beam over the log deck, a log swinging on its chains.
  const gx = 1.9;
  const gz = -1.35;
  for (const ex of [-0.75, 0.75])
    for (const s2 of [-1, 1])
      k.cyl(0.06, 2.5, TIMBER_DARK, gx + ex, 1.2, gz + s2 * 0.35, [s2 * 0.28, 0, 0], 6);
  k.box(1.8, 0.14, 0.14, TIMBER, gx, 2.42, gz);
  k.moving(gx, 2.35, gz, { kind: 'swing', axis: 'x', amp: 0.08, period: 3.6 }, (g) => {
    for (const ex of [-0.4, 0.4]) g.cyl(0.012, 1.0, IRON, ex, -0.5, 0, undefined, 4);
    g.log('x', -0.8, 0.8, -1.05, 0, 0.16, LOGS[1]);
  });
  logsAlongX(k, gx, gz + 0.2, 1.5, [4, 3], 0.13);
  hand(k, team, 'pickup', gx + 0.55, gz + 0.95, -Math.PI / 2, 310);
  // A cart loaded with boards at the gate, the clerk tallying them.
  k.group(1.35, 0.75, -0.3, (g) => {
    g.box(0.9, 0.08, 1.5, PLANK, 0, 0.55, 0);
    for (const s2 of [-1, 1])
      g.add(new TorusGeometry(0.33, 0.04, 5, 14), TIMBER_DARK, [s2 * 0.5, 0.34, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 5; i++) g.box(0.8, 0.05, 1.45, i % 2 ? PLANK : TIMBER_FRESH, 0, 0.62 + i * 0.06, 0);
    for (const s2 of [-1, 1]) g.box(0.04, 0.04, 0.9, TIMBER, s2 * 0.2, 0.45, 1.15);
  });
  hand(k, team, 'idle', 0.35, 1.25, 0.9, 308, 'scholar');
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'labourer',
      path: [
        [-0.6, 0.55],
        [1.2, -0.45],
        [1.3, -0.35],
        [-0.5, 0.65],
      ],
      seed: 309,
      team,
    }),
  );
  choppingBlock(k, team, 1.9, 1.55, 323, 'left');
}

/** The Woodland Sawmill (see the module comment). */
export function woodlandSawmill(team: number): WoodcuttersModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.9, 0.03, 5.7, 0x8a7458, 0, 0.012, 0);
  // The sign of the trade: an axe board hanging out over the corner.
  tradeSign(ground, 'axe', { x: 3.45, z: 2.85, height: 3.6, team });
  d.from(1, ground);
  const builders = [fellingCamp, sawyersCabin, sawShed, ginMill, timberHall];
  // The log yard at the front grows every level (user: "make sure the wood is visible").
  const logYard = [
    [3, 2],
    [4, 3, 2],
    [4, 3, 2],
    [5, 4, 3],
    [5, 4, 3, 2],
  ] as const;
  builders.forEach((make, i) => {
    const k = new Kit();
    make(k, team);
    logsAlongX(k, -1.75, 1.45, 1.7, logYard[i] ?? [3, 2]);
    d.only(i + 1, enlarged(k, S));
    const fence = new Kit();
    enclosure(fence, fenceFor(i + 1), { minX: -3.42, maxX: 3.42, minZ: -2.82, maxZ: 2.82 }, [-0.5, 0.75]);
    d.only(i + 1, fence);
    if (i > 0) d.building(i + 1, scaffold(new Kit(), -3.25, 1.1, -2.75, -0.5, 2.8));
  });
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Everything drawn for the old 5.6 × 4.6 m plot, made bigger for the new 7 × 5.8 m one. */
const S = 1.25;
