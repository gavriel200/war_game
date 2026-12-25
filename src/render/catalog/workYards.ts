/**
 * Work yards for every building (user: "the style of the Woodcutters' Hall is
 * very nice, see if something similar can be done with the rest of the
 * buildings… animations where relevant are nice"). Each look is the Timber
 * Yard's recipe for its own trade: a ready-made building (KayKit, CC0) in our
 * colours that is a new building at each level, a yard round it fenced
 * better each level (yardKit), the trade's stations filling it as the
 * building grows, people at work with their tools moving, and one moving
 * machine of the trade (a windlass, a stamp mill, a treadwheel crane, an
 * armillary sphere, a hoist). Everything stays inside the sim footprint.
 */
import { Box3, CylinderGeometry, type Group, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import { DATA as ARCHERY } from '../prebuilt/data/archeryrange';
import { DATA as BARRACKS } from '../prebuilt/data/barracks';
import { DATA as BARREL } from '../prebuilt/data/barrel';
import { DATA as BUCKET_ARROWS } from '../prebuilt/data/bucketArrows';
import { DATA as CHURCH } from '../prebuilt/data/church';
import { DATA as CRATE } from '../prebuilt/data/crateBig';
import { DATA as CRATE_OPEN } from '../prebuilt/data/crateOpen';
import { DATA as CRATE_SMALL } from '../prebuilt/data/crateSmall';
import { DATA as HOME_A } from '../prebuilt/data/homeA';
import { DATA as HOME_B } from '../prebuilt/data/homeB';
import { DATA as LADDER } from '../prebuilt/data/ladder';
import { DATA as LUMBER } from '../prebuilt/data/lumber';
import { DATA as MARKET } from '../prebuilt/data/market';
import { DATA as MINE } from '../prebuilt/data/mine';
import { DATA as SACK } from '../prebuilt/data/sack';
import { DATA as STAGE_A } from '../prebuilt/data/stageA';
import { DATA as STAGE_B } from '../prebuilt/data/stageB';
import { DATA as STAGE_C } from '../prebuilt/data/stageC';
import { DATA as STONE_PILE } from '../prebuilt/data/stonePile';
import { DATA as TARGET } from '../prebuilt/data/target';
import { DATA as TENT } from '../prebuilt/data/tent';
import { DATA as TOWER_A } from '../prebuilt/data/towerA';
import { DATA as TOWER_B } from '../prebuilt/data/towerB';
import { DATA as WEAPON_RACK } from '../prebuilt/data/weaponrack';
import { DATA as WELL } from '../prebuilt/data/well';
import { DATA as WHEELBARROW } from '../prebuilt/data/wheelbarrow';
import type { PrebuiltData } from '../prebuilt/prebuilt';
import type { BuilderYardModel } from './builderYards';
import type { ForesterModel } from './foresters';
import type { GuildHallModel } from './guildHalls';
import {
  banner,
  Dressing,
  enlargeObject,
  GOLD,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import type { HallModel } from './militaryHalls';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import type { ScriptoriumModel } from './scriptoria';
import { tradeSign } from './signs';
import type { PileSlot } from './storehouses';
import type { WorkshopModel } from './workshops';
import { enclosure, fenceFor, hoist, litter, prop, worker, type YardBounds } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const ROPE = 0xc9b48a;
const SOIL = 0x5a4030;
const SOIL_DARK = 0x4a3426;
const LEAF = 0x4f8a3a;
const LEAF_DARK = 0x3a6a2c;
const STRAW = 0xd9b765;
const ORE = 0x6a6a72;
const BRASS = 0xc9a24e;
const SLATE_COLOR = 0x56606a;
const THATCH_COLOR = 0xc9a24e;
const LOGS_TOWER = 0x7a5232;

export interface Leveled {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
}

/** A yard inset just inside a footprint of half-width `hx`, half-depth `hz`. */
const inset = (hx: number, hz: number): YardBounds => ({
  minX: -hx + 0.07,
  maxX: hx - 0.07,
  minZ: -hz + 0.07,
  maxZ: hz - 0.07,
});

/** Fences for every level, a gateway in front. */
function fences(
  d: Dressing,
  yard: YardBounds,
  gate: readonly [number, number],
  open: Parameters<typeof enclosure>[4] = [],
): void {
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), yard, gate, open));
}

/** A ready-made building at (x, z) fitted to w x d. */
function body(
  data: PrebuiltData,
  team: number,
  x: number,
  z: number,
  w: number,
  d: number,
  slate = false,
  yaw = 0,
): Object3D {
  const o = readyBody(data, team, w, d, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS, yaw });
  o.position.set(x, 0, z);
  return o;
}

function finish(d: Dressing, site: [number, number, number, number, number]): Leveled {
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), ...site));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** A stone footing slab under a building at (x, z). */
function footing(x: number, z: number, w: number, d: number): Kit {
  const k = new Kit();
  k.box(w, 0.12, d, STONE, x, 0.06, z);
  return k;
}

// ---------------------------------------------------------------- Mining Workshop: the mine yard

/** A windlass over a shaft, its drum turning, a bucket on the rope. */
function windlass(k: Kit, x: number, z: number): void {
  k.group(x, z, 0, (g) => {
    g.cyl(0.36, 0.08, STONE_DARK, 0, 0.04, 0, undefined, 10);
    g.cyl(0.28, 0.09, 0x1e1812, 0, 0.05, 0, undefined, 10);
    for (const s of [-1, 1]) g.box(0.08, 0.85, 0.08, TIMBER_DARK, s * 0.42, 0.42, 0);
    g.moving(0, 0.72, 0, { kind: 'spin', axis: 'x', speed: 1.4 }, (w) => {
      w.cyl(0.08, 0.76, TIMBER, 0, 0, 0, [0, 0, Math.PI / 2], 8);
      w.box(0.05, 0.3, 0.05, TIMBER_DARK, 0.42, 0.12, 0);
    });
    g.cyl(0.008, 0.5, ROPE, 0, 0.42, 0, undefined, 4);
    g.cyl(0.07, 0.12, TIMBER, 0, 0.18, 0, undefined, 7);
  });
}

/** A stamp mill: a frame over a trough, three stamps rising and dropping in turn (crushing ore). */
function stampMill(k: Kit, x: number, z: number): void {
  k.group(x, z, 0, (g) => {
    for (const s of [-1, 1]) g.box(0.1, 1.3, 0.1, TIMBER_DARK, s * 0.4, 0.65, 0);
    g.box(0.95, 0.1, 0.12, TIMBER_DARK, 0, 1.25, 0);
    g.box(0.9, 0.2, 0.35, TIMBER, 0, 0.1, 0);
    g.box(0.8, 0.04, 0.25, ORE, 0, 0.21, 0);
    for (let i = 0; i < 3; i++)
      g.moving(
        -0.25 + i * 0.25,
        0.62,
        0,
        { kind: 'slide', axis: 'y', amp: 0.12, period: 0.9 },
        (st) => {
          st.box(0.07, 0.75, 0.07, TIMBER_FRESH, 0, 0.15, 0);
          st.box(0.12, 0.14, 0.12, IRON, 0, -0.28, 0);
        },
        i * 0.3,
      );
  });
}

/** Ore and rubble heaped at (x, z). */
export function oreHeap(k: Kit, x: number, z: number, r = 0.35): void {
  k.add(new SphereGeometry(r, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), ORE, [x, 0, z], undefined, 0.12);
  for (let i = 0; i < 4; i++)
    k.stone(0.08, x + Math.cos(i * 1.7) * r * 0.9, 0.06, z + Math.sin(i * 1.7) * r * 0.9, STONE_DARK);
}

