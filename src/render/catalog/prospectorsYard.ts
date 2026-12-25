/**
 * Prospectors' yards on the bigger plot (user, ninth lab batch, on Prospectors' Lodge: "too
 * cramped, make bigger… not a big fan of this house there, think better… missing like mine carts
 * maybe and stuff, make bigger for space for all and improve").
 *
 * No dwelling: the building is a place of work, and the mine's elements (the headframe over the
 * test shaft, rails and ore carts, heaps, picks) fill a yard half again as big. Two ideas:
 * - the Prospectors' Camp: a work shed that grows (a tent → a bark lean-to over the sorting bench
 *   → an open plank shed of samples → a lofted shed → a stone-footed assay shed with its furnace
 *   smoking), and carts running on rails across the yard from the headframe to the ore heap;
 * - the Ore Tipple: the carts come out at the headframe's landing and run on a timber trestle,
 *   taller each level, to an ore bin that drops the ore through a chute onto the heap.
 *
 * Inside `BUILDING_DEFS.miningWorkshop`, door side +z.
 */
import { ConeGeometry, CylinderGeometry, type Group } from 'three';
import {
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
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import {
  headframe,
  type Leveled,
  oreHeap,
  pickRack,
  sampleShelves,
  surveyPoles,
  surveyTable,
} from './workYards';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

export type ProspectorsKind = 'camp' | 'tipple';

const PLANK = 0xb08a58;
const CANVAS = 0xe4d8b8;
const BARK = 0x6e5440;
const ORE = 0x6a6a72;
const HX = 3.15;
const HZ = 2.55;

function hand(
  k: Kit,
  team: number,
  job: YardJob,
  look: YardLook,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  y = 0,
): void {
  const p = yardPerson({ job, look, x, z, yaw, seed, team });
  p.position.y = y;
  k.attach(p);
}

/** Two iron rails on sleepers along x from x0 to x1 at z (on the ground, or at height y). */
function track(k: Kit, x0: number, x1: number, z: number, y = 0): void {
  for (const s of [-1, 1]) k.box(x1 - x0, 0.04, 0.04, IRON, (x0 + x1) / 2, y + 0.06, z + s * 0.16);
  for (let x = x0 + 0.1; x < x1; x += 0.26) k.box(0.08, 0.04, 0.5, TIMBER_DARK, x, y + 0.02, z);
}

/** A mine cart (body, four iron wheels, a load of ore), drawn around its own centre on the rails. */
function cart(g: Kit, full: boolean): void {
  g.box(0.5, 0.26, 0.42, TIMBER, 0, 0.27, 0);
  g.box(0.54, 0.05, 0.46, IRON, 0, 0.4, 0);
  for (const s of [-1, 1]) g.box(0.04, 0.24, 0.44, IRON, s * 0.22, 0.27, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) g.cyl(0.07, 0.04, IRON, sx * 0.16, 0.09, sz * 0.18, [Math.PI / 2, 0, 0], 8);
  if (full)
    for (let i = 0; i < 4; i++)
      g.stone(
        0.09,
        -0.12 + (i % 2) * 0.22,
        0.43 + (i > 1 ? 0.06 : 0),
        -0.08 + (i % 3) * 0.08,
        i === 3 ? GOLD : ORE,
      );
}

/** A cart running back and forth along x around `x`, `amp` each way, at height y. */
function runningCart(k: Kit, x: number, z: number, amp: number, y = 0, phase = 0): void {
  k.moving(x, y + 0.02, z, { kind: 'slide', axis: 'x', amp, period: 9 }, (g) => cart(g, true), phase);
}

// ---------------------------------------------------------------- the camp's work shed

const SX = -1.75;
const SZ = -1.55;

function workShed(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // A ridge tent with its flap open and a bedroll, a fire ring.
    k.group(SX, SZ, 0, (g) => {
      for (const s of [-1, 1])
        g.box(1.0, 0.05, 1.5, s < 0 ? CANVAS : team, s * 0.34, 0.5, 0, [0, 0, -s * 0.95]);
      g.box(0.05, 1.05, 0.05, TIMBER_DARK, 0, 0.52, 0.76);
      g.box(0.05, 1.05, 0.05, TIMBER_DARK, 0, 0.52, -0.76);
      g.box(0.5, 0.6, 0.02, 0x3a2a1a, 0, 0.3, 0.75);
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      k.stone(0.08, SX + 1.2 + Math.cos(a) * 0.26, 0.05, SZ + 0.4 + Math.sin(a) * 0.26, STONE_DARK);
    }
    k.smoke(SX + 1.2, 0.15, SZ + 0.4, 0xbfb8aa, 0.5);
    return;
  }
  const w = level >= 4 ? 2.4 : 2.1;
  const d = level >= 3 ? 1.4 : 1.2;
  if (level === 2) {
    // A bark lean-to on poles over the sorting bench.
    for (const [x, z, h] of [
      [-w / 2, -d / 2, 1.3],
      [w / 2, -d / 2, 1.3],
      [-w / 2, d / 2, 1.8],
      [w / 2, d / 2, 1.8],
    ] as const)
      k.cyl(0.06, h, LOGS[1], SX + x, h / 2, SZ + z, undefined, 6);
    k.box(w + 0.3, 0.06, d + 0.4, BARK, SX, 1.58, SZ, [-0.38, 0, 0]);
    return;
  }
  // III–V: a plank shed open to the front (stone footing, plaster and slate at V).
  const wallH = level >= 4 ? 1.9 : 1.6;
  const wall = level >= 5 ? PLASTER : PLANK;
  if (level >= 5) k.box(w + 0.15, 0.25, d + 0.15, STONE, SX, 0.12, SZ);
  const base = level >= 5 ? 0.25 : 0;
  k.box(w, wallH, 0.07, wall, SX, base + wallH / 2, SZ - d / 2);
  for (const s of [-1, 1]) k.box(0.07, wallH, d, wall, SX + (s * w) / 2, base + wallH / 2, SZ);
  for (const x of [-w / 2, -w / 6, w / 6, w / 2])
    k.box(0.1, wallH, 0.1, TIMBER_DARK, SX + x, base + wallH / 2, SZ + d / 2);
  k.box(w + 0.1, 0.12, 0.12, TIMBER_DARK, SX, base + wallH, SZ + d / 2);
  if (level === 3) k.box(w + 0.3, 0.06, d + 0.4, SHINGLE, SX, base + wallH + 0.12, SZ, [-0.22, 0, 0]);
  else {
    k.box(w, 0.55, d, wall, SX, base + wallH + 0.28, SZ);
    k.gable(d + 0.35, w + 0.3, base + wallH + 0.55, 0.55, level >= 5 ? SLATE : SHINGLE, SX, SZ, 'x');
    k.box(w + 0.15, 0.08, 0.04, team, SX, base + wallH + 0.5, SZ + d / 2 + 0.01);
    k.box(0.4, 0.35, 0.04, 0x2a1d12, SX + 0.5, base + wallH + 0.28, SZ + d / 2 + 0.01);
  }
  if (level >= 5) {
    // The assay furnace in the corner, its chimney smoking.
    k.box(0.5, 0.7, 0.5, STONE, SX - w / 2 + 0.35, 0.6, SZ - d / 2 + 0.35);
    k.box(0.2, 0.15, 0.05, 0xff8a3a, SX - w / 2 + 0.35, 0.45, SZ - d / 2 + 0.61);
    k.box(0.28, 2.6, 0.28, STONE, SX - w / 2 + 0.3, 1.6, SZ - d / 2 + 0.25);
    k.smoke(SX - w / 2 + 0.3, 3.0, SZ - d / 2 + 0.25, 0x8a847a, 0.9);
  }
}

/** The bench under the shed: ore being sorted into baskets. */
function sortingBench(k: Kit, team: number, x: number, z: number): void {
  k.box(1.1, 0.06, 0.5, TIMBER, x, 0.75, z);
  for (const sx of [-1, 1]) k.box(0.06, 0.75, 0.45, TIMBER_DARK, x + sx * 0.5, 0.37, z);
  for (let i = 0; i < 5; i++) k.stone(0.06, x - 0.35 + i * 0.17, 0.82, z, i === 2 ? GOLD : ORE);
  for (const dx of [-0.7, 0.7]) {
    k.add(new CylinderGeometry(0.18, 0.14, 0.26, 9, 1, true), 0xb08a58, [x + dx, 0.13, z + 0.3]);
    k.stone(0.08, x + dx, 0.22, z + 0.3, ORE);
  }
  hand(k, team, 'pickup', 'labourer', x, z + 0.5, Math.PI, 701);
}

function camp(k: Kit, team: number, level: number): void {
  workShed(k, team, level);
  if (level >= 2) sortingBench(k, team, SX + 0.1, SZ + 0.05);
  if (level >= 3) sampleShelves(k, team, SX + 0.6, SZ - 0.45);
  // Rails from the headframe across the yard to the heap: one track and a barrow at I, a cart
  // from II, a second track and cart from III, a parked cart and a man pushing at V.
  const tracks = level >= 3 ? [0.15, 0.75] : [0.45];
  const x0 = -1.75;
  const x1 = 2.5;
  tracks.forEach((z, i) => {
    track(k, x0, x1, z);
    if (level >= 2) runningCart(k, (x0 + x1) / 2 + 0.1, z, 1.55, 0, i * 4.2);
    k.box(0.12, 0.3, 0.5, TIMBER_DARK, x0 - 0.05, 0.15, z);
  });
  if (level === 1) {
    // A barrow of ore by the end of the planks.
    k.group(0.2, 0.9, 0.3, (g) => {
      g.box(0.5, 0.18, 0.36, TIMBER, 0, 0.3, 0);
      g.cyl(0.11, 0.05, IRON, 0.33, 0.11, 0, [Math.PI / 2, 0, 0], 8);
      for (const s of [-1, 1]) g.box(0.5, 0.04, 0.04, TIMBER_DARK, -0.42, 0.3, s * 0.14, [0, 0, -0.25]);
      g.stone(0.09, 0, 0.42, 0, ORE);
    });
  }
  oreHeap(k, -2.45, 0.45, 0.35 + level * 0.07);
  if (level >= 5)
    k.group(-0.3, 1.45, 0, (g) => {
      track(g, -0.7, 0.7, 0);
      cart(g, false);
    });
  if (level >= 4)
    k.attach(
      yardPerson({
        job: 'walk',
        look: 'labourer',
        path: [
          [2.3, 1.15],
          [-1.4, 1.15],
          [-1.4, 1.25],
          [2.3, 1.25],
        ],
        seed: 702,
        team,
      }),
    );
}

// ---------------------------------------------------------------- the tipple

/** Trestle top height by level (the headframe's landing and the track to the bin). */
const DECK = [0, 0.45, 0.9, 1.3, 1.65] as const;

function tipple(k: Kit, team: number, level: number): void {
  const y = DECK[level - 1] ?? 0;
  const z = 0.2;
  const x0 = -1.7;
  const x1 = 2.3;
  // A small tool lean-to against the back fence (a place to work, not a house).
  for (const [x, zz, h] of [
    [-2.7, -2.2, 1.5],
    [-1.2, -2.2, 1.5],
    [-2.7, -1.3, 1.1],
    [-1.2, -1.3, 1.1],
  ] as const)
    k.box(0.08, h, 0.08, TIMBER_DARK, x, h / 2, zz);
  k.box(1.8, 0.06, 1.2, level >= 4 ? SHINGLE : BARK, -1.95, 1.33, -1.75, [0.38, 0, 0]);
  sortingBench(k, team, -1.95, -1.85);
  if (level >= 3) sampleShelves(k, team, -0.6, -2.15);
  if (level === 1) {
    track(k, x0, x1, z);
    runningCart(k, 0.3, z, 1.5);
    oreHeap(k, -2.5, z, 0.45);
    return;
  }
  // The trestle: bents of two posts and a cross brace every 0.8 m, stringers, the track on top.
  for (let x = x0 + 0.1; x <= x1; x += 0.8) {
    for (const s of [-1, 1]) k.box(0.1, y, 0.1, TIMBER_DARK, x, y / 2, z + s * 0.3);
    if (y > 0.6)
      k.box(0.06, Math.hypot(0.6, y * 0.8), 0.06, TIMBER, x, y / 2, z, [Math.atan2(0.6, y * 0.8), 0, 0]);
    k.box(0.14, 0.1, 0.8, TIMBER, x, y - 0.05, z);
  }
  for (const s of [-1, 1]) k.box(x1 - x0 + 0.2, 0.1, 0.1, TIMBER, (x0 + x1) / 2, y - 0.02, z + s * 0.3);
  track(k, x0, x1, z, y);
  // The landing by the headframe and a ladder up to it.
  k.box(0.9, 0.08, 1.0, PLANK, x1 - 0.2, y + 0.02, z - 0.55);
  for (const s of [-1, 1]) k.box(0.05, y + 0.3, 0.05, TIMBER, x1 + 0.35 + s * 0.15, (y + 0.3) / 2, z + 0.5);
  for (let yy = 0.25; yy < y; yy += 0.28) k.box(0.32, 0.03, 0.04, TIMBER_DARK, x1 + 0.35, yy, z + 0.5);
  runningCart(k, 0.25, z, 1.45, y);
  if (level >= 5) runningCart(k, 0.25, z, 1.45, y, 4.5);
  // The ore bin at the far end: a hopper on legs, a chute down to the heap.
  const bx = -2.35;
  const top = y + 0.2;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.1, top, 0.1, TIMBER_DARK, bx + sx * 0.4, top / 2, z + sz * 0.4);
  k.add(new ConeGeometry(0.7, 0.8, 4, 1, true).rotateX(Math.PI), PLANK, [bx, top + 0.1, z]);
  k.box(1.0, 0.08, 1.0, TIMBER_DARK, bx, top + 0.5, z);
  k.box(0.3, 0.05, 0.9, PLANK, bx, Math.max(0.3, top - 0.45), z + 0.75, [-0.6, 0, 0]);
  oreHeap(k, bx, z + 1.35, 0.35 + level * 0.06);
  if (level >= 4) {
    // A roof over the bin and the landing; the team's band along the trestle.
    for (const sx of [-1, 1]) k.box(0.08, 1.2, 0.08, TIMBER_DARK, bx + sx * 0.45, top + 1.1, z - 0.45);
    k.box(1.3, 0.06, 1.3, level >= 5 ? SLATE : SHINGLE, bx, top + 1.7, z, [0, 0, 0.2]);
    k.box(x1 - x0, 0.08, 0.03, team, (x0 + x1) / 2, y - 0.2, z + 0.36);
  }
  hand(k, team, 'pickup', 'labourer', bx + 0.5, z + 1.6, -Math.PI / 2, 711);
  if (level >= 3) hand(k, team, 'idle', 'carter', x1 - 0.3, z - 0.55, -Math.PI / 2, 712, y + 0.06);
}

