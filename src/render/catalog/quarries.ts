/**
 * The Quarry (user, 2026-12-28 answers: "a small yard at its foot: crane, sledges, a shed; miners
 * drop stone there"; Mountain Rock is mined only once a Quarry stands by it; its stone stays there
 * until carts or workers take it to town). Options for the Design Lab, each a yard about 7.6 × 6 m
 * whose back (-z) faces the rock, made by the rules of docs/art/LAB_LESSONS.md:
 * - one signature piece each, seen from far off and used by no other building (a slewing jib
 *   crane, a masons' lodge with sheerlegs, a slipway with its windlass, a dry-stone pound);
 * - room between the stations; real people at work (masons dressing blocks, men at the winch,
 *   a man hauling a sledge), never cubes;
 * - the player's colour on cloth (awnings, sledge blankets, shutters), no flag, no numbers;
 * - the stone the yard holds shows: dressed blocks stack up in steps as it fills (setStock).
 */
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type Object3D,
  TorusGeometry,
} from 'three';
import {
  IRON,
  Kit,
  SHINGLE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import type { VariantMeta } from './types';
import { QUARRY } from '../../sim/config';
import { BOULDER, boulderFaceZ } from './mountainRocks';
import { flatMaterial } from '../models/modelKit';
import { hoist, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

export interface QuarryModel {
  root: Object3D;
  /** How full the yard is (0 empty … 1 the most it shows): the stacks of cut stone grow. */
  setStock(fill: number): void;
  /**
   * Whether miners work its rock: the yard's people (masons, winch men, cutters on the face) are
   * there only then (lab note, 2026-12-29: "animations of people working on it only when there are
   * miners assigned to it").
   */
  setWorking(on: boolean): void;
  /**
   * How many people work there (lab note, 2026-12-31: "animations should change based on the
   * number of workers"): each more miner brings one more person at work, in a set order.
   */
  setWorkers?(count: number): void;
  /**
   * Being built (0 the staked site … 1 done), for a yard that shows its own building stages
   * instead of rising out of the ground.
   */
  setBuild?(progress: number): void;
  /** How far its big stone has been worked (0–1): the works at the face follow it back. */
  setWorked?(fraction: number): void;
  /** The ground under it, in its own frame (so poles and ladders stand on it). */
  fit?(ground: (x: number, z: number) => number): void;
}

export interface QuarryVariant extends VariantMeta {
  build(teamColor: number): QuarryModel;
}

/** Fresh-cut stone, as on the Mountain Rock's faces, so the yard reads as its stone. */
const CUT = 0xd2cdc0;
const CUT_EDGE = 0xb9b3a5;
const CHIPS = 0xe0dccf;
const ROPE = 0xc9b48a;
const DIRT = 0x9a8a70;
const DIRT_DARK = 0x82735c;
const PLANK = 0xb08a58;

/** How many steps the stock shows in. */
const STOCK_STEPS = 5;

// ---------------------------------------------------------------- shared pieces

function person(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'labourer',
  path?: readonly (readonly [number, number])[],
): Object3D {
  const who = yardPerson({ job, look, x, z, yaw, seed, team, ...(path ? { path } : {}) });
  who.userData['crew'] = true;
  k.attach(who);
  return who;
}

/**
 * The yard's back cut into the rock (lab note, 2026-12-29: "built even more into it"): three
 * benches of fresh-cut stone stepping up toward the rock behind the yard (z < -3), tool marks
 * along their edges, timber staging with a ladder on the lowest, a plank ramp up to it, chips at
 * its foot, a cutter with a pick on the second bench and one splitting with wedges on the top.
 * They stand where the Mountain Rock's foot is, so the yard runs into it.
 */
function rockFace(k: Kit, team: number, seed: number, width = 6.4): void {
  // A fourth bench reaches on into the mountain (lab note, 2026-12-30: "more into the mountain
  // and longer").
  const steps = [
    { z: -3.55, h: 0.75, w: width },
    { z: -4.45, h: 1.5, w: width * 0.82 },
    { z: -5.35, h: 2.25, w: width * 0.64 },
    { z: -6.25, h: 3.0, w: width * 0.46 },
  ];
  for (const st of steps) {
    // Deep past the ground, so a bench on a slope or by a lower rock never shows a gap under it.
    k.box(st.w, st.h + 3, 0.95, CUT, 0, (st.h - 3) / 2, st.z);
    k.box(st.w + 0.02, 0.05, 0.06, CUT_EDGE, 0, st.h - 0.03, st.z + 0.46);
    for (let i = 0; i < Math.floor(st.w / 0.55); i++)
      k.box(0.03, st.h * 0.7, 0.02, CUT_EDGE, -st.w / 2 + 0.3 + i * 0.55, st.h * 0.45, st.z + 0.48);
    // A split block left on each bench.
    block(k, 0.55, 0.3, 0.4, ((seed * 7 + st.h * 10) % 3) - 1.4, st.h, st.z + 0.1, 0.2);
  }
  // Staging on the first bench's face, a ladder up to it, a plank ramp for the sledges.
  k.group(1.9, -3.05, 0, (g) => {
    for (const x of [-0.8, 0.8]) g.cyl(0.05, 1.1, TIMBER_DARK, x, 0.55, 0, undefined, 5);
    g.box(1.8, 0.06, 0.5, PLANK, 0, 1.1, -0.15);
    g.box(1.8, 0.05, 0.05, TIMBER_DARK, 0, 1.45, 0.08);
    for (const x of [-0.8, 0.8]) g.cyl(0.03, 0.4, TIMBER_DARK, x, 1.28, 0.08, undefined, 4);
  });
  k.group(-0.6, -3.0, 0, (g) => {
    for (const x of [-0.18, 0.18]) g.beam([x, 0, 0.35], [x, 1.55, -0.15], 0.05, TIMBER);
    for (let i = 1; i < 6; i++) g.box(0.4, 0.04, 0.04, TIMBER_DARK, 0, i * 0.26, 0.35 - i * 0.1);
  });
  // A plank ramp up to the first bench (a thin board, not a block).
  k.box(0.9, 0.06, 1.24, PLANK, -2.3, 0.42, -2.68, [0.62, 0, 0]);
  for (const x of [-2.65, -1.95]) k.box(0.07, 0.07, 1.24, TIMBER_DARK, x, 0.38, -2.68, [0.62, 0, 0]);
  litter(k, 0, -2.9, 2.2, CHIPS, 12, seed);
  // A cutter on the first bench working the second's face, one on the top splitting a block.
  person(k, team, 'mine', 0.7, -3.75, Math.PI, seed + 100).position.y = 0.75;
  person(k, team, 'pound', -0.9, -5.05, Math.PI, seed + 101, 'smith').position.y = 2.25;
}

/** A dressed block `w × h × d` standing on y, with chiselled edge lines. */
function block(k: Kit, w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    g.box(w, h, d, CUT, 0, y + h / 2, 0);
    g.box(w + 0.01, 0.025, d + 0.01, CUT_EDGE, 0, y + h - 0.02, 0);
    g.box(w * 0.7, 0.012, 0.012, CUT_EDGE, 0, y + h * 0.5, d / 2 + 0.006);
  });
}

/** Two timber bearers the stacks stand on, `len` long along x. */
function bearers(k: Kit, x: number, z: number, len: number, depth: number): void {
  for (const dz of [-depth / 2 + 0.12, depth / 2 - 0.12]) k.box(len, 0.1, 0.12, TIMBER_DARK, x, 0.05, z + dz);
}

/**
 * The stock as `STOCK_STEPS` stepped stacks of blocks on bearers at (x, z), each one a separate
 * mesh so setStock can show as many as the yard holds.
 */
function stockSteps(
  x: number,
  z: number,
  cols: number,
  depth: number,
  layout: 'row' | 'pyramid' | 'heap',
  seed: number,
): Object3D[] {
  const out: Object3D[] = [];
  const bw = 0.62;
  const bh = 0.36;
  for (let s = 0; s < STOCK_STEPS; s++) {
    const k = new Kit();
    if (layout === 'heap') {
      // Rough blocks tumbled together, growing outward and upward.
      for (let i = 0; i < 5; i++) {
        const a = (i * 2.4 + s * 1.3 + seed) % (Math.PI * 2);
        const r = 0.25 + s * 0.22;
        const y = Math.max(0, 0.32 * (STOCK_STEPS - s) * 0.35 - 0.1) * (i % 2);
        block(
          k,
          0.5 + (i % 3) * 0.08,
          0.32,
          0.42,
          x + Math.cos(a) * r,
          y,
          z + Math.sin(a) * r * 0.7,
          a * 0.7,
        );
      }
    } else {
      // A row (or a pyramid course) of blocks, one more course per step.
      const course = layout === 'pyramid' ? s : s % 3;
      const n = layout === 'pyramid' ? Math.max(1, cols - s) : cols;
      const along = layout === 'row' ? Math.floor(s / 3) : 0;
      const y = 0.1 + course * bh;
      for (let i = 0; i < n; i++) {
        const xi = x + (i - (n - 1) / 2) * (bw + 0.04) + (s % 2) * 0.03;
        for (let d = 0; d < depth; d++)
          block(
            k,
            bw,
            bh,
            0.5,
            xi,
            y,
            z + (d - (depth - 1) / 2) * 0.54 + along * 1.2,
            ((i + d + s) % 3) * 0.02,
          );
      }
    }
    out.push(k.mesh());
  }
  return out;
}

