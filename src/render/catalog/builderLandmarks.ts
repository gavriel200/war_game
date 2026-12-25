/**
 * The Builder's Yard's main pieces (user, ninth lab batch, on Carpenters' Shed: "it's still
 * looking a bit too much like the wood work thing, please try to add one main prop there that
 * would set it apart and think maybe a better way to show it all").
 *
 * Three ideas, each one big piece of masonry work that grows with the yard's levels, so the yard
 * reads as builders (stone, mortar, lifting) and never as woodcutters:
 * - an arch on its timber centring, from setting out to a finished gateway;
 * - a stone house going up, course by course, in its scaffolding, roofed at V;
 * - the great crane, from sheerlegs to a treadwheel crane lifting blocks onto a wall.
 * Each is drawn around (0, 0) facing +z, about 2.4 × 2.2 m.
 */
import { ExtrudeGeometry, Shape, TorusGeometry, Vector2 } from 'three';
import {
  IRON,
  type Kit,
  LOGS,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import { yardPerson } from './yardPeople';

const ROPE = 0xc9b48a;
const MORTAR = 0xd8d0bc;
const TILE = 0xa0583a;

export type BuilderLandmark = 'arch' | 'house' | 'crane';

function mason(k: Kit, team: number, x: number, z: number, yaw: number, seed: number, y = 0): void {
  const p = yardPerson({ job: 'hammer', look: 'labourer', x, z, yaw, seed, team });
  p.position.y = y;
  k.attach(p);
}

/** A cut block (sometimes with a mortar line on top). */
function block(k: Kit, x: number, y: number, z: number, w = 0.42, h = 0.24, d = 0.3, c = STONE_LIGHT): void {
  k.box(w, h, d, c, x, y + h / 2, z);
}

/** Setting-out stakes and string lines round a rectangle. */
function settingOut(k: Kit, x0: number, x1: number, z0: number, z1: number): void {
  for (const [x, z] of [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ] as const)
    k.box(0.05, 0.45, 0.05, TIMBER_FRESH, x, 0.22, z);
  k.box(x1 - x0, 0.01, 0.01, ROPE, (x0 + x1) / 2, 0.38, z0);
  k.box(x1 - x0, 0.01, 0.01, ROPE, (x0 + x1) / 2, 0.38, z1);
  k.box(0.01, 0.01, z1 - z0, ROPE, x0, 0.38, (z0 + z1) / 2);
  k.box(0.01, 0.01, z1 - z0, ROPE, x1, 0.38, (z0 + z1) / 2);
}

// ---------------------------------------------------------------- the arch

const PIER_X = 0.95;
const PIER_H = 1.3;
const ARCH_R = 0.95;

/** A pier up to `h`, coursed. */
function pier(k: Kit, x: number, h: number): void {
  k.box(0.42, h, 0.5, STONE, x, h / 2, 0);
  for (let y = 0.24; y < h; y += 0.24) k.box(0.44, 0.02, 0.52, MORTAR, x, y, 0);
  k.box(0.52, 0.1, 0.58, STONE_DARK, x, 0.05, 0);
}

/** The arch stones from `from` to `to` (0 … 8, 4 the keystone). */
function voussoirs(k: Kit, from: number, to: number): void {
  const n = 9;
  for (let i = from; i <= to; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const key = i === 4;
    k.box(
      key ? 0.3 : 0.26,
      key ? 0.46 : 0.38,
      0.5,
      key ? 0xd8d0bc : STONE_LIGHT,
      Math.cos(a) * ARCH_R,
      PIER_H + Math.sin(a) * ARCH_R,
      0,
      [0, 0, a - Math.PI / 2],
    );
  }
}

/** The timber centring the arch is built on: a ribbed half-ring on legs. */
function centring(k: Kit): void {
  const r = ARCH_R - 0.24;
  for (const z of [-0.18, 0.18]) {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI;
      k.box(0.3, 0.06, 0.06, TIMBER_FRESH, Math.cos(a) * r, PIER_H + Math.sin(a) * r, z, [
        0,
        0,
        a + Math.PI / 2,
      ]);
    }
    k.box(r * 2, 0.08, 0.08, TIMBER, 0, PIER_H, z);
  }
  for (const x of [-0.45, 0, 0.45]) k.box(0.07, PIER_H, 0.07, TIMBER, x, PIER_H / 2, 0);
  k.box(0.08, 0.5, 0.08, TIMBER, 0, PIER_H + 0.25, 0);
  // Wedges under the legs, to strike the centring when the arch stands.
  for (const x of [-0.45, 0, 0.45]) k.box(0.16, 0.06, 0.12, TIMBER_DARK, x, 0.03, 0);
}

