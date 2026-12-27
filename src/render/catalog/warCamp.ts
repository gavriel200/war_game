/**
 * The War Camp: War Tent round 2 (lab note on Command Pavilion, 2026-12-27: "needs evolutions, make
 * it bigger, find the needed element to make it distinct, and add some better details").
 *
 * Lab note on round 2 (2026-12-27: "looking very good; too cramped, make bigger, space things out;
 * not a fan of the watch tower, the main focus should be the table with the map and people sitting
 * and thinking about strategy"): a 9 × 7.4 m plot, no towers, and at every level the **council of
 * war** at the front: the map table open to the sky (seen from the game's camera), captains seated
 * round it on stools, the leader standing over it, more of them each level. Also always there: the
 * **great war standard** (swallow-tailed, swaying, taller each level), the bell and the horn (a
 * tripod, then a frame, then under a roof), and a sign with a war horn.
 *
 * I a captain's bivouac: a ridge tent, a campfire, the map on a board over barrels, three captains;
 * II a command tent: a striped round pavilion, the council ground with banner posts, four captains;
 * III a war camp: a bigger pavilion, an officers' tent, men sparring, five captains;
 * IV a grand pavilion in two tiers, the council on a raised deck, six captains, a messenger coming;
 * V a marshal's court: the pavilion on a stone plinth, a paved court, the long table with eight
 * captains and two standing, the bell on a stone foot, trophies, an avenue of banners.
 */