/**
 * A stone sledge: two runners turned up at the front (+z), cross-boards, a rope bridle, and a
 * team-coloured blanket over its load when `loaded`.
 */
function sledge(k: Kit, x: number, z: number, yaw: number, loaded: boolean, team: number): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) {
      g.box(0.1, 0.1, 1.5, TIMBER_DARK, s * 0.34, 0.06, 0);
      g.box(0.1, 0.1, 0.3, TIMBER_DARK, s * 0.34, 0.14, 0.82, [-0.55, 0, 0]);
    }
    for (let i = 0; i < 5; i++) g.box(0.86, 0.05, 0.16, PLANK, 0, 0.14, -0.6 + i * 0.3);
    g.beam([-0.34, 0.2, 0.92], [0, 0.18, 1.35], 0.025, ROPE);
    g.beam([0.34, 0.2, 0.92], [0, 0.18, 1.35], 0.025, ROPE);
    if (loaded) {
      block(g, 0.7, 0.42, 0.9, 0, 0.17, -0.05);
      // A blanket thrown over the block's back half, in the player's colour.
      g.box(0.74, 0.03, 0.5, team, 0, 0.61, -0.25);
      g.box(0.03, 0.3, 0.5, team, -0.37, 0.46, -0.25);
      g.box(0.03, 0.3, 0.5, team, 0.37, 0.46, -0.25);
      g.beam([-0.38, 0.2, 0.2], [0.38, 0.2, 0.2], 0.02, ROPE);
    }
  });
}

/** A mason's banker: a stone bench with a block on it, chips round its foot. */
function banker(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.box(0.9, 0.55, 0.55, STONE_DARK, 0, 0.275, 0);
    g.box(1.0, 0.08, 0.62, STONE, 0, 0.59, 0);
    block(g, 0.5, 0.3, 0.36, 0.05, 0.63, 0);
    // Mallet and chisel laid on the bench.
    g.cyl(0.05, 0.14, TIMBER, -0.36, 0.69, 0.12, [0, 0, Math.PI / 2], 6);
    g.box(0.02, 0.02, 0.18, IRON, -0.3, 0.65, -0.12);
  });
  litter(k, x, z + 0.35, 0.6, CHIPS, 8, x * 3 + z);
}

/** Bare worked ground for the yard, with darker wheel/sledge ruts to the front. */
/**
 * An earth bank under a floor `w` × `d`: as deep as `depth`, spreading `spread` m out at its foot,
 * so on sloping ground the yard reads as a terrace cut into the hill, its downhill side a slope of
 * earth, not a block standing off the ground (lab note, 2026-12-30: "some parts still appear
 * floating"). On level ground it is all underground.
 */
function bank(w: number, d: number, depth: number, spread: number): BufferGeometry {
  const g = new BoxGeometry(w, depth, d).translate(0, -depth / 2, 0);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > -depth + 0.01) continue;
    pos.setX(i, pos.getX(i) + Math.sign(pos.getX(i)) * spread);
    pos.setZ(i, pos.getZ(i) + Math.sign(pos.getZ(i)) * spread);
  }
  g.computeVertexNormals();
  return g;
}

function yardGround(k: Kit, w: number, d: number): void {
  // A trodden floor on an earth bank, so on sloping ground it sits in the slope.
  k.add(bank(w, d, 2.6, 1.2), DIRT, [0, 0.01, 0], undefined, 0);
  k.box(w * 0.92, 0.031, d * 0.86, DIRT_DARK, 0, 0.016, -0.1);
  for (const x of [-0.45, 0.45]) k.box(0.18, 0.033, d * 0.6, 0x75674f, x + 0.4, 0.017, d * 0.18);
  litter(k, -w * 0.3, -d * 0.2, 1.2, CHIPS, 10, 3);
  litter(k, w * 0.25, d * 0.1, 1.0, CHIPS, 8, 7);
}

/** An open shed: four posts, a shingled lean-to roof falling to the front, a team awning. */
function openShed(k: Kit, x: number, z: number, w: number, d: number, team: number): void {
  k.group(x, z, 0, (g) => {
    const back = 2.3;
    const front = 1.75;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const h = sz < 0 ? back : front;
        g.cyl(0.07, h, TIMBER_DARK, (sx * w) / 2, h / 2, (sz * d) / 2, undefined, 6);
      }
    const rise = back - front;
    const len = Math.hypot(d, rise) + 0.3;
    const tilt = Math.atan2(rise, d);
    g.box(w + 0.4, 0.08, len, SHINGLE, 0, (back + front) / 2 + 0.06, 0, [tilt, 0, 0]);
    for (let i = 0; i < 3; i++)
      g.box(w + 0.42, 0.03, 0.04, 0x3a2d22, 0, back - 0.1 - i * (rise / 3), -d / 2 + 0.1 + i * (d / 3), [
        tilt,
        0,
        0,
      ]);
    // A striped awning valance in the player's colour along the front.
    for (let i = 0; i < 6; i++)
      g.box(
        w / 6 - 0.02,
        0.26,
        0.03,
        i % 2 ? team : 0xefe4c6,
        -w / 2 + (i + 0.5) * (w / 6),
        front - 0.08,
        d / 2 + 0.18,
      );
    // Tools hung on the back wall and a closed back of boards.
    g.box(w, back - 0.2, 0.05, TIMBER, 0, (back - 0.2) / 2, -d / 2);
    for (let i = 0; i < 3; i++) {
      g.cyl(0.02, 0.8, TIMBER_FRESH, -w / 2 + 0.5 + i * 0.35, 1.2, -d / 2 + 0.06, [0, 0, 0.15], 5);
      g.box(0.18, 0.06, 0.03, IRON, -w / 2 + 0.5 + i * 0.35 + 0.06, 1.6, -d / 2 + 0.06);
    }
  });
}

/** A hand winch: a drum on two trestles, crank handles either end; the drum turns. */
function winch(k: Kit, x: number, z: number, yaw: number, team: number, seed: number): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.55, 0, -0.25], [s * 0.55, 0.85, 0], 0.07, TIMBER_DARK);
      g.beam([s * 0.55, 0, 0.25], [s * 0.55, 0.85, 0], 0.07, TIMBER_DARK);
    }
    g.moving(0, 0.85, 0, { kind: 'spin', axis: 'x', speed: 1.1 }, (d) => {
      d.cyl(0.16, 1.0, TIMBER, 0, 0, 0, [0, 0, Math.PI / 2], 8);
      d.add(new TorusGeometry(0.16, 0.025, 4, 10), ROPE, [0.15, 0, 0], [0, Math.PI / 2, 0]);
      for (const s of [-1, 1]) {
        d.box(0.04, 0.4, 0.04, IRON, s * 0.62, 0.18, 0);
        d.box(0.18, 0.04, 0.04, IRON, s * 0.7, 0.38, 0);
      }
    });
  });
  // Two men at the cranks.
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  for (const s of [-1, 1]) {
    const lx = s * 0.95;
    person(k, team, 'saw', x + lx * c, z - lx * sn, yaw + Math.PI, seed + s);
  }
}

// ---------------------------------------------------------------- 1 · Jib Crane Yard

/**
 * A tall jib crane at the back corner, by the rock, slowly slewing a block on its hook: the yard's
 * sign from across the map. Men at its winch, a mason dressing a block under a striped awning, two
 * sledges (one loaded), the dressed blocks in rows on bearers.
 */