/** A prospectors' yard (see the module comment). */
export function prospectorsYard(team: number, kind: ProspectorsKind): Leveled {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(HX * 2 + 0.06, 0.03, HZ * 2 + 0.06, 0x8a7a5a, 0, 0.012, 0);
  tradeSign(ground, 'pick', { x: HX + 0.03, z: HZ + 0.03, height: 3.4, team });
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    enclosure(k, fenceFor(lv), { minX: -HX, maxX: HX, minZ: -HZ, maxZ: HZ }, [-0.3, 0.7]);
    // The headframe over the test shaft at the back right, growing with the yard.
    headframe(k, team, 2.3, -1.55, lv);
    pickRack(k, 0.45, -2.3);
    if (kind === 'camp') camp(k, team, lv);
    else tipple(k, team, lv);
    // The survey table at the front right (a prospector reading the maps), poles from IV.
    surveyTable(k, 1.75, 1.75);
    hand(k, team, 'idle', 'carter', 1.75, 2.25, Math.PI, 721);
    if (lv >= 4)
      surveyPoles(k, team, [
        [0.4, 2.2],
        [-0.6, 2.25],
        [2.9, 0.9],
      ]);
    if (lv >= 5)
      hand(
        k,
        team,
        'idle',
        'scholar',
        kind === 'camp' ? SX - 0.6 : 0.6,
        kind === 'camp' ? SZ + 0.2 : -1.6,
        Math.PI,
        722,
      );
    d.only(lv, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.95, -0.55, -2.35, -0.8, 2.4));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