import {
  ConeGeometry,
  CylinderGeometry,
  type Group,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { gableRoof } from './townHalls';
import {
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  LOGS,
  scaffold,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

export interface WarTentModel {
  root: Object3D;
  /** The building's level (I–V): the camp grows with it; round-1 looks stay as they are. */
  setLevel?(level: number, upgrading: boolean): void;
}

const CANVAS = 0xefe4c6;
const CANVAS_SHADE = 0xd8c8a2;
const DOORWAY = 0x2e231a;
const BRONZE = 0xb07a3a;
const BRONZE_DARK = 0x8a5a28;
const HORN = 0xe6d6a8;
const PARCHMENT = 0xe6cf98;
const RIVER = 0x6a9ac8;
const FIELDS = 0x8aa860;
const ENEMY = 0x9a2e2a;
const ROPE = 0xc9b48a;
const DIRT = 0x8a7458;
const PATH = 0xa48e6c;
const PLANK = 0xb08a58;

// ---------------------------------------------------------------- people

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

/** A sentry standing with his spear upright beside him. */
function sentry(k: Kit, team: number, x: number, z: number, yaw: number, seed: number): void {
  person(k, team, 'idle', x, z, yaw, seed);
  const sx = x + Math.cos(yaw) * 0.3;
  const sz = z - Math.sin(yaw) * 0.3;
  k.cyl(0.025, 2.1, TIMBER, sx, 1.05, sz, undefined, 5);
  k.cone(0.05, 0.2, IRON, sx, 2.2, sz, 4);
}

// ---------------------------------------------------------------- the signature pieces

/**
 * The great war standard: a tall pole with a gold spearhead, a crossbar and a swallow-tailed
 * banner in your colour (gold border, a pale chevron and a star), gently swaying. `h` m tall, the
 * banner `w` wide and `bh` long, facing `yaw` (0 = +z).
 */
function standard(
  k: Kit,
  team: number,
  x: number,
  z: number,
  h: number,
  w: number,
  bh: number,
  yaw = Math.PI / 4,
): void {
  // Footing: a stone cairn holding the pole.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.stone(0.16, x + Math.sin(a) * 0.22, 0.1, z + Math.cos(a) * 0.22, i % 2 ? STONE : STONE_DARK);
  }
  k.cyl(0.075, h, TIMBER_DARK, x, h / 2, z, undefined, 8);
  k.cyl(0.1, 0.07, GOLD, x, h - 0.05, z, undefined, 8);
  k.add(new ConeGeometry(0.09, 0.42, 6), GOLD, [x, h + 0.2, z]);
  k.group(x, z, yaw, (g) => {
    g.box(w + 0.24, 0.07, 0.07, TIMBER_DARK, 0, h - 0.3, 0.09);
    for (const s of [-1, 1]) g.add(new SphereGeometry(0.06, 6, 4), GOLD, [s * (w / 2 + 0.14), h - 0.3, 0.09]);
    g.moving(0, h - 0.33, 0.1, { kind: 'swing', axis: 'x', amp: 0.05, period: 3.4 }, (b) => {
      const body = bh * 0.72;
      b.box(w, body, 0.03, team, 0, -body / 2, 0);
      // Swallow tails, each hanging from half the width.
      const tail = bh - body;
      for (const s of [-1, 1]) {
        b.box(w * 0.42, tail, 0.03, team, s * w * 0.27, -body - tail / 2 + 0.02, 0, [0, 0, s * 0.12]);
        b.box(w * 0.42, 0.05, 0.04, GOLD, s * w * 0.29, -body - tail + 0.06, 0.005, [0, 0, s * 0.12]);
      }
      // Gold border down both sides and along the top.
      for (const s of [-1, 1]) b.box(0.05, body, 0.04, GOLD, s * (w / 2 - 0.025), -body / 2, 0.005);
      b.box(w, 0.06, 0.04, GOLD, 0, -0.03, 0.005);
      // A pale chevron and a gold star above it: the device of the host.
      for (const s of [-1, 1])
        b.box(w * 0.5, 0.09, 0.04, 0xf2ead8, s * w * 0.18, -body * 0.62, 0.01, [0, 0, -s * 0.55]);
      b.box(0.16, 0.16, 0.045, GOLD, 0, -body * 0.3, 0.012, [0, 0, Math.PI / 4]);
      b.box(0.16, 0.16, 0.045, GOLD, 0, -body * 0.3, 0.012);
    });
  });
}

/**
 * The map table: a trestle table with the plan of battle on it (fields, a river, a road, little
 * blocks for the companies, red ones for the enemy, a dagger pinning it), `w` × `d`, at (x, z).
 */
function mapTable(k: Kit, team: number, x: number, z: number, w: number, d: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * (w / 2 - 0.15), 0, -d / 2 + 0.1], [s * (w / 2 - 0.15), 0.72, 0], 0.07, TIMBER_DARK);
      g.beam([s * (w / 2 - 0.15), 0, d / 2 - 0.1], [s * (w / 2 - 0.15), 0.72, 0], 0.07, TIMBER_DARK);
    }
    g.box(w - 0.3, 0.06, 0.06, TIMBER_DARK, 0, 0.3, 0);
    g.box(w, 0.07, d, TIMBER, 0, 0.76, 0);
    g.box(w - 0.14, 0.015, d - 0.12, PARCHMENT, 0, 0.8, 0);
    // Corners of the map curling up, held by stones.
    for (const s of [-1, 1]) g.stone(0.05, s * (w / 2 - 0.12), 0.84, -d / 2 + 0.12, STONE_LIGHT);
    // The land: two fields, a forest, a river winding through, a road across.
    g.box(w * 0.3, 0.012, d * 0.3, FIELDS, -w * 0.22, 0.812, -d * 0.15);
    g.box(w * 0.2, 0.012, d * 0.25, 0x5f8f3a, w * 0.26, 0.812, d * 0.18);
    g.beam([-w * 0.45, 0.817, d * 0.3], [0, 0.817, 0.02], 0.05, RIVER);
    g.beam([0, 0.817, 0.02], [w * 0.45, 0.817, -d * 0.32], 0.05, RIVER);
    g.box(w * 0.85, 0.01, 0.035, PATH, 0, 0.815, -d * 0.05, [0, 0.25, 0]);
    // The companies: yours in a line, the enemy's facing them.
    for (let i = 0; i < 4; i++) g.box(0.1, 0.07, 0.06, team, -w * 0.2 + i * 0.13, 0.85, d * 0.12);
    for (let i = 0; i < 3; i++) g.box(0.1, 0.07, 0.06, ENEMY, -w * 0.12 + i * 0.15, 0.85, -d * 0.25);
    // A dagger stuck into the map, and a candle.
    g.box(0.03, 0.24, 0.015, 0xb8c0c6, w * 0.32, 0.9, -d * 0.28, [0.25, 0, 0]);
    g.box(0.1, 0.03, 0.03, GOLD, w * 0.32, 1.02, -d * 0.31);
    g.cyl(0.035, 0.14, 0xf2ead8, -w * 0.4, 0.88, d * 0.3, undefined, 6);
    g.cone(0.02, 0.05, GLOW, -w * 0.4, 0.98, d * 0.3, 4);
  });
}

/** A bronze bell, `s` times the size, its crown at y; the clapper and a rope below. */
function bell(k: Kit, x: number, y: number, z: number, s = 1): void {
  k.add(new CylinderGeometry(0.12 * s, 0.26 * s, 0.36 * s, 12), BRONZE, [x, y - 0.18 * s, z]);
  k.add(new CylinderGeometry(0.27 * s, 0.27 * s, 0.05 * s, 12), BRONZE_DARK, [x, y - 0.36 * s, z]);
  k.add(new SphereGeometry(0.13 * s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), BRONZE, [x, y, z]);
  k.add(new TorusGeometry(0.06 * s, 0.02 * s, 4, 8), IRON, [x, y + 0.13 * s, z]);
  k.add(new SphereGeometry(0.05 * s, 6, 4), IRON, [x, y - 0.42 * s, z]);
  k.beam([x, y - 0.45 * s, z], [x + 0.08, 0.9, z + 0.1], 0.02, ROPE);
}

