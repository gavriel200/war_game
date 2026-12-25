/**
 * Workers' Guild options (user: research "for workers" at its own
 * building): where learners study the workers' crafts, so every look shows
 * the tools of the trade (sledges, carrying frames, a cart wheel, boots on
 * a bench). Five levels each, wood first (I–III timber, IV a stone footing,
 * V stone). Walls and props stay inside the sim footprint (3.8 x 3.2 m,
 * `BUILDING_DEFS.guildHall`); door on +z.
 */
import { CylinderGeometry, type Group, type Object3D, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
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
import type { VariantMeta } from './types';
import { guildCourtyard } from './workYards';
import { hiringHall } from './hiringHall';
import { enclosure, fenceFor, prop } from './yardKit';
import { yardPerson } from './yardPeople';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import type { PrebuiltData } from '../prebuilt/prebuilt';
import { DATA as HOME_A_DATA } from '../prebuilt/data/homeA';
import { DATA as HOME_B_DATA } from '../prebuilt/data/homeB';
import { DATA as WELL_DATA } from '../prebuilt/data/well';
import { DATA as BARREL_DATA } from '../prebuilt/data/barrel';

export interface GuildHallModel {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
}

export interface GuildHallVariant extends VariantMeta {
  build(teamColor: number): GuildHallModel;
}

const PLANKS = 0x9a6e44;
const THATCH = 0xc9a24e;
const LEATHER = 0x6a4428;

/** A cart wheel leaning on a wall facing +z at (x, z). */
function wheel(k: Kit, x: number, z: number, r = 0.32): void {
  k.add(new TorusGeometry(r, 0.035, 5, 14), TIMBER_DARK, [x, r + 0.02, z], [0.12, 0, 0]);
  for (let i = 0; i < 4; i++) k.box(0.03, r * 2, 0.03, TIMBER, x, r + 0.02, z, [0.12, 0, (i * Math.PI) / 4]);
  k.add(new CylinderGeometry(0.06, 0.06, 0.08, 8), IRON, [x, r + 0.02, z], [Math.PI / 2 + 0.12, 0, 0]);
}

/** A small sledge on its runners (the guild's first craft). */
function sledge(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) k.box(0.05, 0.06, 1.0, TIMBER_DARK, x + s * 0.22, 0.05, z, [0, 0, 0]);
  k.box(0.55, 0.05, 0.85, PLANKS, x, 0.13, z);
  k.box(0.04, 0.3, 0.04, TIMBER, x - 0.22, 0.3, z - 0.4, [0.4, 0, 0]);
  k.box(0.04, 0.3, 0.04, TIMBER, x + 0.22, 0.3, z - 0.4, [0.4, 0, 0]);
}

/** A carrying frame (a back pack of poles and straps) standing on a wall. */
function frame(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) k.box(0.04, 0.9, 0.04, TIMBER, x + s * 0.15, 0.45, z, [0.15, 0, 0]);
  for (const y of [0.25, 0.55, 0.8]) k.box(0.34, 0.03, 0.03, TIMBER_DARK, x, y, z + 0.04);
  k.box(0.05, 0.5, 0.02, LEATHER, x - 0.08, 0.55, z + 0.08);
}

/** A bench with a pair of boots and a mallet: the crafts taught here. */
function bench(k: Kit, x: number, z: number): void {
  k.box(0.9, 0.06, 0.3, PLANKS, x, 0.42, z);
  for (const s of [-1, 1]) k.box(0.06, 0.42, 0.26, TIMBER_DARK, x + s * 0.38, 0.21, z);
  for (const s of [-1, 1]) {
    k.box(0.1, 0.16, 0.08, LEATHER, x - 0.15 + s * 0.06, 0.53, z);
    k.box(0.1, 0.05, 0.16, LEATHER, x - 0.15 + s * 0.06, 0.47, z + 0.05);
  }
  k.box(0.18, 0.08, 0.08, TIMBER, x + 0.2, 0.5, z);
}