export function mineYard(team: number): WorkshopModel & Leveled {
  const d = new Dressing();
  const yard = inset(1.9, 1.6);
  fences(d, yard, [-0.2, 0.6]);
  // I: a prospector's shaft with a windlass, a tent; the mine entrance from II.
  d.only(1, readyProp(TENT, team, -1.1, -0.9, 0.2, 1.7));
  const shaft = new Kit();
  windlass(shaft, 0.9, -0.85);
  worker(shaft, 0.9, -0.35, Math.PI, 'lift', 2, team);
  d.from(1, shaft);
  d.when((l) => l >= 2 && l <= 3, body(MINE, team, -0.75, -0.75, 2.1, 1.8));
  d.when((l) => l >= 4, body(MINE, team, -0.7, -0.62, 2.3, 1.95));
  d.from(4, footing(-0.7, -0.62, 2.4, 1.9));
  // A miner at the rock face from the first day, ore heaped by the gate.
  const face = new Kit();
  face.stone(0.32, -1.45, 0.2, 0.9, STONE_DARK);
  face.stone(0.22, -1.2, 0.12, 1.2, STONE);
  worker(face, -1.0, 0.85, -Math.PI / 2, 'pick', 1, team);
  oreHeap(face, 0.2, 1.1, 0.25);
  d.from(1, face);
  // II: a barrow and stone piled; III: an ore cart on its planks, the stamp mill crushing.
  d.from(2, readyProp(WHEELBARROW, team, 0.65, 0.35, -0.6, 1.2));
  d.from(2, readyProp(STONE_PILE, team, 1.5, 1.15, 0.3, 1.2));
  const mill = new Kit();
  stampMill(mill, 1.35, 0.2);
  worker(mill, 0.75, 0.2, Math.PI / 2, 'lift', 3, team);
  d.from(3, mill);
  d.from(3, prop('Stall_Cart_Empty', -0.35, 0.45, 0.2, 0.32));
  const ore = new Kit();
  oreHeap(ore, -0.35, 0.45, 0.18);
  d.from(3, ore);
  // IV: the tool smithy corner (anvil, picks, a whetstone), the banner; V: crates of ore, lanterns.
  d.from(4, prop('Anvil', -1.4, 0.05, 0.4, 0.4));
  d.from(4, prop('Pickaxe_Bronze', -1.55, 0.35, 1.1, 0.5));
  d.from(4, prop('Whetstone', 0.15, 0.05, -0.3, 0.42));
  d.from(4, banner(new Kit(), team, 1.75, 1.4, -0.4, 0.22, 0.5, -Math.PI / 2));
  d.from(5, readyProp(CRATE_OPEN, team, 1.45, -1.25, 0.2, 1.0));
  d.from(5, prop('Lantern_Wall', 0.25, -0.15, 0, 0.5, 1.0));
  const smith = new Kit();
  worker(smith, -1.0, 0.05, -Math.PI / 2, 'hammer', 4, team);
  d.from(5, smith);
  return finish(d, [-1.85, 0.45, -1.55, 0.25, 2.2]);
}

// ---------------------------------------------------------------- Forester's Lodge: the nursery yard

/** A seedbed along x: dark soil, saplings `h` tall in a row. */
function seedbed(k: Kit, x: number, z: number, len: number, h: number, n = 5): void {
  k.box(len, 0.1, 0.36, SOIL, x, 0.05, z);
  k.box(len + 0.06, 0.06, 0.06, TIMBER, x, 0.08, z - 0.2);
  k.box(len + 0.06, 0.06, 0.06, TIMBER, x, 0.08, z + 0.2);
  for (let i = 0; i < n; i++) {
    const px = x - len / 2 + ((i + 0.5) * len) / n;
    k.cyl(0.015, h * 0.5, TIMBER_DARK, px, 0.1 + h * 0.25, z, undefined, 4);
    k.cone(h * 0.28, h * 0.75, i % 2 ? LEAF : LEAF_DARK, px, 0.1 + h * 0.55, z, 6);
  }
}

/** A straw beehive skep on a stand. */
function skep(k: Kit, x: number, z: number): void {
  k.box(0.3, 0.3, 0.3, TIMBER_DARK, x, 0.15, z);
  k.add(new SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), STRAW, [x, 0.3, z], undefined, 0.05);
}

export function nurseryYard(team: number): ForesterModel & Leveled {
  const d = new Dressing();
  const yard = inset(1.8, 1.5);
  fences(d, yard, [-0.15, 0.55]);
  // The lodge at the back left: a tent (I), a cottage (II–III), the bigger house (IV), slate (V).
  d.only(1, readyProp(TENT, team, -1.0, -0.85, 0.2, 1.7));
  d.when((l) => l === 2 || l === 3, body(HOME_A, team, -1.0, -0.8, 1.4, 1.3));
  d.only(4, body(HOME_B, team, -0.95, -0.75, 1.6, 1.45));
  d.from(5, body(HOME_B, team, -0.95, -0.75, 1.65, 1.5, true));
  // Seedbeds, more rows each level, the saplings taller the longer the nursery has stood.
  const rows: [number, number, number][] = [
    [0.85, 0.75, 1.3],
    [0.85, 0.2, 1.3],
    [0.85, -0.35, 1.3],
    [-0.7, 0.75, 1.1],
  ];
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    rows
      .slice(0, Math.min(rows.length, lv))
      .forEach(([x, z, len], i) => seedbed(k, x, z, len, 0.25 + (lv - i) * 0.08, 5));
    d.only(lv, k);
  }
  // Someone watering from the first day; the well from II; a cart of saplings to plant out (III).
  const water = new Kit();
  worker(water, 0.15, 1.15, Math.PI / 2, 'water', 1, team);
  d.from(1, water);
  d.from(2, readyProp(WELL, team, -1.35, 0.1, 0.3, 0.9));
  d.from(3, prop('Stall_Cart_Empty', 1.35, -1.05, 0.1, 0.3));
  const saplings = new Kit();
  for (let i = 0; i < 4; i++)
    saplings.cone(0.08, 0.3, LEAF, 1.2 + (i % 2) * 0.2, 0.5, -1.1 + Math.floor(i / 2) * 0.15, 6);
  d.from(3, saplings);
  // IV: a seed store (sacks, a bench), beehives; V: a second hand digging, the banner.
  d.from(4, readyProp(SACK, team, -0.25, -1.2, 0.4, 1.1));
  d.from(4, prop('Bench', 0.25, -1.25, 0, 0.5));
  const hives = new Kit();
  skep(hives, -1.5, 1.15);
  skep(hives, -1.15, 1.2);
  d.from(4, hives);
  const digger = new Kit();
  worker(digger, -0.55, 0.3, 0.4, 'pick', 3, team);
  d.from(5, digger);
  d.from(4, banner(new Kit(), team, 1.68, 1.4, 0.3, 0.2, 0.5, -Math.PI / 2));
  return finish(d, [-1.75, -0.2, -1.45, -0.05, 2.1]);
}

// ---------------------------------------------------------------- Builder's Yard: the builders' works

/** A treadwheel crane: a big wheel turning (someone walking in it), a jib with a block on its rope. */
export function treadwheelCrane(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.box(0.08, 1.2, 0.08, TIMBER_DARK, s * 0.32, 0.6, 0);
    g.box(0.72, 0.08, 0.08, TIMBER_DARK, 0, 0.62, 0);
    g.moving(0, 0.62, 0, { kind: 'spin', axis: 'x', speed: 0.8 }, (w) => {
      w.add(new TorusGeometry(0.55, 0.035, 5, 16), TIMBER, [0.22, 0, 0], [0, Math.PI / 2, 0]);
      w.add(new TorusGeometry(0.55, 0.035, 5, 16), TIMBER, [-0.22, 0, 0], [0, Math.PI / 2, 0]);
      for (let i = 0; i < 6; i++)
        w.box(0.46, 0.04, 0.05, TIMBER_FRESH, 0, Math.cos(i) * 0.52, Math.sin(i) * 0.52);
    });
    // The mast and the jib reaching forward over the work.
    g.cyl(0.06, 2.0, TIMBER_DARK, 0, 1.0, -0.15, undefined, 6);
    g.cyl(0.045, 1.25, TIMBER, 0, 1.75, 0.4, [Math.PI / 2 - 0.35, 0, 0], 6);
    g.moving(0, 1.95, 0.95, { kind: 'swing', axis: 'z', amp: 0.1, period: 3 }, (r) => {
      r.cyl(0.01, 0.9, ROPE, 0, -0.45, 0, undefined, 4);
      r.box(0.26, 0.2, 0.2, STONE_LIGHT, 0, -1.0, 0);
    });
  });
}

/** A lime pit: a square of pale lime in a boarded pit, a shovel in it. */
function limePit(k: Kit, x: number, z: number): void {
  k.box(0.7, 0.04, 0.5, 0xe8e4d8, x, 0.02, z);
  for (const s of [-1, 1]) k.box(0.74, 0.1, 0.05, TIMBER, x, 0.05, z + s * 0.27);
  k.box(0.03, 0.7, 0.03, TIMBER, x + 0.15, 0.32, z, [0.3, 0, 0.2]);
}