/** The war horn: an ox horn with gold bands, slung on a cord from a peg at (x, y, z). */
function warHorn(k: Kit, team: number, x: number, y: number, z: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    g.add(new TorusGeometry(0.26, 0.055, 6, 12, Math.PI * 0.8), HORN, [0, y - 0.32, 0.06], [0, 0, 0.15]);
    g.add(new CylinderGeometry(0.06, 0.15, 0.22, 10), HORN, [0.24, y - 0.3, 0.06], [0, 0, 0.45]);
    for (const a of [0.4, 0.75]) {
      const ang = 0.15 + Math.PI * 0.8 * a;
      g.box(0.05, 0.13, 0.13, GOLD, Math.cos(ang) * 0.26, y - 0.32 + Math.sin(ang) * 0.26, 0.06, [0, 0, ang]);
    }
    g.beam([-0.2, y - 0.2, 0.06], [0, y, 0.04], 0.025, team);
    g.beam([0.2, y - 0.25, 0.06], [0, y, 0.04], 0.025, team);
    g.box(0.06, 0.06, 0.12, IRON, 0, y, 0);
  });
}

/** Spears in a rack with shields leaning against its foot, facing `yaw`. */
function weaponRack(k: Kit, team: number, x: number, z: number, yaw: number, spears = 6): void {
  k.group(x, z, yaw, (g) => {
    const w = 0.28 * spears;
    for (const s of [-1, 1]) g.box(0.1, 1.5, 0.1, TIMBER_DARK, s * (w / 2 + 0.1), 0.75, -0.15);
    g.box(w + 0.35, 0.08, 0.1, TIMBER_DARK, 0, 1.35, -0.15);
    g.box(w + 0.35, 0.08, 0.1, TIMBER_DARK, 0, 0.3, 0.12);
    for (let i = 0; i < spears; i++) {
      const sx = -w / 2 + 0.14 + i * 0.28;
      g.beam([sx, 0.05, 0.12], [sx, 1.9, -0.18], 0.035, TIMBER);
      g.cone(0.05, 0.2, IRON, sx, 2.0, -0.2, 4, [-0.17, 0, 0]);
    }
    for (let i = 0; i < 2; i++) {
      const sx = (i - 0.5) * w * 0.6;
      g.cyl(0.32, 0.06, i ? team : TIMBER, sx, 0.34, 0.3, [Math.PI / 2 - 0.3, 0, 0], 12);
      g.cyl(0.07, 0.09, IRON, sx, 0.36, 0.34, [Math.PI / 2 - 0.3, 0, 0], 8);
    }
  });
}

/** Spears stacked in a cone, points up, the way a resting company leaves them. */
function stackedArms(k: Kit, team: number, x: number, z: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.beam([x + Math.sin(a) * 0.45, 0, z + Math.cos(a) * 0.45], [x, 1.7, z], 0.035, TIMBER);
  }
  k.cone(0.06, 0.22, IRON, x, 1.85, z, 4);
  k.cyl(0.3, 0.06, team, x + 0.5, 0.32, z + 0.2, [Math.PI / 2 - 0.35, 0.6, 0], 12);
  k.cyl(0.3, 0.06, TIMBER, x - 0.45, 0.32, z + 0.35, [Math.PI / 2 - 0.35, -0.5, 0], 12);
}

/** Captured enemy shields and broken spears hung on a frame: the trophy of a won fight. */
function trophy(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.box(0.12, 1.9, 0.12, TIMBER_DARK, s * 0.75, 0.95, 0);
    g.box(1.75, 0.1, 0.12, TIMBER_DARK, 0, 1.8, 0);
    for (let i = 0; i < 3; i++) {
      const sx = (i - 1) * 0.5;
      g.cyl(0.24, 0.05, ENEMY, sx, 1.35, 0.08, [Math.PI / 2, 0, 0], 12);
      g.cyl(0.06, 0.07, IRON, sx, 1.35, 0.12, [Math.PI / 2, 0, 0], 8);
      g.box(0.04, 0.3, 0.02, 0xf2ead8, sx, 1.35, 0.12);
    }
    for (const s of [-1, 1]) g.beam([s * 0.6, 0.3, 0.1], [-s * 0.5, 1.7, 0.1], 0.035, TIMBER);
  });
}

function barrel(k: Kit, x: number, z: number, y = 0): void {
  k.cyl(0.24, 0.6, TIMBER, x, y + 0.3, z, undefined, 10);
  for (const dy of [0.12, 0.48]) k.cyl(0.255, 0.04, IRON, x, y + dy, z, undefined, 10);
}

function crate(k: Kit, x: number, z: number, s = 0.45, y = 0, yaw = 0): void {
  k.box(s, s, s, PLANK, x, y + s / 2, z, [0, yaw, 0]);
  k.box(s + 0.02, 0.05, s + 0.02, TIMBER_DARK, x, y + s * 0.8, z, [0, yaw, 0]);
}

/** A campfire in a ring of stones, burning, with smoke. */
function campfire(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.stone(0.1, x + Math.sin(a) * 0.38, 0.06, z + Math.cos(a) * 0.38, i % 2 ? STONE : STONE_DARK);
  }
  for (const a of [0.3, 1.9, 3.5])
    k.beam([x + Math.sin(a) * 0.3, 0.05, z + Math.cos(a) * 0.3], [x, 0.3, z], 0.07, LOGS[1]);
  k.cone(0.16, 0.42, GLOW, x, 0.28, z, 5);
  k.cone(0.09, 0.3, 0xffe9a8, x, 0.3, z, 5);
  k.smoke(x, 0.6, z, 0xb8b4ac, 0.6);
}

