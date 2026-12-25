/**
 * General Store options (user: "later you will be able to build a special
 * storage that can hold any type"): one store for wood, stone and gold
 * together, so every look shows the three kinds of goods side by side
 * (piles that fill as it fills: `stockPiles`). Five levels each, wood first
 * (I–III timber, IV a stone footing, V stone). Everything stays inside the
 * sim footprint (4.4 x 3.4 m, `BUILDING_DEFS.warehouse`); door on +z.
 */
import { generalStore } from './generalStore';
import { Group, type Object3D, SphereGeometry } from 'three';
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
import { type PileSlot, stockPiles, type StorehouseModel } from './storehouses';
import type { VariantMeta } from './types';
import { enclosure, fenceFor, hoist, prop } from './yardKit';
import { yardPerson } from './yardPeople';
import { DATA as SACK_DATA } from '../prebuilt/data/sack';
import { DATA as HOME_A_DATA } from '../prebuilt/data/homeA';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import { MARKET_SLOTS, marketYard } from './workYards';

export interface WarehouseModel extends StorehouseModel {
  setLevel(level: number, upgrading: boolean): void;
}

export interface WarehouseVariant extends VariantMeta {
  build(teamColor: number): WarehouseModel;
}

const PLANKS = 0x9a6e44;
const THATCH = 0xc9a24e;
const SAND = 0x9a8460;

/** A painted sign board over a door at (x, y, z): a log, a block and a sack, so it reads "everything". */
function goodsSign(k: Kit, team: number, x: number, y: number, z: number): void {
  k.box(1.1, 0.42, 0.06, team, x, y, z);
  k.box(1.18, 0.06, 0.08, TIMBER_DARK, x, y + 0.24, z);
  k.box(1.18, 0.06, 0.08, TIMBER_DARK, x, y - 0.24, z);
  k.cyl(0.07, 0.28, LOGS[0], x - 0.33, y, z + 0.05, [0, 0, Math.PI / 2], 6);
  k.box(0.2, 0.16, 0.05, STONE_LIGHT, x, y, z + 0.05);
  k.add(new SphereGeometry(0.09, 7, 5), GOLD, [x + 0.33, y, z + 0.05]);
}

/** Ground of the yard: packed earth, a little paler where the goods stand. */
function yardGround(k: Kit): void {
  k.box(4.3, 0.04, 3.3, SAND, 0, 0.02, 0);
  k.box(3.9, 0.045, 1.5, 0xa89270, 0, 0.025, 0.75);
}

/** Piles out front, dealt among the three goods. */
const FRONT_SLOTS: readonly PileSlot[] = [
  [-1.55, 0.55, 0],
  [-0.5, 0.55, 0],
  [0.55, 0.55, 0],
  [1.55, 0.55, 0],
  [-1.55, 1.2, 0],
  [-0.5, 1.2, 0],
  [0.55, 1.2, 0],
  [1.55, 1.2, 0],
  [-1.05, 0.9, 0],
];

/** Finishes a look: dressing + piles. */
function finish(d: Dressing, slots: readonly PileSlot[]): WarehouseModel {
  const done = d.done();
  const root = done.root as Group;
  const setStock = stockPiles(root, slots);
  return { root, setStock, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 1: great barn

/** A long timber barn across the back with three bays open to the yard. */
function greatBarn(team: number): WarehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  yardGround(ground);
  d.from(1, ground);
  const W = 4.1;
  const D = 1.5;
  const cz = -0.9;
  const walls = (stone: boolean, h: number): Kit => {
    const k = new Kit();
    if (stone) {
      k.box(W, 0.7, D, STONE, 0, 0.35, cz);
      for (let y = 0.23; y < 0.7; y += 0.23) k.box(W + 0.02, 0.025, D + 0.02, STONE_DARK, 0, y, cz);
    }
    const y0 = stone ? 0.7 : 0;
    k.box(W, h - y0, D, PLANKS, 0, y0 + (h - y0) / 2, cz - 0.02);
    for (let x = -W / 2; x <= W / 2 + 0.01; x += W / 3)
      k.box(0.14, h + 0.05, 0.14, TIMBER_DARK, x, h / 2, cz + D / 2);
    // Three open bays: dark doorways with a log, a block and a sack sign above each.
    for (const [i, x] of [-1.37, 0, 1.37].entries()) {
      k.box(
        1.0,
        Math.min(1.4, h - 0.2),
        0.04,
        0x2a1d12,
        x,
        Math.min(1.4, h - 0.2) / 2 + 0.02,
        cz + D / 2 + 0.01,
      );
      const sy = Math.min(1.65, h - 0.1);
      k.box(0.36, 0.22, 0.05, i === 1 ? STONE_LIGHT : i === 0 ? LOGS[2] : GOLD, x, sy, cz + D / 2 + 0.03);
    }
    return k;
  };
  const roof = (cover: number, h: number): Kit =>
    new Kit().gable(D + 0.5, W + 0.4, h, 0.9, cover, 0, cz, 'x');
  d.when((l) => l <= 3, walls(false, 2.0));
  d.when((l) => l <= 2, roof(THATCH, 2.0));
  d.from(4, walls(true, 2.1));
  d.when((l) => l === 3 || l === 4, roof(SHINGLE, 2.05));
  d.from(5, roof(SLATE, 2.1));
  // II: a lean-to on the right with barrels; III a hoist beam at the loft.
  const two = new Kit();
  two.box(0.06, 1.2, 0.06, TIMBER_DARK, 2.0, 0.6, 0.15);
  for (let i = 0; i < 3; i++)
    two.cyl(0.16, 0.42, 0x7a5232, 1.55 + i * 0.0, 0.21, -0.05 + i * 0.0, undefined, 9);
  d.from(2, two);
  const three = new Kit();
  three.box(0.12, 0.12, 0.9, TIMBER_DARK, 0, 2.15, cz + 0.85);
  three.box(0.02, 0.8, 0.02, 0xc9b48a, 0, 1.75, cz + 1.25);
  three.box(0.18, 0.12, 0.18, IRON, 0, 1.33, cz + 1.25);
  d.from(3, three);
  const sign = new Kit();
  goodsSign(sign, team, -1.37, 2.35, cz + D / 2 + 0.05);
  d.from(1, sign);
  d.from(5, banner(new Kit(), team, 1.95, 1.4, cz + D / 2 + 0.05, 0.35, 0.9));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 2.1, cz - 0.8, cz + 0.85, 2.3));
  return finish(d, FRONT_SLOTS);
}