function jibCraneYard(team: number): QuarryModel {
  const k = new Kit();
  yardGround(k, 7.6, 6);
  rockFace(k, team, 1);
  // The crane: a braced mast on a timber cross, a jib that turns round it.
  k.group(-2.4, -1.9, 0, (g) => {
    g.box(1.8, 0.16, 0.24, TIMBER_DARK, 0, 0.08, 0);
    g.box(0.24, 0.16, 1.8, TIMBER_DARK, 0, 0.08, 0);
    for (const [dx, dz] of [
      [0.85, 0],
      [-0.85, 0],
      [0, 0.85],
      [0, -0.85],
    ] as const)
      g.beam([dx, 0.12, dz], [0, 2.2, 0], 0.08, TIMBER);
    g.cyl(0.14, 4.6, TIMBER_DARK, 0, 2.3, 0, undefined, 8);
    g.cyl(0.2, 0.2, IRON, 0, 4.4, 0, undefined, 8);
    g.moving(0, 3.0, 0, { kind: 'swing', axis: 'y', amp: 0.75, period: 14, base: 2.35 }, (j) => {
      // Swings between the rock's face (behind) and the yard: the block never leaves the plot.
      // Jib from the mast up and out, a stay back to the mast's top, the hook rope and a block.
      j.beam([0, 0, 0.1], [0, 1.9, 3.0], 0.12, TIMBER);
      j.beam([0, 1.5, 0], [0, 1.9, 3.0], 0.04, ROPE);
      j.beam([0, 0.1, 0.12], [0, 0.4, 1.0], 0.07, TIMBER_DARK);
      j.cyl(0.07, 0.12, IRON, 0, 1.85, 3.0, [0, 0, Math.PI / 2], 6);
      j.moving(0, 1.8, 3.0, { kind: 'swing', axis: 'x', amp: 0.06, period: 2.6 }, (r) => {
        r.cyl(0.012, 2.6, ROPE, 0, -1.3, 0, undefined, 4);
        r.beam([-0.25, -2.62, 0], [0, -2.5, 0], 0.015, ROPE);
        r.beam([0.25, -2.62, 0], [0, -2.5, 0], 0.015, ROPE);
        block(r, 0.62, 0.4, 0.5, 0, -3.02, 0);
      });
    });
  });
  winch(k, -0.6, -1.9, 0, team, 11);
  openShed(k, 2.05, -1.6, 2.8, 1.9, team);
  banker(k, 1.6, -1.4, 0);
  person(k, team, 'pound', 1.6, -0.85, Math.PI, 21);
  banker(k, 2.7, -1.5, 0.15);
  person(k, team, 'hammer', 2.7, -0.95, Math.PI + 0.2, 22);
  sledge(k, -2.4, 1.6, 0.25, true, team);
  sledge(k, -1.0, 2.1, -0.15, false, team);
  person(k, team, 'pickup', -0.7, 1.2, 0.4, 23, 'carter');
  bearers(k, 1.9, 1.35, 3.1, 1.2);
  const stock = stockSteps(1.9, 1.35, 4, 2, 'row', 1);
  const root = k.mesh();
  for (const s of stock) root.add(s);
  return stocked(root, stock);
}

// ---------------------------------------------------------------- 2 · Masons' Lodge

/** The most people the lodge shows at work. */
const PANEL_CREW = 6;

/**
 * The people working the rock's cut face from the back of the yard: a cutter at the face and a
 * splitter at a block beside it, chips round them. The face itself is the Mountain Rock's (it
 * is cut in steps as it is mined, and a Quarry always stands right in front of it: lab note,
 * 2026-12-31, "think where in the mountain the stone is, then the quarry based on that"), so the
 * yard brings no rock of its own.
 */
function faceCrew(k: Kit, team: number): Object3D[] {
  // The trodden way from the yard's back edge up to the face (the yard stands QUARRY.yardDistance
  // in front of the rock, clear of its foot), on its own earth bank.
  k.add(bank(6.0, 2.2, 2.6, 1.0), DIRT, [0, 0.005, -4.1], undefined, 0);
  k.box(5.2, 0.028, 1.9, DIRT_DARK, 0, 0.014, -4.1);
  const cutter = yardPerson({
    job: 'mine',
    look: 'labourer',
    x: 0.6,
    z: -4.6,
    yaw: Math.PI,
    seed: 101,
    team,
  });
  const splitter = yardPerson({
    job: 'pound',
    look: 'smith',
    x: -1.3,
    z: -3.9,
    yaw: Math.PI * 0.8,
    seed: 121,
    team,
  });
  block(k, 0.55, 0.32, 0.4, -1.3, 0, -4.3, 0.3);
  litter(k, 0, -4.3, 1.6, CHIPS, 12, 11);
  k.attach(cutter);
  k.attach(splitter);
  return [cutter, splitter];
}

/**
 * Masons' Lodge, round 3 (lab note, 2026-12-31: "show it before it's even built, then built, and
 * its worked levels… animations that change with the number of workers"). A long half-open
 * masons' lodge (stone footing, timber frame, shingled roof) with masons at their bankers, sheerlegs
 * lowering a block onto a sledge, a roller track out, the stock a stepped pyramid; behind it the
 * mountain's rock, cut into more steps the more it is worked. It shows its own building: a staked
 * site with timber laid out, the footing, the frame in scaffolding, the roof on, then the gear.
 * Its people come one per miner: a cutter at the face, a hauler, a mason, a man at the sheerlegs,
 * a second mason, a splitter on the steps.
 */
function masonsLodge(team: number): QuarryModel {
  const root = new Group();
  const ground = new Kit();
  yardGround(ground, 7.6, 6);
  root.add(ground.mesh());
  const faceKit = new Kit();
  const [cutter, splitter] = faceCrew(faceKit, team);
  root.add(faceKit.mesh());

  // Built in stages, each its own part.
  const site = new Kit();
  // Stakes and lines marking the lodge and the yard, timber laid out ready, a cart of stone.
  for (const [x, z] of [
    [-3.55, -2.5],
    [-1.55, -2.5],
    [-3.55, 2.1],
    [-1.55, 2.1],
    [3.5, 2.8],
    [3.5, -2.6],
  ] as const)
    site.box(0.05, 0.45, 0.05, TIMBER_FRESH, x, 0.22, z);
  for (const [a, b] of [
    [
      [-3.55, -2.5],
      [-1.55, -2.5],
    ],
    [
      [-1.55, -2.5],
      [-1.55, 2.1],
    ],
    [
      [-1.55, 2.1],
      [-3.55, 2.1],
    ],
    [
      [-3.55, 2.1],
      [-3.55, -2.5],
    ],
  ] as const)
    site.beam([a[0], 0.38, a[1]], [b[0], 0.38, b[1]], 0.008, 0xf2efe6);
  for (let i = 0; i < 5; i++)
    site.log('z', 0.2, 2.6, 0.08 + (i % 2) * 0.12, 0.6 + (i >> 1) * 0.2 + (i % 2) * 0.1, 0.07, TIMBER);
  const sitePart = site.mesh();

  const footing = new Kit();
  footing.group(-2.55, -0.2, 0, (g) => g.box(2.0, 0.4, 4.6, STONE_DARK, 0, 0.2, 0));
  const footingPart = footing.mesh();

  const frame = new Kit();
  frame.group(-2.55, -0.2, 0, (g) => {
    for (const z of [-2.1, -0.7, 0.7, 2.1]) {
      g.cyl(0.08, 2.1, TIMBER_DARK, -0.85, 1.45, z, undefined, 6);
      g.cyl(0.08, 2.1, TIMBER_DARK, 0.85, 1.45, z, undefined, 6);
    }
    g.box(0.08, 1.9, 4.4, TIMBER, -0.9, 1.35, 0);
    g.box(1.8, 0.1, 4.5, TIMBER_DARK, 0, 2.5, 0);
  });
  const framePart = frame.mesh();

  // Scaffold poles and a walk board round the frame while it goes up.
  const scaffold = new Kit();
  scaffold.group(-2.55, -0.2, 0, (g) => {
    for (const z of [-2.4, 0, 2.4]) g.cyl(0.04, 2.9, TIMBER_FRESH, 1.2, 1.45, z, undefined, 5);
    g.box(0.35, 0.05, 5.0, PLANK, 1.15, 1.9, 0);
    g.box(0.05, 0.05, 5.0, TIMBER_FRESH, 1.2, 2.5, 0);
  });
  const scaffoldPart = scaffold.mesh();

  const roof = new Kit();
  roof.group(-2.55, -0.2, 0, (g) => {
    g.gable(2.4, 5.0, 2.5, 1.1, SHINGLE, 0, 0, 'z');
    // Barge boards in the player's colour on both gable ends, and a cloth over the open side's
    // beam (no flag).
    for (const z of [-2.52, 2.52]) {
      g.beam([-1.2, 2.5, z], [0, 3.6, z], 0.1, team);
      g.beam([1.2, 2.5, z], [0, 3.6, z], 0.1, team);
    }
    for (let i = 0; i < 7; i++) g.box(0.03, 0.24, 0.6, i % 2 ? team : 0xefe4c6, 0.9, 2.3, -1.95 + i * 0.65);
    // Templates (wooden profiles) on the back wall, the masons' mark, and tools.
    g.box(0.04, 0.06, 0.5, TIMBER_FRESH, -0.84, 1.9, -1.4);
    g.box(0.04, 0.4, 0.06, TIMBER_FRESH, -0.84, 1.7, -1.6);
    for (let i = 0; i < 3; i++) g.cyl(0.02, 0.8, TIMBER_FRESH, -0.82, 1.2, 0.9 + i * 0.3, [0.15, 0, 0], 5);
  });
  const roofPart = roof.mesh();

  const gear = new Kit();
  banker(gear, -2.45, -1.3, -Math.PI / 2);
  banker(gear, -2.45, 0.3, -Math.PI / 2);
  // Sheerlegs on the yard floor at the foot of the face, a block on the rope over a waiting sledge.
  hoist(gear, 1.4, -2.2, 3.0, (g, y) => block(g, 0.6, 0.4, 0.5, 0, y - 0.4, 0));
  sledge(gear, 1.4, -1.55, 0, false, team);
  // The roller track: logs across the way out, a loaded sledge on it.
  for (let i = 0; i < 6; i++) gear.log('x', 2.1, 2.9, 0.07, -0.4 + i * 0.55, 0.07, TIMBER);
  sledge(gear, 2.5, 1.2, 0, true, team);
  bearers(gear, 0.1, 1.5, 2.8, 1.4);
  const gearPart = gear.mesh();
  root.add(sitePart, footingPart, framePart, scaffoldPart, roofPart, gearPart);

  // The yard's people, in the order they come: (the face cutter,) a hauler, a mason, the man at
  // the sheerlegs, a second mason (the splitter on the steps last).
  const yard = new Kit();
  const hauler = person(yard, team, 'shuttle', 2.5, 2.3, 0, 34, 'carter', [
    [2.5, 2.4],
    [2.5, 2.9],
  ]);
  const mason = person(yard, team, 'pound', -1.85, -1.3, Math.PI / 2, 31, 'smith');
  const tender = person(yard, team, 'tend', 0.5, -1.8, 1.2, 33);
  const mason2 = person(yard, team, 'hammer', -1.85, 0.3, Math.PI / 2, 32);
  root.add(yard.mesh());

  const stock = stockSteps(0.1, 1.5, 4, 2, 'pyramid', 2);
  for (const st of stock) root.add(st);

  let workers = PANEL_CREW;
  let built = 1;
  let fill = 0.4;
  const show = (): void => {
    const done = built >= 1;
    sitePart.visible = !done && built < 0.35;
    footingPart.visible = built >= 0.15;
    framePart.visible = built >= 0.4;
    scaffoldPart.visible = !done && built >= 0.4;
    roofPart.visible = built >= 0.75;
    gearPart.visible = done;
    // The face cutter first, then the yard's people, the splitter last.
    const order = [cutter, hauler, mason, tender, mason2, splitter].filter(
      (o): o is Object3D => o !== undefined,
    );
    order.forEach((c, i) => (c.visible = done && i < workers));
    const shown = !done || fill <= 0 ? 0 : Math.max(1, Math.ceil(Math.min(1, fill) * stock.length));
    stock.forEach((st, i) => (st.visible = i < shown));
  };
  show();
  return {
    root,
    setStock: (f) => {
      fill = f;
      show();
    },
    setWorking: (on) => {
      workers = on ? PANEL_CREW : 0;
      show();
    },
    setWorkers: (n) => {
      workers = Math.max(0, Math.floor(n));
      show();
    },
    setBuild: (p) => {
      built = Math.max(0, Math.min(1, p));
      show();
    },
  };
}