/** A seat log at (x, z) along `yaw`. */
function seatLog(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => g.log('x', -0.5, 0.5, 0.18, 0, 0.17, LOGS[0]));
}

// ---------------------------------------------------------------- tents

/**
 * A canvas cone or truncated cone (`rTop` 0: a point) striped in your colour, panel by panel, its
 * foot at y. The stripes are single facets laid a hair outside the canvas.
 */
function stripedRoof(
  k: Kit,
  team: number,
  x: number,
  y: number,
  z: number,
  rBottom: number,
  rTop: number,
  h: number,
  seg: number,
): void {
  k.add(new CylinderGeometry(rTop, rBottom, h, seg, 1, false), CANVAS, [x, y + h / 2, z], undefined, 0.03);
  const step = (Math.PI * 2) / seg;
  for (let i = 0; i < seg; i += 2)
    k.add(
      new CylinderGeometry(rTop * 1.012, rBottom * 1.012, h, 1, 1, true, i * step, step),
      team,
      [x, y + h / 2 + 0.005, z],
      undefined,
      0.03,
    );
}

/** A canvas drum (a tent's wall), striped like its roof, the door facet (toward +z) left open. */
function stripedWall(
  k: Kit,
  team: number,
  x: number,
  z: number,
  r: number,
  y: number,
  h: number,
  seg: number,
): void {
  k.add(new CylinderGeometry(r, r, h, seg, 1, true), CANVAS_SHADE, [x, y + h / 2, z], undefined, 0.03);
  const step = (Math.PI * 2) / seg;
  for (let i = 1; i < seg; i += 2)
    k.add(
      new CylinderGeometry(r * 1.01, r * 1.01, h, 1, 1, true, i * step, step),
      team,
      [x, y + h / 2, z],
      undefined,
      0.03,
    );
}

/** A dagged valance round an eave of radius `r` at height y: tongues in your colour and gold. */
function valance(k: Kit, team: number, x: number, y: number, z: number, r: number, seg: number): void {
  const step = (Math.PI * 2) / seg;
  const apo = r * Math.cos(step / 2);
  const side = 2 * r * Math.sin(step / 2);
  for (let i = 0; i < seg; i++) {
    const a = (i + 0.5) * step;
    const px = x + Math.sin(a) * (apo + 0.01);
    const pz = z + Math.cos(a) * (apo + 0.01);
    k.box(side, 0.16, 0.03, i % 2 ? GOLD : team, px, y - 0.08, pz, [0, a, 0]);
    // Two pointed tongues below each panel.
    for (const t of [-0.25, 0.25]) {
      const tx = px + Math.cos(a) * side * t;
      const tz = pz - Math.sin(a) * side * t;
      k.add(new ConeGeometry(side * 0.2, 0.2, 3), i % 2 ? team : GOLD, [tx, y - 0.26, tz], [Math.PI, a, 0]);
    }
  }
}

/** Guy ropes from the eave (radius `r`, height y) out to stakes, the front left clear. */
function guyRopes(k: Kit, x: number, z: number, r: number, y: number, seg: number, out = 0.9): void {
  const step = (Math.PI * 2) / seg;
  for (let i = 1; i < seg; i++) {
    if (i % 2 === 0) continue;
    const a = i * step;
    if (Math.cos(a) > 0.75) continue;
    const ex = x + Math.sin(a) * r;
    const ez = z + Math.cos(a) * r;
    const sx = x + Math.sin(a) * (r + out);
    const sz = z + Math.cos(a) * (r + out);
    k.beam([ex, y, ez], [sx, 0.1, sz], 0.022, ROPE);
    k.box(0.06, 0.22, 0.06, TIMBER_DARK, sx, 0.08, sz);
  }
}

/** The door of a round tent at the front (+z): a dark way in, the flaps tied back, a team pelmet. */
function tentDoor(k: Kit, team: number, x: number, z: number, r: number, h: number): void {
  const fz = z + r;
  k.box(0.95, h, 0.06, DOORWAY, x, h / 2, fz - 0.02);
  for (const s of [-1, 1]) {
    k.box(0.36, h, 0.05, CANVAS, x + s * 0.6, h / 2, fz + 0.05, [0, s * 0.5, 0]);
    k.box(0.36, 0.06, 0.07, team, x + s * 0.6, h * 0.45, fz + 0.07, [0, s * 0.5, 0]);
  }
  k.box(1.1, 0.14, 0.06, team, x, h + 0.02, fz + 0.02);
}

