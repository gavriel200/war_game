/**
 * Training grounds that grow by changing their gear, not just their house (user, seventh lab
 * batch: "still looks too cramped, can make bigger — and again the props need to evolve, not
 * reused just with a different house/ground; add benches and stuff"; general notes: "props need
 * to evolve with time, add new stuff or change to a more evolved prop — the buddy you hit that
 * moves can be the evolution of a standing one… more animated people with evolutions").
 *
 * Every station has its own form at each level (a straw bundle → a rope-bound pell → a hide
 * manikin with arms → a turning quintain → a spinning wooden man), new stations open as the yard
 * grows, and more people come: a sergeant, sparring pairs, onlookers on the benches.
 *
 * Coordinates are the building's (door side +z); low pieces stay inside the sim footprint
 * (`BUILDING_DEFS.trainingYard` 8 × 6.4 m, `throwingRange` 8.8 × 5.6 m).
 */
import { CylinderGeometry, type Group, type Object3D, SphereGeometry, TorusGeometry } from 'three';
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
  TIMBER_FRESH,
} from './levelKit';
import type { HallModel } from './militaryHalls';
import { tradeSign } from './signs';
import { enclosure, fenceFor, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const STRAW = 0xd9b765;
const STRAW_DARK = 0xb8963e;
const HIDE = 0x8a6a48;
const PLANK = 0xb08a58;
const SAND = 0xc8b088;
const GRASS_WORN = 0x7d8a4a;
const GRAVEL = 0xa39a88;
const ROPE = 0xc9b48a;
const CANVAS = 0xe4d8b8;
const WICKER = 0xb8925a;

function disc(k: Kit, r: number, color: number, x: number, z: number, y = 0.02, seg = 14): void {
  k.add(new CylinderGeometry(r, r, 0.02, seg), color, [x, y, z], undefined, 0.03);
}

function person(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'soldier',
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

function walking(
  k: Kit,
  team: number,
  path: readonly (readonly [number, number])[],
  seed: number,
  carry = false,
  look: YardLook = 'soldier',
): void {
  k.attach(yardPerson({ job: carry ? 'carry' : 'walk', look, path, seed, team }));
}

/** Someone standing on a raised spot (a stand, a deck) `y` m up. */
function raised(k: Kit, team: number, x: number, z: number, y: number, yaw: number, seed: number): void {
  const p = yardPerson({ job: 'idle', look: 'soldier', x, z, yaw, seed, team });
  p.position.y = y;
  k.attach(p);
}

// ------------------------------------------------------------------ seats

/** I: a log rolled up to sit on. */
function logSeat(k: Kit, x: number, z: number, len: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => g.log('x', -len / 2, len / 2, 0.17, 0, 0.17, LOGS[1]));
}

/** II–III: a plank bench on two stumps. */
function plankBench(k: Kit, x: number, z: number, len: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    g.box(len, 0.07, 0.3, PLANK, 0, 0.4, 0);
    for (const dx of [-len / 2 + 0.15, len / 2 - 0.15])
      g.cyl(0.11, 0.37, LOGS[0], dx, 0.185, 0, undefined, 7);
  });
}

/** IV–V: a stepped stand of two benches, the back one higher, with a back rail. */
function stand(
  k: Kit,
  x: number,
  z: number,
  len: number,
  yaw: number,
  roof: number | null,
  team: number,
): void {
  k.group(x, z, yaw, (g) => {
    g.box(len, 0.07, 0.32, PLANK, 0, 0.4, 0.2);
    g.box(len, 0.07, 0.32, PLANK, 0, 0.72, -0.25);
    g.box(len, 0.32, 0.05, TIMBER, 0, 0.56, 0.0);
    for (const dx of [-len / 2 + 0.1, 0, len / 2 - 0.1]) {
      g.box(0.08, 0.4, 0.08, TIMBER_DARK, dx, 0.2, 0.3);
      g.box(0.08, 0.72, 0.08, TIMBER_DARK, dx, 0.36, -0.36);
    }
    g.box(len, 0.06, 0.06, TIMBER_DARK, 0, 1.15, -0.4);
    if (roof !== null) {
      for (const dx of [-len / 2 + 0.05, len / 2 - 0.05]) {
        g.box(0.09, 2.0, 0.09, TIMBER_DARK, dx, 1.0, -0.42);
        g.box(0.09, 1.75, 0.09, TIMBER_DARK, dx, 0.88, 0.38);
      }
      g.box(len + 0.3, 0.06, 1.1, roof, 0, 1.92, -0.02, [0.22, 0, 0]);
      g.box(len + 0.32, 0.16, 0.04, team, 0, 1.75, 0.52);
    }
  });
}

// ------------------------------------------------------------------ striking posts, by level

/** I: a sheaf of straw lashed to a stake. */
function strawBundle(k: Kit, x: number, z: number): void {
  k.cyl(0.04, 1.3, TIMBER_FRESH, x, 0.65, z, undefined, 5);
  k.cyl(0.17, 0.75, STRAW, x, 0.85, z, undefined, 8);
  k.cone(0.19, 0.22, STRAW_DARK, x, 1.32, z, 8);
  for (const y of [0.6, 1.05])
    k.add(new TorusGeometry(0.17, 0.018, 4, 10), ROPE, [x, y, z], [Math.PI / 2, 0, 0]);
}

/** II: a pell, a thick post set in the ground and bound in rope where the blows land. */
function pell(k: Kit, x: number, z: number): void {
  k.cyl(0.15, 1.55, LOGS[0], x, 0.78, z, undefined, 8);
  for (const y of [0.75, 0.95, 1.15])
    k.add(new TorusGeometry(0.155, 0.03, 5, 12), ROPE, [x, y, z], [Math.PI / 2, 0, 0]);
  k.box(0.32, 0.06, 0.32, TIMBER_DARK, x, 0.04, z);
  litter(k, x, z + 0.3, 0.25, TIMBER_FRESH, 4, x);
}

/** III: a manikin: a hide-sewn straw body on a post, arms on a crossbar, a bucket for a helm. */
function manikin(k: Kit, team: number, x: number, z: number, armoured: boolean): void {
  k.cyl(0.05, 1.0, TIMBER_DARK, x, 0.5, z, undefined, 6);
  k.add(new CylinderGeometry(0.17, 0.2, 0.6, 9), armoured ? 0x8a8a8a : HIDE, [x, 1.25, z]);
  k.box(0.85, 0.08, 0.08, TIMBER, x, 1.45, z);
  for (const s of [-1, 1]) k.cyl(0.06, 0.32, armoured ? IRON : HIDE, x + s * 0.42, 1.32, z, undefined, 6);
  k.add(new SphereGeometry(0.13, 8, 6), armoured ? IRON : STRAW, [x, 1.68, z]);
  if (armoured) k.add(new CylinderGeometry(0.15, 0.15, 0.05, 10), IRON, [x, 1.75, z]);
  else k.add(new CylinderGeometry(0.11, 0.13, 0.13, 8), 0x6a4a30, [x, 1.8, z]);
  k.box(0.3, 0.32, 0.04, team, x, 1.25, z + 0.19);
  for (const dx of [-0.2, 0.2]) k.box(0.06, 0.2, 0.06, TIMBER_DARK, x + dx, 0.1, z, [0, 0, dx * 1.8]);
}