// ---------------------------------------------------------------- 3 · Slipway Yard

/**
 * A timber slipway runs down from the rock's foot into the yard, a loaded sledge on it held by a
 * rope from the windlass at its top (two men turning it). A small tool hut with a team door, a
 * rough heap of blocks on log skids that grows outward.
 */
function slipwayYard(team: number): QuarryModel {
  const k = new Kit();
  yardGround(k, 7.6, 6);
  rockFace(k, team, 3);
  // The slipway: two long rails on trestles, falling from the back (high) to the front.
  const top = 1.3;
  k.group(-1.4, 0, 0, (g) => {
    for (const s of [-1, 1]) g.beam([s * 0.45, top, -2.8], [s * 0.45, 0.12, 1.4], 0.14, TIMBER);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = top + (0.12 - top) * t;
      const z = -2.8 + 4.2 * t;
      g.box(1.2, 0.06, 0.14, TIMBER_DARK, 0, y + 0.08, z);
      if (y > 0.3) for (const s of [-1, 1]) g.cyl(0.05, y, TIMBER_DARK, s * 0.5, y / 2, z, undefined, 5);
    }
    // Grease-dark streaks on the rails.
    for (const s of [-1, 1]) g.beam([s * 0.45, top + 0.08, -2.7], [s * 0.45, 0.2, 1.3], 0.05, 0x5a4a38);
    // A loaded sledge come down to the slipway's foot, where the slope has flattened out.
    g.raised(0.2, (r) => sledge(r, 0, 1.05, 0, true, team));
  });
  // The windlass at the top, over the rock's foot.
  winch(k, -1.4, -2.75, 0, team, 41);
  // The tool hut on the right: stone base, plank walls, a team door, a shingled roof.
  k.group(2.3, -1.5, 0, (g) => {
    g.box(2.0, 0.3, 1.6, STONE_DARK, 0, 0.15, 0);
    g.box(1.9, 1.5, 1.5, TIMBER, 0, 1.05, 0);
    for (let i = 0; i < 4; i++) g.box(1.92, 0.03, 0.03, TIMBER_DARK, 0, 0.45 + i * 0.38, 0.76);
    g.box(0.6, 1.1, 0.05, team, -0.35, 0.85, 0.77);
    g.box(0.62, 0.06, 0.06, TIMBER_DARK, -0.35, 1.42, 0.78);
    g.gable(2.2, 1.9, 1.8, 0.8, SHINGLE, 0, 0, 'x');
    // Picks and wedges by the door; a grindstone.
    g.cyl(0.02, 1.0, TIMBER_FRESH, 0.35, 0.5, 0.85, [0.2, 0, 0.1], 5);
    g.box(0.3, 0.05, 0.05, IRON, 0.37, 0.98, 0.95);
    g.cyl(0.28, 0.1, STONE_LIGHT, 0.75, 0.55, 1.15, [Math.PI / 2, 0, 0], 12);
    g.box(0.1, 0.45, 0.1, TIMBER_DARK, 0.75, 0.22, 1.15);
  });
  person(k, team, 'pound', 1.4, -0.4, -0.6, 42, 'smith');
  banker(k, 0.9, -0.85, 0.5);
  // Skids for the heap, and a man walking blocks to it from the slipway's foot.
  for (let i = 0; i < 4; i++) k.log('x', 0.6, 3.2, 0.06, 0.8 + i * 0.55, 0.06, TIMBER_DARK);
  person(k, team, 'shuttle', -0.6, 1.6, 0, 43, 'carter', [
    [-0.7, 1.7],
    [0.6, 1.5],
  ]);
  const stock = stockSteps(1.9, 1.6, 3, 2, 'heap', 3);
  const root = k.mesh();
  for (const s of stock) root.add(s);
  return stocked(root, stock);
}

// ---------------------------------------------------------------- 4 · Stone Pound

/**
 * A dry-stone walled pound with a gap to the front: the stone is kept inside its walls (so it
 * reads as stone kept here, not a store in town). A three-legged hoist in the middle, a tally hut
 * with a team-painted tally board of notches, a mason splitting a block with wedges, sledges
 * parked by the gate.
 */