/** A finial: a gold ball and spike on a short mast with a pennant in your colour. */
function finial(k: Kit, team: number, x: number, y: number, z: number, mast = 0.8): void {
  k.cyl(0.04, mast, TIMBER_DARK, x, y + mast / 2, z, undefined, 6);
  k.add(new SphereGeometry(0.1, 8, 6), GOLD, [x, y + mast, z]);
  k.add(new ConeGeometry(0.04, 0.22, 5), GOLD, [x, y + mast + 0.18, z]);
  k.box(0.5, 0.2, 0.02, team, x + 0.27, y + mast - 0.15, z, [0, 0, -0.08]);
  k.add(new ConeGeometry(0.1, 0.22, 3), team, [x + 0.6, y + mast - 0.17, z], [0, 0, -Math.PI / 2 - 0.08]);
}

interface PavilionSpec {
  r: number;
  wall: number;
  roof: number;
  seg: number;
  /** Two tiers: a drum and a second cone over the first roof. */
  tiers?: boolean;
}

/** A round pavilion striped in your colour, door toward +z. Returns its top height. */
function pavilion(k: Kit, team: number, x: number, z: number, p: PavilionSpec): number {
  const eave = p.r + 0.3;
  stripedWall(k, team, x, z, p.r, 0, p.wall, p.seg);
  k.add(new CylinderGeometry(p.r * 0.98, p.r * 0.98, 0.04, p.seg), CANVAS_SHADE, [x, p.wall - 0.02, z]);
  tentDoor(k, team, x, z, p.r * Math.cos(Math.PI / p.seg), Math.min(1.55, p.wall - 0.05));
  let top: number;
  if (p.tiers) {
    const rTop = p.r * 0.5;
    const lower = p.roof * 0.55;
    stripedRoof(k, team, x, p.wall, z, eave, rTop, lower, p.seg);
    const drum = 0.55;
    stripedWall(k, team, x, z, rTop * 0.95, p.wall + lower - 0.05, drum, p.seg);
    valance(k, team, x, p.wall + lower + drum - 0.05, z, rTop * 0.95 + 0.2, p.seg);
    stripedRoof(k, team, x, p.wall + lower + drum - 0.05, z, rTop * 0.95 + 0.2, 0, p.roof * 0.6, p.seg);
    top = p.wall + lower + drum + p.roof * 0.6 - 0.05;
  } else {
    stripedRoof(k, team, x, p.wall, z, eave, 0, p.roof, p.seg);
    top = p.wall + p.roof;
  }
  valance(k, team, x, p.wall, z, eave, p.seg);
  guyRopes(k, x, z, eave, p.wall, p.seg);
  finial(k, team, x, top - 0.05, z);
  return top;
}

/** A ridge tent (two slopes to the ground), `w` wide and `len` long along z, the door toward +z. */
function ridgeTent(
  k: Kit,
  team: number,
  x: number,
  z: number,
  yaw: number,
  w: number,
  len: number,
  h: number,
): void {
  k.group(x, z, yaw, (g) => {
    g.add(gableRoof(w, h, len), CANVAS, [0, 0.02, 0], undefined, 0.04);
    // A stripe in your colour along both eaves, and the ridge pole.
    for (const s of [-1, 1]) g.beam([s * w * 0.42, 0.18, -len / 2], [s * w * 0.42, 0.18, len / 2], 0.1, team);
    g.cyl(0.04, len + 0.3, TIMBER_DARK, 0, h + 0.02, 0, [Math.PI / 2, 0, 0], 6);
    for (const s of [-1, 1])
      g.cyl(0.045, h + 0.2, TIMBER_DARK, 0, (h + 0.2) / 2, s * (len / 2 + 0.05), undefined, 6);
    // The door: a dark triangle, one flap tied back.
    g.add(gableRoof(w * 0.45, h * 0.75, 0.04), DOORWAY, [0, 0.02, len / 2 + 0.01]);
    g.box(0.3, h * 0.6, 0.04, CANVAS_SHADE, w * 0.22, h * 0.3, len / 2 + 0.06, [0, -0.6, 0.35]);
    // A pennant on the front pole and guy ropes to stakes before and behind.
    g.box(0.36, 0.16, 0.02, team, 0.2, h + 0.1, len / 2 + 0.05);
    for (const s of [-1, 1]) {
      g.beam([0, h + 0.1, s * (len / 2 + 0.05)], [0, 0.08, s * (len / 2 + 0.8)], 0.02, ROPE);
      g.box(0.06, 0.2, 0.06, TIMBER_DARK, 0, 0.08, s * (len / 2 + 0.8));
    }
  });
}

// ---------------------------------------------------------------- bell stands, by level

/** I: a bell hung from a tripod of poles. */
function bellTripod(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    k.beam([x + Math.sin(a) * 0.7, 0, z + Math.cos(a) * 0.7], [x, 2.0, z], 0.06, TIMBER);
  }
  k.box(0.12, 0.12, 0.12, ROPE, x, 1.98, z);
  bell(k, x, 1.75, z, 0.8);
}