// ---------------------------------------------------------------- 2: market hall store

/** An open-sided hall on posts: the goods stand under its roof, in plain sight. */
const ROPE = 0xc9b48a;
const SACK = 0xcdb98e;
const BARREL = 0x7a5232;

/** A cart wheel: a rim (flat cylinder on its side) with a hub. */
function wheel(k: Kit, x: number, y: number, z: number, r: number): void {
  k.cyl(r, 0.06, TIMBER_DARK, x, y, z, [Math.PI / 2, 0, 0], 10);
  k.cyl(r * 0.25, 0.12, IRON, x, y, z, [Math.PI / 2, 0, 0], 6);
}

/** A barrel standing up, with two iron hoops. */
function barrel(k: Kit, x: number, z: number, h = 0.5): void {
  k.cyl(0.19, h, BARREL, x, h / 2 + 0.12, z, undefined, 9);
  for (const y of [0.2, h - 0.08]) k.cyl(0.2, 0.03, IRON, x, y + 0.12, z, undefined, 9);
}

/** A tied grain sack. */
function sack(k: Kit, x: number, z: number, lean = 0): void {
  k.add(new SphereGeometry(0.17, 7, 5).scale(1, 1.25, 0.85), SACK, [x, 0.32, z], [0, 0, lean]);
}

/**
 * Market-hall dressing (user: "add more detail overall, maybe some crane or
 * something for moving it, or carts and stuff"): a handcart and barrels from
 * I, a hoist jib on the east gable with a rope and a hanging crate (moved up
 * to the loft door from III), a steelyard scale under the front beam, and a
 * loaded wagon at IV. Kept inside the 4.4 x 3.4 m footprint.
 */
