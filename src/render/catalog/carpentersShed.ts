/**
 * The Carpenters' Shed (user, seventh lab batch, on Timber Shed: "I do like the original 1 with
 * its props and stuff, just improve there the buildings style and stuff, add animations and
 * people working on the props").
 *
 * Timber Shed's props kept (the bench and tool racks, plank stacks, the log pile, the sawhorse,
 * the hoist, the sawpit, the treadwheel crane) and each level still showing the wood skill it
 * opens (II sawpits, III timber lofts, IV guild tools), on a better-built shed: posts with knee
 * braces under a pent roof (I), a closed tool room with its stove (II), a jettied timber-framed
 * loft with a hoist beam (III), a stone ground floor (IV), a stone workshop under slate with
 * carved gables and a cupola (V). Every prop has someone at it, and the tools move: a carpenter
 * at the bench, a sawyer on the log with the saw going up and down, a man adzing a beam on the
 * sawhorses, a carrier with planks, a board bundle swinging on the hoist, the treadwheel turning,
 * a turner at a pole lathe, a house frame going up with two men on it.
 */
import { type Group, SphereGeometry } from 'three';
import { type BuilderYardModel, logPile, pennant, planks, sawhorse, sawpit, toolRack } from './builderYards';
import {
  STONE_LIGHT,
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
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import { type BuilderLandmark, builderLandmark } from './builderLandmarks';
import { tradeSign } from './signs';
import { enclosure, fenceFor, hoist, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const BRICK = 0xb0603a;
const BRICK_RAW = 0xa88a62;
const BRICK_DARK = 0x8a4a2e;
const ROPE = 0xc9b48a;
const DOOR = 0x3a2616;
const X0 = -2.6;
const X1 = 1.3;
const Z0 = -2.15;
const Z1 = -0.85;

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

/** A post with knee braces up to the beam at `h`. */
function bracedPost(k: Kit, x: number, z: number, h: number, braces: readonly (-1 | 1)[]): void {
  k.box(0.13, h, 0.13, TIMBER_DARK, x, h / 2, z);
  k.box(0.2, 0.12, 0.2, STONE, x, 0.06, z);
  for (const s of braces) k.box(0.06, 0.55, 0.06, TIMBER_DARK, x + s * 0.2, h - 0.25, z, [0, 0, -s * 0.75]);
}

/** The shed, by level (see the module comment). */
function shed(k: Kit, team: number, level: number): void {
  const w = X1 - X0;
  const cx = (X0 + X1) / 2;
  const cz = (Z0 + Z1) / 2;
  const d = Z1 - Z0;
  const stone = level >= 4;
  const allStone = level >= 5;
  // The back wall: planks, stone below at IV, all stone at V.
  if (allStone) {
    k.box(w, 2.2, 0.25, STONE, cx, 1.1, Z0);
    for (let y = 0.3; y < 2.2; y += 0.3) k.box(w + 0.02, 0.025, 0.27, STONE_DARK, cx, y, Z0);
  } else {
    if (stone) {
      k.box(w, 0.9, 0.22, STONE, cx, 0.45, Z0);
      for (let y = 0.3; y < 0.9; y += 0.3) k.box(w + 0.02, 0.025, 0.24, STONE_DARK, cx, y, Z0);
    }
    const y0 = stone ? 0.9 : 0;
    k.box(w, 2.0 - y0, 0.06, PLANK, cx, y0 + (2.0 - y0) / 2, Z0 + 0.02);
    for (let x = X0 + 0.15; x < X1; x += 0.28)
      k.box(0.03, 2.0 - y0, 0.07, TIMBER_DARK, x, y0 + (2.0 - y0) / 2, Z0 + 0.03);
  }
  toolRack(k, X0 + 1.5, 1.55, Z0 + 0.16);
  toolRack(k, X0 + 2.6, 1.55, Z0 + 0.16);
  // The front posts with knee braces and the beam.
  const h = level >= 3 ? 2.1 : 2.2;
  for (const x of [X0 + 0.1, cx, X1 - 0.1])
    bracedPost(k, x, Z1, h, x === X0 + 0.1 ? [1] : x === X1 - 0.1 ? [-1] : [-1, 1]);
  k.box(w, 0.14, 0.14, TIMBER_DARK, cx, h, Z1);
  if (level <= 2) {
    // A pent roof falling to the back, shingle courses, a team valance.
    k.box(w + 0.3, 0.08, d + 0.5, SHINGLE, cx, h + 0.12, cz + 0.05, [-0.2, 0, 0]);
    for (const t of [-0.35, 0, 0.35])
      k.box(w + 0.32, 0.03, 0.05, 0x3a2d22, cx, h + 0.17 - t * 0.2, cz + t * (d + 0.5) * 0.9, [-0.2, 0, 0]);
    k.box(w + 0.3, 0.14, 0.05, team, cx, h + 0.17, Z1 + 0.26);
  } else {
    // A jettied timber-framed loft (plastered from IV, stone at V) under a gable roof.
    const ly = h + 0.08;
    const lh = 1.0;
    k.box(w + 0.1, 0.14, d + 0.45, TIMBER_DARK, cx, ly, cz + 0.12);
    k.box(
      w,
      lh,
      d + 0.35,
      allStone ? STONE : level >= 4 ? PLASTER : PLANK,
      cx,
      ly + lh / 2 + 0.07,
      cz + 0.12,
    );
    if (!allStone)
      for (let i = 0; i <= 6; i++)
        k.box(0.09, lh, 0.04, TIMBER_DARK, X0 + (w * i) / 6, ly + lh / 2 + 0.07, Z1 + 0.32);
    // The loft door, boards stacked inside, the hoist beam out over the yard.
    k.box(0.8, 0.65, 0.05, 0x2a1d12, X1 - 0.8, ly + 0.45, Z1 + 0.32);
    for (let i = 0; i < 4; i++) k.box(0.7, 0.05, 0.1, TIMBER_FRESH, X1 - 0.8, ly + 0.2 + i * 0.12, Z1 + 0.3);
    k.box(0.1, 0.1, 0.9, TIMBER_DARK, X1 - 0.8, ly + lh + 0.05, Z1 + 0.7);
    k.moving(X1 - 0.8, ly + lh, Z1 + 1.1, { kind: 'swing', axis: 'x', amp: 0.15, period: 3.1 }, (g) => {
      g.cyl(0.008, 1.2, ROPE, 0, -0.6, 0, undefined, 3);
      for (let i = 0; i < 3; i++) g.box(0.9, 0.05, 0.16, TIMBER_FRESH, 0, -1.3 + i * 0.06, (i - 1) * 0.05);
    });
    k.gable(d + 0.9, w + 0.4, ly + lh + 0.07, 0.95, level >= 4 ? SLATE : SHINGLE, cx, cz + 0.12, 'x');
    k.box(w + 0.4, 0.12, 0.06, team, cx, ly + 0.07, Z1 + 0.36);
    if (allStone) {
      // Carved bargeboards at the gable ends, a cupola with a gilded saw for a vane.
      for (const s of [-1, 1])
        k.box(0.06, 0.12, d + 0.9, TIMBER_DARK, cx + s * (w / 2 + 0.2), ly + lh + 0.5, cz + 0.12, [
          0,
          0,
          s * 0.4,
        ]);
      k.box(0.5, 0.45, 0.5, PLANK, cx, ly + lh + 1.15, cz + 0.1);
      k.cone(0.45, 0.45, SLATE, cx, ly + lh + 1.6, cz + 0.1);
      k.cyl(0.015, 0.35, IRON, cx, ly + lh + 1.95, cz + 0.1, undefined, 4);
      k.box(0.35, 0.08, 0.02, GOLD, cx, ly + lh + 2.08, cz + 0.1);
      banner(k, team, X0 + 0.5, h - 0.1, Z1 + 0.1, 0.3, 0.75);
    }
  }
  if (level >= 2) {
    // The tool room closing the left end, with a door, a window and a stove pipe.
    const tx = X0 - 0.05;
    k.box(0.06, 2.0, d, stone ? STONE : PLANK, tx, 1.0, cz);
    k.box(0.9, 2.0, 0.06, stone ? STONE : PLANK, X0 + 0.45, 1.0, Z1 - 0.02);
    k.box(0.5, 1.1, 0.05, DOOR, X0 + 0.45, 0.55, Z1 + 0.02);
    k.window(tx - 0.03, 1.3, cz, 'x-', 0.4);
    k.cyl(0.07, 0.9, IRON, X0 + 0.3, h + 0.5, Z0 + 0.4, undefined, 6);
    k.smoke(X0 + 0.3, h + 0.95, Z0 + 0.4, 0xc8c4bc, 0.5);
  }
}

/** The pole lathe: a frame, a springy pole overhead, the spindle turning (IV on). */
function poleLathe(k: Kit, x: number, z: number): void {
  for (const dx of [-0.45, 0.45])
    for (const dz of [-0.15, 0.15]) k.box(0.07, 0.85, 0.07, TIMBER_DARK, x + dx, 0.42, z + dz);
  k.box(1.0, 0.08, 0.3, TIMBER, x, 0.85, z);
  for (const dx of [-0.3, 0.3]) k.box(0.1, 0.25, 0.1, TIMBER_DARK, x + dx, 1.0, z);
  k.cyl(0.03, 2.2, TIMBER_FRESH, x - 0.2, 1.9, z - 0.3, [0, 0, 1.35], 5);
  k.cyl(0.006, 0.8, ROPE, x, 1.4, z, undefined, 3);
  k.moving(x, 1.05, z, { kind: 'spin', axis: 'x', speed: 6 }, (g) => {
    g.cyl(0.06, 0.5, TIMBER_FRESH, 0, 0, 0, [0, 0, Math.PI / 2], 6);
  });
  litter(k, x, z + 0.4, 0.3, TIMBER_FRESH, 6, 7);
}

/** A seasoning rack: boards stacked with sticks between them to dry (III on). */
function seasoningRack(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 7; i++) {
    k.box(1.2, 0.04, 0.6, i % 2 ? TIMBER_FRESH : PLANK, x, 0.12 + i * 0.09, z);
    for (const dx of [-0.45, 0, 0.45]) k.box(0.04, 0.04, 0.62, TIMBER_DARK, x + dx, 0.16 + i * 0.09, z);
  }
  k.box(1.35, 0.05, 0.75, SHINGLE, x, 0.9, z, [0.12, 0, 0]);
  for (const dx of [-0.6, 0.6])
    for (const dz of [-0.3, 0.3]) k.box(0.06, 0.9, 0.06, TIMBER_DARK, x + dx, 0.45, z + dz);
}

/** A treadwheel crane with its wheel turning (IV on), a beam lifted on its rope. */
function turningTreadwheel(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) k.box(0.08, 1.5, 0.08, TIMBER_DARK, x + s * 0.24, 0.75, z);
  k.box(0.6, 0.08, 0.1, TIMBER_DARK, x, 1.45, z);
  k.moving(x, 0.75, z, { kind: 'spin', axis: 'x', speed: 0.8 }, (g) => {
    for (let i = 0; i < 6; i++) g.box(0.04, 1.2, 0.04, TIMBER_DARK, 0, 0, 0, [(i / 6) * Math.PI, 0, 0]);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.box(0.36, 0.04, 0.1, TIMBER_FRESH, 0, Math.sin(a) * 0.6, Math.cos(a) * 0.6, [a, 0, 0]);
    }
  });
  k.box(0.11, 2.7, 0.11, TIMBER, x - 0.3, 1.35, z - 0.1, [0, 0, 0.25]);
  k.box(1.0, 0.09, 0.09, TIMBER_DARK, x - 0.85, 2.65, z - 0.1);
  k.cyl(0.008, 1.2, ROPE, x - 1.25, 2.05, z - 0.1, undefined, 3);
  k.log('z', z - 0.45, z + 0.25, 1.4, x - 1.25, 0.08, LOGS[2]);
}