/** II–III: a bell in a timber frame (III: a little shingle roof over it). */
function bellFrame(k: Kit, x: number, z: number, roofed: boolean, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) {
      g.box(0.14, 2.2, 0.14, TIMBER_DARK, s * 0.55, 1.1, 0);
      g.beam([s * 0.55, 0.8, 0], [s * 0.95, 0, 0], 0.08, TIMBER_DARK);
    }
    g.box(1.35, 0.14, 0.16, TIMBER_DARK, 0, 2.15, 0);
    bell(g, 0, 2.05, 0, 1);
    if (roofed) {
      g.add(gableRoof(0.9, 0.5, 1.6), 0x4a3a2c, [0, 2.25, 0], [0, Math.PI / 2, 0]);
      g.box(1.6, 0.05, 0.05, TIMBER_DARK, 0, 2.75, 0);
    }
  });
}

// ---------------------------------------------------------------- the council (the heart of it)

/** A stool to sit on at the council table. */
function stool(k: Kit, x: number, z: number): void {
  k.cyl(0.17, 0.4, TIMBER, x, 0.2, z, undefined, 8);
  k.cyl(0.2, 0.05, TIMBER_DARK, x, 0.42, z, undefined, 8);
}

/**
 * The council of war (lab note, 2026-12-27: "the main focus should be the table with the map and
 * people sitting and thinking about strategy"): the map table at (x, z), `w` × `d`, captains seated
 * round it on stools, `standing` more on their feet over it (the one leading the council).
 */
function council(
  k: Kit,
  team: number,
  x: number,
  z: number,
  w: number,
  d: number,
  seated: number,
  standing: number,
  seed: number,
  y = 0,
): void {
  k.raised(y, (r) => mapTable(r, team, x, z, w, d));
  // Seats along the back and front, then the two ends; the captains face the map.
  const seats: [number, number, number][] = [];
  const along = Math.max(1, Math.floor(w / 0.75));
  for (let i = 0; i < along; i++) {
    const sx = x - w / 2 + (i + 0.5) * (w / along);
    seats.push([sx, z - d / 2 - 0.5, 0], [sx, z + d / 2 + 0.5, Math.PI]);
  }
  seats.push([x - w / 2 - 0.5, z, Math.PI / 2], [x + w / 2 + 0.5, z, -Math.PI / 2]);
  // The back row first (faces seen from the front), then the ends, then the front.
  const order = [
    ...seats.filter((s) => s[2] === 0),
    ...seats.filter((s) => Math.abs(s[2]) === Math.PI / 2),
    ...seats.filter((s) => s[2] === Math.PI),
  ];
  order.slice(0, seated).forEach(([sx, sz, yaw], i) => {
    k.raised(y, (r) => stool(r, sx, sz));
    const p = yardPerson({
      job: 'sit',
      look: i % 3 === 2 ? 'scholar' : 'soldier',
      x: sx,
      z: sz,
      yaw,
      seed: seed + i,
      team,
    });
    p.position.y = y;
    k.attach(p);
  });
  // Those standing lean over from the far end and the back corner.
  const stands: [number, number, number][] = [
    [x - w / 2 - 0.45, z - d / 2 - 0.35, Math.PI / 4],
    [x + w / 2 + 0.45, z - d / 2 - 0.35, -Math.PI / 4],
  ];
  stands.slice(0, standing).forEach(([sx, sz, yaw], i) => {
    const p = yardPerson({ job: 'idle', look: 'soldier', x: sx, z: sz, yaw, seed: seed + 20 + i, team });
    p.position.y = y;
    k.attach(p);
  });
}

/**
 * The council ground, open to the sky so the table reads from the game's high camera: a banner post
 * at each corner (your colour, gold finials) and a low rail between, the gap toward the gate.
 */
function councilGround(k: Kit, team: number, x: number, z: number, w: number, d: number, h: number): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const px = x + (sx * w) / 2;
      const pz = z + (sz * d) / 2;
      k.cyl(0.07, h, TIMBER_DARK, px, h / 2, pz, undefined, 8);
      k.add(new SphereGeometry(0.09, 6, 4), GOLD, [px, h + 0.06, pz]);
      // Banners on the back posts only: the front stays clear to see the table.
      if (sz < 0) banner(k, team, px, h - 0.15, pz + 0.05, 0.36, 0.85);
    }
  const rail = (ax: number, az: number, bx: number, bz: number): void => {
    k.beam([ax, 0.55, az], [bx, 0.55, bz], 0.05, TIMBER);
    k.beam([ax, 0.3, az], [bx, 0.3, bz], 0.04, ROPE);
  };
  rail(x - w / 2, z - d / 2, x + w / 2, z - d / 2);
  rail(x - w / 2, z - d / 2, x - w / 2, z + d / 2);
  rail(x + w / 2, z - d / 2, x + w / 2, z + d / 2);
  rail(x - w / 2, z + d / 2, x - 0.5, z + d / 2);
}

// ---------------------------------------------------------------- the levels

const PLOT = { minX: -4.42, maxX: 4.42, minZ: -3.62, maxZ: 3.62 } as const;
const GATE = [1.0, 2.3] as const;

