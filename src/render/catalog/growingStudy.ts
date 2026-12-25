/**
 * The Growing Study (user, seventh lab batch, on Alchemist's House: "it does look like almost all
 * of them have the same props inside, so maybe do try to have less at the start and add more with
 * time, to make it feel like real study and evolving").
 *
 * The Alchemist's House as a place of learning that starts with almost nothing and fills up:
 * I a log hut, one scholar reading on a bench by the door, a pot of herbs — that's all;
 * II a plank loft, a writing desk under an awning with a scribe, a shelf of a few books, one
 * herb bed being tended; III a timber-framed upper floor, the first flasks on a table, a small
 * cauldron with green smoke, a star chart, a second herb bed, a scholar walking with a book;
 * IV a stone ground floor, a copper still, a telescope on a stand, a reading porch lined with
 * shelves, two herb beds; V all stone with a domed observing turret, a turning armillary, a
 * library wing, the athanor, an orrery on the roof, banners, an apprentice carrying books.
 *
 * Coordinates are the building's (door side +z), inside `BUILDING_DEFS.scriptorium` (5.2 × 4.4 m).
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  enlarged,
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
import type { ScriptoriumModel } from './scriptoria';
import {
  athanor,
  door,
  flaskTable,
  GLASS,
  herbBeds,
  starChart,
  still,
  telescope,
} from './scriptoriumScience';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const CANVAS = 0xe4d8b8;
const BOOKS = [0x8a2a2a, 0x2a4a7a, 0x4a6a2a, 0x6a4a2a, 0x7a5a8a] as const;
const BRASS = 0xc9a24a;
const W = 2.8;
const D = 1.9;
const CX = -0.6;
const CZ = -1.0;
const FRONT = CZ + D / 2;

function person(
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

/** A row of `n` books standing on a shelf at (x, y, z) along x. */
function bookRow(k: Kit, x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const h = 0.16 + ((i * 7) % 4) * 0.02;
    k.box(0.05, h, 0.14, BOOKS[i % BOOKS.length] ?? 0x6a4a2a, x - (n * 0.06) / 2 + i * 0.06, y + h / 2, z, [
      0,
      0,
      i % 5 === 4 ? 0.25 : 0,
    ]);
  }
}