/** IV: a quintain: a post with an arm that turns when struck, a shield one end, a sandbag the other. */
function quintain(k: Kit, team: number, x: number, z: number, phase: number): void {
  k.cyl(0.1, 1.6, TIMBER_DARK, x, 0.8, z, undefined, 7);
  k.box(0.5, 0.1, 0.5, STONE_DARK, x, 0.05, z);
  k.moving(
    x,
    1.55,
    z,
    { kind: 'swing', axis: 'y', amp: 0.9, period: 2.6 },
    (a) => {
      a.box(1.5, 0.07, 0.07, TIMBER, 0, 0.05, 0);
      a.add(new CylinderGeometry(0.22, 0.22, 0.04, 12), team, [-0.7, -0.05, 0.03], [Math.PI / 2, 0, 0]);
      a.add(new SphereGeometry(0.05, 6, 4), GOLD, [-0.7, -0.05, 0.06]);
      a.cyl(0.006, 0.35, ROPE, 0.72, -0.15, 0, undefined, 3);
      a.add(new SphereGeometry(0.12, 7, 5), 0x9a7a50, [0.72, -0.38, 0]);
    },
    phase,
  );
}

/** V: a wooden man: three arms that turn on a post, swinging back at the one who strikes. */
function woodenMan(k: Kit, team: number, x: number, z: number, phase: number): void {
  k.cyl(0.14, 1.7, TIMBER_DARK, x, 0.85, z, undefined, 8);
  k.box(0.6, 0.18, 0.6, STONE, x, 0.09, z);
  k.add(new TorusGeometry(0.15, 0.025, 5, 12), IRON, [x, 0.7, z], [Math.PI / 2, 0, 0]);
  k.moving(
    x,
    1.15,
    z,
    { kind: 'spin', axis: 'y', speed: 0.9 },
    (a) => {
      a.add(new CylinderGeometry(0.17, 0.17, 0.5, 9), 0x8a8a8a, [0, 0.0, 0]);
      for (let i = 0; i < 3; i++) {
        const t = (i / 3) * Math.PI * 2;
        a.box(0.55, 0.06, 0.06, TIMBER, Math.cos(t) * 0.42, 0.1 - i * 0.12, Math.sin(t) * 0.42, [0, -t, 0]);
        a.add(new SphereGeometry(0.06, 6, 4), IRON, [Math.cos(t) * 0.7, 0.1 - i * 0.12, Math.sin(t) * 0.7]);
      }
      a.add(new SphereGeometry(0.14, 8, 6), IRON, [0, 0.42, 0]);
      a.box(0.26, 0.24, 0.03, team, 0, 0.0, 0.18);
    },
    phase,
  );
}

// ------------------------------------------------------------------ the quarters, by level

/** The soldiers' quarters across the back left, a new building every level. */
function quarters(k: Kit, team: number, level: number): void {
  const cx = -2.15;
  const cz = -2.45;
  if (level === 1) {
    // Two tents and a fire ring with log seats.
    for (const [x, c] of [
      [-3.15, CANVAS],
      [-1.95, team],
    ] as const) {
      k.group(x, -2.45, 0, (g) => {
        for (const s of [-1, 1]) g.box(0.95, 0.04, 1.2, c, s * 0.3, 0.45, 0, [0, 0, -s * 1.0]);
        g.box(0.04, 0.95, 0.04, TIMBER_DARK, 0, 0.48, 0.62);
        g.box(0.4, 0.55, 0.02, 0x3a2a1a, 0, 0.28, 0.6);
      });
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      k.stone(0.08, -0.95 + Math.cos(a) * 0.28, 0.05, -2.3 + Math.sin(a) * 0.28, STONE_DARK);
    }
    k.box(0.4, 0.06, 0.06, LOGS[0], -0.95, 0.08, -2.3, [0, 0.6, 0]);
    k.box(0.4, 0.06, 0.06, LOGS[1], -0.95, 0.1, -2.3, [0, -0.6, 0]);
    k.smoke(-0.95, 0.15, -2.3, 0xbfb8aa, 0.6);
    return;
  }
  if (level === 2) {
    // A log hut, a lean-to woodpile against it.
    const w = 2.6;
    const d = 1.3;
    for (let i = 0; i < 6; i++) {
      const y = 0.12 + i * 0.2;
      k.log('x', cx - w / 2, cx + w / 2, y, cz - d / 2, 0.11, LOGS[i % 3] ?? TIMBER);
      k.log('x', cx - w / 2, cx + w / 2, y, cz + d / 2, 0.11, LOGS[(i + 1) % 3] ?? TIMBER);
      k.log('z', cz - d / 2, cz + d / 2, y + 0.1, cx - w / 2 + 0.08, 0.11, LOGS[(i + 2) % 3] ?? TIMBER);
      k.log('z', cz - d / 2, cz + d / 2, y + 0.1, cx + w / 2 - 0.08, 0.11, LOGS[i % 3] ?? TIMBER);
    }
    k.box(0.5, 0.9, 0.05, 0x3a2616, cx + 0.5, 0.45, cz + d / 2 + 0.1);
    k.gable(d + 0.3, w + 0.25, 1.3, 0.7, SHINGLE, cx, cz, 'x');
    k.box(0.15, 0.5, 0.15, STONE_DARK, cx - 0.8, 2.0, cz);
    k.smoke(cx - 0.8, 2.3, cz, 0xc8c4bc, 0.7);
    for (let i = 0; i < 3; i++)
      k.log('z', -1.85, -1.2, 0.1 + i * 0.18, -0.65 - i * 0.03, 0.09, LOGS[i % 3] ?? TIMBER);
    return;
  }
  // III–V: a long barracks, timber-framed (III), on a stone storey with a loft (IV), stone (V).
  const w = 3.1;
  const d = 1.3;
  const h = level >= 4 ? 1.9 : 1.6;
  const stoneTop = level === 3 ? 0.0 : level === 4 ? 0.8 : h;
  if (stoneTop > 0) {
    k.box(w, stoneTop, d, STONE, cx, stoneTop / 2, cz);
    for (let y = 0.27; y < stoneTop; y += 0.27) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
    for (const s of [-1, 1])
      k.box(0.22, stoneTop + 0.02, 0.22, STONE_LIGHT, cx + s * (w / 2), stoneTop / 2, cz + d / 2);
  }
  if (stoneTop < h) {
    const fh = h - stoneTop;
    k.box(w, fh, d, PLASTER, cx, stoneTop + fh / 2, cz);
    for (let i = 0; i <= 4; i++)
      k.box(0.09, fh, d + 0.04, TIMBER_DARK, cx - w / 2 + (w * i) / 4, stoneTop + fh / 2, cz);
    k.box(w + 0.04, 0.09, d + 0.04, TIMBER_DARK, cx, stoneTop + 0.05, cz);
    for (let i = 0; i < 4; i++) {
      const x = cx - w / 2 + (w * (i + 0.5)) / 4;
      k.box(0.06, fh * 0.9, 0.05, TIMBER_DARK, x, stoneTop + fh / 2, cz + d / 2 + 0.02, [
        0,
        0,
        i % 2 ? 0.55 : -0.55,
      ]);
    }
  }
  k.box(0.55, 1.05, 0.06, 0x3a2616, cx + 0.2, 0.53, cz + d / 2 + 0.02);
  k.box(0.65, 0.1, 0.08, team, cx + 0.2, 1.12, cz + d / 2 + 0.04);
  k.window(cx - 0.9, 1.05, cz + d / 2 + 0.02, 'z+', 0.42, level >= 5 ? STONE_DARK : TIMBER_DARK);
  k.window(cx + 1.15, 1.05, cz + d / 2 + 0.02, 'z+', 0.42, level >= 5 ? STONE_DARK : TIMBER_DARK);
  k.gable(d + 0.3, w + 0.25, h, 0.8, level >= 4 ? SLATE : SHINGLE, cx, cz + 0.05, 'x');
  if (level >= 4) {
    // A loft gable with a window over the door, a porch roof on posts.
    k.box(0.8, 0.6, 0.5, PLASTER, cx + 0.2, h + 0.3, cz + d / 2 - 0.15);
    k.gable(0.9, 0.62, h + 0.6, 0.4, SLATE, cx + 0.2, cz + d / 2 - 0.12, 'z');
    k.window(cx + 0.2, h + 0.3, cz + d / 2 + 0.11, 'z+', 0.3);
    for (const dx of [-0.9, 1.3]) k.box(0.08, 1.2, 0.08, TIMBER_DARK, cx + dx, 0.6, cz + d / 2 + 0.45);
    k.box(2.4, 0.05, 0.6, SHINGLE, cx + 0.2, 1.25, cz + d / 2 + 0.25, [0.3, 0, 0]);
  }
  k.box(0.22, 0.7, 0.22, level >= 4 ? STONE_DARK : STONE, cx - 1.1, h + 0.55, cz - 0.15);
  k.smoke(cx - 1.1, h + 0.95, cz - 0.15, 0xc8c4bc, 0.8);
  if (level >= 5) {
    // A round corner tower at the barracks' outer end.
    const tx = -3.55;
    const tz = -2.6;
    k.add(new CylinderGeometry(0.5, 0.55, 2.9, 12), STONE, [tx, 1.45, tz]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(0.16, 0.22, 0.16, STONE_LIGHT, tx + Math.cos(a) * 0.48, 3.0, tz + Math.sin(a) * 0.48, [0, -a, 0]);
    }
    k.window(tx, 2.2, tz + 0.53, 'z+', 0.35, STONE_DARK);
    banner(k, team, cx - 0.9, h - 0.1, cz + d / 2 + 0.04, 0.32, 0.8);
    banner(k, team, cx + 1.15, h - 0.1, cz + d / 2 + 0.04, 0.32, 0.8);
  }
}