/** I: a captain's bivouac. */
function bivouac(k: Kit, team: number): void {
  ridgeTent(k, team, -2.7, -1.9, 0, 2.0, 2.5, 1.6);
  campfire(k, 1.0, -1.0);
  seatLog(k, 1.0, -1.8, 0);
  person(k, team, 'sit', 1.0, -1.7, 0, 401);
  // The council: the map on a board over two barrels, captains on stools round it.
  for (const s of [-1, 1]) barrel(k, -0.9 + s * 0.6, 1.3);
  k.box(1.7, 0.06, 0.85, PLANK, -0.9, 0.64, 1.3);
  k.box(1.4, 0.015, 0.62, PARCHMENT, -0.9, 0.68, 1.3);
  k.beam([-1.45, 0.69, 1.45], [-0.55, 0.69, 1.1], 0.04, RIVER);
  for (let i = 0; i < 3; i++) k.box(0.1, 0.07, 0.06, team, -1.15 + i * 0.15, 0.72, 1.4);
  k.box(0.1, 0.07, 0.06, ENEMY, -0.5, 0.72, 1.15);
  for (const [sx, sz, yaw, seed] of [
    [-1.2, 0.5, 0, 402],
    [-0.4, 0.5, 0, 403],
    [-2.25, 1.3, Math.PI / 2, 405],
  ] as const) {
    stool(k, sx, sz);
    person(k, team, 'sit', sx, sz, yaw, seed);
  }
  person(k, team, 'idle', 0.45, 1.3, -Math.PI / 2, 406, 'labourer');
  standard(k, team, 2.4, -2.6, 3.8, 0.6, 1.0);
  bellTripod(k, 3.5, -1.0);
  k.box(0.12, 1.5, 0.12, TIMBER_DARK, 3.6, 0.75, 0.6);
  warHorn(k, team, 3.6, 1.45, 0.6, Math.PI / 4);
  stackedArms(k, team, 3.4, 2.5);
  sentry(k, team, GATE[0] - 0.35, 3.1, 0, 404);
}

/** II: a command tent. */
function commandTent(k: Kit, team: number): void {
  pavilion(k, team, -2.2, -1.6, { r: 1.4, wall: 1.35, roof: 1.6, seg: 12 });
  councilGround(k, team, -0.7, 1.3, 3.4, 2.6, 1.8);
  council(k, team, -0.7, 1.3, 1.8, 0.95, 4, 1, 411);
  standard(k, team, 2.0, -2.7, 4.6, 0.7, 1.25);
  bellFrame(k, 3.5, -1.2, false, Math.PI / 2);
  k.box(0.12, 1.6, 0.12, TIMBER_DARK, 3.6, 0.8, 0.6);
  warHorn(k, team, 3.6, 1.55, 0.6, Math.PI / 4);
  weaponRack(k, team, 3.7, 2.4, -Math.PI / 2, 5);
  campfire(k, 1.0, -1.1);
  barrel(k, -3.9, 2.6);
  barrel(k, -3.45, 2.9);
  crate(k, -3.9, 3.05, 0.4, 0, 0.3);
  sentry(k, team, -1.3, -0.05, 0.3, 413);
  sentry(k, team, GATE[0] - 0.35, 3.1, 0, 414);
}

/** III: a war camp. */
function warCampLevel(k: Kit, team: number): void {
  pavilion(k, team, -2.2, -1.6, { r: 1.6, wall: 1.45, roof: 1.85, seg: 14 });
  ridgeTent(k, team, 2.9, -2.5, -Math.PI / 2, 1.5, 1.9, 1.3);
  councilGround(k, team, -0.5, 1.35, 3.6, 2.7, 2.0);
  council(k, team, -0.5, 1.35, 2.0, 1.0, 5, 1, 421);
  standard(k, team, 0.8, -2.9, 5.3, 0.8, 1.45);
  bellFrame(k, 3.7, -0.6, true, Math.PI / 2);
  // Two men sparring on the open ground by the gate.
  person(k, team, 'strike', 2.6, 1.3, Math.PI * 0.75, 424);
  person(k, team, 'thrust', 2.0, 0.6, -Math.PI * 0.25, 425);
  weaponRack(k, team, 3.8, 2.6, -Math.PI / 2, 5);
  warHorn(k, team, GATE[1] + 0.05, 1.0, PLOT.maxZ - 0.1, 0);
  stackedArms(k, team, -3.8, 2.7);
  barrel(k, 1.6, -1.2);
  crate(k, 2.1, -1.0, 0.4, 0, 0.2);
  sentry(k, team, GATE[0] - 0.35, 3.15, 0, 426);
}

