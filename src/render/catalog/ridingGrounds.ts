/**
 * The Riding Grounds (user, seventh lab batch: "I do like number 7 [Riding School] but in
 * general they all kinda still look too cramped in there, make it bigger"; general notes: props
 * that evolve, more animated people). The Riding School on the bigger ranch plot (8.8 × 7.2 m):
 * a wide oval track with room round it, the stable a new building each level, the middle of the
 * track a new kind of schooling each level, and more horses and riders on the move as it grows.
 *
 * Coordinates are the building's (door side +z); low pieces stay inside `BUILDING_DEFS.ranch`.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import {
  type HorseVariant,
  hayStack,
  jump,
  paddockHorses,
  type RanchModel,
  ringPath,
  walkingHorse,
} from './horses';
import {
  banner,
  Dressing,
  GLOW,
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
import { enclosure, type FenceKind } from './yardKit';
import { riderOn, type YardJob, type YardLook, yardPerson } from './yardPeople';

const SAND = 0xc8b088;
const WORN = 0x8a8a52;
const THATCH = 0xc9a44e;
const PLANK = 0xb08a58;
const WHITE_RAIL = 0xeee8d8;
const HAY = 0xd9b765;
const WATER = 0x4a7ab8;
const LEATHER = 0x6a3e22;
const PLOT = { minX: -5.52, maxX: 5.52, minZ: -4.52, maxZ: 4.52 };
/** The grounds' spread (the plot grew from 8.8 × 7.2 m to 11.2 × 9.2 m: "make bigger so we can space things out"). */
const FX = 5.6 / 4.4;
const FZ = 4.6 / 3.6;
const FENCES: readonly FenceKind[] = ['rope', 'wattle', 'rail', 'rail', 'stoneFoot'];

/** The track: an oval round (CX, CZ), RX × RZ. */
const CX = 0.4;
const CZ = 1.2;
const RX = 4.2;
const RZ = 2.3;

function oval(rx: number, rz: number, n = 20): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [CX + Math.cos(t) * rx, CZ + Math.sin(t) * rz] as [number, number];
  });
}

function hand(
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

function ridden(
  k: Kit,
  horse: HorseVariant,
  team: number,
  coat: number,
  offset: number,
  look: YardLook,
  seed: number,
): void {
  k.attach(
    walkingHorse(horse, team, oval(RX, RZ), coat, offset, 1.5, (saddle) => riderOn(saddle, look, team, seed)),
  );
}

/** The track's surface: worn grass (I), sand (II on). */
function track(k: Kit, sand: boolean): void {
  for (let i = 0; i < 30; i++) {
    const t = (i / 30) * Math.PI * 2;
    k.add(
      new CylinderGeometry(0.55, 0.55, 0.02, 10),
      sand ? SAND : WORN,
      [CX + Math.cos(t) * RX, 0.02, CZ + Math.sin(t) * RZ],
      undefined,
      0.03,
    );
  }
}

/** A rail round the inside of the track (`white` from IV), a gap at the front for the way in. */
function innerRail(k: Kit, white: boolean): void {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * Math.PI * 2;
    const t1 = ((i + 1) / n) * Math.PI * 2;
    if (Math.abs(t0 - Math.PI / 2) < 0.2) continue;
    const ax = CX + Math.cos(t0) * (RX - 0.75);
    const az = CZ + Math.sin(t0) * (RZ - 0.7);
    const bx = CX + Math.cos(t1) * (RX - 0.75);
    const bz = CZ + Math.sin(t1) * (RZ - 0.7);
    k.box(0.06, 0.75, 0.06, white ? WHITE_RAIL : TIMBER_DARK, ax, 0.37, az);
    const len = Math.hypot(bx - ax, bz - az);
    k.box(len, 0.05, 0.05, white ? WHITE_RAIL : TIMBER, (ax + bx) / 2, 0.68, (az + bz) / 2, [
      0,
      -Math.atan2(bz - az, bx - ax),
      0,
    ]);
  }
}

/** A water trough: a hollowed log (I), planks (II–IV), stone (V). */
function trough(k: Kit, x: number, z: number, level: number): void {
  if (level === 1) k.log('x', x - 0.5, x + 0.5, 0.15, z, 0.15, LOGS[0]);
  else k.box(1.1, 0.4, 0.4, level >= 5 ? STONE : TIMBER, x, 0.2, z);
  k.box(level === 1 ? 0.9 : 1.0, 0.02, level === 1 ? 0.18 : 0.3, WATER, x, level === 1 ? 0.27 : 0.39, z);
}