// ------------------------------------------------------------------ the armoury corner, by level

function club(k: Kit, x: number, z: number, lean: number): void {
  k.cyl(0.03, 0.75, TIMBER, x, 0.36, z, [lean, 0, 0], 5);
  k.add(new SphereGeometry(0.065, 6, 4), TIMBER_DARK, [x, 0.72, z - Math.sin(lean) * 0.36]);
}

function spear(k: Kit, x: number, z: number, lean: number, h = 1.7): void {
  k.cyl(0.018, h, TIMBER_FRESH, x, h / 2, z, [lean, 0, 0], 4);
  k.cone(0.035, 0.14, IRON, x, h + 0.04, z - Math.sin(lean) * (h / 2), 4);
}

function armourStand(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.cyl(0.035, 1.35, TIMBER_DARK, 0, 0.68, 0, undefined, 5);
    g.box(0.45, 0.05, 0.05, TIMBER_DARK, 0, 1.2, 0);
    g.add(new CylinderGeometry(0.2, 0.24, 0.55, 9), 0x8c8c8c, [0, 0.98, 0]);
    g.add(new SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), IRON, [0, 1.34, 0]);
    g.box(0.06, 0.12, 0.05, IRON, 0, 1.32, 0.11);
    g.box(0.3, 0.04, 0.3, TIMBER_DARK, 0, 0.02, 0);
  });
}

function shield(k: Kit, team: number, x: number, y: number, z: number, painted: boolean, yaw = 0): void {
  k.add(new CylinderGeometry(0.2, 0.2, 0.035, 12), painted ? team : WICKER, [x, y, z], [Math.PI / 2, yaw, 0]);
  k.add(new SphereGeometry(0.045, 6, 4), IRON, [x + Math.sin(yaw) * 0.03, y, z + Math.cos(yaw) * 0.03]);
}