export function buildersWorks(team: number): BuilderYardModel & Leveled {
  const d = new Dressing();
  const yard = inset(2.0, 1.7);
  fences(d, yard, [-0.3, 0.5]);
  // The builders' own house at the back left, a new one each level.
  d.only(1, readyProp(TENT, team, -1.2, -1.0, 0.25, 1.7));
  d.when((l) => l === 2 || l === 3, body(HOME_A, team, -1.2, -0.95, 1.35, 1.3));
  d.only(4, body(HOME_B, team, -1.15, -0.9, 1.5, 1.4));
  d.from(5, body(HOME_B, team, -1.15, -0.9, 1.55, 1.45, true));
  // A practice house going up at the back right, further along each level (KayKit's build stages).
  d.only(1, readyProp(LUMBER, team, 0.85, -0.9, 0.1, 1.2));
  d.only(2, body(STAGE_A, team, 0.85, -0.85, 1.5, 1.4));
  d.only(3, body(STAGE_B, team, 0.85, -0.85, 1.5, 1.4));
  d.from(4, body(STAGE_C, team, 0.85, -0.85, 1.6, 1.5));
  // Hands at work: one hammering at the frame, one sawing on trestles.
  const crew = new Kit();
  worker(crew, 0.85, 0.05, Math.PI, 'hammer', 1, team);
  d.from(1, crew);
  const saw = new Kit();
  saw.box(0.9, 0.05, 0.2, TIMBER_FRESH, -0.55, 0.5, 0.75);
  for (const s of [-1, 1]) saw.box(0.06, 0.48, 0.3, TIMBER_DARK, -0.55 + s * 0.35, 0.24, 0.75);
  worker(saw, -0.55, 1.15, Math.PI, 'saw', 2, team);
  d.from(2, saw);
  // Timber and stone stacked by the gate; a ladder; the lime pit (III); the crane (IV); stone (V).
  d.from(2, readyProp(LUMBER, team, 1.45, 0.75, 0.4, 1.0));
  d.from(2, readyProp(LADDER, team, 1.6, -0.15, -0.3, 1.1));
  const lime = new Kit();
  limePit(lime, -1.35, 0.35);
  worker(lime, -1.35, 0.85, Math.PI, 'lift', 3, team);
  d.from(3, lime);
  const crane = new Kit();
  treadwheelCrane(crane, 0.15, -0.35, 0.3);
  d.from(4, crane);
  d.from(4, banner(new Kit(), team, -1.92, 1.4, 0.5, 0.22, 0.5, Math.PI / 2));
  d.from(5, readyProp(STONE_PILE, team, 1.45, 1.3, 0.2, 1.1));
  d.from(5, prop('Workbench', -0.15, 1.3, 0, 0.45));
  return finish(d, [-1.95, -0.4, -1.65, -0.2, 2.2]);
}

// ---------------------------------------------------------------- Scriptorium: the cloister garden

/** An armillary sphere on a post, its rings turning (the scholars' instrument). */
function armillary(k: Kit, x: number, z: number): void {
  k.cyl(0.05, 0.9, STONE_LIGHT, x, 0.45, z, undefined, 8);
  k.cyl(0.16, 0.08, STONE, x, 0.04, z, undefined, 8);
  k.moving(x, 1.15, z, { kind: 'spin', axis: 'y', speed: 0.6 }, (s) => {
    s.add(new TorusGeometry(0.24, 0.015, 4, 18), BRASS, [0, 0, 0]);
    s.add(new TorusGeometry(0.24, 0.015, 4, 18), BRASS, [0, 0, 0], [Math.PI / 2, 0, 0]);
    s.add(new TorusGeometry(0.2, 0.012, 4, 16), GOLD, [0, 0, 0], [0.4, Math.PI / 2, 0]);
    s.add(new SphereGeometry(0.05, 6, 5), GOLD, [0, 0, 0]);
  });
}

/** A herb bed: soil with tufts in two greens. */
function herbBed(k: Kit, x: number, z: number, w: number, d: number): void {
  k.box(w, 0.08, d, SOIL_DARK, x, 0.04, z);
  for (let i = 0; i < 6; i++)
    k.add(new SphereGeometry(0.07, 5, 4), i % 2 ? LEAF : 0x7a9a4a, [
      x - w / 2 + 0.1 + ((i * 0.37) % (w - 0.15)),
      0.1,
      z - d / 2 + 0.08 + ((i * 0.23) % (d - 0.12)),
    ]);
}

/** A lectern with an open book; a scholar writing at it. */
function lectern(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.box(0.08, 0.75, 0.08, TIMBER_DARK, 0, 0.38, 0);
    g.box(0.34, 0.04, 0.26, TIMBER, 0, 0.78, 0.02, [0.35, 0, 0]);
    g.box(0.3, 0.02, 0.2, 0xf0e6cc, 0, 0.81, 0.03, [0.35, 0, 0]);
  });
}

export function cloisterGarden(team: number): ScriptoriumModel & Leveled {
  const d = new Dressing();
  const yard = inset(2.0, 1.7);
  fences(d, yard, [-0.4, 0.4]);
  // The hall at the back: a cottage (I), the chapel house (II–III), with a study tower (IV), slate (V).
  d.only(1, body(HOME_A, team, -0.8, -0.95, 1.4, 1.3));
  d.when((l) => l >= 2 && l <= 4, body(CHURCH, team, -0.75, -0.85, 2.2, 1.6));
  d.from(5, body(CHURCH, team, -0.75, -0.85, 2.3, 1.65, true));
  d.from(4, body(TOWER_B, team, 1.35, -1.05, 1.0, 1.0, false));
  d.from(4, footing(-0.75, -0.85, 2.4, 1.7));
  // A scholar at the lectern from the first day; herb beds (II on); the well (III).
  const study = new Kit();
  lectern(study, 0.95, 0.75, -0.3);
  worker(study, 0.8, 1.15, Math.PI - 0.3, 'write', 2, team);
  d.from(1, study);
  for (let lv = 2; lv <= 5; lv++) {
    const k = new Kit();
    herbBed(k, -1.3, 0.55, 0.7, 0.5);
    if (lv >= 3) herbBed(k, -1.3, 1.2, 0.7, 0.45);
    if (lv >= 5) herbBed(k, -0.55, 1.2, 0.55, 0.45);
    d.only(lv, k);
  }
  const gardener = new Kit();
  worker(gardener, -0.75, 0.6, -Math.PI / 2, 'water', 1, team);
  d.from(2, gardener);
  d.from(3, readyProp(WELL, team, 0.15, 0.3, 0.3, 0.85));
  d.from(3, prop('Table_Large', 1.4, 0.0, Math.PI / 2, 0.42));
  // IV: the armillary sphere turning; V: the banner and a bench under the tower.
  const sphere = new Kit();
  armillary(sphere, 0.25, 1.15);
  d.from(4, sphere);
  d.from(5, prop('Bench', 1.5, -0.35, -Math.PI / 2, 0.45));
  d.from(4, banner(new Kit(), team, -1.92, 1.45, -0.2, 0.22, 0.55, Math.PI / 2));
  return finish(d, [-1.95, 0.45, -1.65, 0.0, 2.6]);
}

// ---------------------------------------------------------------- Workers' Guild: the guild courtyard

/** A notice board on two posts with pinned papers. */
function noticeBoard(k: Kit, team: number, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.cyl(0.04, 1.3, TIMBER_DARK, s * 0.32, 0.65, 0, undefined, 5);
    g.box(0.72, 0.5, 0.05, TIMBER, 0, 0.95, 0);
    g.box(0.8, 0.08, 0.14, team, 0, 1.24, 0);
    for (const [px, py] of [
      [-0.2, 1.0],
      [0.05, 0.88],
      [0.22, 1.05],
    ] as const)
      g.box(0.16, 0.2, 0.01, 0xf0e6cc, px, py, 0.03);
  });
}

export function guildCourtyard(team: number): GuildHallModel {
  const d = new Dressing();
  const yard = inset(1.9, 1.6);
  fences(d, yard, [-0.2, 0.6]);
  // The guild house: a cottage (I), the bigger house (II), the tavern-hall (III–IV), slate (V).
  d.only(1, body(HOME_A, team, -0.85, -0.85, 1.4, 1.3));
  d.only(2, body(HOME_B, team, -0.8, -0.8, 1.65, 1.5));
  // The bigger house, not the ready-made tavern (a barrel house the user didn't want).
  d.when((l) => l === 3 || l === 4, body(HOME_B, team, -0.7, -0.75, 2.2, 1.8));
  d.from(5, body(HOME_B, team, -0.7, -0.75, 2.3, 1.85, true));
  // The board where work is posted, a master and an apprentice (I on).
  const board = new Kit();
  noticeBoard(board, team, 1.2, 0.95, -0.4);
  worker(board, 0.8, 0.4, 2.4, 'sweep', 1, team);
  d.from(1, board);
  // II: a table and benches where the gangs are made up; III: a cart of tools, barrels.
  d.from(2, prop('Table_Large', -0.85, 0.85, 0, 0.42));
  d.from(2, prop('Bench', -0.85, 1.25, 0, 0.42));
  d.from(3, prop('Stall_Cart_Empty', 1.35, -0.85, 0.1, 0.3));
  d.from(3, readyProp(BARREL, team, 1.55, -0.15, 0, 1.0));
  const porter = new Kit();
  worker(porter, 0.65, -0.5, -0.6, 'lift', 2, team);
  d.from(3, porter);
  // IV: the well and the banner; V: crates of tools, a second hand hammering a bench.
  d.from(4, readyProp(WELL, team, 0.25, 0.55, 0.2, 0.8));
  d.from(4, banner(new Kit(), team, -1.82, 1.45, -0.1, 0.22, 0.55, Math.PI / 2));
  d.from(5, readyProp(CRATE_SMALL, team, 1.55, 0.3, 0.3, 1.0));
  const joiner = new Kit();
  worker(joiner, -1.4, 0.4, Math.PI / 2, 'hammer', 3, team);
  d.from(5, joiner);
  return finish(d, [-1.85, 0.45, -1.55, 0.2, 2.4]);
}