/** The house: log hut (I), a plank loft (II), a timber-framed floor (III), on stone (IV), all stone (V). */
function house(k: Kit, team: number, level: number): void {
  const stone = level >= 5 ? 1.5 : level >= 4 ? 1.5 : 0;
  if (stone > 0) {
    k.box(W, stone, D, STONE, CX, stone / 2, CZ);
    for (let y = 0.35; y < stone; y += 0.35) k.box(W + 0.02, 0.03, D + 0.02, STONE_DARK, CX, y, CZ);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        k.box(0.22, stone, 0.22, STONE_LIGHT, CX + (sx * W) / 2, stone / 2, CZ + (sz * D) / 2);
  } else {
    for (let row = 0; row < 7; row++) {
      const y = 0.11 + row * 0.2;
      const c = LOGS[row % 3] ?? TIMBER;
      for (const s of [-1, 1]) k.log('z', CZ - D / 2 - 0.12, CZ + D / 2 + 0.12, y, CX + s * (W / 2), 0.11, c);
      k.log('x', CX - W / 2 - 0.12, CX + W / 2 + 0.12, y + 0.1, CZ - D / 2, 0.11, c);
      if (y > 1.2) k.log('x', CX - W / 2 - 0.12, CX + W / 2 + 0.12, y + 0.1, FRONT, 0.11, c);
      else {
        k.log('x', CX - W / 2 - 0.12, CX - 0.35, y + 0.1, FRONT, 0.11, c);
        k.log('x', CX + 0.35, CX + W / 2 + 0.12, y + 0.1, FRONT, 0.11, c);
      }
    }
  }
  door(k, team, CX, FRONT + (stone ? 0.02 : 0.1));
  k.window(CX + 0.85, 0.85, FRONT + (stone ? 0.02 : 0.12), 'z+', 0.45, stone ? STONE_DARK : TIMBER_DARK);
  if (level === 1) {
    k.gable(D + 0.5, W + 0.4, 1.45, 0.95, SHINGLE, CX, CZ, 'x');
    k.box(0.4, 2.6, 0.4, STONE, CX - W / 2 + 0.3, 1.3, CZ - 0.3);
    k.smoke(CX - W / 2 + 0.3, 2.7, CZ - 0.3, 0xc8c4bc, 0.6);
    return;
  }
  // The upper floor: planks (II), timber framing (III), plaster and timber over stone (IV), stone (V).
  const up = 1.0;
  const y0 = 1.5;
  if (level === 2) {
    k.box(W, up, D, PLANK, CX, y0 + up / 2, CZ);
    for (let x = CX - W / 2 + 0.2; x < CX + W / 2; x += 0.24)
      k.box(0.025, up, D + 0.02, TIMBER_DARK, x, y0 + up / 2, CZ);
  } else if (level <= 4) {
    k.box(W + 0.2, up, D + 0.2, PLASTER, CX, y0 + up / 2, CZ + 0.05);
    for (let i = 0; i <= 4; i++)
      k.box(0.09, up, 0.04, TIMBER_DARK, CX - (W + 0.2) / 2 + ((W + 0.2) * i) / 4, y0 + up / 2, FRONT + 0.16);
    for (let i = 0; i < 4; i++)
      k.box(0.06, up * 0.95, 0.04, TIMBER_DARK, CX - W / 2 + 0.35 + i * 0.7, y0 + up / 2, FRONT + 0.17, [
        0,
        0,
        i % 2 ? 0.6 : -0.6,
      ]);
  } else {
    k.box(W, up, D, STONE, CX, y0 + up / 2, CZ);
    for (let y = y0 + 0.35; y < y0 + up; y += 0.35) k.box(W + 0.02, 0.03, D + 0.02, STONE_DARK, CX, y, CZ);
  }
  k.window(CX - 0.6, y0 + 0.5, FRONT + (level === 3 || level === 4 ? 0.17 : 0.01), 'z+', 0.4);
  k.window(CX + 0.6, y0 + 0.5, FRONT + (level === 3 || level === 4 ? 0.17 : 0.01), 'z+', 0.4);
  k.gable(D + 0.6, W + 0.5, y0 + up, 1.05, level >= 4 ? SLATE : SHINGLE, CX, CZ + 0.05, 'x');
  const chimneyTop = y0 + up + 1.2;
  k.box(0.42, chimneyTop, 0.42, STONE, CX - W / 2 + 0.3, chimneyTop / 2, CZ - 0.3);
  k.box(0.26, 0.06, 0.26, level >= 3 ? GLASS[0] : STONE_DARK, CX - W / 2 + 0.3, chimneyTop + 0.03, CZ - 0.3);
  k.smoke(CX - W / 2 + 0.3, chimneyTop + 0.1, CZ - 0.3, level >= 3 ? 0x9ad8b0 : 0xc8c4bc, 0.7);
  if (level >= 4) {
    // A copper alembic on the ridge (IV) — at V an orrery in its place.
    if (level === 4) {
      k.add(new SphereGeometry(0.18, 8, 6), 0xb8693a, [CX + 0.6, y0 + up + 1.15, CZ]);
      k.cyl(0.03, 0.5, 0xb8693a, CX + 0.85, y0 + up + 1.25, CZ, [0, 0, 1.0], 5);
    } else {
      k.cyl(0.04, 0.4, IRON, CX + 0.6, y0 + up + 1.2, CZ, undefined, 5);
      k.moving(CX + 0.6, y0 + up + 1.45, CZ, { kind: 'spin', axis: 'y', speed: 0.5 }, (g) => {
        g.add(new SphereGeometry(0.1, 8, 6), GOLD, [0, 0, 0]);
        for (const [r, c] of [
          [0.25, 0x6aa8e0],
          [0.4, 0xd86a4a],
        ] as const) {
          g.add(new TorusGeometry(r, 0.008, 3, 20), BRASS, [0, 0, 0], [Math.PI / 2, 0, 0]);
          g.add(new SphereGeometry(0.04, 6, 4), c, [r, 0, 0]);
        }
      });
    }
  }
  if (level >= 5) {
    banner(k, team, CX - 0.6, y0 - 0.05, FRONT + 0.03, 0.3, 0.7);
    banner(k, team, CX + 1.15, y0 - 0.05, FRONT + 0.03, 0.3, 0.7);
  }
}

/** What the place has to learn with, more each level (see the module comment). */
/** Where Growing Study V's observing turret stands: in the yard (the pick) or built onto the house. */
export type StudyTurret = 'yard' | 'house';