function archWorks(k: Kit, team: number, level: number): void {
  if (level === 1) {
    settingOut(k, -1.2, 1.2, -0.3, 0.3);
    pier(k, -PIER_X, 0.48);
    pier(k, PIER_X, 0.24);
    for (let i = 0; i < 4; i++) block(k, 0.0 + (i % 2) * 0.46, Math.floor(i / 2) * 0.24, 0.75);
    mason(k, team, 0.55, 0.45, Math.PI / 2 + 0.3, 21);
    return;
  }
  pier(k, -PIER_X, PIER_H);
  pier(k, PIER_X, PIER_H);
  if (level <= 4) centring(k);
  if (level === 3) {
    voussoirs(k, 0, 2);
    voussoirs(k, 6, 8);
  }
  if (level >= 4) voussoirs(k, 0, 8);
  if (level >= 5) {
    // The spandrels filled to a level top, a coping and the team's banner under the arch.
    for (const s of [-1, 1]) {
      k.box(0.55, 0.75, 0.5, STONE, s * 0.95, PIER_H + 0.38, 0);
      k.box(0.3, 0.35, 0.5, STONE, s * 0.55, PIER_H + 0.78, 0);
    }
    k.box(2.5, 0.14, 0.6, STONE_DARK, 0, PIER_H + ARCH_R + 0.3, 0);
    for (let i = 0; i < 5; i++) k.box(0.28, 0.24, 0.5, STONE, -1.0 + i * 0.5, PIER_H + ARCH_R + 0.49, 0);
    k.box(0.5, 0.65, 0.02, team, 0, PIER_H + 0.35, 0.18);
    k.box(0.12, 0.12, 0.03, 0xe2b64a, 0, PIER_H + 0.4, 0.2);
  }
  // A mason on the scaffold beside the arch (III–IV), a block waiting.
  if (level >= 3 && level <= 4) {
    for (const [x, z] of [
      [1.25, -0.35],
      [1.6, -0.35],
      [1.25, 0.35],
      [1.6, 0.35],
    ] as const)
      k.box(0.06, 1.25, 0.06, TIMBER_FRESH, x, 0.62, z);
    k.box(0.5, 0.05, 0.8, TIMBER, 1.42, 1.25, 0);
    mason(k, team, 1.42, 0.05, -Math.PI / 2, 22, 1.27);
    block(k, 1.45, 1.28, -0.25, 0.26, 0.2, 0.25);
  }
  if (level === 2) mason(k, team, -0.3, 0.55, Math.PI, 23);
  block(k, -1.6, 0, 0.6);
  block(k, -1.6, 0.24, 0.6, 0.36);
  if (level >= 4) mason(k, team, -1.6, 0.15, 0, 24);
}

// ---------------------------------------------------------------- the house going up

const HX = 1.0;
const HZ = 0.7;
const WALL = 0.24;

/** A coursed wall run from (x0, z0) to (x1, z1), `h` high. */
function wallRun(k: Kit, x0: number, z0: number, x1: number, z1: number, h: number): void {
  if (h <= 0) return;
  const len = Math.hypot(x1 - x0, z1 - z0);
  const yaw = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
  k.group((x0 + x1) / 2, (z0 + z1) / 2, yaw, (g) => {
    g.box(len, h, WALL, STONE, 0, h / 2, 0);
    for (let y = 0.25; y < h - 0.05; y += 0.25) g.box(len + 0.01, 0.02, WALL + 0.02, MORTAR, 0, y, 0);
  });
}

/** Putlog scaffolding along the front, `lifts` decks high. */
function frontScaffold(k: Kit, lifts: number): void {
  const z = HZ + 0.45;
  const top = lifts * 0.95 + 0.4;
  for (const x of [-HX - 0.1, 0, HX + 0.1]) {
    k.box(0.06, top, 0.06, TIMBER_FRESH, x, top / 2, z);
    k.box(0.06, top, 0.06, TIMBER_FRESH, x, top / 2, z - 0.32);
  }
  for (let l = 1; l <= lifts; l++) {
    const y = l * 0.95;
    k.box(HX * 2 + 0.4, 0.05, 0.42, TIMBER, 0, y, z - 0.16);
    k.box(HX * 2 + 0.4, 0.05, 0.05, TIMBER_FRESH, 0, y + 0.45, z);
  }
  // A ladder up to the first deck.
  for (const s of [-1, 1]) k.box(0.05, 1.3, 0.05, TIMBER, HX + 0.45 + s * 0.16, 0.6, z + 0.15, [-0.25, 0, 0]);
  for (let y = 0.2; y < 1.15; y += 0.25)
    k.box(0.32, 0.03, 0.04, TIMBER_DARK, HX + 0.45, y, z + 0.15 - y * 0.25);
}