/** The weapons corner at the back right: sticks by a log → a rack → a lean-to → an armoury → stone. */
function armoury(k: Kit, team: number, level: number): void {
  if (level === 1) {
    k.log('x', 1.0, 2.6, 0.16, -2.55, 0.16, LOGS[2]);
    for (let i = 0; i < 6; i++) club(k, 1.15 + i * 0.25, -2.35, -0.5);
    for (let i = 0; i < 6; i++)
      k.stone(0.09, 3.0 + (i % 3) * 0.17, 0.06 + Math.floor(i / 3) * 0.1, -2.5 + (i % 2) * 0.1, STONE_DARK);
    return;
  }
  if (level === 2) {
    // An open rack of poles with clubs and spears, a chopping block for new hafts.
    k.box(1.8, 0.07, 0.07, TIMBER_DARK, 1.9, 1.15, -2.7);
    k.box(1.8, 0.07, 0.07, TIMBER_DARK, 1.9, 0.35, -2.7);
    for (const x of [1.0, 2.8]) k.cyl(0.05, 1.3, TIMBER_DARK, x, 0.65, -2.7, undefined, 6);
    for (let i = 0; i < 5; i++) spear(k, 1.2 + i * 0.35, -2.6, -0.12);
    for (let i = 0; i < 4; i++) club(k, 1.3 + i * 0.4, -2.5, -0.3);
    k.cyl(0.22, 0.45, LOGS[0], 3.35, 0.23, -2.3, undefined, 8);
    k.box(0.04, 0.3, 0.12, IRON, 3.35, 0.55, -2.3, [0, 0, 0.4]);
    litter(k, 3.35, -2.0, 0.35, TIMBER_FRESH, 6, 4);
    return;
  }
  if (level === 3) {
    // A lean-to against the back fence: a sloped roof on posts, shields on its back wall.
    for (const x of [0.8, 3.6]) {
      k.box(0.09, 1.9, 0.09, TIMBER_DARK, x, 0.95, -2.95);
      k.box(0.09, 1.35, 0.09, TIMBER_DARK, x, 0.68, -1.95);
    }
    k.box(2.9, 1.7, 0.06, PLANK, 2.2, 0.85, -2.98);
    k.box(3.1, 0.06, 1.25, SHINGLE, 2.2, 1.65, -2.45, [-0.42, 0, 0]);
    for (let i = 0; i < 4; i++) shield(k, team, 1.1 + i * 0.6, 1.2, -2.92, i % 2 === 0);
    for (let i = 0; i < 6; i++) spear(k, 1.0 + i * 0.25, -2.75, -0.15, 1.5);
    // A grindstone turning in its frame.
    k.box(0.5, 0.5, 0.08, TIMBER_DARK, 3.1, 0.25, -2.0);
    k.box(0.5, 0.5, 0.08, TIMBER_DARK, 3.1, 0.25, -1.7);
    k.moving(3.1, 0.55, -1.85, { kind: 'spin', axis: 'z', speed: 2.4 }, (g) =>
      g.add(new CylinderGeometry(0.25, 0.25, 0.1, 12), STONE_LIGHT, [0, 0, 0], [Math.PI / 2, 0, 0]),
    );
    return;
  }
  // IV–V: an armoury house (plank, then stone), armour stands, an anvil and its armourer.
  const stone = level >= 5;
  const x0 = 1.0;
  const x1 = 3.7;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  const cz = -2.55;
  const d = 0.95;
  const h = 1.5;
  k.box(w, h, d, stone ? STONE : PLANK, cx, h / 2, cz);
  if (stone) for (let y = 0.3; y < h; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
  else for (let x = x0 + 0.2; x < x1; x += 0.24) k.box(0.025, h, d + 0.02, TIMBER_DARK, x, h / 2, cz);
  // A wide door with its leaves open, racks seen inside.
  k.box(1.0, 1.1, 0.04, 0x2a1c10, cx - 0.2, 0.55, cz + d / 2 + 0.01);
  for (const s of [-1, 1])
    k.box(0.5, 1.05, 0.05, TIMBER, cx - 0.2 + s * 0.78, 0.53, cz + d / 2 + 0.2, [0, s * 1.1, 0]);
  for (let i = 0; i < 4; i++) spear(k, cx - 0.55 + i * 0.22, cz + d / 2 - 0.05, -0.05, 1.0);
  k.gable(d + 0.25, w + 0.2, h, 0.6, stone ? SLATE : SHINGLE, cx, cz, 'x');
  for (let i = 0; i < 3; i++) shield(k, team, cx + 0.75, 0.75 + i * 0.32, cz + d / 2 + 0.03, true);
  armourStand(k, 0.75, -1.55, 0.4);
  armourStand(k, 3.6, -1.55, -0.4);
  if (stone) {
    armourStand(k, 1.35, -1.35, 0.2);
    banner(k, team, cx + 0.9, h + 0.35, cz + d / 2 + 0.04, 0.34, 0.9);
    for (let i = 0; i < 3; i++) k.box(0.3, 0.2, 0.25, 0x6a4a30, 3.35 - i * 0.05, 0.1 + i * 0.2, -1.75);
  }
}

// ------------------------------------------------------------------ the sparring ground, by level

/** The sparring ground on the left: a roped square → sand → a log ring → a plank ring → a stone ring. */
function sparring(k: Kit, team: number, level: number): void {
  const cx = -2.1;
  const cz = 0.1;
  if (level === 1) {
    for (const [x, z] of [
      [-1.0, -0.9],
      [1.0, -0.9],
      [1.0, 0.9],
      [-1.0, 0.9],
    ] as const)
      k.box(0.05, 0.45, 0.05, TIMBER_FRESH, cx + x, 0.22, cz + z);
    k.box(2.0, 0.012, 0.012, ROPE, cx, 0.38, cz - 0.9);
    k.box(2.0, 0.012, 0.012, ROPE, cx, 0.38, cz + 0.9);
    k.box(0.012, 0.012, 1.8, ROPE, cx - 1.0, 0.38, cz);
    k.box(0.012, 0.012, 1.8, ROPE, cx + 1.0, 0.38, cz);
    disc(k, 0.7, GRASS_WORN, cx, cz);
    return;
  }
  if (level === 2) {
    disc(k, 0.95, SAND, cx, cz);
    // A wicker pavise to spar against, a basket of practice sticks.
    k.box(0.55, 0.95, 0.05, WICKER, cx - 0.55, 0.5, cz, [0, 0.4, -0.08]);
    k.box(0.04, 0.6, 0.25, TIMBER_DARK, cx - 0.66, 0.3, cz - 0.12, [0.4, 0, 0]);
    k.add(new CylinderGeometry(0.17, 0.14, 0.3, 9), WICKER, [cx + 0.9, 0.15, cz + 0.75]);
    for (let i = 0; i < 4; i++)
      k.cyl(
        0.015,
        0.8,
        TIMBER_FRESH,
        cx + 0.86 + (i % 2) * 0.07,
        0.4,
        cz + 0.72 + i * 0.03,
        [0.15 * (i - 1.5), 0, 0.1],
        4,
      );
    return;
  }
  const r = level === 3 ? 1.0 : 1.05;
  disc(k, r, SAND, cx, cz, 0.02, 16);
  if (level === 3) {
    for (let a = 0; a < 14; a++) {
      const t = (a / 14) * Math.PI * 2;
      if (Math.abs(t - Math.PI * 0.5) < 0.3) continue;
      k.cyl(
        0.06,
        0.22,
        LOGS[a % 3] ?? TIMBER,
        cx + Math.cos(t) * r,
        0.11,
        cz + Math.sin(t) * r,
        undefined,
        6,
      );
    }
  } else if (level === 4) {
    // A raised plank ring: eight boards on their edge, a corner post with a horn.
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      k.box(0.82, 0.3, 0.06, PLANK, cx + Math.cos(t) * r, 0.15, cz + Math.sin(t) * r, [
        0,
        -t + Math.PI / 2,
        0,
      ]);
    }
    k.cyl(0.05, 1.3, TIMBER_DARK, cx + 0.8, 0.65, cz - 0.75, undefined, 6);
    k.add(new CylinderGeometry(0.02, 0.07, 0.3, 7), 0xe8dcc0, [cx + 0.85, 1.15, cz - 0.75], [0, 0, 1.2]);
  } else {
    // A stone kerb with posts and a team rope, sand raked.
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      k.box(0.42, 0.18, 0.2, i % 2 ? STONE : STONE_LIGHT, cx + Math.cos(t) * r, 0.09, cz + Math.sin(t) * r, [
        0,
        -t + Math.PI / 2,
        0,
      ]);
    }
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * Math.PI * 2 + Math.PI / 4;
      k.cyl(0.05, 0.8, TIMBER_DARK, cx + Math.cos(t) * r, 0.4, cz + Math.sin(t) * r, undefined, 6);
    }
    k.add(new TorusGeometry(r, 0.02, 4, 24), team, [cx, 0.7, cz], [Math.PI / 2, 0, 0]);
  }
}

// ------------------------------------------------------------------ the front: obstacles and benches

function hurdle(k: Kit, x: number, z: number, h: number): void {
  for (const dz of [-0.35, 0.35]) k.box(0.06, h, 0.06, TIMBER_DARK, x, h / 2, z + dz);
  k.log('z', z - 0.4, z + 0.4, h - 0.04, x, 0.06, LOGS[1]);
}

/** The obstacle run on the front left: nothing → a balance beam → hurdles → a climbing wall → the full run. */
function obstacles(k: Kit, level: number): void {
  if (level >= 2) {
    // The balance beam: a log on two trestles (kept from II, the run grows round it).
    for (const x of [-3.5, -2.4]) {
      k.box(0.06, 0.4, 0.5, TIMBER_DARK, x, 0.2, 2.45, [0.3, 0, 0]);
      k.box(0.06, 0.4, 0.5, TIMBER_DARK, x, 0.2, 2.45, [-0.3, 0, 0]);
    }
    k.log('x', -3.7, -2.2, 0.42, 2.45, 0.08, LOGS[0]);
  }
  if (level >= 3) {
    hurdle(k, -1.9, 2.0, 0.45);
    hurdle(k, -1.4, 2.0, 0.6);
    hurdle(k, -0.95, 2.0, 0.45);
  }
  if (level >= 4) {
    // A climbing wall of planks with a knotted rope and a step behind.
    k.box(0.9, 1.4, 0.1, PLANK, -2.9, 0.7, 1.75);
    for (const dx of [-0.4, 0.4]) k.box(0.09, 1.5, 0.09, TIMBER_DARK, -2.9 + dx, 0.75, 1.7);
    k.cyl(0.015, 1.2, ROPE, -2.9, 0.8, 1.83, undefined, 4);
    k.box(0.9, 0.5, 0.35, TIMBER, -2.9, 0.25, 1.48);
  }
  if (level >= 5) {
    // A rope frame to swing across, a pit of sand below.
    disc(k, 0.42, SAND, -1.45, 2.75);
    for (const dx of [-0.55, 0.55]) k.cyl(0.05, 1.9, TIMBER_DARK, -1.45 + dx, 0.95, 2.75, undefined, 6);
    k.box(1.2, 0.07, 0.07, TIMBER_DARK, -1.45, 1.88, 2.75);
    k.moving(-1.45, 1.85, 2.75, { kind: 'swing', axis: 'x', amp: 0.35, period: 2.2 }, (g) => {
      g.cyl(0.015, 1.3, ROPE, 0, -0.65, 0, undefined, 4);
      g.add(new SphereGeometry(0.05, 5, 4), ROPE, [0, -1.25, 0]);
    });
  }
}