/** A hanging sign: a wheel under a bracket, the guild's mark, the board in the team color. */
function guildSign(k: Kit, team: number, x: number, y: number, z: number): void {
  k.box(0.5, 0.04, 0.04, IRON, x + 0.2, y, z + 0.25);
  k.box(0.38, 0.3, 0.04, team, x + 0.35, y - 0.22, z + 0.42);
  k.add(new TorusGeometry(0.1, 0.02, 4, 12), 0xe2b64a, [x + 0.35, y - 0.22, z + 0.45]);
}

// ---------------------------------------------------------------- 1: wheelwright's hall

function wheelwrightsHall(team: number): GuildHallModel {
  const d = new Dressing();
  const W = 3.2;
  const D = 2.1;
  const cz = -0.45;
  const front = cz + D / 2;
  const body = (level: number): Kit => {
    const k = new Kit();
    const stone = level >= 5 ? 1.7 : level >= 4 ? 0.6 : 0;
    if (stone > 0) {
      k.box(W, stone, D, STONE, 0, stone / 2, cz);
      for (let y = 0.3; y < stone; y += 0.3) k.box(W + 0.02, 0.025, D + 0.02, STONE_DARK, 0, y, cz);
    }
    if (stone < 1.7) {
      for (let row = 0, y = stone + 0.1; y < 1.7; y += 0.2, row++) {
        k.log('x', -W / 2, W / 2, y, front, 0.1, LOGS[row % 3] ?? TIMBER);
        k.log('x', -W / 2, W / 2, y, cz - D / 2, 0.1, LOGS[(row + 1) % 3] ?? TIMBER);
      }
      k.box(W - 0.1, 1.7 - stone, D - 0.1, PLANKS, 0, (1.7 + stone) / 2, cz);
    }
    // A wide workshop door, open, and a window either side.
    k.box(1.0, 1.3, 0.05, 0x2a1d12, 0, 0.65, front + 0.06);
    k.window(-1.1, 1.0, front + 0.06, 'z+', 0.45);
    k.window(1.1, 1.0, front + 0.06, 'z+', 0.45);
    // III: a loft storey.
    const top = level >= 3 ? 2.4 : 1.7;
    if (level >= 3) {
      k.box(W + 0.1, 0.7, D + 0.1, level >= 5 ? PLASTER : PLANKS, 0, 2.05, cz);
      for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) k.box(0.07, 0.7, 0.04, TIMBER_DARK, x, 2.05, front + 0.07);
    }
    k.gable(D + 0.6, W + 0.5, top, 1.0, level >= 5 ? SLATE : level >= 2 ? SHINGLE : THATCH, 0, cz, 'x');
    guildSign(k, team, 1.0, 1.6, front);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  // The crafts out front: wheels, a sledge, frames; more with the levels.
  const crafts = new Kit();
  wheel(crafts, -1.5, front + 0.25);
  sledge(crafts, 1.35, front + 0.95);
  d.from(1, crafts);
  const two = new Kit();
  frame(two, -0.9, front + 0.2);
  bench(two, -1.0, front + 1.0);
  d.from(2, two);
  const three = new Kit();
  wheel(three, -1.2, front + 0.25, 0.28);
  // A half-built cart: a bed on two wheels.
  three.box(0.7, 0.06, 1.0, PLANKS, 0.35, 0.45, front + 1.15);
  three.add(
    new TorusGeometry(0.3, 0.035, 5, 14),
    TIMBER_DARK,
    [-0.02, 0.32, front + 1.15],
    [0, Math.PI / 2, 0],
  );
  three.add(
    new TorusGeometry(0.3, 0.035, 5, 14),
    TIMBER_DARK,
    [0.72, 0.32, front + 1.15],
    [0, Math.PI / 2, 0],
  );
  d.from(3, three);
  d.from(4, banner(new Kit(), team, -1.55, 1.5, front + 0.08, 0.28, 0.75));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.7, 1.7, cz - D / 2 - 0.1, front + 0.1, 2.5));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 2: guild house