function houseWorks(k: Kit, team: number, level: number): void {
  const h = [0.12, 0.6, 1.15, 1.75, 1.95][level - 1] ?? 0.12;
  if (level === 1) settingOut(k, -HX - 0.15, HX + 0.15, -HZ - 0.15, HZ + 0.15);
  // Back and sides full; the front left open for the door (and lower until V).
  wallRun(k, -HX, -HZ, HX, -HZ, h);
  wallRun(k, -HX, -HZ, -HX, HZ, h);
  wallRun(k, HX, -HZ, HX, HZ, h);
  wallRun(k, -HX, HZ, -0.3, HZ, h);
  wallRun(k, 0.3, HZ, HX, HZ, h);
  if (level >= 4) {
    // Window openings (a dark reveal) and the door lintel.
    k.box(0.3, 0.4, 0.04, 0x2e231a, -0.65, 1.2, HZ + WALL / 2 + 0.005);
    k.box(0.3, 0.4, 0.04, 0x2e231a, 0.65, 1.2, HZ + WALL / 2 + 0.005);
    k.box(0.8, 0.16, WALL + 0.04, STONE_LIGHT, 0, 1.35, HZ);
    k.box(0.6, Math.max(0, h - 1.43), WALL, STONE, 0, 1.43 + (h - 1.43) / 2, HZ);
  }
  if (level >= 2 && level <= 4) frontScaffold(k, level === 4 ? 2 : 1);
  if (level >= 5) {
    // Roofed and finished: gables, a tiled roof, a door, a chimney, the scaffold struck.
    const half = HZ + WALL / 2;
    const tri = new Shape([new Vector2(-half, 0), new Vector2(half, 0), new Vector2(0, 0.78)]);
    for (const s of [-1, 1])
      k.add(
        new ExtrudeGeometry(tri, { depth: WALL, bevelEnabled: false })
          .translate(0, 0, -WALL / 2)
          .rotateY(Math.PI / 2),
        STONE,
        [s * HX, h, 0],
      );
    k.gable(HZ * 2 + 0.5, HX * 2 + 0.3, h, 0.8, TILE, 0, 0, 'x');
    k.box(0.5, 1.15, 0.05, 0x3a2616, 0, 0.58, HZ + WALL / 2 + 0.01);
    k.box(0.3, 0.9, 0.3, STONE, HX - 0.3, h + 0.6, -0.2);
    k.box(0.36, 0.08, 0.36, STONE_DARK, HX - 0.3, h + 1.06, -0.2);
    // The topping-out bough and the team's flag on the ridge.
    k.cyl(0.02, 0.9, TIMBER_DARK, -HX + 0.2, h + 1.1, 0, undefined, 5);
    k.box(0.4, 0.26, 0.02, team, -HX + 0.42, h + 1.4, 0);
  }
  // A mortar trough with a man mixing; blocks waiting; masons at the wall top.
  k.box(0.6, 0.18, 0.36, TIMBER, -1.55, 0.09, 0.9);
  k.box(0.52, 0.04, 0.28, MORTAR, -1.55, 0.17, 0.9);
  if (level <= 4) {
    for (let i = 0; i < 3; i++) block(k, 1.4, i * 0.24, -0.4 + (i % 2) * 0.05, 0.36);
    mason(k, team, -1.55, 0.45, Math.PI, 31);
  }
  if (level >= 2 && level <= 4) mason(k, team, -0.5, HZ + 0.3, Math.PI, 32, level === 4 ? 0.98 : 0.98);
  if (level === 4) mason(k, team, 0.6, HZ + 0.3, Math.PI, 33, 1.93);
  if (level === 1) mason(k, team, 0.2, 0.25, Math.PI, 34);
}

// ---------------------------------------------------------------- the great crane

/** The load on the rope, rising and falling: a cut block in a lewis. */
function load(k: Kit, x: number, top: number, z: number, drop: number): void {
  k.moving(x, top, z, { kind: 'slide', axis: 'y', amp: drop * 0.35, period: 7 }, (g) => {
    g.box(0.012, drop, 0.012, ROPE, 0, -drop / 2, 0);
    g.box(0.06, 0.12, 0.06, IRON, 0, -drop - 0.04, 0);
    g.box(0.42, 0.26, 0.32, STONE_LIGHT, 0, -drop - 0.24, 0);
  });
}