function marketDressing(d: Dressing, team: number): void {
  // A handcart parked in the front-west bay (between the posts), shafts down.
  const cart = new Kit();
  const cx = -1.3;
  cart.box(0.85, 0.08, 0.5, PLANKS, cx, 0.5, 1.42);
  cart.box(0.85, 0.18, 0.04, PLANKS, cx, 0.62, 1.65);
  cart.box(0.85, 0.18, 0.04, PLANKS, cx, 0.62, 1.19);
  wheel(cart, cx, 0.32, 1.67, 0.3);
  wheel(cart, cx, 0.32, 1.17, 0.3);
  for (const z of [1.27, 1.57]) cart.box(0.75, 0.05, 0.05, TIMBER, cx + 0.68, 0.3, z, [0, 0, 0.42]);
  cart.box(0.3, 0.22, 0.25, 0x8a6a48, cx - 0.15, 0.66, 1.42);
  sack(cart, cx + 0.2, 1.42, 0.3);
  d.from(1, cart);
  // Barrels and sacks in the back bays.
  const stock = new Kit();
  barrel(stock, 1.05, -1.2);
  barrel(stock, 1.45, -1.22, 0.42);
  barrel(stock, -1.45, -1.2);
  sack(stock, -1.05, -1.22, -0.2);
  sack(stock, 2.0, 0.85, 0.15);
  d.from(1, stock);
  // A steelyard scale hanging from the middle front beam: arm, counterweight, pan.
  const scale = new Kit();
  scale.box(0.02, 0.3, 0.02, ROPE, 0, 2.0, 1.4);
  scale.box(0.6, 0.04, 0.04, TIMBER_DARK, 0, 1.84, 1.4, [0, 0, 0.08]);
  scale.box(0.1, 0.12, 0.1, IRON, -0.25, 1.76, 1.4);
  for (const dx of [-0.08, 0.08]) scale.box(0.01, 0.35, 0.01, ROPE, 0.25 + dx, 1.64, 1.4);
  scale.cyl(0.14, 0.03, IRON, 0.25, 1.46, 1.4, undefined, 9);
  d.from(2, scale);
  // The hoist: a jib out of the east gable, a pulley, rope and a hanging crate.
  const hoist = (y: number): Kit => {
    const k = new Kit();
    k.box(0.6, 0.12, 0.12, TIMBER_DARK, 2.05, y, 0);
    k.box(0.06, 0.5, 0.06, TIMBER, 1.95, y - 0.25, 0, [0, 0, -0.6]);
    k.cyl(0.07, 0.05, IRON, 2.25, y - 0.08, 0, [Math.PI / 2, 0, 0], 8);
    const drop = y - 1.15;
    k.box(0.02, drop, 0.02, ROPE, 2.25, y - 0.1 - drop / 2, 0);
    k.box(0.32, 0.28, 0.32, 0x8a6a48, 2.1, y - drop - 0.25, 0);
    k.box(0.34, 0.03, 0.34, TIMBER_DARK, 2.1, y - drop - 0.12, 0);
    return k;
  };
  d.when((l) => l <= 2, hoist(2.05));
  const loftHoist = hoist(3.35);
  loftHoist.box(0.05, 0.6, 0.55, 0x2a1d12, 2.02, 2.7, 0);
  d.from(3, loftHoist);
  // From IV, a four-wheeled wagon loaded with crates and a barrel in the front-east bay.
  const wagon = new Kit();
  const wx = 1.27;
  wagon.box(1.05, 0.08, 0.5, PLANKS, wx, 0.62, 1.42);
  wagon.box(1.05, 0.18, 0.04, PLANKS, wx, 0.74, 1.65);
  wagon.box(1.05, 0.18, 0.04, PLANKS, wx, 0.74, 1.19);
  for (const x of [wx - 0.35, wx + 0.35]) {
    wheel(wagon, x, 0.3, 1.67, 0.28);
    wheel(wagon, x, 0.3, 1.17, 0.28);
  }
  wagon.box(0.36, 0.3, 0.36, 0x8a6a48, wx - 0.28, 0.81, 1.42);
  wagon.box(0.3, 0.26, 0.3, 0x7a5a3a, wx - 0.26, 1.09, 1.42);
  wagon.cyl(0.15, 0.38, BARREL, wx + 0.25, 0.85, 1.42, undefined, 9);
  d.from(4, wagon);
  marketDetail(d, team);
}

/**
 * Second pass on the market hall (user: "more like that but please improve
 * even more"): joinery and life. Knee braces at every post, flagstone
 * joints on the floor, rafter tails under the eaves; II a striped awning and
 * a trestle stall out front (the wagon takes its place at IV); III joist ends
 * under the jettied upper floor; IV lanterns on the front corners; V an open
 * bell turret on the ridge for market days.
 */