// ---------------------------------------------------------------- General Store: the market yard

/** Piles in the market yard, dealt among the goods it keeps. */
export const MARKET_SLOTS: readonly PileSlot[] = [
  [-1.6, 0.55, 0.1],
  [-0.75, 1.25, 0],
  [0.95, 1.25, 0],
  [1.7, 0.55, -0.1],
  [-1.6, 1.25, 0],
  [1.7, 1.25, 0],
];

/** The market yard's look; warehouses.ts adds the piles (MARKET_SLOTS). */
export function marketYard(team: number): Leveled {
  const d = new Dressing();
  const yard = inset(2.2, 1.7);
  fences(d, yard, [-0.25, 0.65]);
  // The store: a stall tent (I), the house (II), the market hall (III–IV), slate (V).
  d.only(1, readyProp(TENT, team, -0.9, -1.0, 0.1, 1.8));
  d.only(2, body(HOME_B, team, -0.9, -0.95, 1.7, 1.5));
  d.when((l) => l === 3 || l === 4, body(MARKET, team, -0.6, -0.85, 2.6, 1.6));
  d.from(5, body(MARKET, team, -0.6, -0.85, 2.7, 1.65, true));
  // A trader weighing and stacking from day one; carts and crates come and go.
  const trader = new Kit();
  worker(trader, 0.2, 0.25, Math.PI, 'lift', 1, team);
  d.from(1, trader);
  d.from(2, prop('Stall_Cart_Empty', 1.45, -0.75, 0.1, 0.32));
  d.from(2, readyProp(SACK, team, 1.45, -0.7, 0, 1.0));
  d.from(3, readyProp(CRATE, team, 1.95, -1.3, 0.3, 0.9));
  // IV: a hoist swinging a sack up to the loft; V: barrels, a second porter, the banner.
  const lift = new Kit();
  hoist(lift, 0.9, -0.05, 1.8, (g, y) => g.add(new SphereGeometry(0.15, 7, 5), 0xc8b48a, [0, y - 0.15, 0]));
  d.from(4, lift);
  d.from(4, banner(new Kit(), team, -2.12, 1.45, -0.1, 0.22, 0.55, Math.PI / 2));
  d.from(5, readyProp(BARREL, team, -1.95, -0.2, 0, 1.0));
  const porter = new Kit();
  worker(porter, -0.4, 0.55, -2.2, 'lift', 4, team);
  d.from(5, porter);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 0.75, -1.6, -0.1, 2.3));
  const fin = d.done();
  return { root: fin.root as Group, setLevel: fin.setLevel };
}

// ---------------------------------------------------------------- Training Yard and Throwing Range

/** A practice dummy (ready-made) at (x, z) facing +z. */
const dummy = (x: number, z: number, yaw = 0): Object3D => prop('Dummy', x, z, yaw, 0.55);

export function drillYard(team: number): HallModel & Leveled {
  const d = new Dressing();
  const yard = inset(2.1, 1.8);
  fences(d, yard, [-0.4, 0.4]);
  // The barracks: tents (I), the house (II), the barracks (III–IV), slate (V).
  d.only(1, readyProp(TENT, team, -1.2, -1.15, 0.2, 1.8));
  d.only(1, readyProp(TENT, team, 0.1, -1.2, -0.1, 1.6));
  d.only(2, body(HOME_B, team, -0.95, -1.0, 1.8, 1.4));
  d.when((l) => l === 3 || l === 4, body(BARRACKS, team, -0.6, -1.0, 2.8, 1.5));
  d.from(5, body(BARRACKS, team, -0.6, -1.0, 2.9, 1.55, true));
  // Dummies to strike from the first day, more with the levels; weapon racks; the sergeant's post.
  d.from(1, dummy(1.3, -0.05, Math.PI));
  d.from(2, dummy(-1.4, 0.4, Math.PI));
  d.from(3, dummy(1.55, 1.05, Math.PI));
  d.from(2, readyProp(WEAPON_RACK, team, 1.6, -1.2, -0.3, 1.2));
  d.from(3, prop('WeaponStand', -1.75, -0.2, Math.PI / 2, 0.5));
  d.from(4, prop('Shield_Wooden', -1.75, 1.1, 0.4, 0.5, 0.3));
  d.from(4, readyProp(BARREL, team, 1.75, -0.55, 0, 1.0));
  d.from(4, banner(new Kit(), team, 1.95, 1.5, 0.3, 0.24, 0.6, -Math.PI / 2));
  const sweep = new Kit();
  litter(sweep, 0, 0.6, 0.9, STRAW, 8, 2);
  d.from(1, sweep);
  const done = finish(d, [-2.0, 0.8, -1.75, -0.25, 2.3]);
  return {
    ...done,
    // Facing the dummies, a step in front of each.
    drill: [
      { x: 1.3, z: 0.55, yaw: Math.PI, kind: 'clubman' },
      { x: -1.4, z: 1.0, yaw: Math.PI, kind: 'spearman' },
      { x: 0.9, z: 1.35, yaw: Math.PI / 2, kind: 'clubman' },
    ],
  };
}

export function javelinField(team: number): HallModel & Leveled {
  const d = new Dressing();
  const yard = inset(2.1, 1.8);
  fences(d, yard, [-1.6, -0.8]);
  // The range house at the back: a shelter (I), the archery house (II–IV), slate (V).
  d.only(1, readyProp(TENT, team, -1.3, -1.15, 0.2, 1.7));
  d.when((l) => l >= 2 && l <= 4, body(ARCHERY, team, -1.0, -1.05, 2.0, 1.4));
  d.from(5, body(ARCHERY, team, -1.0, -1.05, 2.1, 1.45, true));
  // Targets down the right, more each level; javelins in buckets; the throwing line chalked.
  const line = new Kit();
  line.box(0.05, 0.012, 2.6, 0xf0eee0, -0.55, 0.008, 0.25);
  d.from(1, line);
  d.from(1, readyProp(TARGET, team, 1.55, -1.1, -Math.PI / 2, 1.2));
  d.from(2, readyProp(TARGET, team, 1.55, -0.1, -Math.PI / 2, 1.2));
  d.from(3, readyProp(TARGET, team, 1.55, 0.9, -Math.PI / 2, 1.2));
  d.from(2, readyProp(BUCKET_ARROWS, team, -0.85, 0.6, 0.3, 1.2));
  d.from(4, readyProp(BUCKET_ARROWS, team, -0.85, -0.3, 0.1, 1.2));
  // A lad fetching javelins back from the targets (III on), a straw bale backstop (IV), the banner.
  const fetch = new Kit();
  worker(fetch, 1.05, 0.4, Math.PI / 2, 'lift', 2, team);
  d.from(3, fetch);
  const bales = new Kit();
  for (const z of [-0.7, 0.4]) bales.box(0.3, 0.3, 0.6, STRAW, 1.85, 0.15, z);
  d.from(4, bales);
  d.from(4, banner(new Kit(), team, -1.98, 1.45, 0.6, 0.24, 0.6, Math.PI / 2));
  d.from(5, readyProp(CRATE_SMALL, team, 0.05, -1.3, 0.2, 1.0));
  const done = finish(d, [-2.0, 0.0, -1.75, -0.35, 2.2]);
  return {
    ...done,
    drill: [
      { x: -0.75, z: 1.15, yaw: Math.PI / 2, kind: 'javelineer' },
      { x: -0.75, z: 0.15, yaw: Math.PI / 2, kind: 'slinger' },
      { x: -1.45, z: 0.65, yaw: Math.PI / 2, kind: 'javelineer' },
    ],
  };
}

// ---------------------------------------------------------------- Storehouse: the store yard

/** Piles in the store yard, dealt among the goods it keeps (storehouses.ts adds them). */
export const STORE_SLOTS: readonly PileSlot[] = [
  [-1.3, 0.75, 0.1],
  [-0.45, 1.05, 0],
  [0.45, 1.05, 0],
  [1.3, 0.75, -0.1],
  [1.3, -0.05, 0],
];