/** A house frame going up (V): sills, posts, a tie beam, braces, a rafter pair. */
function houseFrame(k: Kit, team: number, x: number, z: number): void {
  for (const dz of [-0.6, 0.6]) k.box(1.8, 0.12, 0.12, TIMBER, x, 0.06, z + dz);
  for (const dx of [-0.85, 0, 0.85])
    for (const dz of [-0.6, 0.6]) k.box(0.1, 1.5, 0.1, TIMBER_FRESH, x + dx, 0.8, z + dz);
  for (const dz of [-0.6, 0.6]) k.box(1.8, 0.1, 0.1, TIMBER_FRESH, x, 1.55, z + dz);
  for (const dx of [-0.85, 0.85]) k.box(0.1, 0.1, 1.3, TIMBER_FRESH, x + dx, 1.55, z);
  for (const s of [-1, 1]) k.box(0.06, 1.0, 0.06, TIMBER, x + s * 0.45, 0.8, z + 0.6, [0, 0, s * 0.7]);
  for (const s of [-1, 1])
    k.box(0.07, 0.95, 0.07, TIMBER_FRESH, x - 0.85, 1.9, z + s * 0.32, [s * 0.75, 0, 0]);
  k.box(0.3, 0.2, 0.02, team, x - 0.85, 2.15, z);
  // A bough tied to the top: the old builders' topping-out.
  k.add(new SphereGeometry(0.14, 6, 4), 0x4f8a3a, [x - 0.85, 2.32, z]);
  // A ladder against it.
  for (const s of [-1, 1]) k.box(0.04, 1.6, 0.04, TIMBER, x + 0.55 + s * 0.14, 0.8, z + 0.85, [0.15, 0, 0]);
  for (let y = 0.25; y < 1.5; y += 0.3)
    k.box(0.28, 0.03, 0.03, TIMBER_DARK, x + 0.55, y, z + 0.85 - y * 0.15);
}