/** A saddle on a sawhorse rack. */
function saddleRack(k: Kit, x: number, z: number, team: number): void {
  for (const dx of [-0.3, 0.3])
    for (const s of [-1, 1])
      k.box(0.05, 0.6, 0.05, TIMBER_DARK, x + dx, 0.28, z + s * 0.12, [s * 0.35, 0, 0]);
  k.box(0.75, 0.06, 0.06, TIMBER, x, 0.56, z);
  k.add(new SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), LEATHER, [x, 0.56, z]);
  k.box(0.45, 0.02, 0.5, team, x, 0.58, z);
}

/** The stable across the back, a new building each level. */
function stable(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // A picket line between two posts, a lean-to of poles and hides, hay on the ground.
    for (const x of [-3.9, -1.2]) k.cyl(0.07, 1.2, TIMBER_DARK, x, 0.6, -2.4, undefined, 6);
    k.box(2.7, 0.015, 0.015, 0xc9b48a, -2.55, 1.05, -2.4);
    for (const x of [-4.1, -2.9]) {
      k.box(0.07, 1.4, 0.07, TIMBER_DARK, x, 0.7, -3.3);
      k.box(0.07, 0.9, 0.07, TIMBER_DARK, x, 0.45, -2.85);
    }
    k.box(1.4, 0.04, 0.6, 0x8a6a48, -3.5, 1.15, -3.05, [-0.6, 0, 0]);
    hayStack(k, -0.6, -3.1);
    return;
  }
  if (level === 2) {
    // Three open stalls under thatch, a hay rack along the back.
    const x0 = -4.1;
    const x1 = -1.1;
    for (let i = 0; i <= 3; i++) {
      const x = x0 + ((x1 - x0) * i) / 3;
      k.box(0.09, 1.5, 0.09, TIMBER_DARK, x, 0.75, -2.3);
      k.box(0.06, 0.9, 1.1, TIMBER, x, 0.45, -2.85);
    }
    k.box(x1 - x0 + 0.1, 1.6, 0.08, TIMBER, (x0 + x1) / 2, 0.8, -3.4);
    k.box(x1 - x0 + 0.5, 0.16, 1.6, THATCH, (x0 + x1) / 2, 1.62, -2.85, [0.25, 0, 0]);
    k.box(x1 - x0, 0.2, 0.2, HAY, (x0 + x1) / 2, 1.0, -3.25);
    return;
  }
  // III–V: a stable barn with half doors and a hayloft, a hoist swinging over the loft door.
  const x0 = -4.1;
  const x1 = level >= 4 ? 0.9 : -0.1;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  const cz = -2.75;
  const d = 1.4;
  const h = 1.8;
  const stone = level >= 5;
  if (stone) {
    k.box(w, h, d, STONE, cx, h / 2, cz);
    for (let y = 0.3; y < h; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
  } else {
    k.box(w, h, d, level >= 4 ? PLASTER : PLANK, cx, h / 2, cz);
    if (level >= 4) {
      k.box(w, 0.5, d + 0.02, STONE, cx, 0.25, cz);
      for (let i = 0; i <= 5; i++)
        k.box(0.09, h - 0.5, d + 0.04, TIMBER_DARK, x0 + (w * i) / 5, 0.5 + (h - 0.5) / 2, cz);
    } else for (let x = x0 + 0.2; x < x1; x += 0.24) k.box(0.025, h, d + 0.02, TIMBER_DARK, x, h / 2, cz);
  }
  // Half doors, a horse's head looking out of every other one.
  const stalls = Math.round(w / 1.0);
  for (let i = 0; i < stalls; i++) {
    const x = x0 + (w * (i + 0.5)) / stalls;
    k.box(0.6, 1.1, 0.05, 0x2a1c10, x, 0.85, cz + d / 2 + 0.01);
    k.box(0.6, 0.6, 0.06, TIMBER, x, 0.3, cz + d / 2 + 0.03);
    k.box(0.68, 0.08, 0.08, stone ? STONE_LIGHT : TIMBER_DARK, x, 1.42, cz + d / 2 + 0.03);
    if (i % 2 === 0)
      k.add(new CylinderGeometry(0.09, 0.12, 0.42, 7), 0x7a5232, [x, 0.95, cz + d / 2 + 0.2], [1.2, 0, 0]);
  }
  k.gable(d + 0.3, w + 0.3, h, 0.9, stone || level >= 4 ? SLATE : SHINGLE, cx, cz, 'x');
  // The hayloft door in a gable over the middle, hay showing, a hoist beam and a swinging bale.
  k.box(0.9, 0.8, 0.5, stone ? STONE : PLANK, cx, h + 0.35, cz + d / 2 - 0.2);
  k.gable(1.0, 0.6, h + 0.75, 0.45, stone || level >= 4 ? SLATE : SHINGLE, cx, cz + d / 2 - 0.15, 'z');
  k.box(0.5, 0.5, 0.04, 0x2a1c10, cx, h + 0.35, cz + d / 2 + 0.06);
  k.box(0.42, 0.3, 0.06, HAY, cx, h + 0.25, cz + d / 2 + 0.07);
  k.box(0.07, 0.07, 0.7, TIMBER_DARK, cx, h + 0.8, cz + d / 2 + 0.25);
  k.moving(cx, h + 0.76, cz + d / 2 + 0.55, { kind: 'swing', axis: 'x', amp: 0.12, period: 3.0 }, (g) => {
    g.cyl(0.008, 0.9, 0xc9b48a, 0, -0.45, 0, undefined, 3);
    g.box(0.4, 0.26, 0.3, HAY, 0, -1.0, 0);
  });
  if (stone) {
    // A cupola with a horse weathervane, banners.
    k.box(0.5, 0.5, 0.5, PLANK, cx - 1.3, h + 0.95, cz);
    k.cone(0.45, 0.5, SLATE, cx - 1.3, h + 1.45, cz);
    k.cyl(0.015, 0.4, IRON, cx - 1.3, h + 1.85, cz, undefined, 4);
    k.box(0.3, 0.14, 0.02, GOLD, cx - 1.3, h + 2.05, cz);
    banner(k, team, x0 + 0.3, h - 0.05, cz + d / 2 + 0.04, 0.3, 0.7);
    banner(k, team, x1 - 0.3, h - 0.05, cz + d / 2 + 0.04, 0.3, 0.7);
  }
}