/** The store yard's look: the store a new building each level, porters, a hoist (IV on). */
export function storeYard(team: number): Leveled {
  const d = new Dressing();
  const yard = inset(1.8, 1.5);
  fences(d, yard, [-0.2, 0.4]);
  d.only(1, readyProp(TENT, team, -0.75, -0.85, 0.1, 1.8));
  d.only(2, body(HOME_A, team, -0.75, -0.8, 1.5, 1.3));
  d.only(3, body(HOME_B, team, -0.7, -0.75, 1.75, 1.45));
  d.only(4, body(HOME_B, team, -0.7, -0.75, 1.8, 1.5));
  d.from(5, body(HOME_B, team, -0.7, -0.75, 1.85, 1.5, true));
  d.from(4, footing(-0.7, -0.75, 1.95, 1.4));
  const porter = new Kit();
  worker(porter, 0.35, 0.2, Math.PI * 0.8, 'lift', 1, team);
  d.from(1, porter);
  d.from(2, readyProp(WHEELBARROW, team, 1.25, -1.0, 0.4, 1.1));
  d.from(3, readyProp(BARREL, team, 0.55, -1.2, 0, 0.9));
  d.from(3, readyProp(CRATE_SMALL, team, 0.85, -1.25, 0.4, 0.9));
  const lift = new Kit();
  hoist(lift, 0.55, -0.45, 1.75, (g, y) => g.add(new SphereGeometry(0.14, 7, 5), 0xc8b48a, [0, y - 0.14, 0]));
  d.from(4, lift);
  d.from(4, banner(new Kit(), team, -1.72, 1.4, 0.3, 0.2, 0.5, Math.PI / 2));
  const sweeper = new Kit();
  worker(sweeper, -0.9, 0.35, 0.8, 'sweep', 3, team);
  d.from(5, sweeper);
  return finish(d, [-1.75, 0.35, -1.45, 0.05, 2.2]);
}

// ---------------------------------------------------------------- Horse Ranch: the stable yard

/** An open row of stalls (a lean-to on posts, partitions, a manger), facing +z. */
function stalls(k: Kit, w: number, level: number): void {
  const n = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    k.box(0.07, 1.3, 0.07, level >= 4 ? STONE_DARK : TIMBER_DARK, x, 0.65, 0.4);
    k.box(0.05, 0.75, 0.75, TIMBER, x, 0.38, 0);
  }
  k.box(w + 0.1, 1.45, 0.08, TIMBER, 0, 0.72, -0.4);
  k.box(w + 0.4, 0.07, 1.15, level >= 5 ? 0x56606a : 0x4a3a2c, 0, 1.42, 0, [0.22, 0, 0]);
  k.box(w, 0.18, 0.16, TIMBER_FRESH, 0, 0.5, -0.28);
}

/** A water trough (log or stone). */
function trough(k: Kit, x: number, z: number, stone: boolean): void {
  k.box(0.75, 0.25, 0.3, stone ? STONE : TIMBER, x, 0.13, z);
  k.box(0.68, 0.02, 0.22, 0x4a7a9a, x, 0.25, z);
}

/** The stable yard's look; horses.ts adds the herd in the paddock (RANCH_YARD_SPOTS). */
export function stableYard(team: number): Leveled {
  const d = new Dressing();
  const yard = inset(2.6, 2.2);
  fences(d, yard, [-1.5, -0.7]);
  // The stable at the back left: tents and a tether line (I), open stalls (II), the house and
  // stalls (III), a stone-footed house (IV), slate (V).
  d.only(1, readyProp(TENT, team, -1.6, -1.45, 0.2, 1.8));
  for (let lv = 2; lv <= 5; lv++) {
    const k = new Kit();
    k.group(-0.75, -1.6, 0, (g) => stalls(g, lv >= 3 ? 1.6 : 1.3, lv));
    d.only(lv, k);
  }
  d.when((l) => l >= 3 && l <= 4, body(HOME_B, team, -1.85, -1.1, 1.2, 1.4, false, Math.PI / 2));
  d.from(5, body(HOME_B, team, -1.85, -1.1, 1.25, 1.45, true, Math.PI / 2));
  // The paddock on the right, its own rails (stone posts at V).
  const pad = { minX: -0.1, maxX: 2.4, minZ: -0.75, maxZ: 2.0 };
  for (let lv = 1; lv <= 5; lv++)
    d.only(
      lv,
      enclosure(
        new Kit(),
        lv >= 5 ? 'stoneFoot' : lv >= 2 ? 'rail' : 'rope',
        pad,
        [0.2, 0.9],
        lv >= 4 ? ['front'] : [],
      ),
    );
  // A groom brushing (I on), hay stacked, a trough; a stable hand with hay (III); a farrier (IV).
  const groom = new Kit();
  worker(groom, 0.55, 0.0, -Math.PI / 2, 'sweep', 2, team);
  d.from(1, groom);
  const hay = new Kit();
  hay.box(0.5, 0.35, 0.4, STRAW, -1.9, 0.18, 0.6);
  hay.box(0.5, 0.35, 0.4, STRAW, -1.9, 0.52, 0.6);
  d.from(1, hay);
  for (const stone of [false, true]) {
    const k = new Kit();
    trough(k, 1.6, -0.45, stone);
    d.when((l) => l >= 4 === stone, k);
  }
  const hand = new Kit();
  worker(hand, -1.4, 1.0, 0.5, 'lift', 3, team);
  d.from(3, hand);
  d.from(4, prop('Anvil', -0.6, 0.9, 0.3, 0.42));
  const farrier = new Kit();
  worker(farrier, -0.6, 1.3, Math.PI, 'hammer', 4, team);
  d.from(4, farrier);
  d.from(2, prop('Bucket_Wooden_1', -0.25, -0.65, 0, 0.55));
  d.from(4, banner(new Kit(), team, -2.52, 1.45, 0.0, 0.24, 0.6, Math.PI / 2));
  d.from(5, prop('Peg_Rack', -0.75, -1.15, 0, 0.6, 0.85));
  return finish(d, [-2.5, 0.2, -2.1, -1.0, 2.2]);
}

/** Where the herd stands in the stable yard's paddock. */
export const RANCH_YARD_SPOTS: readonly [number, number, number][] = [
  [0.9, 0.5, 0.6],
  [1.7, 1.3, -2.2],
  [0.6, 1.5, 2.6],
  [1.8, 0.3, 1.4],
  [1.2, 1.0, -0.8],
  [0.4, 0.9, 1.9],
];

// ---------------------------------------------------------------- Watchtower: the lookout

/** A pennant on a pole whose cloth swings in the wind, standing at (x, y, z). */
function pennant(k: Kit, team: number, x: number, y: number, z: number): void {
  k.cyl(0.02, 0.8, TIMBER_DARK, x, y + 0.4, z, undefined, 5);
  k.moving(x, y + 0.72, z, { kind: 'swing', axis: 'y', amp: 0.5, period: 2.6 }, (f) => {
    f.box(0.38, 0.18, 0.02, team, 0.2, 0, 0);
  });
}

/** A watchman on a deck at height `y`, slowly turning to look all round. */
function watchman(k: Kit, y: number): void {
  k.moving(0, y, 0, { kind: 'swing', axis: 'y', amp: 1.4, period: 9 }, (g) => {
    for (const s of [-1, 1]) g.box(0.09, 0.45, 0.1, 0x3b3029, s * 0.06, 0.23, 0);
    g.box(0.28, 0.42, 0.18, 0x6f7a4a, 0, 0.66, 0);
    g.box(0.18, 0.2, 0.18, 0xd9a87e, 0, 0.98, 0);
    g.box(0.2, 0.07, 0.2, IRON, 0, 1.1, 0);
    g.box(0.03, 1.3, 0.03, TIMBER, 0.2, 0.65, 0.05);
    g.box(0.04, 0.15, 0.04, IRON, 0.2, 1.35, 0.05);
  });
}

/**
 * Lookout Tower: the Timber Yard recipe for the watchtower (it has no room for a yard, so the
 * life is on top): a pole lookout with a ladder and a watchman turning to scan (I), boarded with a
 * roof (II), the ready-made tower (III), taller on stone (IV), slate (V); a pennant swinging up top.
 */