/** Where the yard sits and watches, front right: logs → a bench → benches and a trough → a stand → a covered stand. */
function seating(k: Kit, team: number, level: number): void {
  if (level === 1) {
    logSeat(k, 2.4, 2.55, 1.1);
    k.add(new CylinderGeometry(0.16, 0.13, 0.28, 9), TIMBER, [3.3, 0.14, 2.6]);
    return;
  }
  if (level === 2) {
    plankBench(k, 2.4, 2.6, 1.4);
    k.add(new CylinderGeometry(0.2, 0.18, 0.48, 10), 0x8a5a34, [3.5, 0.24, 2.6]);
    return;
  }
  if (level === 3) {
    plankBench(k, 2.0, 2.6, 1.4);
    // A water trough with a dipper.
    k.box(1.0, 0.35, 0.36, TIMBER, 3.3, 0.18, 2.6);
    k.box(0.9, 0.02, 0.28, 0x4a7ab8, 3.3, 0.34, 2.6);
    k.cyl(0.015, 0.4, TIMBER_DARK, 3.6, 0.45, 2.6, [0, 0, 0.8], 4);
    return;
  }
  stand(k, 2.35, 2.35, 2.6, Math.PI, level >= 5 ? SLATE : null, team);
}

// ------------------------------------------------------------------ the camp

/**
 * The Training Camp (round 5): the Drill Square grown onto the bigger plot with gear that
 * changes every level. See the module comment; levels:
 * I tents and a fire, straw bundles on stakes, a roped square, clubs by a log, log seats;
 * II a log hut, rope-bound pells, a sand ring with a wicker pavise, a pole rack, a bench, a
 * balance beam, a sergeant walking the line;
 * III a framed barracks, hide manikins with arms, a log-ringed ring with a sparring pair, a
 * lean-to armoury with a turning grindstone, hurdles and a trough, a runner;
 * IV barracks on stone with a loft and porch, a turning quintain among the manikins, a raised
 * plank ring, an armoury house with armour stands and an armourer at his anvil, a climbing
 * wall, a stand of benches with onlookers;
 * V stone barracks with a corner tower, spinning wooden men, armoured manikins, a stone ring,
 * a stone armoury, a rope swing, a covered stand, banners.
 */
/** Training Camp's layouts (user, ninth batch: "still a bit cramped at places, maybe lose the house"). */
export type CampLayout = 'house' | 'open' | 'tents';

/**
 * Tent lines along the back fence instead of the quarters: low ridge tents in a row, more and
 * better each level (two plain tents and a fire → three → a cook's awning → four with a
 * banner pole → striped pavilions round a stone hearth), low enough to see the drill over them.
 */
function tentLines(k: Kit, team: number, level: number): void {
  const n = [2, 3, 3, 4, 4][level - 1] ?? 2;
  const z = -2.85;
  for (let i = 0; i < n; i++) {
    const x = -3.5 + i * 0.95;
    const c = i % 2 ? team : CANVAS;
    const big = level >= 5;
    k.group(x, z, 0, (g) => {
      const w = big ? 0.8 : 0.7;
      for (const s of [-1, 1]) g.box(w, 0.04, 1.1, c, s * 0.26, 0.4, 0, [0, 0, -s * 1.0]);
      g.box(0.04, big ? 1.05 : 0.85, 0.04, TIMBER_DARK, 0, 0.45, 0.56);
      g.box(0.36, 0.5, 0.02, 0x3a2a1a, 0, 0.25, 0.55);
      if (big) {
        for (const s of [-1, 1]) g.box(0.03, 0.62, 0.03, TIMBER_DARK, s * 0.48, 0.3, 0.5);
        g.box(0.03, 0.05, 1.12, team, 0, 0.83, 0);
        g.add(new SphereGeometry(0.05, 6, 4), GOLD, [0, 0.98, 0.56]);
      }
    });
  }
  const fx = -3.5 + n * 0.95 - 0.1;
  if (level >= 5)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(0.14, 0.14, 0.14, STONE_LIGHT, fx + Math.cos(a) * 0.3, 0.07, -2.6 + Math.sin(a) * 0.3);
    }
  else
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      k.stone(0.08, fx + Math.cos(a) * 0.28, 0.05, -2.6 + Math.sin(a) * 0.28, STONE_DARK);
    }
  k.smoke(fx, 0.15, -2.6, 0xbfb8aa, 0.6);
  if (level >= 3) {
    // The cook's awning over a trestle with a pot.
    for (const [px, pz] of [
      [-0.75, -3.25],
      [0.35, -3.25],
      [-0.75, -2.35],
      [0.35, -2.35],
    ] as const)
      k.box(0.05, 1.0, 0.05, TIMBER_DARK, px, 0.5, pz);
    k.box(1.3, 0.04, 1.1, level >= 4 ? team : CANVAS, -0.2, 1.02, -2.8, [0.12, 0, 0]);
    k.box(0.9, 0.05, 0.4, TIMBER, -0.2, 0.55, -2.95);
    k.cyl(0.12, 0.14, IRON, -0.35, 0.65, -2.95, undefined, 8);
  }
  if (level >= 4) {
    k.cyl(0.03, 2.4, TIMBER_DARK, -4.25, 1.2, -2.2, undefined, 6);
    k.moving(-4.25, 2.3, -2.2, { kind: 'swing', axis: 'y', amp: 0.4, period: 3.6 }, (g) =>
      g.box(0.6, 0.3, 0.02, team, 0.32, -0.12, 0),
    );
  }
}