/** A tall timber-framed guild house with a jettied upper floor and a carved door. */
function guildHouse(team: number): GuildHallModel {
  const d = new Dressing();
  const W = 2.8;
  const D = 2.2;
  const cz = -0.5;
  const front = cz + D / 2;
  const ground = (stone: boolean): Kit => {
    const k = new Kit();
    k.box(W, 1.6, D, stone ? STONE : PLASTER, 0, 0.8, cz);
    if (stone) for (let y = 0.3; y < 1.6; y += 0.3) k.box(W + 0.02, 0.025, D + 0.02, STONE_DARK, 0, y, cz);
    else {
      for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) k.box(0.1, 1.6, 0.04, TIMBER_DARK, x, 0.8, front + 0.02);
      k.box(W + 0.04, 0.1, 0.06, TIMBER_DARK, 0, 1.58, front + 0.03);
      for (const s of [-1, 1])
        k.box(0.07, 1.4, 0.04, TIMBER_DARK, s * 1.05, 0.8, front + 0.03, [0, 0, s * 0.5]);
    }
    k.box(0.75, 1.25, 0.06, 0x5c3b22, 0, 0.62, front + 0.04);
    k.box(0.85, 0.08, 0.08, TIMBER_DARK, 0, 1.3, front + 0.06);
    k.window(-0.95, 0.95, front + 0.05, 'z+', 0.45);
    k.window(0.95, 0.95, front + 0.05, 'z+', 0.45);
    return k;
  };
  d.when((l) => l <= 3, ground(false));
  d.from(4, ground(true));
  // II: a jettied upper floor out over the street; III a second jetty and a dormer.
  const upper = (h: number, y: number, over: number, white: boolean): Kit => {
    const k = new Kit();
    k.box(W + over * 2, h, D + over, white ? PLASTER : PLANKS, 0, y + h / 2, cz + over / 2);
    for (const x of [-1.4, -0.47, 0.47, 1.4])
      k.box(0.08, h, 0.04, TIMBER_DARK, x, y + h / 2, front + over + 0.02);
    k.box(W + over * 2 + 0.04, 0.08, 0.06, TIMBER_DARK, 0, y + 0.04, front + over + 0.03);
    k.window(-0.6, y + h / 2, front + over + 0.03, 'z+', 0.4);
    k.window(0.6, y + h / 2, front + over + 0.03, 'z+', 0.4);
    return k;
  };
  d.only(1, new Kit().gable(D + 0.5, W + 0.4, 1.6, 1.0, THATCH, 0, cz, 'x'));
  d.from(2, upper(1.0, 1.6, 0.15, false));
  d.only(2, new Kit().gable(D + 0.8, W + 0.7, 2.6, 1.1, SHINGLE, 0, cz + 0.08, 'x'));
  d.from(3, upper(0.9, 2.6, 0.25, true));
  d.when((l) => l === 3 || l === 4, new Kit().gable(D + 1.0, W + 0.9, 3.5, 1.1, SHINGLE, 0, cz + 0.12, 'x'));
  d.from(5, new Kit().gable(D + 1.0, W + 0.9, 3.5, 1.1, SLATE, 0, cz + 0.12, 'x'));
  const sign = new Kit();
  guildSign(sign, team, 0.7, 1.5, front);
  sledge(sign, 1.7, front + 0.95);
  frame(sign, -1.3, front + 0.15);
  d.from(1, sign);
  const two = new Kit();
  bench(two, -0.9, front + 0.95);
  wheel(two, 1.25, front + 0.2, 0.28);
  d.from(2, two);
  d.from(3, banner(new Kit(), team, 0, 3.3, front + 0.3, 0.32, 0.8));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.6, 1.6, cz - D / 2 - 0.1, front + 0.35, 3.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 3: open workshop yard