function study(k: Kit, team: number, level: number, f = 1, turret: StudyTurret = 'yard'): void {
  // Roomy layouts move each station out from the middle by `f` (their size stays).
  const at = (fn: (g: Kit) => void): void => void k.spread(f, f, fn);
  // I: a bench by the door with a reader, a pot of herbs.
  if (level <= 2) {
    k.box(0.9, 0.06, 0.28, PLANK, CX - 1.0, 0.4, FRONT + 0.45);
    for (const dx of [-0.35, 0.35])
      k.cyl(0.08, 0.37, LOGS[0], CX - 1.0 + dx, 0.18, FRONT + 0.45, undefined, 6);
    person(k, team, 'sit', 'scholar', CX - 1.0, FRONT + 0.35, 0, 111);
  }
  k.add(new CylinderGeometry(0.15, 0.11, 0.25, 9), 0xb0603a, [CX - 0.55, 0.12, FRONT + 0.3]);
  k.add(new SphereGeometry(0.15, 6, 4), 0x5a8a3a, [CX - 0.55, 0.3, FRONT + 0.3]);
  if (level === 1) return;
  // II: a writing desk under an awning with a scribe, a shelf of a few books, one herb bed.
  if (level <= 3) {
    for (const x of [1.05, 2.3]) k.cyl(0.035, 1.6, TIMBER_DARK, x, 0.8, 0.05, undefined, 5);
    k.box(1.5, 0.03, 1.0, CANVAS, 1.68, 1.55, -0.35, [0.2, 0, 0]);
    k.box(0.8, 0.06, 0.45, PLANK, 1.68, 0.72, -0.45);
    for (const s of [-1, 1]) k.box(0.05, 0.7, 0.4, TIMBER_DARK, 1.68 + s * 0.35, 0.35, -0.45);
    k.box(0.3, 0.02, 0.22, 0xf0e6cc, 1.6, 0.76, -0.45);
    person(k, team, 'sit', 'scholar', 1.68, -0.02, Math.PI, 112);
    k.box(1.0, 0.05, 0.25, TIMBER, 1.68, 1.0, -1.4);
    bookRow(k, 1.68, 1.03, -1.4, level === 2 ? 5 : 11);
  }
  herbBeds(k, 1.75, 0.75, level >= 3 ? 2 : 1);
  if (level <= 3) person(k, team, 'tend', 'woman', 2.35, 0.75, -Math.PI / 2, 113);
  if (level === 2) return;
  // III: the first flasks, a small cauldron, a star chart, a scholar walking with a book.
  if (level === 3) {
    flaskTable(k, -1.6, 1.25);
    // A small cauldron on a tripod, its brew glowing green.
    for (const a of [0, 2.1, 4.2])
      k.cyl(
        0.02,
        0.6,
        IRON,
        -0.4 + Math.cos(a) * 0.15,
        0.28,
        1.35 + Math.sin(a) * 0.15,
        [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25],
        4,
      );
    k.add(new SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), IRON, [-0.4, 0.4, 1.35]);
    k.add(new CylinderGeometry(0.15, 0.15, 0.02, 10), GLASS[0], [-0.4, 0.39, 1.35]);
    k.smoke(-0.4, 0.5, 1.35, 0x9ad8b0, 0.4);
    starChart(k, CX + 0.85, 1.9, FRONT + 0.19);
  }
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'scholar',
      path: [
        [-2.3, 0.4],
        [0.5, 0.4],
        [0.5, 0.5],
        [-2.3, 0.5],
      ],
      seed: 114,
      team,
    }),
  );
  if (level === 3) return;
  // IV: a copper still, a telescope, a reading porch lined with shelves, two at study.
  at((g) => still(g, -1.75, 1.2));
  at((g) => telescope(g, 0.6, 0, 1.4, 0.9));
  for (const x of [1.0, 2.45]) {
    k.box(0.08, 1.7, 0.08, TIMBER_DARK, x, 0.85, -1.85);
    k.box(0.08, 1.4, 0.08, TIMBER_DARK, x, 0.7, -0.75);
  }
  k.box(1.7, 0.06, 1.3, level >= 5 ? SLATE : SHINGLE, 1.72, 1.6, -1.3, [-0.25, 0, 0]);
  k.box(1.5, 1.5, 0.08, PLANK, 1.72, 0.75, -1.95);
  for (const y of [0.35, 0.75, 1.15]) {
    k.box(1.4, 0.04, 0.2, TIMBER, 1.72, y, -1.85);
    bookRow(k, 1.72, y + 0.02, -1.85, 18);
  }
  k.box(0.7, 0.06, 0.4, PLANK, 1.72, 0.7, -1.1);
  person(k, team, 'sit', 'scholar', 1.45, -0.7, Math.PI, 115);
  person(k, team, 'idle', 'scholar', 2.2, -0.7, Math.PI + 0.4, 116);
  if (level === 4) return;
  // V: a domed observing turret at the right, a turning armillary, the athanor, an apprentice with books.
  if (turret === 'yard')
    at((g) => {
      const tx = 2.0;
      const tz = 1.25;
      g.add(new CylinderGeometry(0.5, 0.55, 2.4, 12), STONE, [tx, 1.2, tz]);
      for (let y = 0.4; y < 2.4; y += 0.4)
        g.add(new CylinderGeometry(0.51, 0.51, 0.03, 12), STONE_DARK, [tx, y, tz]);
      g.add(new SphereGeometry(0.56, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x5f9e8a, [tx, 2.4, tz]);
      g.box(0.14, 0.5, 0.06, 0x1f2c4a, tx, 2.65, tz + 0.48, [-0.5, 0, 0]);
      g.cyl(0.04, 0.55, BRASS, tx, 2.75, tz + 0.5, [-0.9, 0, 0], 6);
      g.box(0.4, 0.8, 0.05, 0x3a2616, tx - 0.35, 0.4, tz + 0.38, [0, -0.6, 0]);
    });
  else {
    // The observing tower built onto the house's back-left corner, above the roof, domed.
    const tx = CX - W / 2 - 0.05;
    const tz = CZ - D / 2 + 0.05;
    const th = 4.5;
    k.add(new CylinderGeometry(0.58, 0.64, th, 12), STONE, [tx, th / 2, tz]);
    for (let y = 0.5; y < th; y += 0.5)
      k.add(new CylinderGeometry(0.6, 0.6, 0.03, 12), STONE_DARK, [tx, y, tz]);
    k.add(new CylinderGeometry(0.66, 0.66, 0.14, 12), STONE_LIGHT, [tx, th, tz]);
    k.add(new SphereGeometry(0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x5f9e8a, [tx, th + 0.07, tz]);
    k.box(0.16, 0.55, 0.06, 0x1f2c4a, tx + 0.2, th + 0.32, tz + 0.48, [-0.5, 0.4, 0]);
    k.cyl(0.045, 0.7, BRASS, tx + 0.22, th + 0.42, tz + 0.52, [-0.9, 0, -0.3], 6);
    for (const y of [1.6, 2.6, 3.6]) k.window(tx, y, tz + 0.6, 'z+', 0.4, STONE_DARK);
  }
  at((g) => athanor(g, -0.3, 1.5));
  at((g) => {
    g.cyl(0.06, 0.9, STONE_LIGHT, -2.2, 0.45, 1.5, undefined, 8);
    g.moving(-2.2, 1.2, 1.5, { kind: 'spin', axis: 'y', speed: 0.6 }, (m) => {
      m.add(new SphereGeometry(0.07, 8, 6), GOLD, [0, 0, 0]);
      m.add(new TorusGeometry(0.3, 0.018, 4, 20), BRASS, [0, 0, 0]);
      m.add(new TorusGeometry(0.3, 0.018, 4, 20), BRASS, [0, 0, 0], [Math.PI / 2, 0, 0]);
      m.add(new TorusGeometry(0.26, 0.018, 4, 20), BRASS, [0, 0, 0], [0.4, Math.PI / 2, 0]);
    });
  });
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'labourer',
      path: [
        [-0.5, 2.0],
        [-0.5, 0.95],
        [1.4, 0.95],
        [1.4, 2.0],
      ],
      seed: 117,
      team,
    }),
  );
}