export function trainingCamp(team: number, layout: CampLayout = 'house'): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(9.9, 0.03, 7.9, 0x7a6a48, 0, 0.012, 0);
  // A trodden path from the gate to the quarters.
  ground.box(1.2, 0.02, 4.2, GRAVEL, 0.0, 0.03, 1.9);
  // The sign of the trade: crossed swords on a tall post by the gate.
  tradeSign(ground, 'swords', { x: 4.85, z: 3.85, height: 3.6, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(k, fenceFor(level), { minX: -4.88, maxX: 4.88, minZ: -3.88, maxZ: 3.88 }, [-0.75, 0.75]);
    if (layout === 'house') k.spread(CX, CZ, (g) => quarters(g, team, level));
    else if (layout === 'tents') k.spread(CX, CZ, (g) => tentLines(g, team, level));
    k.spread(CX, CZ, (g) => armoury(g, team, level));
    // With no house the sparring ring takes its corner, leaving the middle of the yard open.
    const ring = (fn: (g: Kit) => void): void => {
      if (layout === 'open') k.spread(CX, CZ, (g) => g.group(-0.15, -2.05, 0, fn));
      else k.spread(CX, CZ, fn);
    };
    ring((g) => sparring(g, team, level));
    k.spread(CX, CZ, (g) => obstacles(g, level));
    k.spread(CX, CZ, (g) => seating(g, team, level));
    // The striking line: five posts in two rows, each level a new kind.
    const posts: readonly (readonly [number, number])[] = [
      [1.1, -1.2],
      [2.2, -1.2],
      [3.3, -1.2],
      [1.65, 0.55],
      [2.75, 0.55],
    ];
    posts.forEach(([x, z], i) => {
      if (level === 1) k.spread(CX, CZ, (g) => strawBundle(g, x, z));
      else if (level === 2) k.spread(CX, CZ, (g) => pell(g, x, z));
      else if (level === 3) k.spread(CX, CZ, (g) => manikin(g, team, x, z, false));
      else if (level === 4) {
        if (i === 1) k.spread(CX, CZ, (g) => quintain(g, team, x, z, 0));
        else k.spread(CX, CZ, (g) => manikin(g, team, x, z, i === 3));
      } else if (i === 1 || i === 4) k.spread(CX, CZ, (g) => woodenMan(g, team, x, z, i * 0.7));
      else k.spread(CX, CZ, (g) => manikin(g, team, x, z, true));
      k.spread(CX, CZ, (g) => disc(g, 0.42, level >= 3 ? SAND : GRASS_WORN, x, z + 0.55));
    });
    // People, more each level.
    if (level >= 2)
      k.spread(CX, CZ, (g) =>
        walking(
          g,
          team,
          [
            [0.15, -1.9],
            [0.15, 1.5],
            [0.3, 1.5],
            [0.3, -1.9],
          ],
          11,
        ),
      );
    if (level === 2) ring((g) => person(g, team, 'strike', -2.15, 0.1, -Math.PI / 2 + 0.3, 3));
    if (level >= 3) {
      ring((g) => person(g, team, 'strike', -2.5, 0.1, Math.PI / 2, 4));
      ring((g) => person(g, team, 'thrust', -1.7, 0.1, -Math.PI / 2, 5));
      k.spread(CX, CZ, (g) =>
        walking(
          g,
          team,
          [
            [-3.8, 2.0],
            [-0.8, 2.0],
            [-0.8, 2.9],
            [-3.8, 2.9],
          ],
          7,
          false,
          'labourer',
        ),
      );
    }
    if (level === 3) k.spread(CX, CZ, (g) => person(g, team, 'sit', 1.7, 2.4, Math.PI, 6));
    if (level >= 4) {
      k.spread(CX, CZ, (g) => person(g, team, 'idle', -0.8, -0.6, -Math.PI / 2, 8));
      k.spread(CX, CZ, (g) => person(g, team, 'pound', 1.75, -1.75, Math.PI * 0.85, 9, 'smith'));
      k.spread(CX, CZ, (g) => person(g, team, 'sit', 1.7, 2.17, Math.PI, 12, 'woman'));
      k.spread(CX, CZ, (g) => person(g, team, 'sit', 2.9, 2.17, Math.PI, 13));
      k.spread(CX, CZ, (g) => person(g, team, 'sit', 2.35, 2.62, Math.PI, 14, 'labourer'));
    }
    if (level >= 5) {
      ring((g) => person(g, team, 'strike', -2.4, -0.6, 0.6, 15));
      ring((g) => person(g, team, 'thrust', -1.9, 0.75, Math.PI - 0.5, 16));
    }
    if (level === 4) k.spread(CX, CZ, (g) => g.attach(propAnvil()));
    d.only(level, k);
  }
  if (layout === 'house')
    for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -4.7, -0.7, -3.8, -2.2, 2.4));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    // Facing the posts, a step in front of each (the first three first).
    drill: [
      { x: 1.38, z: -0.69, yaw: Math.PI, kind: 'clubman' },
      { x: 2.75, z: -0.69, yaw: Math.PI, kind: 'spearman' },
      { x: 4.12, z: -0.69, yaw: Math.PI, kind: 'clubman' },
      { x: 2.06, z: 1.5, yaw: Math.PI, kind: 'spearman' },
      { x: 3.44, z: 1.5, yaw: Math.PI, kind: 'clubman' },
    ],
  };
}

/** The camp's spread (its plot grew from 8 × 6.4 m to 10 × 8 m). */
const CX = 1.25;
const CZ = 1.25;

/** The armourer's anvil on its block (IV; at V it moves inside the stone armoury). */
function propAnvil(): Object3D {
  const k = new Kit();
  k.cyl(0.18, 0.4, LOGS[0], 1.75, 0.2, -1.4, undefined, 8);
  k.box(0.36, 0.12, 0.16, IRON, 1.75, 0.46, -1.4);
  k.box(0.12, 0.08, 0.1, IRON, 1.97, 0.48, -1.4);
  return k.mesh();
}

// ================================================================== the throwing range

/** I: three straw bundles on stakes at the far end. */
function bundleTarget(k: Kit, x: number, z: number): void {
  k.cyl(0.035, 1.1, TIMBER_FRESH, x, 0.55, z, undefined, 5);
  k.cyl(0.2, 0.55, STRAW, x, 0.8, z, [0, 0, Math.PI / 2], 8);
}

/** II: a straw boss, a round mat on a tripod with painted rings. */
function bossTarget(k: Kit, team: number, x: number, z: number, r = 0.42): void {
  for (const a of [0, 2.1, 4.2])
    k.cyl(
      0.03,
      1.2,
      TIMBER_DARK,
      x + Math.cos(a) * 0.15 + 0.12,
      0.55,
      z + Math.sin(a) * 0.2,
      [Math.sin(a) * 0.2, 0, 0.25],
      4,
    );
  k.add(new CylinderGeometry(r, r, 0.16, 14), STRAW, [x, 0.85, z], [0, 0, Math.PI / 2]);
  k.add(new CylinderGeometry(r * 0.66, r * 0.66, 0.02, 14), team, [x - 0.085, 0.85, z], [0, 0, Math.PI / 2]);
  k.add(
    new CylinderGeometry(r * 0.3, r * 0.3, 0.02, 12),
    0xf0e6d0,
    [x - 0.095, 0.85, z],
    [0, 0, Math.PI / 2],
  );
}

/** A javelin stuck in a target, thrown from −x. */
function stuckJavelin(k: Kit, x: number, y: number, z: number, tilt: number): void {
  k.cyl(0.015, 0.9, TIMBER_FRESH, x - 0.4, y, z, [0, 0, Math.PI / 2 + tilt], 4);
}

/** III: a hide deer on a post. */
function deer(k: Kit, x: number, z: number, boar: boolean): void {
  const c = boar ? 0x5a4636 : HIDE;
  k.add(
    new CylinderGeometry(0.17, 0.2, boar ? 0.75 : 0.7, 8),
    c,
    [x, boar ? 0.55 : 0.85, z],
    [Math.PI / 2, 0, 0],
  );
  k.add(new SphereGeometry(0.13, 7, 5), c, [x, boar ? 0.58 : 1.0, z + 0.45]);
  for (const [dx, dz] of [
    [-0.1, -0.25],
    [0.1, -0.25],
    [-0.1, 0.25],
    [0.1, 0.25],
  ] as const)
    k.cyl(0.03, boar ? 0.4 : 0.7, TIMBER_DARK, x + dx, boar ? 0.2 : 0.35, z + dz, undefined, 4);
  if (!boar)
    for (const dx of [-0.07, 0.07]) k.cyl(0.012, 0.25, 0xe8dcc0, x + dx, 1.22, z + 0.42, [0.3, 0, dx * 4], 3);
  else k.cone(0.03, 0.1, 0xf0e6d0, x + 0.08, 0.52, z + 0.6, 4, [Math.PI / 2, 0, 0]);
}