/**
 * The Carpenters' Shed in five levels (see the module comment): I the braced open shed, bench and
 * racks, planks, logs, the sawhorse with a man adzing, the hoist with a log swinging; II the tool
 * room with its stove, the sawpit with a sawyer and the saw going; III a jettied loft with a
 * board bundle swinging from its beam, a seasoning rack, a carrier; IV stone below, the
 * treadwheel crane turning, a pole lathe with its turner, a guild sign; V a stone workshop under
 * slate with carved gables and a cupola, a house frame going up with two men on it, banners.
 */
/**
 * The brickworks in the front corner (user: "with time should evolve to also use bricks"): green
 * bricks drying in rows (II) → a clamp of bricks firing under turf, smoking (III) → a brick kiln
 * with its tall chimney, the yard's landmark (IV) → a bigger kiln and a bricklayer at a wall (V).
 */
function brickworks(k: Kit, team: number, level: number): void {
  const x = -2.0;
  const z = 1.55;
  if (level === 2) {
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 6; i++)
        k.box(0.12, 0.06, 0.22, BRICK_RAW, x - 0.45 + i * 0.16, 0.03, z - 0.3 + r * 0.32);
    k.box(0.5, 0.05, 0.3, PLANK, x + 0.35, 0.45, z + 0.45);
    for (const s of [-1, 1]) k.box(0.05, 0.42, 0.26, TIMBER_DARK, x + 0.35 + s * 0.2, 0.21, z + 0.45);
    hand(k, team, 'pickup', x + 0.35, z - 0.05, Math.PI, 11);
    return;
  }
  if (level === 3) {
    // The clamp: a stepped stack of bricks under turf, smoke seeping out of the top.
    for (let i = 0; i < 4; i++)
      k.box(1.0 - i * 0.2, 0.18, 0.9 - i * 0.18, i < 3 ? BRICK_RAW : 0x5a6a3a, x, 0.09 + i * 0.18, z);
    k.smoke(x, 0.8, z, 0x8a847a, 0.8);
    for (let i = 0; i < 5; i++) k.box(0.12, 0.06, 0.22, BRICK_RAW, x + 0.7, 0.03 + i * 0.065, z + 0.1);
    return;
  }
  // The kiln: a brick firing house with an arched stoke hole, a tall chimney smoking.
  const big = level >= 5;
  const w = big ? 1.1 : 0.9;
  k.box(w, 1.0, w, BRICK, x, 0.5, z - 0.1);
  for (let y = 0.15; y < 1.0; y += 0.15) k.box(w + 0.02, 0.015, w + 0.02, BRICK_DARK, x, y, z - 0.1);
  k.box(w + 0.1, 0.1, w + 0.1, BRICK_DARK, x, 1.05, z - 0.1);
  k.box(0.32, 0.36, 0.05, 0x241a12, x, 0.2, z - 0.1 + w / 2 + 0.01);
  k.box(0.2, 0.1, 0.06, 0xff8a3a, x, 0.08, z - 0.1 + w / 2 + 0.02);
  const ch = big ? 2.9 : 2.5;
  k.box(0.32, ch, 0.32, BRICK, x - w / 2 + 0.2, ch / 2, z - 0.1 - w / 2 + 0.2);
  k.box(0.38, 0.1, 0.38, BRICK_DARK, x - w / 2 + 0.2, ch, z - 0.1 - w / 2 + 0.2);
  k.smoke(x - w / 2 + 0.2, ch + 0.2, z - 0.1 - w / 2 + 0.2, 0x7a746a, big ? 1.2 : 1.0);
  // Fired bricks stacked by the kiln.
  for (let i = 0; i < 3; i++)
    k.box(0.5, 0.18, 0.28, i % 2 ? BRICK : BRICK_DARK, x + w / 2 + 0.35, 0.09 + i * 0.18, z + 0.1);
  if (big) {
    // A bricklayer at a wall going up.
    for (let r = 0; r < 4; r++)
      k.box(0.9 - (r % 2) * 0.1, 0.12, 0.2, BRICK, x + 1.1, 0.06 + r * 0.12, z + 0.45);
    hand(k, team, 'hammer', x + 1.1, z + 0.1, 0, 12);
  }
}