/** The work corner at the back right: hay and a tie post → feed bins → tack → farrier → a coach house. */
function workCorner(k: Kit, team: number, level: number): void {
  if (level <= 2) {
    k.cyl(0.07, 1.1, TIMBER_DARK, 2.6, 0.55, -2.6, undefined, 6);
    hayStack(k, 3.3, -3.0);
    if (level === 2)
      for (let i = 0; i < 3; i++)
        k.add(new CylinderGeometry(0.2, 0.18, 0.45, 9), 0x8a5a34, [1.6 + i * 0.45, 0.23, -3.1]);
    return;
  }
  if (level === 3) {
    // Tack on pegs under a lean-to, two saddles on racks.
    for (const x of [1.4, 4.0]) {
      k.box(0.08, 1.7, 0.08, TIMBER_DARK, x, 0.85, -3.4);
      k.box(0.08, 1.3, 0.08, TIMBER_DARK, x, 0.65, -2.4);
    }
    k.box(2.8, 1.5, 0.06, PLANK, 2.7, 0.75, -3.42);
    k.box(3.0, 0.06, 1.25, SHINGLE, 2.7, 1.5, -2.9, [-0.38, 0, 0]);
    for (let i = 0; i < 5; i++)
      k.add(
        new CylinderGeometry(0.1, 0.1, 0.03, 10),
        LEATHER,
        [1.8 + i * 0.45, 1.05, -3.36],
        [Math.PI / 2, 0, 0],
      );
    saddleRack(k, 2.1, -2.8, team);
    saddleRack(k, 3.2, -2.8, team);
    return;
  }
  // IV–V: a farrier's forge (an open-fronted smithy with its glow) and the tack room beside it.
  const stone = level >= 5;
  k.box(1.5, 1.6, 1.1, stone ? STONE : PLANK, 3.5, 0.8, -2.85);
  k.gable(1.3, 1.7, 1.6, 0.6, stone ? SLATE : SHINGLE, 3.5, -2.85, 'z');
  k.box(0.6, 0.9, 0.04, 0x2a1c10, 3.3, 0.45, -2.28);
  // The forge: a hearth with a hood and its fire, the anvil and the farrier at work.
  k.box(0.8, 0.6, 0.7, STONE_DARK, 1.9, 0.3, -3.05);
  k.add(new SphereGeometry(0.16, 6, 4), GLOW, [1.9, 0.65, -3.0], undefined, 0);
  k.box(0.7, 0.7, 0.6, STONE, 1.9, 1.35, -3.15);
  k.box(0.25, 0.9, 0.25, STONE_DARK, 1.9, 2.1, -3.2);
  k.smoke(1.9, 2.6, -3.2, 0x9a948a, 0.7);
  k.cyl(0.17, 0.4, LOGS[0], 2.0, 0.2, -2.25, undefined, 8);
  k.box(0.34, 0.12, 0.15, IRON, 2.0, 0.46, -2.25);
  hand(k, team, 'pound', 2.0, -1.75, Math.PI, 'smith', 41);
  saddleRack(k, 1.0, -1.6, team);
  for (let i = 0; i < 4; i++) k.add(new SphereGeometry(0.05, 5, 4), IRON, [2.7 + i * 0.12, 1.2, -3.38]);
}