function stonePound(team: number): QuarryModel {
  const k = new Kit();
  yardGround(k, 7.6, 6);
  rockFace(k, team, 4);
  // The walls: rough courses of fieldstones round three sides and either side of the gap.
  const wall = (x0: number, z0: number, x1: number, z1: number, seed: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(len / 0.36);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      for (let c = 0; c < 3; c++) {
        const j = ((i * 7 + c * 3 + seed) % 5) * 0.012;
        k.stone(
          0.2 - c * 0.02 + j,
          x + (c % 2) * 0.08,
          0.16 + c * 0.24,
          z,
          c === 2 ? STONE_LIGHT : c ? STONE : STONE_DARK,
        );
      }
    }
  };
  wall(-3.4, -2.6, 3.4, -2.6, 1);
  wall(-3.4, -2.6, -3.4, 2.6, 2);
  wall(3.4, -2.6, 3.4, 2.6, 3);
  wall(-3.4, 2.6, -1.0, 2.6, 4);
  wall(1.0, 2.6, 3.4, 2.6, 5);
  // Gate stones: two tall uprights.
  for (const x of [-1.0, 1.0]) k.box(0.36, 1.25, 0.36, STONE_LIGHT, x, 0.62, 2.6);
  // The tripod hoist in the middle with a block on its chain.
  k.group(-0.4, -0.6, 0, (g) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      g.beam([Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1], [0, 3.1, 0], 0.08, TIMBER);
    }
    g.cyl(0.12, 0.2, IRON, 0, 3.05, 0, undefined, 6);
    g.moving(0, 3.0, 0, { kind: 'swing', axis: 'z', amp: 0.07, period: 3.0 }, (r) => {
      for (let i = 0; i < 8; i++)
        r.add(new TorusGeometry(0.045, 0.012, 4, 6), IRON, [0, -0.18 - i * 0.16, 0], [0, i * 1.57, 0]);
      block(r, 0.66, 0.42, 0.52, 0, -1.9, 0);
    });
  });
  person(k, team, 'tend', 0.5, -0.4, -1.6, 51);
  // The tally hut in the back-right corner: wattle walls, thatched roof, the tally board outside.
  k.group(2.3, -1.6, 0, (g) => {
    g.cyl(0.85, 1.4, 0xb89a6a, 0, 0.7, 0, undefined, 9);
    g.add(new CylinderGeometry(0.12, 1.15, 1.0, 9), 0xc8a85a, [0, 1.9, 0]);
    g.box(0.5, 0.9, 0.05, 0x2e231a, 0, 0.5, 0.84);
    // The tally board: a team-painted board with notched sticks, one more for each load.
    g.box(0.08, 1.4, 0.08, TIMBER_DARK, -0.85, 0.7, 0.95);
    g.box(0.7, 0.5, 0.05, team, -0.6, 1.2, 0.98);
    for (let i = 0; i < 6; i++) g.box(0.03, 0.34, 0.02, 0xefe4c6, -0.85 + i * 0.1, 1.2, 1.01);
    g.box(0.5, 0.02, 0.02, 0xefe4c6, -0.6, 1.2, 1.02, [0, 0, 0.4]);
  });
  person(k, team, 'idle', 1.6, -0.75, 0.4, 52, 'scholar');
  // A mason splitting a block with wedges.
  block(k, 0.9, 0.5, 0.6, -2.3, 0, -1.7, 0.2);
  for (let i = 0; i < 3; i++) k.box(0.04, 0.12, 0.08, IRON, -2.55 + i * 0.25, 0.54, -1.68);
  person(k, team, 'pound', -2.3, -1.05, Math.PI, 53, 'smith');
  // Sledges parked by the gate.
  sledge(k, -2.4, 1.6, 0.1, false, team);
  sledge(k, 2.4, 1.6, -0.1, true, team);
  bearers(k, 0.3, 1.0, 2.6, 1.2);
  const stock = stockSteps(0.3, 1.0, 4, 2, 'row', 4);
  const root = k.mesh();
  for (const s of stock) root.add(s);
  return stocked(root, stock);
}

/** A quarry model whose stock meshes show as the yard fills. */
function stocked(root: Object3D, stock: readonly Object3D[]): QuarryModel {
  const crew: Object3D[] = [];
  root.traverse((o) => {
    if (o.userData['crew']) crew.push(o);
  });
  const set = (fill: number): void => {
    const f = Math.max(0, Math.min(1, fill));
    const shown = f <= 0 ? 0 : Math.max(1, Math.ceil(f * stock.length));
    stock.forEach((s, i) => (s.visible = i < shown));
  };
  set(0.4);
  return {
    root,
    setStock: set,
    setWorking: (on) => {
      for (const c of crew) c.visible = on;
    },
  };
}

// ---------------------------------------------------------------- built into the big stone

/**
 * Quarries built into the big stone (Embedded Boulder; user, 2027-01-01: "the quarry is built into
 * that big rock: ladders and wood built into it for mining, a crane takes and moves the blocks of
 * stone mined… when people work, people in it working, by the number of workers… with time the
 * big stone and the quarry change; the stone blocks grow with the stone gathered, and less when
 * it is taken"). The stone's centre is QUARRY.yardDistance behind the yard's middle; its face
 * (boulderFaceZ) moves back as it is worked, and the timber works at the face move with it.
 */
type Works = 'jib' | 'treadwheel' | 'slide' | 'jibSlide';

/** Where the big stone's face is at its foot, in the yard's frame, worked `t`. */
function faceAt(t: number): number {
  return -QUARRY.yardDistance + boulderFaceZ(t);
}

/** Calls `fn(seconds)` before each frame the object's meshes are drawn (visual only). */
function animate(obj: Object3D, fn: (time: number) => void): void {
  let last = -1;
  const run = (): void => {
    const now = performance.now() / 1000;
    if (now === last) return;
    last = now;
    fn(now);
  };
  obj.traverse((o) => {
    if ('isMesh' in o) o.onBeforeRender = run;
  });
}

/** Timber poles from the ground up to `top` (absolute y), a ladder, planks: the face's staging. */
function staging(
  k: Kit,
  ground: (x: number, z: number) => number,
  face: number,
  foot: number,
  levels: number,
  width: number,
): void {
  const half = width / 2;
  for (let lv = 1; lv <= levels; lv++) {
    // Each level on the step it works: the higher steps are further back.
    const zBack = face - (lv - 1) * BOULDER.tread + 0.05;
    const y = foot + lv * BOULDER.riser - 0.05;
    const depth = 0.75;
    k.box(width, 0.06, depth, PLANK, 0, y, zBack + depth / 2);
    k.box(width, 0.05, 0.05, TIMBER_DARK, 0, y + 0.5, zBack + depth + 0.02);
    for (const x of [-half, -half / 3, half / 3, half])
      for (const z of [zBack + 0.08, zBack + depth]) {
        const g = ground(x, z);
        k.cyl(0.045, y + 0.55 - g, TIMBER_DARK, x, (y + 0.55 + g) / 2, z, undefined, 5);
      }
    // Cross braces on the front.
    const g0 = ground(-half, zBack + depth);
    k.beam([-half, g0 + 0.2, zBack + depth + 0.03], [half / 3, y - 0.05, zBack + depth + 0.03], 0.03, TIMBER);
  }
  // Ladders: from the ground up the front, then level to level.
  for (let lv = 1; lv <= levels; lv++) {
    const zBack = face - (lv - 1) * BOULDER.tread + 0.05;
    const x = lv % 2 ? half - 0.4 : -half + 0.4;
    const z = zBack + 0.95;
    const from = lv === 1 ? ground(x, z + 0.35) : foot + (lv - 1) * BOULDER.riser;
    const to = foot + lv * BOULDER.riser + 0.2;
    for (const dx of [-0.18, 0.18]) k.beam([x + dx, from, z + 0.35], [x + dx, to, z - 0.05], 0.03, TIMBER);
    for (let r = 1; r < 5; r++) {
      const f = r / 5;
      k.box(0.36, 0.03, 0.03, TIMBER_DARK, x, from + (to - from) * f, z + 0.35 - 0.4 * f);
    }
  }
}

/**
 * The lifting gear, animated, in the yard's frame, between a pick-up at the face's foot and a
 * drop on the stock: a jib crane (its jib swings, a trolley runs along it, the hook drops), a
 * treadwheel crane (a man walks the wheel, the block rises up the face), or a plank slide (a
 * block slides down from the first level to the sledge at its foot).
 */
/**
 * A plank slide from the first staging level down to `endZ`, sheerlegs at its top lowering the cut
 * block onto it, a block sliding down it while people work.
 */
function addSlide(
  g: Group,
  ground: (x: number, z: number) => number,
  face: number,
  foot: number,
  endZ: number,
  moving: () => boolean,
): { x: number; z: number; y: number } {
  const k = new Kit();
  const topZ = face + 0.9;
  const topY = foot + BOULDER.riser;
  const endY = ground(1.2, endZ) + 0.25;
  for (const x of [0.75, 1.65]) k.beam([x, topY, topZ], [x, endY, endZ], 0.06, TIMBER_DARK);
  const len = Math.hypot(endZ - topZ, endY - topY);
  const tilt = Math.atan2(topY - endY, endZ - topZ);
  k.box(1.0, 0.05, len, PLANK, 1.2, (topY + endY) / 2 + 0.05, (topZ + endZ) / 2, [tilt, 0, 0]);
  // Side boards so the block stays on, and a stop at the foot.
  for (const x of [0.7, 1.7])
    k.box(0.05, 0.14, len, TIMBER, x, (topY + endY) / 2 + 0.12, (topZ + endZ) / 2, [tilt, 0, 0]);
  k.box(1.0, 0.3, 0.1, TIMBER_DARK, 1.2, endY + 0.15, endZ + 0.05);
  for (const f of [0.3, 0.6]) {
    const zz = topZ + (endZ - topZ) * f;
    const yy = topY + (endY - topY) * f;
    for (const x of [0.75, 1.65])
      k.cyl(0.04, yy - ground(x, zz), TIMBER_DARK, x, (yy + ground(x, zz)) / 2, zz, undefined, 5);
  }
  hoist(k, 1.2, face + 0.6, 2.6, (h, y) => block(h, 0.55, 0.36, 0.45, 0, y - 0.36, 0));
  g.add(k.mesh());
  const slider = new Kit();
  block(slider, 0.6, 0.38, 0.5, 0, 0.08, 0);
  const s2 = slider.mesh();
  g.add(s2);
  animate(s2, (time) => {
    const c = moving() ? (time % 6) / 6 : 0;
    const f = c < 0.7 ? (c / 0.7) ** 1.6 : 1;
    s2.position.set(1.2, topY + (endY - topY) * f + 0.06, topZ + (endZ - topZ) * f);
    s2.rotation.x = tilt;
    s2.visible = moving() && c < 0.85;
  });
  return { x: 1.2, z: endZ - 0.3, y: endY };
}