function marketDetail(d: Dressing, team: number): void {
  // Knee braces: from each post up to the beam, both ways along the front and back.
  const braces = (h: number): Kit => {
    const k = new Kit();
    for (const x of [-1.9, -0.63, 0.63, 1.9])
      for (const z of [-1.4, 1.4])
        for (const dir of [-1, 1]) {
          if ((x === -1.9 && dir < 0) || (x === 1.9 && dir > 0)) continue;
          k.box(0.42, 0.07, 0.07, TIMBER_DARK, x + dir * 0.16, h - 0.1, z, [0, 0, dir * 0.75]);
        }
    return k;
  };
  d.when((l) => l <= 3, braces(2.0));
  // Flagstones: joints in a staggered grid on the floor.
  const floor = new Kit();
  for (let i = 0; i < 5; i++) floor.box(3.96, 0.012, 0.025, STONE_DARK, 0, 0.125, -1.2 + i * 0.6);
  for (let row = 0; row < 5; row++)
    for (let x = -1.6 + (row % 2) * 0.35; x < 1.9; x += 0.7)
      floor.box(0.025, 0.012, 0.58, STONE_DARK, x, 0.125, -1.2 + row * 0.6 + 0.3);
  d.from(1, floor);
  // Rafter tails along both eaves, under the roof edge.
  const tails = (y: number): Kit => {
    const k = new Kit();
    for (let x = -2.05; x <= 2.06; x += 0.41)
      for (const z of [-1.58, 1.58])
        k.box(0.07, 0.07, 0.24, TIMBER_DARK, x, y, z, [Math.sign(z) * 0.5, 0, 0]);
    return k;
  };
  d.when((l) => l <= 2, tails(2.17));
  d.from(3, tails(3.12));
  // II–III: a striped awning over the front and a trestle stall with wares.
  const stall = new Kit();
  for (let i = 0; i < 6; i++)
    stall.box(0.62, 0.025, 0.42, i % 2 ? team : SACK, -1.55 + i * 0.62, 1.78, 1.62, [0.42, 0, 0]);
  stall.box(3.75, 0.05, 0.05, TIMBER_DARK, 0, 1.7, 1.8);
  const tx = 1.25;
  stall.box(1.0, 0.05, 0.42, PLANKS, tx, 0.62, 1.45);
  for (const dx of [-0.4, 0.4]) stall.box(0.05, 0.5, 0.36, TIMBER_DARK, tx + dx, 0.37, 1.45, [0, 0, 0.12]);
  stall.cyl(0.11, 0.07, 0xe0c060, tx - 0.3, 0.69, 1.42, undefined, 9); // cheese
  stall.cyl(0.11, 0.07, 0xe0c060, tx - 0.3, 0.76, 1.42, undefined, 9);
  stall.cyl(0.08, 0.16, 0xa0603a, tx, 0.73, 1.48, undefined, 8); // pots
  stall.cyl(0.06, 0.12, 0x8a4e30, tx + 0.15, 0.71, 1.38, undefined, 8);
  stall.add(new SphereGeometry(0.06, 6, 4), 0xb8402e, [tx + 0.32, 0.7, 1.5]); // apples
  stall.add(new SphereGeometry(0.06, 6, 4), 0xc85030, [tx + 0.38, 0.7, 1.4]);
  stall.add(new SphereGeometry(0.06, 6, 4), 0xa83a28, [tx + 0.3, 0.75, 1.44]);
  d.when((l) => l === 2 || l === 3, stall);
  // III+: the upper floor juts out a little at the front, on joist ends.
  const jetty = new Kit();
  for (let x = -1.85; x <= 1.86; x += 0.37) jetty.box(0.08, 0.08, 0.2, TIMBER_DARK, x, 2.22, 1.5);
  jetty.box(4.06, 0.06, 0.06, TIMBER_DARK, 0, 2.28, 1.58);
  d.from(3, jetty);
  // IV+: lanterns hung from the front corner posts.
  const lanterns = new Kit();
  for (const x of [-1.9, 1.9]) {
    lanterns.box(0.04, 0.04, 0.3, IRON, x, 1.85, 1.6);
    lanterns.box(0.13, 0.17, 0.13, 0xffd27a, x, 1.68, 1.72);
    lanterns.cone(0.1, 0.08, IRON, x, 1.8, 1.72);
  }
  d.from(4, lanterns);
  // V: an open bell turret on the ridge.
  const turret = new Kit();
  const ry = 4.15;
  for (const dx of [-0.2, 0.2])
    for (const dz of [-0.2, 0.2]) turret.box(0.06, 0.48, 0.06, TIMBER_DARK, dx, ry + 0.2, dz);
  turret.box(0.5, 0.06, 0.5, TIMBER_DARK, 0, ry + 0.44, 0);
  turret.cone(0.42, 0.42, SLATE, 0, ry + 0.68, 0);
  turret.cone(0.12, 0.2, 0xb88a3a, 0, ry + 0.24, 0, 10);
  turret.box(0.03, 0.22, 0.03, GOLD, 0, ry + 1.0, 0);
  d.from(5, turret);
}

function marketHall(team: number): WarehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  yardGround(ground);
  ground.box(4.0, 0.12, 3.0, STONE_LIGHT, 0, 0.06, 0);
  d.from(1, ground);
  const posts = (stone: boolean, h: number): Kit => {
    const k = new Kit();
    for (const x of [-1.9, -0.63, 0.63, 1.9])
      for (const z of [-1.4, 1.4]) {
        if (stone) k.box(0.32, h, 0.32, STONE, x, h / 2 + 0.12, z);
        else {
          k.cyl(0.11, h, TIMBER, x, h / 2 + 0.12, z, undefined, 8);
          k.box(0.5, 0.08, 0.12, TIMBER_DARK, x, h + 0.05, z, [0, 0, 0]);
        }
      }
    k.box(4.1, 0.14, 0.16, TIMBER_DARK, 0, h + 0.15, -1.4);
    k.box(4.1, 0.14, 0.16, TIMBER_DARK, 0, h + 0.15, 1.4);
    return k;
  };
  d.when((l) => l <= 3, posts(false, 2.0));
  d.from(4, posts(true, 2.1));
  d.when((l) => l <= 2, new Kit().gable(3.3, 4.5, 2.2, 1.0, SHINGLE, 0, 0, 'x'));
  // III: an upper floor (the loft for gold) with plastered, timbered walls.
  const upper = new Kit();
  upper.box(4.0, 0.9, 2.9, PLASTER, 0, 2.7, 0);
  for (const x of [-1.9, -0.95, 0, 0.95, 1.9]) upper.box(0.08, 0.9, 0.04, TIMBER_DARK, x, 2.7, 1.47);
  upper.box(4.06, 0.08, 0.06, TIMBER_DARK, 0, 3.12, 1.47);
  upper.window(-0.5, 2.7, 1.47, 'z+', 0.4);
  upper.window(0.5, 2.7, 1.47, 'z+', 0.4);
  d.when((l) => l >= 3, upper);
  d.when((l) => l === 3 || l === 4, new Kit().gable(3.3, 4.5, 3.15, 1.0, SHINGLE, 0, 0, 'x'));
  d.from(5, new Kit().gable(3.3, 4.5, 3.15, 1.0, SLATE, 0, 0, 'x'));
  const sign = new Kit();
  goodsSign(sign, team, 0, 2.0, 1.5);
  d.from(1, sign);
  // A bell for market days at V, banners from IV.
  d.from(4, banner(new Kit(), team, -1.9, 1.5, 1.6, 0.3, 0.8));
  d.from(5, banner(new Kit(), team, 1.9, 1.5, 1.6, 0.3, 0.8));
  marketDressing(d, team);
  for (let lv = 3; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 2.1, -1.55, 1.55, 3.2));
  d.building(2, scaffold(new Kit(), -2.1, 2.1, -1.55, -0.9, 2.3));
  // Goods under the roof, in rows.
  return finish(d, [
    [-1.3, -0.75, 0],
    [0, -0.75, 0],
    [1.3, -0.75, 0],
    [-1.3, 0.05, 0],
    [0, 0.05, 0],
    [1.3, 0.05, 0],
    [-1.3, 0.85, 0],
    [0, 0.85, 0],
    [1.3, 0.85, 0],
  ]);
}