/** The middle of the track, a new kind of schooling each level. */
function schooling(k: Kit, team: number, horse: HorseVariant, level: number): void {
  if (level === 1) {
    // A tethering post where a horse is walked round on a lead.
    k.cyl(0.07, 1.1, TIMBER_DARK, CX, 0.55, CZ, undefined, 6);
    k.attach(walkingHorse(horse, team, ringPath(CX, CZ, 0.7, 10), 1, 0, 0.7));
    hand(k, team, 'idle', CX + 0.15, CZ + 0.1, 0, 'groom', 31);
    return;
  }
  if (level === 2) {
    // A lunging ring of rails, a horse going round on the line, the trainer in the middle.
    const r = 1.0;
    k.add(new CylinderGeometry(r, r, 0.02, 20), SAND, [CX - 0.8, 0.03, CZ]);
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      k.box(
        0.07,
        0.85,
        0.07,
        TIMBER_DARK,
        CX - 0.8 + Math.cos(t) * (r + 0.1),
        0.42,
        CZ + Math.sin(t) * (r + 0.1),
      );
      k.box(
        0.48,
        0.05,
        0.05,
        TIMBER,
        CX - 0.8 + Math.cos(t + 0.22) * (r + 0.1),
        0.72,
        CZ + Math.sin(t + 0.22) * (r + 0.1),
        [0, -(t + 0.22) - Math.PI / 2, 0],
      );
    }
    k.attach(walkingHorse(horse, team, ringPath(CX - 0.8, CZ, 0.65, 12), 2, 0, 0.8));
    hand(k, team, 'idle', CX - 0.8, CZ, Math.PI / 2, 'groom', 32);
    k.box(0.5, 0.04, 0.04, 0xc9b48a, CX - 0.55, 0.9, CZ, [0, 0.4, -0.3]);
    return;
  }
  if (level === 3) {
    jump(k, team, CX - 1.0, CZ, Math.PI / 2);
    jump(k, team, CX + 1.0, CZ, Math.PI / 2);
    hand(k, team, 'idle', CX, CZ + 0.2, Math.PI / 2, 'groom', 33);
    return;
  }
  // IV: a jump course: cross poles, a painted wall, an oxer.
  // Cross poles.
  k.group(CX - 1.3, CZ - 0.2, Math.PI / 2, (g) => {
    for (const s of [-1, 1]) g.box(0.08, 0.75, 0.08, WHITE_RAIL, s * 0.55, 0.37, 0);
    for (const s of [-1, 1]) g.box(1.25, 0.05, 0.05, s > 0 ? team : WHITE_RAIL, 0, 0.35, 0, [0, 0, s * 0.45]);
  });
  // A painted wall.
  k.group(CX, CZ + 0.15, Math.PI / 2, (g) => {
    g.box(1.1, 0.5, 0.2, 0xb0603a, 0, 0.25, 0);
    for (let y = 0.1; y < 0.5; y += 0.12) g.box(1.12, 0.015, 0.21, 0xe8dcc0, 0, y, 0);
    for (const s of [-1, 1]) g.box(0.1, 0.8, 0.1, WHITE_RAIL, s * 0.6, 0.4, 0);
  });
  // An oxer: two poles a stride apart.
  k.group(CX + 1.3, CZ - 0.1, Math.PI / 2, (g) => {
    for (const dz of [-0.2, 0.2]) {
      for (const s of [-1, 1]) g.box(0.08, 0.8, 0.08, WHITE_RAIL, s * 0.55, 0.4, dz);
      g.box(1.1, 0.05, 0.05, team, 0, 0.55 + dz * 0.3, dz);
    }
  });
  if (level >= 5) {
    // A water jump: a pool with a hedge before it.
    k.box(0.5, 0.02, 1.0, WATER, CX + 2.0, 0.03, CZ + 0.55);
    k.box(0.25, 0.35, 1.0, 0x4a7a3a, CX + 1.68, 0.18, CZ + 0.55);
  }
}