/** A long open-fronted shed over a work yard, where the crafts are taught in the open. */
function workshopYard(team: number): GuildHallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(3.7, 0.04, 3.1, 0x9a8460, 0, 0.02, 0);
  d.from(1, ground);
  const shed = (stone: boolean, cover: number): Kit => {
    const k = new Kit();
    // A back wall and two ends; the front open on posts.
    k.box(3.6, 1.8, 0.2, stone ? STONE : PLANKS, 0, 0.9, -1.4);
    for (const s of [-1, 1]) k.box(0.2, 1.8, 1.2, stone ? STONE : PLANKS, s * 1.7, 0.9, -0.9);
    for (const x of [-1.7, -0.57, 0.57, 1.7]) k.box(0.14, 1.9, 0.14, TIMBER_DARK, x, 0.95, -0.3);
    k.box(3.7, 0.12, 1.5, cover, 0, 2.0, -0.85, [0.2, 0, 0]);
    return k;
  };
  d.when((l) => l <= 2, shed(false, THATCH));
  d.when((l) => l === 3 || l === 4, shed(false, SHINGLE));
  d.from(5, shed(true, SLATE));
  d.from(
    4,
    (() => {
      const k = new Kit();
      k.box(3.7, 0.5, 0.25, STONE, 0, 0.25, -1.42);
      return k;
    })(),
  );
  // Inside the shed: a sledge, frames on the wall, a bench; out in the yard a wheel and a trestle.
  const tools = new Kit();
  sledge(tools, -1.1, -0.85);
  frame(tools, 0.2, -1.25);
  frame(tools, 0.6, -1.25);
  bench(tools, 1.0, -0.8);
  guildSign(tools, team, -0.5, 1.6, -0.3);
  d.from(1, tools);
  const two = new Kit();
  wheel(two, 1.3, 0.4);
  two.box(1.0, 0.06, 0.4, PLANKS, -0.5, 0.65, 0.6);
  for (const s of [-1, 1])
    two.box(0.06, 0.65, 0.35, TIMBER_DARK, -0.5 + s * 0.42, 0.32, 0.6, [0, 0, s * 0.25]);
  d.from(2, two);
  const three = new Kit();
  // A loft over the shed at III.
  three.box(3.6, 0.6, 1.0, PLANKS, 0, 2.4, -1.0);
  three.gable(1.4, 3.8, 2.7, 0.6, SHINGLE, 0, -1.0, 'x');
  d.when((l) => l === 3 || l === 4, three);
  d.from(3, banner(new Kit(), team, 1.75, 1.4, -0.2, 0.28, 0.75));
  d.from(5, banner(new Kit(), team, -1.75, 1.4, -0.2, 0.28, 0.75));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.8, 1.8, -1.5, -0.25, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 4: round lodge