// ---------------------------------------------------------------- 3: stone granary

/** A stout store with a timber loft and a hoist crane over the yard. */
function granaryCrane(team: number): WarehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  yardGround(ground);
  d.from(1, ground);
  const cx = -1.0;
  const cz = -0.75;
  const W = 2.2;
  const D = 1.8;
  const body = (level: number): Kit => {
    const k = new Kit();
    const stoneTo = level >= 5 ? 2.2 : level >= 4 ? 1.0 : 0.35;
    k.box(W, stoneTo, D, STONE, cx, stoneTo / 2, cz);
    for (let y = 0.3; y < stoneTo; y += 0.3) k.box(W + 0.02, 0.025, D + 0.02, STONE_DARK, cx, y, cz);
    if (stoneTo < 2.2) {
      for (let row = 0, y = stoneTo + 0.1; y < 2.2; y += 0.2, row++)
        k.log('x', cx - W / 2, cx + W / 2, y, cz + D / 2, 0.1, LOGS[row % 3] ?? TIMBER);
      k.box(W - 0.05, 2.2 - stoneTo, D - 0.05, PLANKS, cx, (2.2 + stoneTo) / 2, cz);
    }
    k.box(0.8, 1.3, 0.05, 0x2a1d12, cx, 0.65, cz + D / 2 + 0.02);
    goodsSign(k, team, cx, 1.65, cz + D / 2 + 0.06);
    // The loft: a timber storey, more of it with the levels.
    const loft = level >= 3 ? 1.0 : 0.6;
    k.box(W + 0.2, loft, D + 0.2, level >= 5 ? PLASTER : PLANKS, cx, 2.2 + loft / 2, cz);
    for (const x of [cx - W / 2 - 0.1, cx + W / 2 + 0.1])
      k.box(0.1, loft, 0.1, TIMBER_DARK, x, 2.2 + loft / 2, cz + D / 2 + 0.1);
    k.box(0.6, 0.5, 0.05, 0x2a1d12, cx + 0.5, 2.2 + loft / 2, cz + D / 2 + 0.11);
    k.gable(
      D + 0.6,
      W + 0.6,
      2.2 + loft,
      0.8,
      level >= 5 ? SLATE : level >= 3 ? SHINGLE : THATCH,
      cx,
      cz,
      'x',
    );
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  // The crane: a post and jib swinging over the yard, a rope and a hanging net of goods; taller at III.
  const crane = (h: number, stone: boolean): Kit => {
    const k = new Kit();
    if (stone) k.box(0.5, 0.4, 0.5, STONE, 1.2, 0.2, -1.0);
    k.cyl(0.1, h, TIMBER_DARK, 1.2, h / 2, -1.0, undefined, 8);
    k.box(0.12, 0.12, 1.6, TIMBER, 1.2, h - 0.15, -0.35);
    k.box(0.05, 0.9, 0.05, TIMBER, 1.2, h - 0.5, -0.9, [0.7, 0, 0]);
    k.box(0.02, h - 1.1, 0.02, 0xc9b48a, 1.2, (h + 0.6) / 2, 0.4);
    k.box(0.3, 0.3, 0.3, 0x8a6a48, 1.2, 0.95, 0.4);
    k.cyl(0.3, 0.12, TIMBER, 1.2, 0.06, -1.0, [Math.PI / 2, 0, 0], 10);
    return k;
  };
  d.when((l) => l <= 2, crane(2.4, false));
  d.when((l) => l >= 3, crane(3.0, true));
  d.from(4, banner(new Kit(), team, cx + W / 2 + 0.12, 1.6, cz + D / 2 + 0.12, 0.28, 0.8));
  for (let lv = 2; lv <= 5; lv++)
    d.building(
      lv,
      scaffold(new Kit(), cx - W / 2 - 0.15, cx + W / 2 + 0.15, cz - D / 2 - 0.15, cz + D / 2 + 0.15, 3.0),
    );
  return finish(d, [
    [0.4, 0.6, 0],
    [1.5, 0.6, 0],
    [-0.7, 0.85, 0],
    [0.4, 1.25, 0],
    [1.5, 1.25, 0],
    [-1.7, 0.85, 0],
    [0.4, -0.15, 0],
    [1.75, -0.15, Math.PI / 2],
    [-0.7, 1.4, 0],
  ]);
}