export function lookoutTower(team: number): Leveled {
  const d = new Dressing();
  for (const lv of [1, 2]) {
    const k = new Kit();
    const h = lv === 1 ? 2.2 : 2.5;
    for (const [x, z] of [
      [-0.6, -0.6],
      [0.6, -0.6],
      [-0.6, 0.6],
      [0.6, 0.6],
    ] as const)
      k.cyl(0.07, h, LOGS_TOWER, x, h / 2, z, undefined, 6);
    for (const y of [0.8, 1.6])
      for (const s of [-1, 1]) k.box(1.25, 0.05, 0.05, TIMBER, 0, y, s * 0.6, [0, 0, s * 0.5]);
    k.box(1.5, 0.1, 1.5, TIMBER_FRESH, 0, h, 0);
    for (const s of [-1, 1]) {
      k.box(1.5, lv === 1 ? 0.08 : 0.55, 0.06, TIMBER, 0, h + (lv === 1 ? 0.5 : 0.3), s * 0.72);
      k.box(0.06, lv === 1 ? 0.08 : 0.55, 1.5, TIMBER, s * 0.72, h + (lv === 1 ? 0.5 : 0.3), 0);
    }
    if (lv === 2) k.cone(1.15, 0.8, 0x4a3a2c, 0, h + 1.55, 0, 4, [0, Math.PI / 4, 0]);
    if (lv === 2)
      for (const [x, z] of [
        [-0.68, -0.68],
        [0.68, -0.68],
        [-0.68, 0.68],
        [0.68, 0.68],
      ] as const)
        k.cyl(0.035, 1.15, TIMBER_DARK, x, h + 0.6, z, undefined, 5);
    for (const dx of [-0.15, 0.15]) k.box(0.04, h, 0.04, TIMBER, 0.35 + dx, h / 2, 0.82);
    for (let y = 0.3; y < h; y += 0.3) k.box(0.3, 0.03, 0.03, TIMBER, 0.35, y, 0.82);
    watchman(k, h + 0.05);
    pennant(k, team, -0.68, h + (lv === 2 ? 1.4 : 0.55), -0.68);
    d.only(lv, k);
  }
  const tower = (data: PrebuiltData, w: number, slate: boolean): Object3D =>
    body(data, team, 0, 0, w, w, slate);
  const three = tower(TOWER_A, 1.6, false);
  d.only(3, three);
  const fourBody = tower(TOWER_B, 1.7, false);
  d.only(4, fourBody);
  const fiveBody = tower(TOWER_B, 1.75, true);
  d.from(5, fiveBody);
  d.from(4, footing(0, 0, 1.75, 1.75));
  for (const [lv, o] of [
    [3, three],
    [4, fourBody],
    [5, fiveBody],
  ] as const) {
    const top = new Box3().setFromObject(o).max.y;
    const k = new Kit();
    pennant(k, team, 0, top - 0.05, 0);
    if (lv === 5) d.from(lv, k);
    else d.only(lv, k);
  }
  return finish(d, [-0.85, 0.85, -0.85, 0.85, 3.0]);
}

// ---------------------------------------------------------------- round 8: more ideas for the small plots
// (user: "think more options" on the Mining Workshop — "later there will be mining and smithing,
// so don't waste stuff here that is like that" —, the Storehouse and the Forester's Lodge).

const STAFF = (
  k: Kit,
  team: number,
  job: YardJob,
  look: YardLook,
  x: number,
  z: number,
  yaw: number,
  seed: number,
): void => {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
};

/** A survey table: maps weighted with stones, a compass, rolled charts. */
export function surveyTable(k: Kit, x: number, z: number): void {
  k.box(1.0, 0.06, 0.6, TIMBER, x, 0.72, z);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.06, 0.7, 0.06, TIMBER_DARK, x + sx * 0.42, 0.35, z + sz * 0.24);
  k.box(0.7, 0.01, 0.45, 0xe8dcc0, x, 0.76, z);
  k.box(0.3, 0.012, 0.2, 0x8a6a3a, x - 0.1, 0.77, z);
  for (const [dx, dz] of [
    [-0.3, -0.18],
    [0.3, 0.18],
  ] as const)
    k.stone(0.04, x + dx, 0.8, z + dz, STONE_DARK);
  for (let i = 0; i < 3; i++)
    k.cyl(0.03, 0.4, 0xe8dcc0, x + 0.42, 0.8, z - 0.15 + i * 0.08, [0, 0, Math.PI / 2], 6);
}

/** A rack of ore samples on shelves, labelled with team tags. */
export function sampleShelves(k: Kit, team: number, x: number, z: number): void {
  for (const sx of [-1, 1]) k.box(0.05, 1.1, 0.3, TIMBER_DARK, x + sx * 0.45, 0.55, z);
  for (const y of [0.3, 0.65, 1.0]) {
    k.box(0.9, 0.04, 0.3, TIMBER, x, y, z);
    for (let i = 0; i < 4; i++)
      k.stone(0.06, x - 0.3 + i * 0.2, y + 0.07, z, i % 2 ? ORE : i === 2 ? GOLD : STONE);
  }
  k.box(0.9, 0.06, 0.02, team, x, 1.12, z + 0.15);
}

/** Survey poles stuck in the ground with team flags. */
export function surveyPoles(k: Kit, team: number, pts: readonly [number, number][]): void {
  for (const [x, z] of pts) {
    k.cyl(0.02, 1.3, 0xf0eee0, x, 0.65, z, undefined, 5);
    k.box(0.18, 0.12, 0.01, team, x + 0.09, 1.2, z);
  }
}

export function prospectorsLodge(team: number): Leveled {
  const d = new Dressing();
  d.only(1, readyProp(TENT, team, -0.95, -0.85, 0.2, 1.8));
  d.when((l) => l === 2 || l === 3, body(HOME_A, team, -0.95, -0.85, 1.6, 1.4));
  d.only(4, body(HOME_B, team, -0.9, -0.8, 1.8, 1.5));
  d.from(5, body(HOME_B, team, -0.9, -0.8, 1.85, 1.55, true));
  // Maps on a table under the sky (I), a prospector at it; a test pit with its windlass (II);
  // sample shelves (III); survey poles marking a vein (IV); an assayer with scales (V).
  const one = new Kit();
  surveyTable(one, 0.9, 0.3);
  STAFF(one, team, 'idle', 'carter', 0.9, 0.8, Math.PI, 1);
  d.from(1, one);
  const two = new Kit();
  oreHeap(two, 0.5, -1.2, 0.2);
  pickRack(two, -1.45, 1.3);
  d.from(2, two);
  // Its landmark, the mine's elements without the mine (user: "I don't want it to be a mine but
  // have its elements… find the element"): over the test shaft a sheerlegs pulley (I), a headframe
  // with its wheel turning (II–III), a taller roofed headframe, its bucket going up and down (IV–V).
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    headframe(k, team, 1.2, -1.0, lv);
    d.only(lv, k);
  }
  const boulders = new Kit();
  boulders.stone(0.32, 1.55, 0.25, 0.95, STONE);
  boulders.stone(0.22, 1.25, 0.18, 1.25, STONE_LIGHT);
  d.from(1, boulders);
  const props = new Kit();
  // Pit props stacked by the shaft, a cart of ore on its rails, a split boulder with wedges.
  for (let i = 0; i < 6; i++)
    props.log(
      'x',
      -0.35,
      0.35,
      0.07 + Math.floor(i / 3) * 0.13,
      -1.35 + (i % 3) * 0.13,
      0.065,
      LOGS[i % 3] ?? TIMBER,
    );
  for (const s2 of [-1, 1]) props.box(0.04, 0.04, 1.3, IRON, 1.55 + s2 * 0.16, 0.03, -0.25);
  for (let i = 0; i < 6; i++) props.box(0.45, 0.04, 0.08, TIMBER_DARK, 1.55, 0.01, -0.85 + i * 0.24);
  props.moving(1.55, 0, -0.25, { kind: 'slide', axis: 'z', amp: 0.45, period: 6 }, (g) => {
    g.box(0.42, 0.28, 0.5, TIMBER, 0, 0.3, 0);
    for (const s2 of [-1, 1])
      for (const t of [-1, 1]) g.cyl(0.07, 0.04, IRON, s2 * 0.18, 0.1, t * 0.17, [0, 0, Math.PI / 2], 8);
    g.stone(0.13, -0.08, 0.48, 0, 0x8a7a6a);
    g.stone(0.11, 0.1, 0.47, 0.1, 0x6a6a6a);
  });
  props.box(0.05, 0.16, 0.08, IRON, 1.45, 0.52, 0.95);
  props.box(0.05, 0.16, 0.08, IRON, 1.62, 0.5, 0.9);
  d.from(3, props);
  const three = new Kit();
  sampleShelves(three, team, -1.35, 0.6);
  d.from(3, three);
  const four = new Kit();
  surveyPoles(four, team, [
    [-0.4, 1.2],
    [0.4, 1.1],
    [1.3, 1.2],
  ]);
  d.from(4, four);
  const walker4 = new Kit();
  walker4.attach(
    yardPerson({
      job: 'walk',
      look: 'labourer',
      path: [
        [-0.6, 1.1],
        [1.5, 1.1],
        [1.5, 0.6],
        [-0.6, 0.6],
      ],
      seed: 3,
      team,
    }),
  );
  d.from(4, walker4);
  const five = new Kit();
  five.box(0.5, 0.06, 0.35, TIMBER, -0.1, 0.7, -0.2);
  for (const s of [-1, 1]) five.box(0.12, 0.02, 0.12, BRASS, -0.1 + s * 0.15, 0.85, -0.2);
  five.box(0.02, 0.15, 0.02, BRASS, -0.1, 0.8, -0.2);
  STAFF(five, team, 'idle', 'scholar', -0.1, 0.25, Math.PI, 4);
  d.from(5, five);
  // Everything drawn for the old 3.8 × 3.2 m plot, made bigger for the new 4.8 × 4 m one (people
  // keep their size); then the fence at the new size and the pick sign over the corner.
  for (const piece of [...d.root.children]) enlargeObject(piece, 1.26);
  fences(d, inset(2.4, 2.0), [-0.25, 0.75]);
  const sign = new Kit();
  tradeSign(sign, 'pick', { x: 2.35, z: 1.95, height: 3.4, team });
  d.from(1, sign);
  return finish(d, [-1.85 * 1.26, 0.0, -1.55 * 1.26, -0.1, 2.2]);
}

