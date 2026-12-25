/**
 * The Hiring Hall (user, seventh lab batch, on Guild House: "love the benches and the post for
 * jobs, but again you are reusing props in between, should change or add stuff, and again it
 * doesn't have to be super alike, it can evolve more drastically").
 *
 * The workers' guild, where work is posted and the gangs are made up. Every level a different
 * house (a hut with an awning → a framed hall with a porch → a jettied guild house with a wing →
 * a hall raised on an arcade → a stone guildhall with a bell tower), a notice post that grows
 * into the heart of the place (a post with one notice → a roofed board → a big board with a crier
 * → a clerk's desk with a queue → a stone pillar with a bell and a crier on a dais), and seats
 * that change every level too (a log → a trestle table → tables under an awning → tables under
 * the arcade → stone benches round a well-house), with more people at them.
 *
 * Coordinates are the building's (door side +z); low pieces stay inside `BUILDING_DEFS.guildHall`
 * (5.6 × 4.6 m).
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import type { GuildHallModel } from './guildHalls';
import {
  banner,
  Dressing,
  GOLD,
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
} from './levelKit';
import { tradeSign } from './signs';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const THATCH = 0xc9a44e;
const PAPER = 0xf0e6cc;
const CANVAS = 0xe4d8b8;
const DOOR = 0x3a2616;
const ALE = 0x8a5a34;

function folk(
  k: Kit,
  team: number,
  job: YardJob,
  look: YardLook,
  x: number,
  z: number,
  yaw: number,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

function notices(k: Kit, x: number, y: number, z: number, n: number, w: number, h: number): void {
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + 0.12 + ((i * 0.37) % 1) * (w - 0.24);
    const cy = y - h / 2 + 0.12 + ((i * 0.61) % 1) * (h - 0.24);
    k.box(0.14 + (i % 2) * 0.04, 0.18, 0.012, i % 3 === 0 ? 0xe8d8b0 : PAPER, cx, cy, z, [
      0,
      0,
      ((i % 3) - 1) * 0.08,
    ]);
  }
}

// ------------------------------------------------------------------ the house, a new one each level

function house(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // A small timber hut with a canvas awning on poles over the door.
    k.box(2.2, 1.4, 1.5, PLANK, -0.9, 0.7, -1.4);
    for (let x = -1.95; x < 0.2; x += 0.22) k.box(0.025, 1.4, 1.52, TIMBER_DARK, x, 0.7, -1.4);
    k.gable(1.8, 2.5, 1.4, 0.8, THATCH, -0.9, -1.4, 'x');
    k.box(0.55, 1.0, 0.05, DOOR, -0.9, 0.5, -0.63);
    k.box(1.9, 0.03, 1.0, CANVAS, -0.9, 1.3, -0.2, [0.2, 0, 0]);
    for (const x of [-1.8, 0.0]) k.cyl(0.035, 1.2, TIMBER_DARK, x, 0.6, 0.25, undefined, 5);
    k.smoke(-1.6, 2.3, -1.6, 0xc8c4bc, 0.6);
    k.box(0.15, 0.4, 0.15, STONE_DARK, -1.6, 2.1, -1.6);
    return;
  }
  if (level === 2) {
    // A framed hall of one long storey, a porch on posts, a sign over the door.
    const w = 3.4;
    const cx = -0.6;
    const cz = -1.45;
    k.box(w, 1.7, 1.5, PLASTER, cx, 0.85, cz);
    for (let i = 0; i <= 6; i++) k.box(0.09, 1.7, 1.54, TIMBER_DARK, cx - w / 2 + (w * i) / 6, 0.85, cz);
    k.box(w + 0.04, 0.09, 1.54, TIMBER_DARK, cx, 1.66, cz);
    k.gable(1.9, w + 0.3, 1.7, 0.9, SHINGLE, cx, cz, 'x');
    k.box(0.6, 1.15, 0.05, DOOR, cx, 0.58, cz + 0.76);
    k.window(cx - 1.1, 1.0, cz + 0.76, 'z+', 0.45);
    k.window(cx + 1.1, 1.0, cz + 0.76, 'z+', 0.45);
    for (const x of [cx - 0.7, cx + 0.7]) k.box(0.08, 1.4, 0.08, TIMBER_DARK, x, 0.7, cz + 1.4);
    k.box(1.7, 0.05, 0.8, SHINGLE, cx, 1.45, cz + 1.05, [0.25, 0, 0]);
    k.box(0.6, 0.26, 0.04, team, cx, 1.62, cz + 1.46);
    k.box(0.2, 0.6, 0.2, STONE_DARK, cx + 1.2, 2.3, cz - 0.2);
    k.smoke(cx + 1.2, 2.65, cz - 0.2, 0xc8c4bc, 0.7);
    return;
  }
  if (level === 3) {
    // The guild house: jettied upper floor, a lower wing to the left with its own door.
    const cx = 0.0;
    const cz = -1.35;
    k.box(2.4, 1.6, 1.6, PLASTER, cx, 0.8, cz);
    for (const x of [-1.2, -0.4, 0.4, 1.2]) k.box(0.09, 1.6, 0.04, TIMBER_DARK, cx + x, 0.8, cz + 0.81);
    k.box(2.8, 1.1, 1.9, PLASTER, cx, 2.15, cz + 0.15);
    for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) k.box(0.09, 1.1, 0.04, TIMBER_DARK, cx + x, 2.15, cz + 1.11);
    for (let i = 0; i < 6; i++) k.box(0.08, 0.15, 0.3, TIMBER_DARK, cx - 1.25 + i * 0.5, 1.55, cz + 0.95);
    k.gable(2.3, 3.1, 2.7, 1.1, SHINGLE, cx, cz + 0.15, 'x');
    k.box(0.7, 1.25, 0.05, DOOR, cx, 0.62, cz + 0.82);
    k.window(cx - 0.75, 2.15, cz + 1.11, 'z+', 0.45);
    k.window(cx + 0.75, 2.15, cz + 1.11, 'z+', 0.45);
    // The wing.
    k.box(1.3, 1.3, 1.4, PLANK, -2.0, 0.65, -1.45);
    k.gable(1.6, 1.5, 1.3, 0.6, SHINGLE, -2.0, -1.45, 'x');
    k.box(0.5, 0.95, 0.05, DOOR, -2.0, 0.48, -0.74);
    k.box(0.2, 0.7, 0.2, STONE_DARK, cx + 0.9, 3.5, cz - 0.3);
    k.smoke(cx + 0.9, 3.9, cz - 0.3, 0xc8c4bc, 0.8);
    banner(k, team, cx, 2.65, cz + 1.12, 0.36, 0.8);
    return;
  }
  if (level === 4) {
    // A hall raised on an arcade of posts on stone footings: the ground floor open for the tables.
    const cx = 0.0;
    const cz = -1.0;
    const w = 4.2;
    const d = 2.2;
    k.box(w, 0.08, d, STONE_LIGHT, cx, 0.04, cz);
    for (let i = 0; i <= 4; i++) {
      const x = cx - w / 2 + 0.1 + ((w - 0.2) * i) / 4;
      for (const z of [cz - d / 2 + 0.1, cz + d / 2 - 0.1]) {
        k.box(0.3, 0.35, 0.3, STONE, x, 0.18, z);
        k.box(0.16, 1.4, 0.16, TIMBER_DARK, x, 1.05, z);
        k.box(0.5, 0.1, 0.1, TIMBER_DARK, x, 1.7, z);
      }
    }
    k.box(w + 0.3, 1.4, d + 0.3, PLASTER, cx, 2.45, cz);
    for (let i = 0; i <= 6; i++)
      k.box(
        0.09,
        1.4,
        0.04,
        TIMBER_DARK,
        cx - (w + 0.3) / 2 + ((w + 0.3) * i) / 6,
        2.45,
        cz + (d + 0.3) / 2 + 0.01,
      );
    for (const x of [-1.4, 0, 1.4]) k.window(cx + x, 2.45, cz + (d + 0.3) / 2 + 0.01, 'z+', 0.55);
    k.gable(d + 0.6, w + 0.6, 3.15, 1.2, SHINGLE, cx, cz, 'x');
    // A closed stair house at the back left with the door.
    k.box(0.9, 1.8, 0.8, STONE, cx - w / 2 + 0.45, 0.9, cz - d / 2 + 0.2);
    k.box(0.45, 1.0, 0.05, DOOR, cx - w / 2 + 0.45, 0.5, cz - d / 2 + 0.61);
    banner(k, team, cx - 1.4, 3.05, cz + (d + 0.3) / 2 + 0.02, 0.3, 0.75);
    banner(k, team, cx + 1.4, 3.05, cz + (d + 0.3) / 2 + 0.02, 0.3, 0.75);
    return;
  }
  // V: a stone guildhall with a bell tower at the right, slate, a carved door and banners.
  const cx = -0.5;
  const cz = -1.3;
  const w = 3.6;
  const d = 1.8;
  const h = 2.6;
  k.box(w, h, d, STONE, cx, h / 2, cz);
  for (let y = 0.4; y < h; y += 0.4) k.box(w + 0.02, 0.03, d + 0.02, STONE_DARK, cx, y, cz);
  for (const s of [-1, 1]) k.box(0.26, h, 0.26, STONE_LIGHT, cx + s * (w / 2), h / 2, cz + d / 2);
  k.box(0.85, 1.45, 0.06, DOOR, cx, 0.73, cz + d / 2 + 0.02);
  for (const s of [-1, 1])
    k.box(0.4, 0.14, 0.14, STONE_LIGHT, cx + s * 0.22, 1.55, cz + d / 2 + 0.05, [0, 0, -s * 0.5]);
  for (const x of [-1.2, 1.2]) {
    k.window(cx + x, 1.1, cz + d / 2 + 0.01, 'z+', 0.6, STONE_DARK);
    k.window(cx + x, 2.1, cz + d / 2 + 0.01, 'z+', 0.5, STONE_DARK);
  }
  k.gable(d + 0.4, w + 0.3, h, 1.3, SLATE, cx, cz, 'x');
  // The bell tower.
  const tx = 1.85;
  const tz = -1.55;
  k.box(1.0, 4.4, 1.0, STONE, tx, 2.2, tz);
  for (let y = 0.5; y < 4.4; y += 0.5) k.box(1.02, 0.03, 1.02, STONE_DARK, tx, y, tz);
  k.box(1.1, 0.12, 1.1, STONE_LIGHT, tx, 3.5, tz);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.16, 0.9, 0.16, STONE_LIGHT, tx + sx * 0.42, 4.0, tz + sz * 0.42);
  k.add(new CylinderGeometry(0.08, 0.22, 0.32, 10), 0xb08a3a, [tx, 3.95, tz]);
  k.cone(0.8, 0.9, SLATE, tx, 4.9, tz);
  k.add(new SphereGeometry(0.07, 6, 4), GOLD, [tx, 5.38, tz]);
  // A clock face.
  k.add(new CylinderGeometry(0.25, 0.25, 0.04, 14), PAPER, [tx, 2.9, tz + 0.52], [Math.PI / 2, 0, 0]);
  k.box(0.02, 0.18, 0.02, IRON, tx, 2.96, tz + 0.55);
  k.box(0.13, 0.02, 0.02, IRON, tx + 0.05, 2.9, tz + 0.55);
  banner(k, team, cx - 0.6, 2.45, cz + d / 2 + 0.03, 0.32, 0.85);
  banner(k, team, cx + 0.6, 2.45, cz + d / 2 + 0.03, 0.32, 0.85);
  k.box(0.22, 0.8, 0.22, STONE_DARK, cx - 1.2, h + 0.9, cz - 0.3);
  k.smoke(cx - 1.2, h + 1.35, cz - 0.3, 0xc8c4bc, 0.8);
}

// ------------------------------------------------------------------ the notice post, a new one each level

function noticePost(k: Kit, team: number, level: number): void {
  const x = 1.75;
  const z = 0.55;
  if (level === 1) {
    k.cyl(0.07, 1.6, LOGS[0], x, 0.8, z, undefined, 6);
    k.box(0.2, 0.26, 0.012, PAPER, x, 1.25, z + 0.075, [0, 0, 0.1]);
    k.box(0.03, 0.03, 0.03, IRON, x, 1.36, z + 0.08);
    return;
  }
  if (level === 2) {
    // A board on two legs with a little roof, a few notices.
    for (const s of [-1, 1]) k.box(0.08, 1.8, 0.08, TIMBER_DARK, x + s * 0.5, 0.9, z);
    k.box(1.0, 0.7, 0.05, PLANK, x, 1.25, z);
    notices(k, x, 1.25, z + 0.035, 4, 1.0, 0.7);
    k.box(1.25, 0.05, 0.4, SHINGLE, x, 1.8, z, [0.3, 0, 0]);
    return;
  }
  if (level === 3) {
    // A big board full of notices, the crier beside it calling out the work.
    for (const s of [-1, 1]) k.box(0.1, 2.1, 0.1, TIMBER_DARK, x + s * 0.65, 1.05, z);
    k.box(1.3, 1.0, 0.06, PLANK, x, 1.3, z);
    k.box(1.4, 0.08, 0.08, team, x, 1.85, z);
    notices(k, x, 1.3, z + 0.04, 9, 1.3, 1.0);
    k.box(1.5, 0.06, 0.5, SHINGLE, x, 2.12, z, [0.25, 0, 0]);
    folk(k, team, 'idle', 'carter', x - 1.0, z + 0.3, 0.6, 71);
    k.add(new CylinderGeometry(0.03, 0.08, 0.28, 7), 0xb08a3a, [x - 0.85, 1.25, z + 0.35], [0, 0, 1.0]);
    return;
  }
  if (level === 4) {
    // A clerk's desk under a little roof beside the board, workers queuing to be taken on.
    for (const s of [-1, 1]) k.box(0.1, 2.0, 0.1, TIMBER_DARK, x + s * 0.6, 1.0, z - 0.3);
    k.box(1.2, 0.9, 0.06, PLANK, x, 1.3, z - 0.3);
    notices(k, x, 1.3, z - 0.26, 10, 1.2, 0.9);
    k.box(1.4, 0.06, 0.9, SHINGLE, x, 2.05, z, [0.15, 0, 0]);
    k.box(0.9, 0.08, 0.5, PLANK, x, 0.75, z + 0.3);
    for (const s of [-1, 1]) k.box(0.06, 0.72, 0.45, TIMBER_DARK, x + s * 0.4, 0.37, z + 0.3);
    k.box(0.3, 0.02, 0.22, PAPER, x - 0.1, 0.8, z + 0.3);
    k.cyl(0.04, 0.1, 0x2a2a2a, x + 0.25, 0.84, z + 0.3, undefined, 6);
    folk(k, team, 'idle', 'scholar', x, z - 0.05, 0, 72);
    for (let i = 0; i < 3; i++)
      folk(
        k,
        team,
        'idle',
        i === 1 ? 'woman' : 'labourer',
        x - 0.15 + i * 0.05,
        z + 0.85 + i * 0.42,
        Math.PI,
        73 + i,
      );
    return;
  }
  // V: a stone pillar of boards with a bell, a crier on a dais.
  k.box(0.6, 2.2, 0.6, STONE, x, 1.1, z);
  k.box(0.7, 0.15, 0.7, STONE_LIGHT, x, 2.25, z);
  for (const [dx, dz, ry] of [
    [0, 0.31, 0],
    [0.31, 0, Math.PI / 2],
    [-0.31, 0, -Math.PI / 2],
  ] as const) {
    k.box(0.5, 0.8, 0.03, PLANK, x + dx, 1.35, z + dz, [0, ry, 0]);
  }
  notices(k, x, 1.35, z + 0.33, 6, 0.5, 0.8);
  k.cone(0.45, 0.55, SLATE, x, 2.6, z);
  k.add(new TorusGeometry(0.12, 0.02, 4, 10), IRON, [x, 2.25, z + 0.36]);
  k.add(new CylinderGeometry(0.05, 0.12, 0.16, 8), 0xb08a3a, [x, 2.08, z + 0.42]);
  // The dais and the crier on it.
  k.box(0.8, 0.3, 0.7, STONE_LIGHT, x - 1.05, 0.15, z + 0.15);
  const crier = yardPerson({
    job: 'idle',
    look: 'scholar',
    x: x - 1.05,
    z: z + 0.15,
    yaw: 0.4,
    seed: 77,
    team,
  });
  crier.position.y = 0.3;
  k.attach(crier);
}

// ------------------------------------------------------------------ where the guild sits

function trestle(k: Kit, x: number, z: number, len: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.box(len, 0.06, 0.6, PLANK, 0, 0.72, 0);
    for (const s of [-1, 1]) {
      g.box(0.06, 0.72, 0.5, TIMBER_DARK, s * (len / 2 - 0.15), 0.36, 0, [0, 0, s * 0.2]);
      g.box(len, 0.05, 0.25, TIMBER, 0, 0.4, s * 0.5);
      for (const e of [-1, 1]) g.box(0.06, 0.4, 0.06, TIMBER_DARK, e * (len / 2 - 0.12), 0.2, s * 0.5);
    }
    g.add(new CylinderGeometry(0.05, 0.045, 0.12, 7), ALE, [-0.2, 0.81, 0.1]);
    g.add(new CylinderGeometry(0.05, 0.045, 0.12, 7), ALE, [0.3, 0.81, -0.12]);
  });
}

function seats(k: Kit, team: number, level: number): void {
  if (level === 1) {
    k.log('x', -2.0, -0.6, 0.16, 0.0, 0.16, LOGS[1]);
    folk(k, team, 'sit', 'labourer', -1.5, -0.15, 0, 81);
    // A handcart by the hut.
    k.box(0.6, 0.06, 0.9, PLANK, 0.5, 0.4, -0.2);
    k.add(new TorusGeometry(0.25, 0.03, 5, 12), TIMBER_DARK, [0.18, 0.27, -0.3], [0, Math.PI / 2, 0]);
    k.add(new TorusGeometry(0.25, 0.03, 5, 12), TIMBER_DARK, [0.82, 0.27, -0.3], [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) k.box(0.04, 0.04, 0.8, TIMBER, 0.5 + s * 0.2, 0.35, 0.55);
    return;
  }
  if (level === 2) {
    trestle(k, -1.0, 0.85, 1.6, 0);
    folk(k, team, 'sit', 'labourer', -1.4, 0.4, 0, 82);
    folk(k, team, 'sit', 'woman', -0.6, 1.3, Math.PI, 83);
    // Tool baskets and a sledge of tools by the door.
    for (let i = 0; i < 3; i++)
      k.add(new CylinderGeometry(0.16, 0.13, 0.3, 9), 0xa8844e, [0.65 + i * 0.36, 0.15, 0.05]);
    return;
  }
  if (level === 3) {
    // Two tables under a striped awning, a cart loaded with tools, a porter carrying.
    for (const x of [-2.3, 0.0]) k.cyl(0.04, 1.9, TIMBER_DARK, x, 0.95, 1.9, undefined, 5);
    k.box(2.6, 0.03, 1.4, CANVAS, -1.15, 1.75, 1.25, [-0.2, 0, 0]);
    for (let i = 0; i < 4; i++) k.box(0.3, 0.035, 1.4, team, -2.2 + i * 0.65, 1.76, 1.25, [-0.2, 0, 0]);
    trestle(k, -1.15, 1.0, 1.5, 0);
    folk(k, team, 'sit', 'labourer', -1.6, 0.55, 0, 84);
    folk(k, team, 'sit', 'smith', -0.7, 0.55, 0, 85);
    folk(k, team, 'sit', 'woman', -1.2, 1.45, Math.PI, 86);
    k.attach(
      yardPerson({
        job: 'carry',
        look: 'carter',
        path: [
          [-2.5, -0.35],
          [2.5, -0.35],
          [2.5, -0.25],
          [-2.5, -0.25],
        ],
        seed: 87,
        team,
      }),
    );
    return;
  }
  if (level === 4) {
    // Tables under the arcade, folk round them; a cart of tools at the side.
    trestle(k, -1.0, -1.0, 1.4, 0);
    trestle(k, 1.0, -1.0, 1.4, 0);
    folk(k, team, 'sit', 'labourer', -1.4, -1.45, 0, 88);
    folk(k, team, 'sit', 'woman', -0.6, -0.55, Math.PI, 89);
    folk(k, team, 'sit', 'carter', 0.7, -1.45, 0, 90);
    folk(k, team, 'sit', 'smith', 1.3, -0.55, Math.PI, 91);
    k.attach(
      yardPerson({
        job: 'walk',
        look: 'woman',
        path: [
          [-2.5, 1.9],
          [0.6, 1.9],
          [0.6, 2.0],
          [-2.5, 2.0],
        ],
        seed: 92,
        team,
      }),
    );
    return;
  }
  // V: a small walled court with a well-house and stone benches round it, folk at their ease.
  const wx = -1.4;
  const wz = 1.15;
  k.add(new CylinderGeometry(0.42, 0.45, 0.55, 12), STONE, [wx, 0.28, wz]);
  k.add(new CylinderGeometry(0.34, 0.34, 0.02, 12), 0x4a7ab8, [wx, 0.54, wz]);
  for (const s of [-1, 1]) k.box(0.1, 1.5, 0.1, TIMBER_DARK, wx + s * 0.4, 0.95, wz);
  k.box(1.1, 0.06, 0.7, SLATE, wx, 1.75, wz);
  k.cyl(0.05, 0.9, TIMBER, wx, 1.3, wz, [0, 0, Math.PI / 2], 6);
  for (const [x, z, ry] of [
    [wx - 1.0, wz, Math.PI / 2],
    [wx + 1.0, wz, Math.PI / 2],
    [wx, wz + 0.95, 0],
  ] as const) {
    k.group(x, z, ry, (g) => {
      g.box(1.0, 0.1, 0.32, STONE_LIGHT, 0, 0.4, 0);
      for (const s of [-1, 1]) g.box(0.18, 0.36, 0.28, STONE, s * 0.35, 0.18, 0);
    });
  }
  folk(k, team, 'sit', 'woman', wx - 1.0, wz + 0.1, Math.PI / 2, 93);
  folk(k, team, 'sit', 'scholar', wx, wz + 1.05, Math.PI, 94);
  folk(k, team, 'sit', 'labourer', wx + 1.0, wz - 0.1, -Math.PI / 2, 95);
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-2.5, 0.15],
        [2.4, 0.15],
        [2.4, 0.25],
        [-2.5, 0.25],
      ],
      seed: 96,
      team,
    }),
  );
}

/**
 * The Hiring Hall in five levels (see the module comment): I a timber hut with a canvas awning, a
 * post with one notice, a log to sit on, a handcart; II a framed hall with a porch and a sign, a
 * roofed notice board, a trestle table with two at it, tool baskets; III a jettied guild house
 * with a wing, a big board and a crier, two tables under a striped awning, a porter; IV a hall
 * raised on an arcade with tables under it, a clerk's desk and a queue to be taken on; V a stone
 * guildhall with a bell and clock tower, a stone notice pillar with a bell and a crier on a dais,
 * a well-house with stone benches.
 */
export function hiringHall(team: number): GuildHallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.7, 0.02, 5.5, 0x8a7a5a, 0, 0.01, 0);
  // The sign of the guild: a handshake board hanging out over the corner (user: "find a good
  // element there to make sure it's super visible what this building is").
  tradeSign(ground, 'handshake', { x: 3.35, z: 2.75, height: 3.8, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(k, fenceFor(level), { minX: -3.32, maxX: 3.32, minZ: -2.72, maxZ: 2.72 }, [0.25, 1.55]);
    if (level >= 3) k.box(1.2, 0.02, 2.5, level >= 5 ? STONE_LIGHT : 0xa39a88, 0.9, 0.025, 1.45);
    k.spread(FX, FZ, (g) => house(g, team, level));
    k.spread(FX, FZ, (g) => noticePost(g, team, level));
    k.spread(FX, FZ, (g) => seats(g, team, level));
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.2, 2.9, -2.7, -0.4, 3.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** The hall's spread (its plot grew from 5.6 × 4.6 m to 6.8 × 5.6 m). */
const FX = 3.4 / 2.8;
const FZ = 2.8 / 2.3;