/** Onlookers' seats: a log (I–II) → a bench (III) → a raised stand (IV) → a judges' box (V). */
function watchers(k: Kit, team: number, level: number): void {
  if (level <= 2) {
    k.log('x', 2.4, 3.4, 0.16, 3.05, 0.16, LOGS[1]);
    return;
  }
  if (level === 3) {
    k.box(1.4, 0.07, 0.3, PLANK, 3.0, 0.4, 3.1);
    for (const dx of [-0.55, 0.55]) k.cyl(0.1, 0.37, LOGS[0], 3.0 + dx, 0.18, 3.1, undefined, 7);
    hand(k, team, 'sit', 3.0, 3.02, Math.PI, 'woman', 51);
    return;
  }
  // A raised box on posts, a rail and a roof (V slate, with the team valance).
  const x = 3.0;
  const z = 2.95;
  for (const dx of [-0.7, 0.7])
    for (const dz of [-0.35, 0.35])
      k.box(0.1, level >= 5 ? 2.3 : 0.7, 0.1, TIMBER_DARK, x + dx, level >= 5 ? 1.15 : 0.35, z + dz);
  k.box(1.6, 0.1, 0.85, PLANK, x, 0.7, z);
  k.box(1.6, 0.4, 0.05, TIMBER, x, 0.95, z - 0.42);
  for (let i = 0; i < 3; i++) k.box(0.4, 0.06, 0.22, TIMBER, x + 0.95, 0.12 + i * 0.22, z + 0.1);
  const seatY = 0.75;
  for (const [dx, look, seed] of [
    [-0.4, 'woman', 52],
    [0.35, 'labourer', 53],
  ] as const) {
    const p = yardPerson({ job: 'sit', look, x: x + dx, z: z - 0.1, yaw: Math.PI, seed, team });
    p.position.y = seatY - 0.4;
    k.attach(p);
    k.box(0.5, 0.06, 0.25, TIMBER, x + dx, seatY + 0.02, z + 0.02);
  }
  if (level >= 5) {
    k.box(1.9, 0.07, 1.1, SLATE, x, 2.35, z, [0.15, 0, 0]);
    k.box(1.9, 0.18, 0.04, team, x, 2.22, z - 0.56);
    k.cyl(0.03, 1.6, TIMBER_DARK, x + 1.0, 3.0, z + 0.3, undefined, 5);
    k.box(0.5, 0.3, 0.02, team, x + 1.27, 3.6, z + 0.3);
  }
}

/**
 * The Riding Grounds in five levels (see the module comment):
 * I a picket line and a hide lean-to, a worn oval, a horse led round a tethering post;
 * II three open stalls under thatch, a sanded track, a lunging ring with a horse on the line;
 * III a plank stable barn with half doors and a swinging hay hoist, an inner rail, two jumps,
 * a rider on the track, a tack lean-to, a groom brushing a horse at the trough;
 * IV a longer stable on stone, a farrier's forge with the farrier at his anvil, a white rail, a
 * jump course (cross poles, a painted wall, an oxer), two riders, a judges' stand;
 * V a stone stable with a cupola and weathervane, a water jump, three riders, a roofed judges'
 * box with its flag, banners.
 */