// ---------------------------------------------------------------- 4: palisade depot

/** A big palisaded yard with three roofed bays at the back, one per kind of goods, signed. */
function palisadeDepot(team: number): WarehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  yardGround(ground);
  d.from(1, ground);
  const fence = (stone: boolean, h: number): Kit => {
    const k = new Kit();
    const ring: [number, number][] = [
      [-2.1, 1.6],
      [-2.1, -1.6],
      [2.1, -1.6],
      [2.1, 1.6],
    ];
    for (let i = 1; i < ring.length; i++) {
      const [x0, z0] = ring[i - 1] ?? [0, 0];
      const [x1, z1] = ring[i] ?? [0, 0];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.round(len / 0.22);
      for (let j = 0; j <= n; j++) {
        const x = x0 + ((x1 - x0) * j) / n;
        const z = z0 + ((z1 - z0) * j) / n;
        if (stone) k.box(0.24, 0.5, 0.24, STONE, x, 0.25, z);
        const y0 = stone ? 0.5 : 0;
        k.cyl(0.1, h, LOGS[j % 3] ?? TIMBER, x, y0 + h / 2, z, undefined, 6);
        k.cone(0.1, 0.2, LOGS[j % 3] ?? TIMBER, x, y0 + h + 0.1, z, 6);
      }
    }
    // The front: two short runs either side of a wide gate.
    for (const s of [-1, 1])
      for (let x = 1.0; x <= 2.1; x += 0.22) {
        if (stone) k.box(0.24, 0.5, 0.24, STONE, s * x, 0.25, 1.6);
        k.cyl(
          0.1,
          h,
          LOGS[Math.round(x * 5) % 3] ?? TIMBER,
          s * x,
          (stone ? 0.5 : 0) + h / 2,
          1.6,
          undefined,
          6,
        );
      }
    for (const s of [-1, 1]) k.box(0.2, h + 0.7, 0.2, TIMBER_DARK, s * 0.85, (h + 0.7) / 2, 1.6);
    k.box(1.9, 0.18, 0.18, TIMBER_DARK, 0, h + 0.62, 1.6);
    return k;
  };
  d.when((l) => l <= 3, fence(false, 1.5));
  d.from(4, fence(true, 1.4));
  // Three bays under one lean-to roof, each signed with its goods.
  const bays = (cover: number): Kit => {
    const k = new Kit();
    for (const x of [-2.0, -0.67, 0.67, 2.0]) k.box(0.12, 1.7, 0.12, TIMBER_DARK, x, 0.85, -0.7);
    k.box(4.1, 0.08, 1.0, cover, 0, 1.85, -1.15, [-0.18, 0, 0]);
    for (const [i, x] of [-1.33, 0, 1.33].entries())
      k.box(0.4, 0.26, 0.05, i === 0 ? LOGS[2] : i === 1 ? STONE_LIGHT : GOLD, x, 1.55, -0.66);
    return k;
  };
  d.when((l) => l <= 2, bays(THATCH));
  d.from(3, bays(SHINGLE));
  const sign = new Kit();
  goodsSign(sign, team, 0, 2.35, 1.66);
  d.from(1, sign);
  // IV and up: corner watch posts with team pennants.
  const posts = new Kit();
  for (const x of [-2.0, 2.0]) {
    posts.box(0.5, 0.08, 0.5, TIMBER, x, 2.3, -1.5);
    for (const s of [-1, 1]) posts.box(0.08, 2.3, 0.08, TIMBER_DARK, x + s * 0.2, 1.15, -1.5);
  }
  d.from(4, posts);
  d.from(4, banner(new Kit(), team, -2.0, 2.4, -1.5, 0.25, 0.6));
  d.from(5, banner(new Kit(), team, 2.0, 2.4, -1.5, 0.25, 0.6));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 2.1, -1.6, -0.6, 2.1));
  // Goods in the bays and out in the yard.
  return finish(d, [
    [-1.33, -1.1, 0],
    [0, -1.1, 0],
    [1.33, -1.1, 0],
    [-1.33, -0.1, 0],
    [0, -0.1, 0],
    [1.33, -0.1, 0],
    [-1.4, 0.8, 0],
    [0, 0.8, 0],
    [1.4, 0.8, 0],
  ]);
}