function lifter(
  kind: Works,
  ground: (x: number, z: number) => number,
  face: number,
  foot: number,
  team: number,
  moving: () => boolean,
): Object3D {
  const g = new Group();
  const k = new Kit();
  if (kind === 'jib' || kind === 'jibSlide') {
    // Options 1 and 3 combined (lab note, 2027-01-01): the slide brings the block to the yard's
    // back edge and the crane takes it from there to the stacks.
    const slid = kind === 'jibSlide' ? addSlide(g, ground, face, foot, -3.0, moving) : null;
    // A mast by the face, a jib turning over the yard.
    const mx = 2.9;
    const mz = face + 1.9;
    const base = ground(mx, mz);
    const h = 4.6;
    k.cyl(0.11, h, TIMBER_DARK, mx, base + h / 2, mz, undefined, 6);
    for (const [dx, dz] of [
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
    ] as const)
      k.beam([mx + dx, ground(mx + dx, mz + dz), mz + dz], [mx, base + 1.6, mz], 0.05, TIMBER);
    k.box(0.5, 0.35, 0.5, TIMBER, mx, base + 0.18, mz + 0.55);
    k.cyl(0.13, 0.5, TIMBER_FRESH, mx, base + 0.55, mz + 0.55, [0, 0, Math.PI / 2], 8);
    g.add(k.mesh());
    const arm = new Group();
    arm.position.set(mx, base + h - 0.15, mz);
    const jk = new Kit();
    jk.box(0.12, 0.14, 6.4, TIMBER, 0, 0, 2.6);
    jk.box(0.08, 0.08, 1.2, TIMBER_DARK, 0, 0, -0.8);
    jk.box(0.5, 0.45, 0.5, STONE_DARK, 0, -0.1, -1.3);
    jk.beam([0, 0.9, 0], [0, 0, 5.6], 0.025, ROPE);
    jk.beam([0, 0.9, 0], [0, 0, -1.3], 0.025, ROPE);
    jk.cyl(0.03, 0.9, TIMBER_DARK, 0, 0.45, 0, undefined, 4);
    // Your colour on a board on the jib.
    jk.box(0.14, 0.18, 0.7, team, 0, 0.02, 1.0);
    arm.add(jk.mesh());
    const trolley = new Group();
    const rope = new Mesh(new CylinderGeometry(0.012, 0.012, 1, 4).translate(0, -0.5, 0), flatMaterial(ROPE));
    const load = new Kit();
    block(load, 0.6, 0.4, 0.5, 0, -0.45, 0);
    const loadMesh = load.mesh();
    trolley.add(rope, loadMesh);
    arm.add(trolley);
    g.add(arm);
    // The pick-up at the face's foot, the drop on the stock, as angle and reach from the mast.
    const pick = slid ? { x: slid.x, z: slid.z } : { x: 0.9, z: face + 0.9 };
    const drop = { x: 0.2, z: 1.2 };
    const polar = (p: { x: number; z: number }): [number, number] => [
      Math.atan2(p.x - mx, p.z - mz),
      Math.hypot(p.x - mx, p.z - mz),
    ];
    const [a0, r0] = polar(pick);
    const [a1, r1] = polar(drop);
    const top = arm.position.y;
    const y0 = ground(pick.x, pick.z) + 0.45;
    const y1 = ground(drop.x, drop.z) + 1.6;
    animate(g, (time) => {
      const c = moving() ? (time % 12) / 12 : 0.05;
      // 0–.15 down at the face, .15–.25 up with a block, .25–.55 swing over, .55–.65 down,
      // .65–.75 up empty, .75–1 swing back.
      const e = (x: number): number => x * x * (3 - 2 * x);
      const swing = c < 0.25 ? 0 : c < 0.55 ? e((c - 0.25) / 0.3) : c < 0.75 ? 1 : 1 - e((c - 0.75) / 0.25);
      const low =
        c < 0.15
          ? e(c / 0.15)
          : c < 0.25
            ? 1 - e((c - 0.15) / 0.1)
            : c < 0.55
              ? 0
              : c < 0.65
                ? e((c - 0.55) / 0.1)
                : c < 0.75
                  ? 1 - e((c - 0.65) / 0.1)
                  : 0;
      arm.rotation.y = a0 + (a1 - a0) * swing;
      trolley.position.z = r0 + (r1 - r0) * swing;
      const hookY = top - 1.2 - (top - 1.2 - (swing > 0.5 ? y1 : y0)) * low;
      const drop = top - hookY;
      rope.scale.y = drop;
      loadMesh.position.y = -drop;
      loadMesh.visible = c > 0.1 && c < 0.62;
    });
    return g;
  }
  if (kind === 'treadwheel') {
    // An A-frame over the face with a beam out, the great wheel beside it turned by a walker.
    const x = -2.6;
    const z = face + 1.5;
    const base = ground(x, z);
    for (const sx of [-0.7, 0.7]) {
      k.beam([x + sx, ground(x + sx, z + 0.6), z + 0.6], [x, base + 4.2, z - 0.4], 0.07, TIMBER_DARK);
      k.beam([x + sx, ground(x + sx, z - 1.2), z - 1.2], [x, base + 4.2, z - 0.4], 0.07, TIMBER_DARK);
    }
    k.beam([x, base + 4.2, z - 0.4], [x + 2.4, base + 4.0, z - 0.8], 0.08, TIMBER);
    k.box(1.6, 0.12, 0.12, TIMBER_DARK, x, base + 1.5, z + 1.1);
    g.add(k.mesh());
    const wheel = new Group();
    wheel.position.set(x, base + 1.5, z + 1.1);
    const wk = new Kit();
    wk.add(new TorusGeometry(1.35, 0.07, 5, 18), TIMBER, [0.3, 0, 0], [0, Math.PI / 2, 0], 0);
    wk.add(new TorusGeometry(1.35, 0.07, 5, 18), TIMBER, [-0.3, 0, 0], [0, Math.PI / 2, 0], 0);
    for (let i = 0; i < 8; i++)
      wk.box(
        0.66,
        0.05,
        0.12,
        PLANK,
        0,
        Math.cos((i / 8) * Math.PI * 2) * 1.32,
        Math.sin((i / 8) * Math.PI * 2) * 1.32,
        [(i / 8) * Math.PI * 2, 0, 0],
      );
    for (let i = 0; i < 4; i++) wk.box(0.05, 2.6, 0.06, TIMBER_DARK, 0, 0, 0, [(i / 4) * Math.PI, 0, 0]);
    wheel.add(wk.mesh());
    g.add(wheel);
    const walker = yardPerson({
      job: 'walk',
      look: 'labourer',
      x,
      z: z + 1.1,
      yaw: Math.PI / 2,
      seed: 141,
      team,
    });
    walker.position.y = base + 0.22;
    walker.userData['crew'] = true;
    g.add(walker);
    const rope = new Mesh(new CylinderGeometry(0.012, 0.012, 1, 4).translate(0, -0.5, 0), flatMaterial(ROPE));
    const load = new Kit();
    block(load, 0.6, 0.4, 0.5, 0, -0.45, 0);
    const loadMesh = load.mesh();
    const hook = new Group();
    hook.position.set(x + 2.3, base + 3.95, z - 0.8);
    hook.add(rope, loadMesh);
    g.add(hook);
    const low = ground(x + 2.3, z - 0.8) + 0.45;
    animate(g, (time) => {
      const go = moving();
      wheel.rotation.x = go ? time * 0.9 : 0;
      const c = go ? (time % 8) / 8 : 0;
      const up = c < 0.5 ? c / 0.5 : 1 - (c - 0.5) / 0.5;
      const drop = hook.position.y - (low + (hook.position.y - 0.6 - low) * up);
      rope.scale.y = drop;
      loadMesh.position.y = -drop;
      loadMesh.visible = c < 0.5;
    });
    return g;
  }
  addSlide(g, ground, face, foot, face + 4.6, moving);
  return g;
}

/** Half the yard platform's width and depth (the yard's floor). */
const DECK = { hx: 3.9, hz: 3.2 } as const;

/**
 * Things that make a working yard (lab note, 2027-01-01: "more detail… nicer detailed"): a tool
 * rack with mallets and picks, a water barrel, a grindstone, a small hearth for the chisels
 * (smoking), rope coils, iron wedges, spare timber, a block being squared on trestles.
 */