/** A round thatched lodge with a smoke hole, crafts hung round its porch; it grows a tower of stone. */
function roundLodge(team: number): GuildHallModel {
  const d = new Dressing();
  const r = 1.45;
  const cz = -0.25;
  const body = (level: number): Kit => {
    const k = new Kit();
    const stone = level >= 5 ? 1.6 : level >= 4 ? 0.6 : 0;
    if (stone > 0) k.add(new CylinderGeometry(r, r + 0.05, stone, 16), STONE, [0, stone / 2, cz]);
    if (stone < 1.6)
      k.add(new CylinderGeometry(r - 0.03, r, 1.6 - stone, 16), level >= 2 ? PLANKS : 0x8a6a48, [
        0,
        (1.6 + stone) / 2,
        cz,
      ]);
    for (let a = 0; a < 12; a++)
      k.box(0.08, 1.6, 0.08, TIMBER_DARK, Math.cos(a * 0.524) * r, 0.8, cz + Math.sin(a * 0.524) * r);
    // The roof: a cone of thatch (shingle from III, slate at V) with a smoke hole cap.
    const cover = level >= 5 ? SLATE : level >= 3 ? SHINGLE : THATCH;
    k.add(new CylinderGeometry(0.2, r + 0.35, 1.5, 16), cover, [0, 2.35, cz]);
    k.add(new CylinderGeometry(0.28, 0.28, 0.12, 10), TIMBER_DARK, [0, 3.15, cz]);
    // A porch over the door at +z.
    k.box(1.0, 1.3, 0.05, 0x2a1d12, 0, 0.65, cz + r + 0.01);
    for (const s of [-1, 1]) k.box(0.08, 1.5, 0.08, TIMBER, s * 0.55, 0.75, cz + r + 0.55);
    k.box(1.4, 0.06, 0.8, cover, 0, 1.55, cz + r + 0.3, [0.25, 0, 0]);
    guildSign(k, team, 0.45, 1.45, cz + r + 0.3);
    if (level >= 3) k.smoke(0, 3.25, cz);
    return k;
  };
  for (let lv = 1; lv <= 5; lv++) d.only(lv, body(lv));
  const crafts = new Kit();
  sledge(crafts, -1.2, cz + r + 0.75);
  d.from(1, crafts);
  const two = new Kit();
  wheel(two, 1.15, cz + r + 0.25, 0.28);
  frame(two, -0.75, cz + r + 0.2);
  d.from(2, two);
  d.from(
    3,
    (() => {
      const k = new Kit();
      bench(k, 1.1, cz + r + 1.0);
      return k;
    })(),
  );
  d.from(4, banner(new Kit(), team, -0.55, 1.4, cz + r + 0.6, 0.25, 0.6));
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.6, 1.6, cz - r - 0.1, cz + r + 0.1, 2.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

export const GUILD_HALL_VARIANTS: readonly GuildHallVariant[] = [
  {
    id: 'wheelwrights-hall',
    name: "Wheelwright's Hall",
    description:
      'A log workshop with a wide open door and a wheel sign, cart wheels and a sledge out front. II shingles, frames and a bench with boots; III a loft and a half-built cart; IV a stone footing and banner; V stone, plaster and slate.',
    round: 1,
    levels: 5,
    build: wheelwrightsHall,
  },
  {
    id: 'guild-house',
    name: 'Guild House',
    description:
      'A timber-framed guild house with a carved door; it grows jettied upper floors out over the street (II, III), a stone ground floor at IV, slate at V. Sledge, frame, bench and wheel by the door.',
    round: 1,
    levels: 5,
    build: guildHouse,
  },
  {
    id: 'workshop-yard',
    name: 'Workshop Yard',
    description:
      'A long open-fronted shed over a work yard: the crafts are taught in the open, sledges and frames inside, a wheel and a trestle outside. III a loft, IV a stone plinth, V stone walls and slate.',
    round: 1,
    levels: 5,
    build: workshopYard,
  },
  {
    id: 'round-lodge',
    name: 'Round Lodge',
    description:
      'A round thatched lodge with a porch and the wheel sign; it smokes from III, the roof turns to shingle then slate, and stone climbs its walls at IV and V.',
    round: 1,
    levels: 5,
    build: roundLodge,
  },
  {
    id: 'guild-courtyard',
    name: 'Guild Courtyard',
    description:
      "The Timber Yard recipe for the workers' guild: a courtyard round the guild house, where work is posted on a notice board and the gangs are made up. I a cottage, the board, someone sweeping; II the bigger house, a table and bench; III the guild hall (the house grown bigger), a cart of tools, barrels, a porter carrying; IV the well, the banner; V slate, crates, a joiner at work. The fence grows: rope, wattle, rails, palisade, stone.",
    round: 2,
    levels: 5,
    build: guildCourtyard,
  },
  {
    id: 'moot-hall',
    name: 'Moot Hall',
    description:
      'The town’s meeting hall instead of a barrel house: a hall raised on an open arcade where the workers meet and are hired, tables and benches under it with people round them. An open-sided shelter (I), the plastered, timbered upper floor jettied out over the arcade (II), taller with a bell turret on the ridge (III), stone piers and banners (IV), slate (V). In front: the notice board where work is posted, a well (III), a cart of tools and townsfolk walking by (IV).',
    round: 3,
    levels: 5,
    build: mootHall,
  },
  {
    id: 'guild-inn',
    name: 'Guild Inn',
    description:
      'The workers’ inn, where gangs are hired over a drink: a cottage (I), a bigger house with a swinging sign (II), the inn (the house grown bigger, III), a side wing (IV), slate (V); tables outside with people at them (one at I, two at III), the innkeeper carrying round, barrels, a vine trellis over the tables (V).',
    round: 3,
    levels: 5,
    build: guildInn,
  },
  {
    id: 'hiring-hall',
    name: 'Hiring Hall',
    description:
      'Guild House with the benches and the job post at its heart, every level a different place: a hut with a canvas awning → a framed hall with a porch → a jettied guild house with a wing → a hall raised on an arcade with tables under it → a stone guildhall with a bell and clock tower. The notice post grows too (one notice on a post → a roofed board → a big board and a crier → a clerk’s desk with workers queuing → a stone pillar with a bell and a crier on a dais), and the seats (a log → a trestle table → tables under a striped awning → tables under the arcade → stone benches round a well-house), with more people at them each level.',
    round: 4,
    levels: 5,
    build: hiringHall,
  },
];

// ---------------------------------------------------------------- round 3: the bigger plot
// (user on Guild House: "I like the idea, sort of like a bar / town hall, but the barrel house is
// not the right thing, please think other and better"). 5 x 4.2 m: where the town's workers meet,
// are hired and drink after work, with townsfolk round it.

const GUILD_PLOT = { minX: -2.43, maxX: 2.43, minZ: -2.03, maxZ: 2.03 };

function townsfolk(k: Kit, team: number, spots: readonly [number, number, number][], seed0: number): void {
  const looks = ['labourer', 'woman', 'carter', 'smith'] as const;
  spots.forEach(([x, z, yaw], i) =>
    k.attach(
      yardPerson({
        job: 'idle',
        look: looks[(i + seed0) % looks.length] ?? 'labourer',
        x,
        z,
        yaw,
        seed: seed0 + i,
        team,
      }),
    ),
  );
}

/** A trestle table with benches either side (and mugs on it). */
function tableAndBenches(k: Kit, x: number, z: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.2, 0.06, 0.5, TIMBER, 0, 0.62, 0);
    for (const s of [-1, 1]) g.box(0.06, 0.6, 0.4, TIMBER_DARK, s * 0.45, 0.31, 0);
    for (const s of [-1, 1]) g.box(1.2, 0.05, 0.22, TIMBER, 0, 0.38, s * 0.45);
    for (const s of [-1, 1])
      for (const e of [-1, 1]) g.box(0.05, 0.36, 0.05, TIMBER_DARK, e * 0.5, 0.18, s * 0.45);
    for (const dx of [-0.3, 0.1, 0.4]) g.cyl(0.035, 0.1, 0x8a6a48, dx, 0.7, 0.05, undefined, 6);
  });
}