/** IV: a grand pavilion. */
function grandPavilion(k: Kit, team: number): void {
  pavilion(k, team, -2.2, -1.55, { r: 1.75, wall: 1.6, roof: 2.6, seg: 16, tiers: true });
  // The council on a raised deck under its canopy, steps down to the court.
  k.box(3.8, 0.25, 2.6, PLANK, -0.4, 0.125, 1.5);
  for (let i = 0; i < 8; i++) k.box(0.03, 0.26, 2.6, TIMBER_DARK, -2.15 + i * 0.5, 0.13, 1.5);
  k.box(1.0, 0.12, 0.4, PLANK, -0.4, 0.06, 3.0);
  k.raised(0.25, (r) => councilGround(r, team, -0.4, 1.5, 3.7, 2.5, 2.2));
  council(k, team, -0.4, 1.5, 2.2, 1.1, 6, 1, 431, 0.25);
  standard(k, team, 1.6, -2.7, 6.2, 0.95, 1.7);
  bellFrame(k, 3.7, -1.6, true, Math.PI / 2);
  warHorn(k, team, 3.75, 1.75, -0.3, Math.PI / 2);
  k.box(0.12, 1.9, 0.12, TIMBER_DARK, 3.75, 0.95, -0.3);
  for (const gx of GATE) banner(k, team, gx, 2.1, PLOT.maxZ + 0.1, 0.4, 0.9);
  weaponRack(k, team, 3.8, 2.6, -Math.PI / 2, 6);
  person(k, team, 'strike', 2.6, 0.9, -Math.PI / 2, 434);
  // A messenger coming in from the gate with news for the council.
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'soldier',
      path: [
        [1.65, 3.2],
        [1.5, 2.2],
        [1.25, 1.6],
        [1.5, 2.2],
      ],
      seed: 435,
      team,
    }),
  );
  barrel(k, -3.9, 2.9);
  crate(k, -3.9, 2.2, 0.45, 0, 0.4);
  crate(k, -3.9, 2.2, 0.35, 0.45, 0.1);
  for (const gx of GATE) sentry(k, team, gx + (gx < 1.5 ? -0.4 : 0.4), 3.15, 0, 436 + gx);
}

/** V: a marshal's court. */
function marshalsCourt(k: Kit, team: number): void {
  // The stone plinth under the grand pavilion.
  k.add(new CylinderGeometry(2.25, 2.35, 0.35, 16), STONE, [-2.2, 0.175, -1.5]);
  k.add(new CylinderGeometry(2.27, 2.27, 0.05, 16), STONE_LIGHT, [-2.2, 0.36, -1.5]);
  k.raised(0.35, (r) =>
    pavilion(r, team, -2.2, -1.5, { r: 1.85, wall: 1.7, roof: 2.9, seg: 16, tiers: true }),
  );
  // The council court: a paved floor, a great canopy, the marshal's long table, captains all round.
  k.box(4.4, 0.2, 3.0, STONE_LIGHT, -0.3, 0.1, 1.55);
  for (let i = 0; i < 5; i++) k.box(4.4, 0.01, 0.03, STONE, -0.3, 0.205, 0.25 + i * 0.6);
  k.raised(0.2, (r) => councilGround(r, team, -0.3, 1.55, 4.3, 2.9, 2.4));
  council(k, team, -0.3, 1.55, 2.6, 1.2, 8, 2, 441, 0.2);
  standard(k, team, 1.9, -2.6, 7.2, 1.05, 1.95);
  // The bell under its own roof on a stone foot, the horn on a post beside it.
  k.box(1.6, 0.3, 1.0, STONE, 3.7, 0.15, -1.6);
  k.raised(0.3, (r) => bellFrame(r, 3.7, -1.6, true, Math.PI / 2));
  k.box(0.12, 1.9, 0.12, TIMBER_DARK, 3.75, 0.95, -0.3);
  warHorn(k, team, 3.75, 1.75, -0.3, Math.PI / 2);
  trophy(k, 3.8, 1.6, -Math.PI / 2);
  // An avenue of banners from the gate.
  for (const [bx, bz] of [
    [GATE[0] - 0.05, 2.9],
    [GATE[1] + 0.05, 2.9],
  ] as const) {
    k.cyl(0.05, 2.6, TIMBER_DARK, bx, 1.3, bz, undefined, 6);
    banner(k, team, bx, 2.5, bz + 0.04, 0.42, 1.0);
  }
  for (const gx of GATE) sentry(k, team, gx + (gx < 1.5 ? -0.4 : 0.4), 3.2, 0, 446 + gx);
}

/** The War Camp (see the module comment): five levels, nothing carried from one to the next. */
export function warCamp(team: number): WarTentModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(8.9, 0.03, 7.3, DIRT, 0, 0.012, 0);
  // A trodden way from the gate to the council.
  ground.box(GATE[1] - GATE[0], 0.012, 2.4, PATH, (GATE[0] + GATE[1]) / 2, 0.03, 2.4);
  tradeSign(ground, 'horn', { x: 4.45, z: 3.65, height: 3.4, team });
  d.from(1, ground);
  const levels = [bivouac, commandTent, warCampLevel, grandPavilion, marshalsCourt];
  levels.forEach((make, i) => {
    const k = new Kit();
    make(k, team);
    d.only(i + 1, k);
    d.only(i + 1, enclosure(new Kit(), fenceFor(i + 1), PLOT, GATE));
    if (i > 0) d.building(i + 1, scaffold(new Kit(), -4.2, -0.2, -3.4, 0.2, 2.6 + i * 0.6));
  });
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