function yardLife(k: Kit, team: number): void {
  // Tool rack against the back of the lodge.
  k.group(-3.3, -1.6, Math.PI / 2, (g) => {
    for (const x of [-0.5, 0.5]) g.cyl(0.04, 1.3, TIMBER_DARK, x, 0.65, 0, undefined, 5);
    g.box(1.1, 0.06, 0.08, TIMBER, 0, 1.15, 0);
    for (let i = 0; i < 4; i++) {
      g.cyl(0.02, 0.8, TIMBER_FRESH, -0.36 + i * 0.24, 0.75, 0.06, [0.1, 0, 0], 5);
      g.box(i % 2 ? 0.16 : 0.1, 0.07, 0.07, IRON, -0.36 + i * 0.24, 1.12, 0.1);
    }
  });
  // Water barrel and bucket.
  k.cyl(0.26, 0.6, TIMBER, 3.2, 0.3, -2.4, undefined, 10);
  k.add(new TorusGeometry(0.265, 0.02, 4, 12), IRON, [3.2, 0.45, -2.4], [Math.PI / 2, 0, 0]);
  k.add(new TorusGeometry(0.265, 0.02, 4, 12), IRON, [3.2, 0.15, -2.4], [Math.PI / 2, 0, 0]);
  k.box(0.46, 0.02, 0.46, 0x5a7fa0, 3.2, 0.6, -2.4);
  k.cyl(0.14, 0.2, TIMBER_DARK, 2.75, 0.1, -2.6, undefined, 8);
  // Grindstone on its frame.
  k.group(-1.2, 2.6, 0, (g) => {
    g.box(0.6, 0.5, 0.35, TIMBER_DARK, 0, 0.25, 0);
    g.cyl(0.3, 0.1, STONE, 0, 0.62, 0, [0, 0, Math.PI / 2], 14);
    g.cyl(0.02, 0.5, IRON, 0, 0.62, 0, [0, 0, Math.PI / 2], 4);
  });
  // A little hearth for the chisels, smoking.
  k.group(-3.2, 2.7, 0, (g) => {
    g.cyl(0.45, 0.35, STONE_DARK, 0, 0.18, 0, undefined, 8);
    g.cyl(0.33, 0.05, 0xd9742a, 0, 0.37, 0, undefined, 8);
    g.smoke(0, 0.5, 0, 0xc8c4bc, 0.6);
  });
  // Rope coils, wedges, spare timber.
  k.add(new TorusGeometry(0.2, 0.05, 5, 12), ROPE, [1.9, 0.05, -2.6], [Math.PI / 2, 0, 0]);
  k.add(new TorusGeometry(0.16, 0.045, 5, 12), ROPE, [1.9, 0.14, -2.6], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) k.box(0.05, 0.05, 0.16, IRON, -0.6 + i * 0.09, 0.03, 2.9, [0, i * 0.5, 0]);
  for (let i = 0; i < 4; i++)
    k.log('x', 2.3, 3.7, 0.06 + (i % 2) * 0.11, 2.8 + (i >> 1) * 0.16 + (i % 2) * 0.08, 0.055, TIMBER);
  // A block being squared on trestles, chips under it, a mallet on it.
  k.group(0.9, 2.6, 0.3, (g) => {
    for (const x of [-0.35, 0.35]) g.box(0.08, 0.5, 0.5, TIMBER_DARK, x, 0.25, 0);
    block(g, 0.7, 0.36, 0.45, 0, 0.5, 0);
    g.cyl(0.05, 0.14, TIMBER, 0.15, 0.92, 0, [0, 0, Math.PI / 2], 6);
  });
  litter(k, 0.9, 2.6, 0.7, CHIPS, 8, 5);
  // Your colour on the lodge's door curtain.
  k.box(0.04, 0.9, 0.5, team, -3.85, 0.9, 0.9);
}

/** The better masons' lodge for the combined quarry: stone footing, timber frame, shingles, your barge boards. */
function lodge(k: Kit, team: number): void {
  k.group(-2.6, 0.4, 0, (g) => {
    g.box(1.9, 0.3, 3.6, STONE_DARK, 0, 0.15, 0);
    for (const z of [-1.6, 0, 1.6]) {
      g.cyl(0.07, 1.9, TIMBER_DARK, -0.8, 1.25, z, undefined, 6);
      g.cyl(0.07, 1.9, TIMBER_DARK, 0.8, 1.25, z, undefined, 6);
    }
    g.box(0.07, 1.7, 3.4, TIMBER, -0.85, 1.15, 0);
    g.box(1.7, 0.09, 3.5, TIMBER_DARK, 0, 2.2, 0);
    g.gable(2.2, 3.9, 2.2, 1.0, SHINGLE, 0, 0, 'z');
    for (const z of [-1.97, 1.97]) {
      g.beam([-1.1, 2.2, z], [0, 3.2, z], 0.09, team);
      g.beam([1.1, 2.2, z], [0, 3.2, z], 0.09, team);
    }
    for (let i = 0; i < 6; i++) g.box(0.03, 0.22, 0.55, i % 2 ? team : 0xefe4c6, 0.86, 2.0, -1.45 + i * 0.58);
  });
  banker(k, -2.5, -0.5, -Math.PI / 2);
  banker(k, -2.5, 1.2, -Math.PI / 2);
}