/** A rack of picks and shovels against a board, heads up. */
export function pickRack(k: Kit, x: number, z: number): void {
  k.box(0.9, 0.7, 0.05, TIMBER, x, 0.55, z);
  for (const s2 of [-1, 1]) k.box(0.06, 1.0, 0.06, TIMBER_DARK, x + s2 * 0.45, 0.5, z);
  for (let i = 0; i < 4; i++) {
    const tx = x - 0.3 + i * 0.2;
    k.box(0.03, 0.75, 0.03, TIMBER, tx, 0.5, z + 0.05);
    if (i % 2) k.box(0.12, 0.16, 0.02, IRON, tx, 0.1, z + 0.06);
    else k.box(0.3, 0.04, 0.03, IRON, tx, 0.86, z + 0.06, [0, 0, 0.15]);
  }
}

/** The headframe over the test shaft, growing with the lodge (see prospectorsLodge). */
export function headframe(k: Kit, team: number, x: number, z: number, level: number): void {
  k.box(0.7, 0.04, 0.7, 0x3a2c1e, x, 0.02, z);
  for (const s2 of [-1, 1]) k.box(0.8, 0.12, 0.1, TIMBER_DARK, x, 0.06, z + s2 * 0.38);
  if (level === 1) {
    for (const a of [0, 2.1, 4.2])
      k.cyl(
        0.04,
        2.3,
        TIMBER,
        x + Math.cos(a) * 0.35,
        1.1,
        z + Math.sin(a) * 0.35,
        [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16],
        5,
      );
    k.cyl(0.07, 0.06, IRON, x, 2.2, z, [Math.PI / 2, 0, 0], 8);
    k.cyl(0.008, 1.6, 0xc9b48a, x, 1.4, z, undefined, 3);
    return;
  }
  const h = level >= 4 ? 3.2 : 2.7;
  // Two raking legs and an upright pair, braced, with the wheel at the top.
  for (const s2 of [-1, 1]) {
    k.box(0.12, h, 0.12, TIMBER_DARK, x + s2 * 0.32, h / 2, z - 0.1);
    k.box(0.1, h * 1.08, 0.1, TIMBER, x + s2 * 0.32, h / 2 - 0.05, z + 0.45, [-0.33, 0, 0]);
  }
  for (const y of [h * 0.35, h * 0.7]) k.box(0.76, 0.07, 0.07, TIMBER, x, y, z - 0.1);
  k.box(0.8, 0.1, 0.24, TIMBER_DARK, x, h, z - 0.05);
  k.moving(x, h + 0.25, z - 0.05, { kind: 'spin', axis: 'x', speed: 1.2 }, (w) => {
    w.add(new TorusGeometry(0.32, 0.04, 5, 14), IRON, [0, 0, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 4; i++) w.box(0.03, 0.62, 0.03, IRON, 0, 0, 0, [i * 0.785, 0, 0]);
  });
  if (level >= 4) {
    k.box(0.4, 0.25, 0.04, team, x, h - 0.3, z + 0.08);
    k.moving(x, h - 1.1, z - 0.05, { kind: 'slide', axis: 'y', amp: 0.55, period: 5 }, (g) => {
      g.cyl(0.01, 1.2, 0xc9b48a, 0, 0.6, 0, undefined, 3);
      g.add(new CylinderGeometry(0.14, 0.11, 0.24, 8), TIMBER, [0, -0.1, 0]);
    });
  } else k.cyl(0.008, 1.8, 0xc9b48a, x, h - 0.65, z - 0.05, undefined, 3);
}

/** A practice quarry face: stepped stone with wedges and a crane (no smithing here). */
export function quarryOffice(team: number): Leveled {
  const d = new Dressing();
  fences(d, inset(1.9, 1.6), [-0.6, 0.2]);
  // The quarry face across the back, cut deeper each level.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const steps = Math.min(4, lv);
    for (let i = 0; i < steps; i++)
      k.box(3.6 - i * 0.4, 0.45, 0.6, i % 2 ? STONE : STONE_LIGHT, 0, 0.22 + i * 0.45, -1.25 + i * 0.05);
    for (let i = 0; i < lv; i++) k.box(0.05, 0.15, 0.1, IRON, -1.4 + i * 0.6, 0.47, -0.95);
    d.only(lv, k);
  }
  // The office: a shed on the right (I–II), a cottage (III–V).
  const shed = new Kit();
  shed.group(1.3, 0.2, -Math.PI / 2, (g) => {
    for (const [x, z] of [
      [-0.45, -0.4],
      [0.45, -0.4],
      [-0.45, 0.4],
      [0.45, 0.4],
    ] as const)
      g.box(0.07, 1.4, 0.07, TIMBER_DARK, x, 0.7, z);
    g.box(1.1, 0.06, 1.0, SHINGLE, 0, 1.42, 0, [0.15, 0, 0]);
    g.box(0.9, 0.06, 0.5, TIMBER, 0, 0.75, -0.1);
  });
  d.when((l) => l <= 2, shed);
  d.when((l) => l >= 3 && l <= 4, body(HOME_A, team, 1.3, 0.45, 1.1, 1.3, false, -Math.PI / 2));
  d.from(5, body(HOME_A, team, 1.3, 0.45, 1.15, 1.35, true, -Math.PI / 2));
  // A quarryman with a pick (I), blocks cut and a sledge (II), the crane (III), a carrier (IV).
  const one = new Kit();
  STAFF(one, team, 'mine', 'labourer', -0.6, -0.4, Math.PI, 1);
  d.from(1, one);
  const two = new Kit();
  for (let i = 0; i < 4; i++)
    two.box(0.3, 0.2, 0.22, STONE_LIGHT, -1.4 + (i % 2) * 0.34, 0.1 + Math.floor(i / 2) * 0.2, 0.9);
  d.from(2, two);
  const three = new Kit();
  hoist(three, 0.4, -0.3, 1.9, (g, y) => g.box(0.3, 0.22, 0.22, STONE_LIGHT, 0, y - 0.12, 0));
  d.from(3, three);
  const four = new Kit();
  four.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-1.3, 1.2],
        [0.3, 0.5],
        [0.3, 1.2],
      ],
      seed: 2,
      team,
    }),
  );
  d.from(4, four);
  d.from(4, banner(new Kit(), team, -1.82, 1.4, 0.4, 0.2, 0.5, Math.PI / 2));
  return finish(d, [-1.85, 1.85, -1.55, -0.6, 2.4]);
}

/** A forester's young tree that grows with the levels (a sapling at I, a tall tree at V). */
function growingTree(k: Kit, x: number, z: number, level: number): void {
  const h = 0.6 + level * 0.45;
  k.cyl(0.04 + level * 0.025, h * 0.5, 0x5a4030, x, h * 0.25, z, undefined, 6);
  k.cone(0.25 + level * 0.12, h * 0.6, LEAF_DARK, x, h * 0.55, z, 7);
  k.cone(0.2 + level * 0.09, h * 0.45, LEAF, x, h * 0.85, z, 7);
}

