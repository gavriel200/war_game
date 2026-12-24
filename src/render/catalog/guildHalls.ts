/**
 * Workers' Guild options (user: research "for workers" at its own
 * building): where learners study the workers' crafts, so every look shows
 * the tools of the trade (sledges, carrying frames, a cart wheel, boots on
 * a bench). Five levels each, wood first (I–III timber, IV a stone footing,
 * V stone). Walls and props stay inside the sim footprint (3.8 x 3.2 m,
 * `BUILDING_DEFS.guildHall`); door on +z.
 */
import { CylinderGeometry, type Group, TorusGeometry } from 'three';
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
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import type { VariantMeta } from './types';
import { guildCourtyard } from './workYards';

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
      "The Timber Yard recipe for the workers' guild: a courtyard round the guild house, where work is posted on a notice board and the gangs are made up. I a cottage, the board, someone sweeping; II the bigger house, a table and bench; III the guild hall (ready-made tavern), a cart of tools, barrels, a porter carrying; IV the well, the banner; V slate, crates, a joiner at work. The fence grows: rope, wattle, rails, palisade, stone.",
    round: 2,
    levels: 5,
    build: guildCourtyard,
  },
];