/** III: a target swinging on a gallows frame. */
function swingingTarget(k: Kit, team: number, x: number, z: number): void {
  for (const dz of [-0.6, 0.6]) k.cyl(0.05, 2.0, TIMBER_DARK, x, 1.0, z + dz, undefined, 6);
  k.box(0.08, 0.08, 1.35, TIMBER_DARK, x, 1.98, z);
  k.moving(x, 1.95, z, { kind: 'swing', axis: 'x', amp: 0.5, period: 2.8 }, (g) => {
    g.cyl(0.008, 0.8, ROPE, 0, -0.4, 0, undefined, 3);
    g.add(new CylinderGeometry(0.28, 0.28, 0.08, 12), STRAW, [0, -0.95, 0], [0, 0, Math.PI / 2]);
    g.add(new CylinderGeometry(0.15, 0.15, 0.02, 10), team, [-0.05, -0.95, 0], [0, 0, Math.PI / 2]);
  });
}

/** IV: a target running back and forth along a rail (pulled on a rope by the lad at the end). */
function slidingTarget(k: Kit, team: number, x: number, z0: number, z1: number): void {
  k.box(0.08, 0.06, z1 - z0, TIMBER_DARK, x + 0.2, 0.15, (z0 + z1) / 2);
  k.box(0.08, 0.06, z1 - z0, TIMBER_DARK, x - 0.2, 0.15, (z0 + z1) / 2);
  k.moving(x, 0, (z0 + z1) / 2, { kind: 'slide', axis: 'z', amp: (z1 - z0) / 2 - 0.4, period: 5 }, (g) => {
    g.box(0.5, 0.12, 0.6, TIMBER, 0, 0.24, 0);
    deer(g, 0, -0.1, true);
    g.box(0.1, 0.5, 0.5, team, -0.25, 0.6, 0.05);
  });
}

/** V: pots on posts and hoops hanging that turn in the wind, for the best throwers. */
function potsAndHoops(k: Kit, team: number, x: number, z: number): void {
  for (let i = 0; i < 3; i++) {
    const pz = z - 0.5 + i * 0.5;
    k.cyl(0.035, 1.0 + i * 0.2, TIMBER_DARK, x, 0.5 + i * 0.1, pz, undefined, 5);
    k.add(new CylinderGeometry(0.1, 0.07, 0.18, 8), 0xb0603a, [x, 1.08 + i * 0.2, pz]);
  }
  k.cyl(0.05, 2.1, TIMBER_DARK, x + 0.5, 1.05, z + 1.0, undefined, 6);
  k.box(0.6, 0.06, 0.06, TIMBER_DARK, x + 0.3, 2.05, z + 1.0);
  k.moving(x + 0.05, 2.0, z + 1.0, { kind: 'spin', axis: 'y', speed: 0.7 }, (g) => {
    g.cyl(0.006, 0.4, ROPE, 0, -0.2, 0, undefined, 3);
    g.add(new TorusGeometry(0.25, 0.03, 5, 16), team, [0, -0.65, 0]);
  });
}

/** The range house on the left end, a new building each level. */
function rangeHouse(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // A pole with a bag of stones and a water skin; a log seat.
    k.cyl(0.05, 1.6, TIMBER_DARK, -3.7, 0.8, -1.9, undefined, 6);
    k.add(new SphereGeometry(0.14, 7, 5), 0x9a7a50, [-3.6, 1.2, -1.9]);
    k.add(new SphereGeometry(0.11, 7, 5), HIDE, [-3.8, 1.1, -1.9]);
    logSeat(k, -3.7, -0.9, 1.0, Math.PI / 2);
    return;
  }
  if (level === 2) {
    // A thatched lean-to with javelin bundles leaning under it.
    for (const z of [-2.5, -0.5]) {
      k.box(0.08, 1.6, 0.08, TIMBER_DARK, -4.2, 0.8, z);
      k.box(0.08, 1.15, 0.08, TIMBER_DARK, -3.2, 0.58, z);
    }
    k.box(1.35, 0.14, 2.3, STRAW_DARK, -3.7, 1.42, -1.5, [0, 0, 0.42]);
    for (let i = 0; i < 6; i++) spear(k, -4.1 + (i % 2) * 0.08, -2.3 + i * 0.3, 0.1, 1.3);
    plankBench(k, -3.6, -1.5, 1.4, Math.PI / 2);
    return;
  }
  const w = 1.5;
  const d = 3.0;
  const cx = -3.6;
  const cz = -1.3;
  if (level === 3) {
    // An open shelter on posts: a tally board, a rack, a bench, baskets of sling stones.
    for (const x of [cx - w / 2, cx + w / 2])
      for (const z of [cz - d / 2, cz + d / 2]) k.box(0.1, 1.7, 0.1, TIMBER_DARK, x, 0.85, z);
    k.gable(w + 0.3, d + 0.3, 1.7, 0.6, SHINGLE, cx, cz, 'z');
    k.box(0.06, 0.7, 1.0, PLANK, cx - w / 2 + 0.06, 1.0, cz);
    for (let i = 0; i < 5; i++)
      k.box(0.07, 0.03, 0.03 + i * 0.12, 0xf0e6d0, cx - w / 2 + 0.1, 1.2 - i * 0.1, cz - 0.3 + i * 0.06);
    plankBench(k, cx, cz + 0.9, 1.0, Math.PI / 2);
    for (let i = 0; i < 6; i++) spear(k, cx - 0.4 + (i % 2) * 0.08, cz - 1.3 + i * 0.12, 0.1, 1.3);
    for (const z of [cz - 0.5, cz - 0.1])
      k.add(new CylinderGeometry(0.15, 0.12, 0.25, 9), WICKER, [cx + 0.3, 0.12, z]);
    return;
  }
  // IV–V: a range house with a raised gallery over the line.
  const stone = level >= 5;
  k.box(w, 1.4, d, stone ? STONE : PLASTER, cx - 0.1, 0.7, cz);
  if (!stone)
    for (const z of [cz - d / 2, cz - d / 6, cz + d / 6, cz + d / 2])
      k.box(w + 0.04, 1.4, 0.09, TIMBER_DARK, cx - 0.1, 0.7, z);
  else for (let y = 0.3; y < 1.4; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx - 0.1, y, cz);
  // The gallery deck on top, open to the lane, with a rail and a roof.
  k.box(w + 0.5, 0.1, d + 0.2, PLANK, cx + 0.1, 1.45, cz);
  k.box(0.06, 0.45, d + 0.2, TIMBER, cx + 0.85, 1.72, cz);
  for (const z of [cz - d / 2, cz + d / 2]) {
    k.box(0.1, 1.3, 0.1, TIMBER_DARK, cx + 0.8, 2.1, z);
    k.box(0.1, 1.3, 0.1, TIMBER_DARK, cx - 0.75, 2.1, z);
  }
  k.gable(w + 0.6, d + 0.4, 2.7, 0.55, stone ? SLATE : SHINGLE, cx + 0.05, cz, 'z');
  k.box(0.6, 1.0, 0.05, 0x3a2616, cx + 0.67, 0.5, cz + 0.3, [0, Math.PI / 2, 0]);
  // Stairs up the side.
  for (let i = 0; i < 6; i++)
    k.box(0.4, 0.07, 0.22, TIMBER, cx + 0.25, 0.2 + i * 0.24, cz + d / 2 + 0.85 - i * 0.12);
  raised(k, team, cx + 0.3, cz - 0.4, 1.5, Math.PI / 2, 21);
  if (stone) {
    for (let i = 0; i < 6; i++)
      k.box(0.2, 0.25, 0.2, STONE_LIGHT, cx + 0.85, 1.95, cz - d / 2 + 0.1 + i * 0.56);
    banner(k, team, cx + 0.72, 1.35, cz - 0.9, 0.3, 0.75, Math.PI / 2);
    banner(k, team, cx + 0.72, 1.35, cz + 0.9, 0.3, 0.75, Math.PI / 2);
  }
}