/** The moot hall at a level: an upper floor on an open arcade, the town's meeting place. */
function mootBody(k: Kit, team: number, level: number): void {
  const x0 = -1.9;
  const x1 = 1.9;
  const z0 = -1.85;
  const z1 = -0.15;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const stone = level >= 4;
  const h = level >= 2 ? 1.5 : 1.7;
  // The arcade: posts (I–III), stone piers (IV–V).
  for (let i = 0; i <= 4; i++) {
    const x = x0 + ((x1 - x0) * i) / 4;
    for (const z of [z0, z1])
      if (stone) k.box(0.26, h, 0.26, STONE, x, h / 2, z);
      else k.cyl(0.1, h, TIMBER, x, h / 2, z, undefined, 8);
  }
  if (level === 1) {
    k.gable(z1 - z0 + 0.5, x1 - x0 + 0.4, h, 0.8, SHINGLE, cx, cz, 'x');
    return;
  }
  // The upper floor, jettied out at the front, plaster and timber.
  const up = level >= 3 ? 1.2 : 1.0;
  k.box(x1 - x0 + 0.2, 0.14, z1 - z0 + 0.3, TIMBER_DARK, cx, h + 0.07, cz + 0.1);
  k.box(x1 - x0 + 0.1, up, z1 - z0 + 0.2, PLASTER, cx, h + 0.14 + up / 2, cz + 0.1);
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 6)
    k.box(0.08, up, 0.05, TIMBER_DARK, x, h + 0.14 + up / 2, z1 + 0.21);
  k.box(x1 - x0 + 0.1, 0.07, 0.05, TIMBER_DARK, cx, h + 0.14 + up / 2, z1 + 0.22);
  for (const x of [-1.2, 0, 1.2]) k.window(x, h + 0.14 + up * 0.55, z1 + 0.22, 'z+', 0.4);
  const top = h + 0.14 + up;
  k.gable(z1 - z0 + 0.6, x1 - x0 + 0.4, top, 0.95, level >= 5 ? SLATE : SHINGLE, cx, cz + 0.1, 'x');
  // A bell turret on the ridge (III on).
  if (level >= 3) {
    k.box(0.4, 0.45, 0.4, TIMBER, cx, top + 1.1, cz + 0.1);
    k.cone(0.35, 0.5, level >= 5 ? SLATE : SHINGLE, cx, top + 1.55, cz + 0.1, 4, [0, Math.PI / 4, 0]);
    k.add(new CylinderGeometry(0.08, 0.12, 0.16, 8), 0xb08a3a, [cx, top + 1.05, cz + 0.1]);
  }
  guildSign(k, team, cx, h + 0.14 + up * 0.25, z1 + 0.25);
  if (level >= 4) {
    banner(k, team, x0 + 0.3, h - 0.05, z1 + 0.15, 0.3, 0.75);
    banner(k, team, x1 - 0.3, h - 0.05, z1 + 0.15, 0.3, 0.75);
  }
}