export const WAREHOUSE_VARIANTS: readonly WarehouseVariant[] = [
  {
    id: 'great-barn',
    name: 'Great Barn',
    description:
      'A long timber barn with three open bays (logs, stone, gold), goods piled in the yard in front. II a lean-to with barrels, III a hoist beam and shingles, IV a stone footing, V a slate roof and a team banner.',
    round: 1,
    levels: 5,
    build: greatBarn,
  },
  {
    id: 'market-hall',
    name: 'Market Hall Store',
    description:
      'An open-sided hall on braced posts with a flagged floor: the goods stand under its roof in rows, a handcart and a hoist from I. II a striped awning and a market stall, III a jettied plastered upper floor, IV stone pillars, lanterns, a loaded wagon and a banner, V a slate roof, a bell turret and two banners.',
    round: 1,
    levels: 5,
    build: marketHall,
  },
  {
    id: 'granary-crane',
    name: 'Granary & Crane',
    description:
      'A stout log store with a loft and a timber crane hoisting goods over the yard. Stone climbs higher with the levels (footing, ground floor, all stone at V), the loft grows, the crane gets taller.',
    round: 1,
    levels: 5,
    build: granaryCrane,
  },
  {
    id: 'palisade-depot',
    name: 'Palisade Depot',
    description:
      'A big palisaded yard with a wide gate and three roofed bays at the back, each signed with its goods. III shingles, IV a stone base under the stakes and corner watch posts, V team pennants on both posts.',
    round: 1,
    levels: 5,
    build: palisadeDepot,
  },
  {
    id: 'market-yard',
    name: 'Market Yard',
    description:
      'The Timber Yard recipe for the store: a fenced market yard whose piles of goods fill as the store fills. I a stall tent and a trader; II the house, a cart of sacks; III the market hall (ready-made), crates; IV a hoist swinging a sack up to the loft, the banner; V slate, barrels, a second porter. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 2,
    levels: 5,
    build: marketYardStore,
  },
  {
    id: 'market-square',
    name: 'Market Square',
    description:
      'Your Market Hall on the bigger plot, a market in front of it that grows with the levels: a stall with a stallholder (I), a second stall and a porter carrying goods round (II), a hoist swinging sacks up to the loft with a man loading it, a cart of sacks (III), a third stall and a townswoman shopping (IV), a market cross and someone waiting (V). The goods still fill the hall as the store fills.',
    round: 2,
    levels: 5,
    build: marketSquare,
  },
  {
    id: 'market-and-granary',
    name: 'Market & Store Barn',
    description:
      'Market Hall on the left of the bigger plot and a store barn on the right (II on, slate at V) with a hoist lifting sacks into its loft (III), a stall and a porter walking goods between them, a man loading a cart of sacks (III–IV).',
    round: 2,
    levels: 5,
    build: marketAndGranary,
  },
  {
    id: 'general-store',
    name: 'General Store',
    description:
      'A store, not a market: three marked bays side by side for timber, stone and sacks and gold, so it reads “anything goes here” (less of each than a storehouse keeps). The bays grow (stakes and rope → plank walls with boards → roofed posts → stone with team plaques), the store house is new each level (a tally hut and a canvas over mixed goods → a plank store shed → a two-storey store barn with a swinging loft hoist → a stone-footed store with a loading dock and a jib crane → stone under slate with a strongroom), and so is the handling (a notched tally post → a steelyard on a tripod → a balance and a handcart → a clerk at his desk → a carter’s wagon). Porters carry goods in from II.',
    round: 3,
    levels: 5,
    build: generalStore,
  },
];

/** Market Yard (workYards.ts) with its piles of goods. */
function marketYardStore(team: number): WarehouseModel {
  const m = marketYard(team);
  return { ...m, setStock: stockPiles(m.root, MARKET_SLOTS) };
}

// ---------------------------------------------------------------- round 2: the bigger plot
// (user on Market Hall: "think bigger and better, I like the current but think where and how it
// could be improved both in props and style, and maybe small workers, not cubes"). 6 x 4.8 m:
// your Market Hall moved back, a market in front of it with stalls, carts and people.

const STORE_PLOT = { minX: -2.93, maxX: 2.93, minZ: -2.33, maxZ: 2.33 };

/** A market stall: a trestle counter under a striped awning, goods on it. */
function stall(k: Kit, team: number, x: number, z: number, yaw: number, goods: number): void {
  k.group(x, z, yaw, (g) => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        g.box(0.06, sz < 0 ? 1.45 : 1.25, 0.06, TIMBER_DARK, sx * 0.5, sz < 0 ? 0.72 : 0.62, sz * 0.3);
    g.box(1.1, 0.08, 0.5, TIMBER, 0, 0.7, 0);
    for (let i = 0; i < 4; i++)
      g.box(0.28, 0.04, 0.75, i % 2 ? team : 0xf0eee0, -0.42 + i * 0.28, 1.38, 0, [0.25, 0, 0]);
    for (let i = 0; i < 3; i++) g.add(new SphereGeometry(0.1, 6, 5), goods, [-0.3 + i * 0.3, 0.82, 0]);
  });
}