/** A treadwheel turning on its frame (radius r), along z, at (x, z). */
function treadwheel(k: Kit, x: number, z: number, r: number): void {
  for (const s of [-1, 1]) {
    k.box(0.1, r + 0.35, 0.1, TIMBER_DARK, x, (r + 0.35) / 2, z + s * (r + 0.1));
    k.box(0.1, 0.1, 0.6, TIMBER_DARK, x, 0.05, z + s * (r + 0.1));
  }
  k.box(0.08, 0.08, r * 2 + 0.3, TIMBER_DARK, x, r + 0.1, z);
  k.moving(x, r + 0.1, z, { kind: 'spin', axis: 'x', speed: 0.55 }, (g) => {
    for (const side of [-0.28, 0.28]) {
      g.add(new TorusGeometry(r, 0.04, 4, 18), TIMBER, [side, 0, 0], [0, Math.PI / 2, 0]);
      for (let i = 0; i < 4; i++)
        g.box(0.04, r * 2, 0.04, TIMBER_DARK, side, 0, 0, [(i / 4) * Math.PI, 0, 0]);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.box(0.6, 0.03, 0.14, TIMBER_FRESH, 0, Math.sin(a) * r, Math.cos(a) * r, [a, 0, 0]);
    }
  });
}

function craneWorks(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // Sheerlegs: two poles leaning together over a block, a windlass and a man at it.
    for (const s of [-1, 1]) k.box(0.09, 2.5, 0.09, LOGS[0], s * 0.35, 1.2, 0, [0, 0, s * 0.16]);
    k.box(0.06, 2.0, 0.06, LOGS[1], 0, 1.0, -0.6, [0.32, 0, 0]);
    load(k, 0, 2.35, 0, 1.4);
    k.box(0.06, 0.6, 0.6, TIMBER_DARK, 0.8, 0.3, 0);
    k.cyl(0.08, 0.6, LOGS[2], 0.8, 0.5, 0, [Math.PI / 2, 0, 0], 7);
    mason(k, team, 1.15, 0.0, -Math.PI / 2, 41);
    block(k, -0.9, 0, 0.5);
    return;
  }
  const big = level >= 4;
  const mastH = [0, 2.8, 3.3, 3.8, 4.2][level - 1] ?? 3;
  const jib = big ? 2.0 : 1.6;
  // The mast on a timber cross foot (stone from V), the jib turning slowly over the yard.
  if (level >= 5) k.box(0.9, 0.5, 0.9, STONE, -0.6, 0.25, 0);
  else for (const r of [0, Math.PI / 2]) k.box(1.2, 0.12, 0.14, TIMBER_DARK, -0.6, 0.06, 0, [0, r, 0]);
  k.box(0.2, mastH, 0.2, TIMBER_DARK, -0.6, mastH / 2, 0);
  for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
    k.group(-0.6, 0, r, (g) => g.box(0.07, 1.2, 0.07, TIMBER, 0.32, 0.5, 0, [0, 0, 0.6]));
  k.moving(-0.6, mastH, 0, { kind: 'swing', axis: 'y', amp: 0.5, period: 14, base: 0.2 }, (g) => {
    g.box(jib + 0.6, 0.14, 0.14, TIMBER, jib / 2 - 0.1, 0, 0);
    g.box(0.07, Math.hypot(jib * 0.7, 0.9), 0.07, TIMBER, jib * 0.35, -0.45, 0, [
      0,
      0,
      -Math.atan2(jib * 0.7, 0.9),
    ]);
    g.box(0.4, 0.3, 0.3, STONE_DARK, -0.55, 0.05, 0);
    load(g, jib + 0.05, 0, 0, mastH - 0.9);
  });
  if (level === 2) {
    // A windlass at the foot, two men at its handles.
    k.box(0.06, 0.6, 0.6, TIMBER_DARK, -0.6, 0.3, 0.7);
    k.cyl(0.08, 0.6, LOGS[2], -0.6, 0.5, 0.7, [0, 0, Math.PI / 2], 7);
    mason(k, team, -1.05, 0.7, Math.PI / 2, 42);
  } else {
    treadwheel(k, -1.55, 0.2, big ? 0.85 : 0.72);
    mason(k, team, 0.2, 0.75, Math.PI, 43);
  }
  // A wall the crane builds, higher each level.
  const wh = [0, 0.48, 0.72, 0.96, 1.2][level - 1] ?? 0.5;
  k.box(1.3, wh, 0.42, STONE, 0.95, wh / 2, -0.6);
  for (let y = 0.24; y < wh; y += 0.24) k.box(1.32, 0.02, 0.44, MORTAR, 0.95, y, -0.6);
  if (level >= 4) mason(k, team, 1.0, -0.2, Math.PI, 44);
  for (let i = 0; i < 2 + (level >= 3 ? 1 : 0); i++) block(k, 0.5 + i * 0.46, 0, 0.55);
}

/** The Builder's Yard's main piece at `level` (see the module comment). */
export function builderLandmark(k: Kit, kind: BuilderLandmark, team: number, level: number): void {
  if (kind === 'arch') archWorks(k, team, level);
  else if (kind === 'house') houseWorks(k, team, level);
  else craneWorks(k, team, level);
}