function mootHall(team: number): GuildHallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(4.8, 0.03, 4.0, 0x9a8460, 0, 0.012, 0);
  ground.box(4.0, 0.05, 1.9, STONE_LIGHT, 0, 0.02, -1.0);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++)
    d.only(lv, enclosure(new Kit(), fenceFor(Math.min(lv, 3)), GUILD_PLOT, [-0.7, 0.7], ['back']));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    mootBody(k, team, lv);
    d.only(lv, k);
  }
  // Under the arcade: tables where gangs are made up, people meeting.
  const under = new Kit();
  tableAndBenches(under, -1.0, -1.0);
  townsfolk(
    under,
    team,
    [
      [-1.0, -0.4, Math.PI],
      [-0.3, -1.1, -Math.PI / 2],
    ],
    0,
  );
  d.from(1, under);
  const two = new Kit();
  tableAndBenches(two, 1.0, -1.0);
  townsfolk(
    two,
    team,
    [
      [1.0, -0.4, Math.PI],
      [0.2, -0.6, 0.8],
    ],
    3,
  );
  d.from(2, two);
  // In front: the notice board where work is posted (I), a well (III), a cart of tools (IV), more people.
  const board = new Kit();
  board.group(1.7, 1.1, -0.5, (g) => {
    for (const s of [-1, 1]) g.cyl(0.04, 1.3, TIMBER_DARK, s * 0.32, 0.65, 0, undefined, 5);
    g.box(0.72, 0.5, 0.05, TIMBER, 0, 0.95, 0);
    g.box(0.8, 0.08, 0.14, team, 0, 1.24, 0);
    for (const [px, py] of [
      [-0.2, 1.0],
      [0.05, 0.88],
      [0.22, 1.05],
    ] as const)
      g.box(0.16, 0.2, 0.01, 0xf0eee0, px, py, 0.03);
  });
  townsfolk(board, team, [[1.3, 1.5, -2.4]], 6);
  d.from(1, board);
  d.from(3, readyProp(WELL_DATA, team, -1.6, 1.2, 0.3, 0.8));
  const four = new Kit();
  four.attach(
    yardPerson({
      job: 'walk',
      look: 'woman',
      path: [
        [-2.0, 0.6],
        [2.0, 0.6],
        [2.0, 1.7],
        [-2.0, 1.7],
      ],
      seed: 9,
      team,
    }),
  );
  d.from(4, four);
  d.from(4, prop('Stall_Cart_Empty', 0.2, 1.6, 0.1, 0.3));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.1, 2.1, -2.0, 0.1, 3.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