export function ridingGrounds(team: number, horse: HorseVariant): RanchModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(11.0, 0.02, 9.0, 0x6f8a46, 0, 0.01, 0);
  // The ranch's signs: a big horseshoe board hanging out over the corner, a small one on the gate.
  tradeSign(ground, 'horseshoe', { x: 5.45, z: 4.45, height: 3.6, team });
  gateShoe(ground, 0, 4.52);
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(k, FENCES[level - 1] ?? 'rail', PLOT, [-0.65, 0.65]);
    track(k, level >= 2);
    if (level >= 3) innerRail(k, level >= 4);
    k.spread(FX, FZ, (g) => stable(g, team, level));
    k.spread(FX, FZ, (g) => workCorner(g, team, level));
    schooling(k, team, horse, level);
    k.spread(FX, FZ, (g) => watchers(g, team, level));
    k.spread(FX, FZ, (g) => trough(g, -3.4, 2.9, level));
    if (level >= 3) {
      ridden(k, horse, team, 3, 0, 'soldier', 61);
      k.spread(FX, FZ, (g) => hand(g, team, 'tend', -2.7, 2.6, -Math.PI / 2, 'groom', 34));
      k.cyl(0.06, 1.0, TIMBER_DARK, -2.85, 0.5, 2.9, undefined, 6);
    }
    if (level >= 4) ridden(k, horse, team, 1, 8, 'groom', 62);
    if (level >= 5) ridden(k, horse, team, 4, 15, 'soldier', 63);
    // The hay crane by the stable loft, there from the start and better made with the stable.
    hayCrane(k, -4.95, -1.6, level);
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -5.35, 1.3, -4.45, -2.6, 2.6));
  const done = d.done();
  const root = done.root as Group;
  return {
    root,
    // The herd (the ranch's horses) stands nose-in along the stable front, well apart.
    setHorses: paddockHorses(root, horse, team, [
      [-4.2, -2.05, Math.PI + 0.1],
      [-3.25, -2.05, Math.PI - 0.08],
      [-2.3, -2.05, Math.PI + 0.05],
      [-1.35, -2.05, Math.PI - 0.1],
      [-0.4, -2.05, Math.PI + 0.08],
      [0.55, -2.05, Math.PI - 0.05],
    ]),
    setLevel: done.setLevel,
  };
}

/** A small iron horseshoe on the gate's top rail (on the yard's front edge, at x). */
function gateShoe(k: Kit, x: number, z: number): void {
  k.box(0.5, 0.42, 0.05, PLANK, x, 1.75, z);
  k.add(
    new TorusGeometry(0.13, 0.035, 5, 12, Math.PI * 1.25),
    IRON,
    [x, 1.76, z + 0.04],
    [0, 0, -Math.PI * 0.125],
  );
  for (const s of [-1, 1]) k.box(0.05, 0.6, 0.05, TIMBER_DARK, x + s * 0.27, 1.6, z);
}

/**
 * The hay crane (user: "done like the crane for hay, just have it there nice"): a tall post with
 * a braced jib over the loft and a bale swinging on its rope. I–II a rough pole and a rope over a
 * fork; III on a block and tackle; IV–V a squared, roofed crane with a winch drum.
 */
function hayCrane(k: Kit, x: number, z: number, level: number): void {
  const h = level >= 4 ? 3.4 : 3.0;
  const fine = level >= 3;
  // Its jib reaches toward the front, over the free strip beside the track.
  k.group(x, z, -Math.PI / 2, (g) => {
    if (fine) g.box(0.2, h, 0.2, TIMBER_DARK, 0, h / 2, 0);
    else g.cyl(0.09, h, LOGS[0], 0, h / 2, 0, undefined, 7);
    g.box(0.36, 0.2, 0.36, level >= 5 ? STONE : TIMBER_DARK, 0, 0.1, 0);
    // The jib reaching out over the track side, and its brace.
    g.box(1.7, 0.12, 0.12, fine ? TIMBER : LOGS[1], 0.8, h - 0.15, 0);
    g.box(0.08, 1.2, 0.08, TIMBER_DARK, 0.42, h - 0.62, 0, [0, 0, -0.75]);
    if (level >= 4) {
      g.gable(0.5, 0.6, h + 0.02, 0.3, SHINGLE, 0, 0, 'x');
      g.cyl(0.14, 0.4, TIMBER, 0.0, 1.0, 0.28, [Math.PI / 2, 0, 0], 8);
      g.box(0.04, 0.4, 0.04, IRON, 0.18, 1.0, 0.5);
    }
    if (fine) g.cyl(0.07, 0.08, IRON, 1.55, h - 0.28, 0, [Math.PI / 2, 0, 0], 8);
    g.moving(1.55, h - 0.3, 0, { kind: 'swing', axis: 'z', amp: 0.1, period: 3.4 }, (r) => {
      const drop = h * 0.5;
      r.cyl(0.012, drop, 0xc9b48a, 0, -drop / 2, 0, undefined, 4);
      r.box(0.55, 0.38, 0.4, HAY, 0, -drop - 0.19, 0);
      r.box(0.57, 0.04, 0.42, 0xb8963e, 0, -drop - 0.1, 0);
    });
    // Hay waiting at its foot.
    g.box(0.6, 0.4, 0.45, HAY, 1.0, 0.2, -0.3);
  });
}