/**
 * Books outside, more each level (user: "have more maybe book stuff there"): a lectern by the door
 * with a great open book (every level), a crate of books being unpacked (II), a scroll rack on
 * the wall (III), a book cart at the gate (IV), a second lectern and a reader at it (V).
 */
function bookYard(k: Kit, team: number, level: number, f = 1): void {
  const lectern = (x: number, z: number, yaw: number): void =>
    void k.spread(f, f, (sp) =>
      sp.group(x, z, yaw, (g) => {
        g.box(0.1, 1.0, 0.1, TIMBER_DARK, 0, 0.5, 0);
        g.box(0.4, 0.06, 0.3, TIMBER_DARK, 0, 0.04, 0);
        g.box(0.62, 0.05, 0.46, TIMBER, 0, 1.02, 0.02, [0.45, 0, 0]);
        for (const sd of [-1, 1])
          g.box(0.27, 0.04, 0.38, 0xf4ecd4, sd * 0.15, 1.07, 0.02, [0.45, 0, sd * 0.08]);
        g.box(0.62, 0.02, 0.42, 0x8a2a2a, 0, 1.04, 0.02, [0.45, 0, 0]);
        g.box(0.02, 0.3, 0.01, 0xc23a2a, 0.05, 0.92, 0.2, [0.45, 0, 0]);
      }),
    );
  lectern(CX + 1.3, FRONT + 0.65, 0.2);
  if (level >= 2) {
    // A crate of books being unpacked.
    k.box(0.5, 0.3, 0.4, PLANK, CX + 0.6, 0.15, FRONT + 0.4);
    for (let i = 0; i < 5; i++)
      k.box(0.07, 0.24, 0.17, BOOKS[i % 5] ?? TIMBER, CX + 0.44 + i * 0.08, 0.34, FRONT + 0.4, [
        0,
        0,
        (i % 2) * 0.15,
      ]);
  }
  if (level >= 3) {
    // A scroll rack against the side wall, scroll ends in its pigeonholes.
    k.box(0.15, 1.2, 0.9, TIMBER, CX + W / 2 + 0.2, 0.6, CZ + 0.1);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        k.cyl(
          0.05,
          0.05,
          0xf0e6cc,
          CX + W / 2 + 0.29,
          0.2 + r * 0.28,
          CZ - 0.2 + c * 0.2,
          [0, 0, Math.PI / 2],
          6,
        );
  }
  if (level >= 4)
    k.spread(f, f, (sp) =>
      sp.group(-1.95, 1.55, 0.4, (g) => {
        // A book cart: a box on two wheels, books stacked in it, the handles down.
        g.box(0.7, 0.28, 0.5, PLANK, 0, 0.5, 0);
        for (const sd of [-1, 1])
          g.add(new TorusGeometry(0.22, 0.035, 5, 12), TIMBER_DARK, [0, 0.24, sd * 0.3], undefined);
        for (let i = 0; i < 6; i++) g.box(0.08, 0.24, 0.18, BOOKS[i % 5] ?? TIMBER, -0.24 + i * 0.1, 0.72, 0);
        for (const sd of [-1, 1]) g.box(0.5, 0.04, 0.04, TIMBER, 0.55, 0.3, sd * 0.2, [0, 0, 0.45]);
      }),
    );
  if (level >= 5) {
    lectern(CX - 1.3, FRONT + 0.7, -0.2);
    k.spread(f, f, (g) => person(g, team, 'idle', 'scholar', CX - 1.3, FRONT + 1.15, Math.PI, 117));
  }
}