function guildInn(team: number): GuildHallModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(4.8, 0.03, 4.0, 0x9a8460, 0, 0.012, 0);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++)
    d.only(lv, enclosure(new Kit(), fenceFor(Math.min(lv, 3)), GUILD_PLOT, [-0.5, 0.5]));
  const at = (data: PrebuiltData, w: number, dd: number, slate: boolean): Object3D => {
    const o = readyBody(data, team, w, dd, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS });
    o.position.set(-0.6, 0, -1.0);
    return o;
  };
  d.only(1, at(HOME_A_DATA, 1.6, 1.5, false));
  d.only(2, at(HOME_B_DATA, 2.0, 1.7, false));
  // Not the ready-made tavern (a barrel house: the user's note); the house grows a wing instead.
  d.when((l) => l === 3 || l === 4, at(HOME_B_DATA, 2.4, 1.9, false));
  d.from(5, at(HOME_B_DATA, 2.5, 1.95, true));
  const wing = (slate: boolean): Object3D => {
    const o = readyBody(HOME_A_DATA, team, 1.3, 1.4, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS });
    o.position.set(1.55, 0, -1.2);
    return o;
  };
  d.only(4, wing(false));
  d.from(5, wing(true));
  // A hanging sign at the door, swinging (II on).
  const sign = new Kit();
  sign.cyl(0.04, 2.0, TIMBER_DARK, 1.0, 1.0, 0.15);
  sign.box(0.6, 0.05, 0.05, TIMBER_DARK, 1.25, 1.95, 0.15);
  sign.moving(1.45, 1.9, 0.15, { kind: 'swing', axis: 'z', amp: 0.15, period: 3.4 }, (s) => {
    s.box(0.4, 0.3, 0.04, team, 0, -0.25, 0);
    s.add(new CylinderGeometry(0.06, 0.06, 0.1, 8), 0xb08a3a, [0, -0.25, 0.04], [Math.PI / 2, 0, 0]);
  });
  d.from(2, sign);
  // Tables outside with folk (I on: one, III: two, V: under a trellis), a hiring board.
  const one = new Kit();
  tableAndBenches(one, -1.4, 0.9, 0.2);
  townsfolk(
    one,
    team,
    [
      [-1.4, 1.45, Math.PI],
      [-0.6, 0.7, -Math.PI / 2],
    ],
    1,
  );
  d.from(1, one);
  const three = new Kit();
  tableAndBenches(three, 0.6, 1.2, -0.1);
  townsfolk(
    three,
    team,
    [
      [0.6, 1.75, Math.PI],
      [1.4, 1.0, -Math.PI / 2],
    ],
    4,
  );
  d.from(3, three);
  const five = new Kit();
  for (const x of [-2.1, -0.2, 1.7]) five.cyl(0.05, 2.0, TIMBER_DARK, x, 1.0, 1.9);
  five.box(4.0, 0.06, 0.06, TIMBER_DARK, -0.2, 2.0, 1.9);
  for (let x = -2.0; x < 1.7; x += 0.35) five.box(0.05, 0.05, 1.4, TIMBER, x, 2.0, 1.25);
  d.from(5, five);
  const keeper = new Kit();
  keeper.attach(
    yardPerson({
      job: 'carry',
      look: 'woman',
      path: [
        [0.8, -0.1],
        [-1.0, 0.4],
        [0.4, 0.7],
      ],
      seed: 8,
      team,
    }),
  );
  d.from(2, keeper);
  d.from(2, readyProp(BARREL_DATA, team, 1.9, 0.1, 0, 0.9));
  d.from(3, readyProp(BARREL_DATA, team, 2.1, 0.5, 0.4, 0.9));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.0, 0.8, -2.0, -0.1, 2.8));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