/**
 * The Javelin Grounds (round 4): the Target Lane grown along the bigger range, the targets a new
 * kind each level and further out: I straw bundles on stakes, a pole with a bag of stones;
 * II painted straw bosses on tripods, bales behind, a thatched lean-to, a bench, the instructor
 * walking the line; III a target swinging on a gallows, a hide deer, an earth bank, an open
 * shelter with a tally board, a lad who walks out for the javelins; IV a boar running on a rail,
 * stone butts, distance posts, a range house with a gallery and its master on it, onlookers on
 * a stand; V pots on posts and a turning hoop, a crenellated backstop, a stone range house,
 * banners. The fence grows: rope, wattle, rails, palisade, stone.
 */
export function javelinGrounds(team: number): HallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(10.7, 0.03, 6.7, 0x6f8a46, 0, 0.012, 0);
  ground.box(0.08, 0.04, 5.8, 0xe8dcc0, -2.45, 0.03, 0.1);
  // The sign of the trade: a target board on a tall post by the gate, every level (user: "always
  // have the base targets as an easy way to understand what building it is").
  tradeSign(ground, 'target', { x: 5.25, z: 3.25, height: 3.6, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(k, fenceFor(level), { minX: -5.28, maxX: 5.28, minZ: -3.28, maxZ: 3.28 }, [-1.6, -0.2]);
    k.spread(RX, RZ, (g) => rangeHouse(g, team, level));
    // The base targets: three big round butts down the lane at every level, better made each time.
    const butts: readonly (readonly [number, number])[] = [
      [2.2, -1.9],
      [3.4, 0.0],
      [2.4, 1.9],
    ];
    butts.forEach(([x, z], i) => {
      if (level === 1) strawButt(k, x, z);
      else bossTarget(k, team, x, z, level >= 4 ? 0.52 : 0.46);
      if (level >= 2 && i !== 1) stuckJavelin(k, x - 0.1, 0.9, z + 0.1, 0.12);
    });
    if (level === 1) for (const z of [-0.95, 0.95]) bundleTarget(k, 1.4, z);
    if (level === 2) for (let i = 0; i < 6; i++) k.box(0.6, 0.4, 0.45, STRAW, 4.6, 0.2, -2.3 + i * 0.9);
    if (level === 3) {
      k.spread(RX, RZ, (g) => swingingTarget(g, team, 1.6, -0.6));
      // An earth bank behind, turfed.
      k.box(0.8, 0.7, 6.0, 0x6a5a3a, 4.75, 0.3, 0, [0, 0, 0.2]);
      k.box(0.7, 0.06, 6.0, 0x6f8a46, 4.6, 0.68, 0);
      k.spread(RX, RZ, (g) => raisedStand(g, -2.6, 2.0));
      k.spread(RX, RZ, (g) => raised(g, team, -2.6, 2.0, 0.6, Math.PI / 2, 26));
    }
    if (level >= 4) {
      k.spread(RX, RZ, (g) => swingingTarget(g, team, 1.3, -0.9));
      k.spread(RX, RZ, (g) => slidingTarget(g, team, 3.2, -2.3, 2.3));
      // Distance posts down the lane.
      for (const x of [0, 1.2, 2.4])
        for (const z of [-2.85, 2.85]) {
          k.cyl(0.04, 0.6, 0xe8dcc0, x, 0.3, z, undefined, 5);
          k.box(0.12, 0.08, 0.02, team, x, 0.55, z + (z < 0 ? 0.04 : -0.04));
        }
      k.spread(RX, RZ, (g) => stand(g, 0.9, 2.15, 2.2, Math.PI, level >= 5 ? SLATE : null, team));
      k.spread(RX, RZ, (g) => person(g, team, 'sit', 0.4, 1.97, Math.PI, 27, 'woman'));
      k.spread(RX, RZ, (g) => person(g, team, 'sit', 1.4, 1.97, Math.PI, 28, 'labourer'));
      k.spread(RX, RZ, (g) => person(g, team, 'sit', 0.9, 2.42, Math.PI, 29));
    }
    // The range master walks behind the line, watching (no more carriers: they read as wood).
    if (level >= 2)
      walking(
        k,
        team,
        [
          [-4.0, -2.4],
          [-4.0, 2.4],
          [-3.9, 2.4],
          [-3.9, -2.4],
        ],
        24,
      );
    if (level === 4) {
      for (let i = 0; i < 11; i++)
        k.box(0.5, 0.75, 0.55, i % 2 ? STONE : STONE_DARK, 4.85, 0.37, -2.75 + i * 0.55);
    }
    if (level >= 5) {
      k.spread(RX, RZ, (g) => potsAndHoops(g, team, 3.4, 1.0));
      // A crenellated backstop wall.
      k.box(0.4, 1.4, 6.1, STONE, 4.95, 0.7, 0);
      for (let i = 0; i < 11; i++) k.box(0.42, 0.25, 0.32, STONE_LIGHT, 4.95, 1.5, -2.85 + i * 0.57);
      for (let i = 0; i < 3; i++) k.box(0.04, 0.5, 0.35, team, 4.74, 0.9, -1.9 + i * 1.9);
    }
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -5.2, -3.6, -3.35, 0.2, 2.6));
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    // Well apart on the line, so throws don't clip each other.
    drill: [
      { x: -2.8, z: -2.1, yaw: Math.PI / 2, kind: 'javelineer' },
      { x: -2.8, z: -0.7, yaw: Math.PI / 2, kind: 'slinger' },
      { x: -2.8, z: 0.7, yaw: Math.PI / 2, kind: 'javelineer' },
      { x: -2.8, z: 2.1, yaw: Math.PI / 2, kind: 'slinger' },
    ],
  };
}

/** The range's spread (its plot grew from 8.8 × 5.6 m to 10.8 × 6.8 m). */
const RX = 5.4 / 4.4;
const RZ = 3.4 / 2.8;

/** I: the first base target, a big round straw butt on a trestle (painted rings come at II). */
function strawButt(k: Kit, x: number, z: number): void {
  for (const dz of [-0.3, 0.3]) k.box(0.06, 0.9, 0.06, TIMBER_FRESH, x + 0.15, 0.45, z + dz, [0, 0, 0.25]);
  k.add(new CylinderGeometry(0.46, 0.46, 0.3, 14), STRAW, [x, 0.85, z], [0, 0, Math.PI / 2]);
  for (const r of [0.47, 0.3])
    k.add(new TorusGeometry(r, 0.025, 4, 16), STRAW_DARK, [x - 0.15, 0.85, z], [0, Math.PI / 2, 0]);
}

/** A small raised stand for the range master (III). */
function raisedStand(k: Kit, x: number, z: number): void {
  k.box(0.7, 0.6, 0.7, TIMBER, x, 0.3, z);
  for (const dx of [-0.3, 0.3])
    for (const dz of [-0.3, 0.3]) k.box(0.07, 0.62, 0.07, TIMBER_DARK, x + dx, 0.31, z + dz);
  for (let i = 0; i < 3; i++) k.box(0.4, 0.06, 0.18, TIMBER_DARK, x + 0.45, 0.1 + i * 0.18, z);
}