export function wardensNursery(team: number): Leveled {
  const d = new Dressing();
  fences(d, inset(1.8, 1.5), [-0.2, 0.5]);
  d.only(1, readyProp(TENT, team, -1.0, -0.8, 0.2, 1.7));
  d.when((l) => l >= 2 && l <= 4, body(HOME_A, team, -1.0, -0.8, 1.4, 1.3));
  d.from(5, body(HOME_A, team, -1.0, -0.8, 1.45, 1.35, true));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    seedbed(k, 0.9, 0.2, 1.3, 0.25 + lv * 0.08, 5);
    if (lv >= 3) seedbed(k, 0.9, -0.5, 1.3, 0.2 + lv * 0.07, 5);
    d.only(lv, k);
  }
  const one = new Kit();
  STAFF(one, team, 'tend', 'woman', 0.3, 0.8, Math.PI / 2, 1);
  d.from(1, one);
  d.from(2, prop('Stall_Cart_Empty', -1.3, 0.9, 0.3, 0.28));
  const saplings = new Kit();
  for (let i = 0; i < 4; i++)
    saplings.cone(0.08, 0.3, LEAF, -1.45 + (i % 2) * 0.2, 0.5, 0.85 + Math.floor(i / 2) * 0.12, 6);
  d.from(2, saplings);
  const four = new Kit();
  four.attach(
    yardPerson({
      job: 'carry',
      look: 'groom',
      path: [
        [-1.3, 1.2],
        [0.4, 1.2],
        [0.4, -1.1],
        [-0.2, -1.1],
      ],
      seed: 2,
      team,
    }),
  );
  d.from(4, four);
  d.from(3, readyProp(WELL, team, 1.45, -1.1, 0.3, 0.7));
  return finish(d, [-1.75, -0.2, -1.45, -0.05, 2.0]);
}

export function groveKeeper(team: number): Leveled {
  const d = new Dressing();
  fences(d, inset(1.8, 1.5), [-1.2, -0.5]);
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    growingTree(k, 0.5, -0.3, lv);
    // A ring of stones round it, then a low wattle (III), a bench (V).
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * Math.PI * 2;
      k.stone(0.07, 0.5 + Math.cos(t) * 0.55, 0.04, -0.3 + Math.sin(t) * 0.55, STONE);
    }
    d.only(lv, k);
  }
  // The keeper's lean-to (I–II), a small hut (III on); seedlings in pots, a watering keeper.
  const leanTo = new Kit();
  leanTo.group(-1.2, -0.9, 0, (g) => {
    for (const x of [-0.5, 0.5]) g.cyl(0.05, 1.2, TIMBER_DARK, x, 0.6, 0.3, undefined, 6);
    g.box(1.3, 0.07, 0.9, 0xc9a24e, 0, 1.15, 0, [0.35, 0, 0]);
  });
  d.when((l) => l <= 2, leanTo);
  d.when((l) => l >= 3 && l <= 4, body(HOME_A, team, -1.15, -0.9, 1.2, 1.1));
  d.from(5, body(HOME_A, team, -1.15, -0.9, 1.25, 1.15, true));
  const pots = new Kit();
  for (let i = 0; i < 5; i++) {
    pots.cyl(0.08, 0.14, 0xa0583a, 1.1 + (i % 3) * 0.22, 0.07, 0.7 + Math.floor(i / 3) * 0.25, undefined, 7);
    pots.cone(0.07, 0.2, LEAF, 1.1 + (i % 3) * 0.22, 0.25, 0.7 + Math.floor(i / 3) * 0.25, 6);
  }
  STAFF(pots, team, 'tend', 'groom', 0.5, 0.5, Math.PI, 1);
  d.from(1, pots);
  const four = new Kit();
  skep(four, -1.4, 0.7);
  skep(four, -1.05, 0.75);
  d.from(4, four);
  d.from(3, banner(new Kit(), team, 1.72, 1.35, -0.5, 0.2, 0.5, -Math.PI / 2));
  return finish(d, [-1.75, 1.75, -1.45, 0.5, 3.0]);
}

/** Staddle stones: stone mushrooms that keep a granary dry and the rats out. */
function staddles(k: Kit, x: number, z: number, w: number, dd: number): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      k.cyl(0.07, 0.45, STONE, x + sx * w, 0.22, z + sz * dd, undefined, 7);
      k.cyl(0.16, 0.08, STONE_LIGHT, x + sx * w, 0.47, z + sz * dd, undefined, 9);
    }
}

export function staddleGranary(team: number): Leveled {
  const d = new Dressing();
  fences(d, inset(1.8, 1.5), [0.3, 1.0]);
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const w = 0.55 + lv * 0.1;
    staddles(k, -0.7, -0.7, w, 0.5);
    k.box(w * 2 + 0.3, 0.1, 1.3, TIMBER_DARK, -0.7, 0.55, -0.7);
    const h = 1.0 + (lv >= 3 ? 0.2 : 0);
    if (lv === 1)
      for (let i = 0; i < 4; i++)
        k.log('x', -0.7 - w, -0.7 + w, 0.7 + i * 0.2, -0.7, 0.1, LOGS[i % 3] ?? TIMBER);
    else {
      k.box(w * 2 + 0.2, h, 1.2, lv >= 4 ? 0xc8b890 : TIMBER, -0.7, 0.6 + h / 2, -0.7);
      for (let x = -0.7 - w; x <= -0.7 + w + 0.01; x += 0.3)
        k.box(0.05, h, 1.22, TIMBER_DARK, x, 0.6 + h / 2, -0.7);
      k.box(0.5, 0.7, 0.05, 0x3a2616, -0.7, 0.95, -0.08);
    }
    k.gable(
      1.5,
      w * 2 + 0.5,
      0.6 + h,
      0.7,
      lv >= 5 ? SLATE_COLOR : lv >= 2 ? SHINGLE : THATCH_COLOR,
      -0.7,
      -0.7,
      'x',
    );
    for (let y = 0.15; y < 0.6; y += 0.15) k.box(0.3, 0.03, 0.03, TIMBER, -0.7, y, 0.0 + (0.6 - y) * 0.3);
    d.only(lv, k);
  }
  const people = new Kit();
  people.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-0.7, 0.2],
        [0.9, 0.5],
        [1.4, 1.1],
        [-0.2, 1.1],
      ],
      seed: 1,
      team,
    }),
  );
  d.from(1, people);
  d.from(2, readyProp(WHEELBARROW, team, 1.3, -0.9, 0.5, 1.0));
  d.from(3, banner(new Kit(), team, -1.72, 1.4, 0.4, 0.2, 0.5, Math.PI / 2));
  return finish(d, [-1.75, 0.35, -1.45, -0.05, 2.4]);
}

export function storeBays(team: number): Leveled {
  const d = new Dressing();
  fences(d, inset(1.8, 1.5), [-0.4, 0.4]);
  // A row of open bays across the back, one more each level (to five), stone posts at IV, slate at V.
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const n = Math.min(5, 1 + lv);
    const bw = 3.4 / 5;
    const x0 = -1.7;
    for (let i = 0; i <= n; i++) k.box(0.1, 1.4, 0.1, lv >= 4 ? STONE : TIMBER_DARK, x0 + i * bw, 0.7, -0.7);
    for (let i = 0; i <= n; i++)
      k.box(0.08, 1.6, 0.08, lv >= 4 ? STONE : TIMBER_DARK, x0 + i * bw, 0.8, -1.4);
    k.box(
      n * bw + 0.2,
      0.07,
      0.95,
      lv >= 5 ? SLATE_COLOR : SHINGLE,
      x0 + (n * bw) / 2,
      1.55,
      -1.05,
      [-0.2, 0, 0],
    );
    k.box(n * bw, 1.5, 0.06, TIMBER, x0 + (n * bw) / 2, 0.75, -1.42);
    d.only(lv, k);
  }
  const people = new Kit();
  people.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-1.4, 0.1],
        [1.4, 0.1],
        [1.4, 1.0],
        [-1.4, 1.0],
      ],
      seed: 1,
      team,
    }),
  );
  d.from(1, people);
  const two = new Kit();
  STAFF(two, team, 'pickup', 'labourer', 0.6, -0.2, Math.PI, 2);
  d.from(3, two);
  d.from(2, banner(new Kit(), team, 0, 1.45, -0.62, 0.3, 0.6));
  return finish(d, [-1.75, 1.75, -1.45, -0.6, 2.0]);
}

/** Pile spots in front of the granary and in the store bays. */
export const STADDLE_SLOTS: readonly PileSlot[] = [
  [0.8, -0.8, 0],
  [1.3, -0.2, 0.2],
  [-1.3, 0.6, 0],
  [0.6, 0.6, 0],
];
export const BAY_SLOTS: readonly PileSlot[] = [
  [-1.36, -1.0, 0],
  [-0.68, -1.0, 0],
  [0, -1.0, 0],
  [0.68, -1.0, 0],
  [1.36, -1.0, 0],
];