/**
 * The Growing Study; `f` spaces the yard's stations out on a bigger plot (Roomy, Tower Study),
 * `turret` puts V's observatory in the yard or onto the house.
 */
export function growingStudy(team: number, f = 1, turret: StudyTurret = 'yard'): ScriptoriumModel {
  const px = f > 1 ? 3.72 : 3.12;
  const pz = f > 1 ? 3.12 : 2.62;
  const d = new Dressing();
  const ground = new Kit();
  ground.box(px * 2 + 0.06, 0.03, pz * 2 + 0.06, 0x8a7a5a, 0, 0.012, 0);
  // The sign of the trade: an open book on a board hanging out over the corner.
  tradeSign(ground, 'book', { x: px + 0.03, z: pz + 0.03, height: 3.6, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    const fence = new Kit();
    enclosure(fence, fenceFor(level), { minX: -px, maxX: px, minZ: -pz, maxZ: pz }, [-1.2, -0.3]);
    d.only(level, fence);
    house(k, team, level);
    study(k, team, level, f, turret);
    bookYard(k, team, level, f);
    d.only(level, enlarged(k, S));
  }
  for (let lv = 2; lv <= 5; lv++)
    d.building(
      lv,
      scaffold(
        new Kit(),
        (CX - W / 2 - 0.1) * S,
        (CX + W / 2 + 0.1) * S,
        (CZ - D / 2 - 0.1) * S,
        (FRONT + 0.2) * S,
        2.8,
      ),
    );
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Everything drawn for the old 5.2 × 4.4 m plot, made bigger for the new 6.4 × 5.4 m one. */
const S = 1.23;