/** A Market Hall grown: the picked hall shifted back, with whatever `more` adds around it. */
function grownMarket(
  base: WarehouseModel,
  dx: number,
  dz: number,
  more: (d: Dressing) => void,
): WarehouseModel {
  base.root.position.set(dx, 0, dz);
  const root = new Group();
  root.add(base.root);
  const d = new Dressing();
  root.add(d.root);
  for (let lv = 1; lv <= 5; lv++)
    d.only(lv, enclosure(new Kit(), fenceFor(Math.min(lv, 3)), STORE_PLOT, [-0.2, 0.8], ['back']));
  more(d);
  const done = d.done();
  return {
    root,
    setStock: base.setStock,
    setLevel: (l, up) => {
      base.setLevel(l, up);
      done.setLevel(l, up);
    },
  };
}

function marketSquare(team: number): WarehouseModel {
  return grownMarket(marketHall(team), -0.6, -0.65, (d) => {
    const front = new Kit();
    stall(front, team, -2.1, 1.55, 0.2, 0xc04a2a);
    front.attach(yardPerson({ job: 'idle', look: 'woman', x: -2.1, z: 1.05, yaw: Math.PI, seed: 1, team }));
    d.from(1, front);
    const two = new Kit();
    stall(two, team, 0.3, 1.75, -0.1, 0xd9b765);
    two.attach(
      yardPerson({
        job: 'carry',
        look: 'carter',
        path: [
          [-1.6, 1.0],
          [1.6, 1.0],
          [2.4, -0.2],
          [1.6, -1.6],
        ],
        seed: 2,
        team,
      }),
    );
    d.from(2, two);
    const three = new Kit();
    hoist(three, 2.2, -0.9, 2.0, (g, y) => g.add(new SphereGeometry(0.15, 7, 5), 0xc8b48a, [0, y - 0.15, 0]));
    three.attach(yardPerson({ job: 'pickup', look: 'carter', x: 2.2, z: -0.3, yaw: Math.PI, seed: 3, team }));
    d.from(3, three);
    d.from(2, prop('Stall_Cart_Empty', 2.3, 1.5, -0.4, 0.34));
    d.from(3, readyProp(SACK_DATA, team, 2.3, 1.5, 0.2, 1.0));
    const four = new Kit();
    stall(four, team, 1.6, 0.6, -Math.PI / 2, 0x6a8a3a);
    four.attach(
      yardPerson({
        job: 'walk',
        look: 'woman',
        path: [
          [-2.4, 2.0],
          [-0.4, 2.0],
          [-0.4, 1.0],
          [-2.4, 1.0],
        ],
        seed: 4,
        team,
      }),
    );
    d.from(4, four);
    const five = new Kit();
    five.cyl(0.05, 2.4, TIMBER_DARK, 2.7, 1.2, 2.0);
    five.box(0.3, 0.3, 0.3, 0xb08a3a, 2.7, 2.3, 2.0);
    five.attach(yardPerson({ job: 'idle', look: 'labourer', x: 1.0, z: 2.0, yaw: 0, seed: 5, team }));
    d.from(5, five);
  });
}

function marketAndGranary(team: number): WarehouseModel {
  // The market hall on the left; a store barn with a hoist on the right (II on), roofed in slate at V.
  return grownMarket(marketHall(team), -1.0, -0.6, (d) => {
    const barn = (slate: boolean): Object3D => {
      const o = readyBody(HOME_A_DATA, team, 1.5, 1.6, {
        roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS,
        yaw: -Math.PI / 2,
      });
      o.position.set(2.15, 0, -1.0);
      return o;
    };
    d.when((l) => l >= 2 && l <= 4, barn(false));
    d.from(5, barn(true));
    const lift = new Kit();
    hoist(lift, 1.6, 0.4, 2.0, (g, y) => g.add(new SphereGeometry(0.15, 7, 5), 0xc8b48a, [0, y - 0.15, 0]));
    d.from(3, lift);
    const people = new Kit();
    people.attach(
      yardPerson({
        job: 'carry',
        look: 'carter',
        path: [
          [-2.0, 1.3],
          [1.4, 1.3],
          [1.4, 0.9],
          [-2.0, 0.9],
        ],
        seed: 6,
        team,
      }),
    );
    stall(people, team, -2.2, 1.85, 0.1, 0xc04a2a);
    d.from(1, people);
    const more = new Kit();
    more.attach(yardPerson({ job: 'pickup', look: 'carter', x: 2.3, z: 0.6, yaw: Math.PI, seed: 7, team }));
    d.from(3, more);
    d.from(3, prop('Stall_Cart_Empty', 2.3, 1.7, Math.PI / 2, 0.32));
    d.from(4, readyProp(SACK_DATA, team, 2.3, 1.75, 0.2, 1.0));
  });
}