export function carpentersShed(team: number, main?: BuilderLandmark): BuilderYardModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(6.7, 0.03, 5.5, 0x8a7458, 0, 0.012, 0);
  litter(ground, -0.7, -0.5, 1.0, main ? 0xc8c2b4 : TIMBER_FRESH, 10, 3);
  // The sign of the trade: a hammer board hanging out over the corner.
  tradeSign(ground, 'hammer', { x: 3.35, z: 2.75, height: 3.6, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    const fence = new Kit();
    enclosure(fence, fenceFor(level), { minX: -3.32, maxX: 3.32, minZ: -2.72, maxZ: 2.72 }, [-0.4, 0.85]);
    d.only(level, fence);
    shed(k, team, level);
    if (level >= 2) brickworks(k, team, level);
    // Under the shed: the bench with the carpenter (every level).
    k.box(1.5, 0.08, 0.55, TIMBER, -0.9, 0.78, -1.75);
    for (const dx of [-0.65, 0.65])
      for (const dz of [-0.2, 0.2]) k.box(0.08, 0.78, 0.08, TIMBER_DARK, -0.9 + dx, 0.39, -1.75 + dz);
    k.box(0.3, 0.08, 0.1, TIMBER_FRESH, -0.7, 0.86, -1.75);
    hand(k, team, 'hammer', -0.9, -1.2, Math.PI, 1);
    planks(k, 0.6, -1.5, 1.2, level >= 3 ? 6 : 4);
    if (main) {
      // A builders' yard, not a woodyard: its main piece fills the right of the yard, cut
      // stone waits by the bench, and the brickworks smoke at the front.
      k.group(1.15, 0.55, 0, (g) => builderLandmark(g, main, team, level));
      for (let i = 0; i < 3; i++)
        k.box(
          0.4,
          0.22,
          0.3,
          STONE_LIGHT,
          0.2 + (i % 2) * 0.1,
          0.11 + Math.floor(i / 2) * 0.22,
          -0.4 + (i % 2) * 0.32,
        );
      pennant(k, team, 2.45, -2.0, level >= 5 ? 2.6 : 2.2);
    } else {
      // The yard: logs, the sawhorse with someone adzing, the hoist.
      logPile(k, 1.9, 1.5, 1.3);
      sawhorse(k, 1.6, 0.2);
      hand(k, team, 'chopLow', 1.6, 0.75, Math.PI, 2);
      if (level <= 2) hoist(k, 2.2, -0.9, 1.9, (g, y) => g.log('x', -0.4, 0.4, y, 0, 0.09, LOGS[0]));
      if (level >= 2 && level <= 3) {
        sawpit(k, -1.4, 0.8, 1.4);
        // The saw going up and down, the top sawyer on the log guiding it.
        k.moving(-1.3, 0.55, 0.8, { kind: 'slide', axis: 'y', amp: 0.22, period: 1.1 }, (g) => {
          g.box(0.03, 1.1, 0.16, 0xb8c0c6, 0, 0, 0);
          g.box(0.25, 0.05, 0.05, TIMBER, 0, 0.55, 0);
        });
        hand(k, team, 'hammer', -0.95, 0.8, -Math.PI / 2, 3, 'labourer', 0.52);
      }
      if (level >= 3) {
        seasoningRack(k, 2.0, -1.3);
        k.attach(
          yardPerson({
            job: 'carry',
            look: 'labourer',
            path: [
              [1.6, 1.0],
              [-0.4, -0.9],
              [-0.5, -0.8],
              [1.5, 1.1],
            ],
            seed: 4,
            team,
          }),
        );
      }
      if (level >= 4) {
        turningTreadwheel(k, -0.95, 0.9);
        poleLathe(k, 0.3, 1.5);
        hand(k, team, 'hammer', 0.3, 1.0, 0, 5, 'smith');
      }
      if (level >= 5) {
        houseFrame(k, team, 0.4, 0.2);
        hand(k, team, 'hammer', 0.95, 0.75, -Math.PI / 2, 6);
        hand(k, team, 'hammer', -0.45, 0.15, Math.PI / 2, 7, 'labourer', 0.12);
        pennant(k, team, 2.45, -2.0, 2.6);
      } else pennant(k, team, 2.45, -2.0, 2.2);
    }
    d.only(level, enlarged(k, S));
  }
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), (X0 - 0.1) * S, (X1 + 0.1) * S, (Z0 - 0.05) * S, (Z1 + 0.4) * S, 3.2));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Everything drawn for the old 5.6 × 4.6 m plot, made bigger for the new 6.8 × 5.6 m one. */
const S = 1.21;