/** A quarry built into the big stone, with `kind` of lifting gear. */
function builtIn(kind: Works) {
  return (team: number): QuarryModel => {
    const root = new Group();
    let ground: (x: number, z: number) => number = () => 0;
    let floor = 0;
    let worked = 0;
    let workers = PANEL_CREW;
    let built = 1;
    let fill = 0.4;
    let works: Object3D | null = null;
    let plinth: Object3D | null = null;
    let crew: Object3D[] = [];
    // Everything in the yard stands on its platform (the deck), level whatever the ground
    // (lab note, 2027-01-01: "the ground is uneven and part of the building is under the ground").
    const deck = new Group();
    root.add(deck);
    const yard = new Kit();
    yardGround(yard, 7.6, 6);
    deck.add(yard.mesh());
    const shed = new Kit();
    if (kind === 'jibSlide') lodge(shed, team);
    else if (kind === 'slide') {
      shed.group(-2.6, 1.4, 0, (g) => {
        g.box(1.8, 1.7, 1.6, TIMBER, 0, 0.85, 0);
        g.gable(2.1, 1.9, 1.7, 0.8, SHINGLE, 0, 0, 'x');
        g.box(0.6, 1.2, 0.05, team, 0.2, 0.6, 0.81);
      });
    } else openShed(shed, -2.5, 0.6, 2.2, 1.8, team);
    if (kind !== 'jibSlide') banker(shed, -2.5, kind === 'slide' ? -0.6 : 0.5, Math.PI / 2);
    yardLife(shed, team);
    const shedPart = shed.mesh();
    deck.add(shedPart);
    // Building it: stakes and timber first, then the frames.
    const site = new Kit();
    for (const [x, z] of [
      [-3.5, -2.6],
      [3.5, -2.6],
      [-3.5, 2.6],
      [3.5, 2.6],
    ] as const)
      site.box(0.05, 0.45, 0.05, TIMBER_FRESH, x, 0.22, z);
    for (let i = 0; i < 6; i++)
      site.log('z', 0.4, 2.8, 0.08 + (i % 2) * 0.12, 1.0 + (i >> 1) * 0.2 + (i % 2) * 0.1, 0.07, TIMBER);
    const sitePart = site.mesh();
    deck.add(sitePart);
    const stock = stockSteps(0.6, 1.0, 4, 2, 'pyramid', 7);
    for (const st of stock) deck.add(st);
    // Yard people (always by the yard): a hauler with a sledge, a mason at the bench.
    const people = new Kit();
    sledge(people, 2.6, 1.1, 0, true, team);
    const hauler = person(people, team, 'shuttle', 2.6, 2.2, 0, 34, 'carter', [
      [2.6, 2.2],
      [2.6, 2.6],
    ]);
    const mason = person(
      people,
      team,
      'pound',
      -1.9,
      kind === 'slide' ? -0.6 : 0.5,
      Math.PI / 2,
      31,
      'smith',
    );
    deck.add(people.mesh());
    /** Where people and gear stand: on the deck inside the yard, on the ground outside it. */
    const stand = (x: number, z: number): number =>
      Math.abs(x) <= DECK.hx && Math.abs(z) <= DECK.hz ? floor : ground(x, z);
    const buildPlinth = (): void => {
      if (plinth) {
        root.remove(plinth);
        plinth.traverse((o) => (o as Mesh).geometry?.dispose());
      }
      // The deck's level: the highest ground under it, so no corner is buried.
      let high = -Infinity;
      let low = Infinity;
      for (let x = -DECK.hx; x <= DECK.hx + 0.01; x += DECK.hx / 3)
        for (let z = -DECK.hz; z <= DECK.hz + 0.01; z += DECK.hz / 3) {
          const h = ground(x, z);
          high = Math.max(high, h);
          low = Math.min(low, h);
        }
      floor = high + 0.12;
      deck.position.y = floor;
      const k = new Kit();
      // Drystone retaining walls round the deck down into the ground, a timber curb on top.
      const depth = floor - low + 0.6;
      k.box(2 * DECK.hx + 0.2, depth, 2 * DECK.hz + 0.2, STONE_DARK, 0, floor - depth / 2, 0);
      for (let i = 1; i * 0.32 < depth - 0.2; i++)
        k.box(2 * DECK.hx + 0.24, 0.03, 2 * DECK.hz + 0.24, STONE, 0, floor - i * 0.32, 0);
      for (const sz of [-1, 1])
        k.box(2 * DECK.hx + 0.3, 0.1, 0.16, TIMBER_DARK, 0, floor + 0.02, sz * (DECK.hz + 0.08));
      for (const sx of [-1, 1])
        k.box(0.16, 0.1, 2 * DECK.hz + 0.3, TIMBER_DARK, sx * (DECK.hx + 0.08), floor + 0.02, 0);
      // A plank ramp down at the front, and a plank way to the stone's face at the back.
      const ramp = (z0: number, z1: number, x: number, w: number): void => {
        const y0 = floor;
        const y1 = ground(x, z1) + 0.05;
        if (Math.abs(y1 - y0) < 0.15) return;
        const len = Math.hypot(z1 - z0, y1 - y0);
        const tilt = Math.atan2(y0 - y1, z1 - z0) * (z1 > z0 ? 1 : -1);
        k.box(w, 0.06, len, PLANK, x, (y0 + y1) / 2, (z0 + z1) / 2, [z1 > z0 ? tilt : -tilt, 0, 0]);
        for (const sx of [-1, 1])
          k.box(0.08, 0.08, len, TIMBER_DARK, x + (sx * w) / 2, (y0 + y1) / 2 - 0.04, (z0 + z1) / 2, [
            z1 > z0 ? tilt : -tilt,
            0,
            0,
          ]);
      };
      ramp(DECK.hz, DECK.hz + Math.max(1.5, (floor - ground(0, DECK.hz + 2)) * 2.2), 0.4, 1.8);
      ramp(-DECK.hz, faceAt(worked) + 0.9, -1.0, 1.2);
      plinth = k.mesh();
      root.add(plinth);
    };
    const rebuild = (): void => {
      buildPlinth();
      if (works) {
        root.remove(works);
        works.traverse((o) => (o as Mesh).geometry?.dispose());
      }
      const face = faceAt(worked);
      const foot = ground(0, face + 0.3);
      const levels = worked > 0.66 ? 3 : 2;
      const g = new Group();
      const k = new Kit();
      staging(k, ground, face, foot, levels, kind === 'treadwheel' ? 4.2 : 3.6);
      // A lantern and a rope hung on the staging.
      k.box(0.1, 0.16, 0.1, 0xf2c45a, 1.8, foot + BOULDER.riser + 0.62, face + 0.85);
      g.add(k.mesh());
      g.add(lifter(kind, stand, face, foot, team, () => workers > 1));
      // Cutters at the face: one on each level, with a splitter at its foot.
      crew = [];
      for (let lv = 1; lv <= levels; lv++) {
        const z = face - (lv - 1) * BOULDER.tread + 0.4;
        const c = yardPerson({
          job: lv === 1 ? 'mine' : 'pound',
          look: lv === 1 ? 'labourer' : 'smith',
          x: lv % 2 ? -0.6 : 0.5,
          z,
          yaw: Math.PI,
          seed: 100 + lv,
          team,
        });
        c.position.y = foot + lv * BOULDER.riser - 0.02;
        g.add(c);
        crew.push(c);
      }
      const splitter = yardPerson({
        job: 'pound',
        look: 'smith',
        x: -1.6,
        z: face + 1.2,
        yaw: Math.PI * 0.85,
        seed: 121,
        team,
      });
      splitter.position.y = stand(-1.6, face + 1.2);
      g.add(splitter);
      crew.push(splitter);
      works = g;
      root.add(g);
      show();
    };
    const show = (): void => {
      const done = built >= 1;
      sitePart.visible = !done && built < 0.5;
      shedPart.visible = built >= 0.6;
      if (works) works.visible = built >= 0.35;
      // In this order as miners come: a cutter, a hauler, the second cutter, a mason, the
      // splitter (and a third cutter on the top level when it is there).
      const [c1, c2, c3, split] = [
        crew[0],
        crew[1],
        crew.length > 3 ? crew[2] : undefined,
        crew[crew.length - 1],
      ];
      const order = [c1, hauler, c2, mason, split, c3].filter((o): o is Object3D => o !== undefined);
      order.forEach((c, i) => (c.visible = done && i < workers));
      const shown = !done || fill <= 0 ? 0 : Math.max(1, Math.ceil(Math.min(1, fill) * stock.length));
      stock.forEach((st, i) => (st.visible = i < shown));
    };
    rebuild();
    return {
      root,
      setStock: (f) => {
        fill = f;
        show();
      },
      setWorking: (on) => {
        workers = on ? PANEL_CREW : 0;
        show();
      },
      setWorkers: (n) => {
        workers = Math.max(0, Math.floor(n));
        show();
      },
      setBuild: (p) => {
        built = Math.max(0, Math.min(1, p));
        show();
      },
      setWorked: (f) => {
        const step = Math.round(Math.max(0, Math.min(1, f)) * 6) / 6;
        if (step === worked) return;
        worked = step;
        rebuild();
      },
      fit: (g) => {
        ground = g;
        rebuild();
      },
    };
  };
}

export const QUARRY_VARIANTS: readonly QuarryVariant[] = [
  {
    id: 'stone-crane-slide',
    name: 'Crane, Slide and Lodge',
    description:
      'Options 1 and 3 combined (your note): built right up against the big stone, its yard on a level platform of drystone walls with a timber curb (the ground under it never shows through), a ramp down at the front and a plank way up to the face. Staging and ladders on the cut face, a cutter on each level; sheerlegs lower the block onto a plank slide down to the yard, where a jib crane (your colour on its jib) swings it onto the stacks. A masons’ lodge with barge boards in your colour, a tool rack, a water barrel, a grindstone, a smoking hearth for the chisels, rope coils, wedges, spare timber and a block being squared. One more person at work for each miner; the works follow the face back as it is cut; the stacks grow with the stone kept and shrink as it is taken.',
    round: 5,
    build: builtIn('jibSlide'),
  },
  {
    id: 'stone-jib-crane',
    name: 'Scaffold and Jib Crane',
    description:
      'Built into the big stone (your explanation, 2027-01-01): timber scaffolding and ladders against its cut face, a level on each step, cutters working on them; a jib crane by the face swings each block from the face’s foot over to the stacks in the yard (a board in your colour on its jib). An open shed with a mason’s bench. One more person at work for each miner; the scaffolding moves back with the face as the stone is cut; the stacks grow with the stone kept, and shrink as it is carried off.',
    round: 4,
    build: builtIn('jib'),
  },
  {
    id: 'stone-treadwheel',
    name: 'Staging and Treadwheel',
    description:
      'Built into the big stone: wide timber staging stepped up its face with ladders; beside it a great treadwheel, a man walking inside it to wind the rope over an A-frame, a block rising up the face and down to the yard. A masons’ bench under a shed. People by the number of miners; the staging follows the face back; the stacks follow the stone kept.',
    round: 4,
    build: builtIn('treadwheel'),
  },
  {
    id: 'stone-slide',
    name: 'Staging and Block Slide',
    description:
      'Built into the big stone: staging and ladders on the face, sheerlegs lowering the cut block to the first level, and a plank slide down which the blocks slide into the yard to a waiting sledge. A small tool hut with a door in your colour. People by the number of miners; the works follow the face back; the stacks follow the stone kept.',
    round: 4,
    build: builtIn('slide'),
  },
  {
    id: 'jib-crane-yard',
    name: 'Jib Crane Yard',
    description:
      'A tall jib crane by the rock slowly turns a block on its hook: the yard’s sign from across the map. Two men at its winch, masons dressing blocks under a striped awning, two sledges (one loaded, a blanket in your colour), the dressed blocks in rows that grow as the yard fills.',
    round: 1,
    build: jibCraneYard,
  },
  {
    id: 'masons-lodge',
    name: 'Masons’ Lodge',
    description:
      'A long masons’ lodge open to the yard (stone footing, timber frame, barge boards and a valance in your colour) with masons at their benches inside. Sheerlegs at the rock lower a block to a sledge; a log roller track leads out, a man hauling a loaded sledge along it. The stock is a stepped pyramid.',
    round: 1,
    build: masonsLodge,
  },
  {
    id: 'slipway-yard',
    name: 'Slipway Yard',
    description:
      'A greased timber slipway runs down from the rock into the yard, a loaded sledge on it held by the windlass at the top (two men turning it). A small tool hut with a door in your colour and a grindstone; a man walks blocks to a rough heap on log skids that grows outward.',
    round: 1,
    build: slipwayYard,
  },
  {
    id: 'stone-pound',
    name: 'Stone Pound',
    description:
      'A dry-stone walled pound with a gateway: the stone is kept inside its walls. A three-legged hoist in the middle with a block on its chain, a round tally hut with a tally board in your colour, a mason splitting a block with wedges, sledges by the gate.',
    round: 1,
    build: stonePound,
  },
];
