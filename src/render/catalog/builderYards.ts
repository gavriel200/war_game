/**
 * Builder's Yard options: where building is studied (better levels, fences,
 * roads) and builders are trained. Every option keeps its walls and props
 * inside the sim footprint (4.0 x 3.4 m, `BUILDING_DEFS.builderYard`), has
 * its door or open side on +z and shows the team color. Stacked timber,
 * a hoist and tools tell it apart from a house.
 */
import { CylinderGeometry, Group, type Object3D, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  GLOW,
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
import type { VariantMeta } from './types';
import { buildersWorks } from './workYards';
import { carpentersShed } from './carpentersShed';
import { enclosure, fenceFor, hoist as yardHoist, prop } from './yardKit';
import { type YardJob, yardPerson } from './yardPeople';
import { treadwheelCrane } from './workYards';
import { readyBody, readyProp, SHINGLE_ROOFS, SLATE_ROOFS } from './readyMade';
import type { PrebuiltData } from '../prebuilt/prebuilt';
import { DATA as LUMBER_DATA } from '../prebuilt/data/lumber';
import { DATA as STAGE_A_DATA } from '../prebuilt/data/stageA';
import { DATA as STAGE_B_DATA } from '../prebuilt/data/stageB';
import { DATA as STAGE_C_DATA } from '../prebuilt/data/stageC';
import { DATA as HOME_A_DATA } from '../prebuilt/data/homeA';
import { DATA as HOME_B_DATA } from '../prebuilt/data/homeB';

export interface BuilderYardModel {
  root: Group;
  /** Yards that grow with their level (each level opens more to study). */
  setLevel?(level: number, upgrading: boolean): void;
}

export interface BuilderYardVariant extends VariantMeta {
  build(teamColor: number): BuilderYardModel;
}

const PLANK = 0xb08a58;
const ROPE = 0xc9b48a;

/** A stack of sawn planks along x, `n` high, at (x, z). */
export function planks(k: Kit, x: number, z: number, len: number, n: number): void {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++)
      k.box(len, 0.06, 0.2, i % 2 ? PLANK : TIMBER_FRESH, x, 0.08 + i * 0.07, z - 0.22 + j * 0.22);
  for (const dx of [-len / 2 + 0.15, len / 2 - 0.15]) k.box(0.1, 0.06, 0.7, TIMBER_DARK, x + dx, 0.03, z);
}

/** A pile of logs along x at (x, z). */
export function logPile(k: Kit, x: number, z: number, len: number): void {
  [4, 3, 2].forEach((n, layer) => {
    for (let i = 0; i < n; i++)
      k.log(
        'x',
        x - len / 2,
        x + len / 2,
        0.12 + layer * 0.21,
        z + (i - (n - 1) / 2) * 0.23,
        0.11,
        LOGS[(i + layer) % 3] ?? TIMBER,
      );
  });
}

/** A sawhorse with a log on it and a saw stuck in, at (x, z). */
export function sawhorse(k: Kit, x: number, z: number): void {
  for (const dx of [-0.35, 0.35])
    for (const s of [-1, 1]) k.box(0.05, 0.62, 0.05, TIMBER_DARK, x + dx, 0.3, z + s * 0.1, [s * 0.35, 0, 0]);
  k.box(0.8, 0.06, 0.06, TIMBER_DARK, x, 0.58, z);
  k.log('x', x - 0.6, x + 0.6, 0.72, z, 0.1, LOGS[1]);
  k.box(0.02, 0.22, 0.4, 0xb8c0c6, x + 0.1, 0.9, z, [0, 0, 0.2]);
}

/** A tool rack on a wall facing +z: saws, an axe, a mallet. */
export function toolRack(k: Kit, x: number, y: number, z: number): void {
  k.box(0.8, 0.06, 0.06, TIMBER_DARK, x, y, z);
  k.box(0.03, 0.4, 0.2, 0xb8c0c6, x - 0.25, y - 0.2, z + 0.04);
  k.box(0.03, 0.5, 0.03, TIMBER, x, y - 0.25, z + 0.04);
  k.box(0.04, 0.1, 0.14, IRON, x, y - 0.05, z + 0.04);
  k.box(0.03, 0.45, 0.03, TIMBER, x + 0.25, y - 0.22, z + 0.04);
  k.box(0.12, 0.1, 0.1, TIMBER_DARK, x + 0.25, y - 0.45, z + 0.04);
}

/** An A-frame hoist with a pulley and a hanging beam, its foot at (x, z), spanning along x. */
function hoist(k: Kit, x: number, z: number, h: number): void {
  for (const s of [-1, 1]) {
    k.box(0.08, h * 1.05, 0.08, TIMBER, x + s * 0.4, h / 2, z - 0.25, [0.25, 0, s * 0.2]);
    k.box(0.08, h * 1.05, 0.08, TIMBER, x + s * 0.4, h / 2, z + 0.25, [-0.25, 0, s * 0.2]);
  }
  k.box(0.9, 0.1, 0.1, TIMBER_DARK, x, h, z);
  k.add(new TorusGeometry(0.1, 0.025, 5, 12), IRON, [x, h - 0.1, z]);
  k.box(0.015, h * 0.45, 0.015, ROPE, x, h * 0.72, z);
  k.log('x', x - 0.45, x + 0.45, h * 0.48, z, 0.08, LOGS[0]);
}

/** A team pennant on a pole at (x, z). */
export function pennant(k: Kit, team: number, x: number, z: number, h: number): void {
  k.cyl(0.035, h, TIMBER_DARK, x, h / 2, z);
  k.box(0.5, 0.28, 0.02, team, x + 0.27, h - 0.2, z);
}

// ---------------------------------------------------------------- styles

/** A sawpit: a framed pit with a log across on trestles and a long two-man saw standing in it. */
export function sawpit(k: Kit, x: number, z: number, len: number): void {
  k.box(len, 0.04, 0.7, 0x3d2c1c, x, 0.02, z);
  for (const s of [-1, 1]) k.box(len + 0.1, 0.12, 0.1, TIMBER_DARK, x, 0.06, z + s * 0.38);
  for (const dx of [-len / 2 + 0.15, len / 2 - 0.15]) k.box(0.12, 0.3, 0.8, TIMBER_DARK, x + dx, 0.15, z);
  k.log('x', x - len / 2 - 0.1, x + len / 2 + 0.1, 0.4, z, 0.13, LOGS[0]);
  // Half sawn: planks peeling off one end.
  for (let i = 0; i < 3; i++)
    k.box(len * 0.35, 0.03, 0.22, TIMBER_FRESH, x - len * 0.25, 0.32 - i * 0.04, z + 0.14 - i * 0.03);
  k.box(0.03, 1.1, 0.16, 0xb8c0c6, x + 0.1, 0.55, z);
  k.box(0.2, 0.04, 0.04, TIMBER, x + 0.1, 1.1, z);
}

/** A treadwheel crane: a big wheel on a frame beside a tall jib with a rope and a hanging beam. */
export function treadwheel(k: Kit, x: number, z: number): void {
  k.add(new TorusGeometry(0.55, 0.05, 5, 18), TIMBER, [x, 0.65, z], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 6; i++) k.box(0.04, 1.1, 0.04, TIMBER_DARK, x, 0.65, z, [(i / 6) * Math.PI, 0, 0]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.box(0.3, 0.03, 0.06, TIMBER_FRESH, x, 0.65 + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55);
  }
  for (const s of [-1, 1]) k.box(0.08, 1.4, 0.08, TIMBER_DARK, x + s * 0.2, 0.7, z);
  // The jib rising from the frame, a rope down to a beam.
  k.box(0.1, 2.6, 0.1, TIMBER, x - 0.25, 1.3, z, [0, 0, 0.25]);
  k.box(0.9, 0.08, 0.08, TIMBER_DARK, x - 0.75, 2.55, z);
  k.box(0.015, 1.2, 0.015, ROPE, x - 1.1, 1.95, z);
  k.log('z', z - 0.4, z + 0.4, 1.3, x - 1.1, 0.07, LOGS[2]);
}

/**
 * The timber shed in five levels, each showing the wood skill it opens to
 * study (user: "it needs evolution that unlocks more skills to learn over
 * time for better wood work"): I an open shed, plank stacks, logs and a
 * hoist; II a sawpit with a half-sawn log and a plank wall at the end
 * (Sawpits); III a timber-framed loft over the shed full of seasoning
 * boards (Timber Lofts); IV a stone footing, a guild sign of crossed tools
 * and a treadwheel crane (Guild Tools); V a stone workshop with a slate
 * roof and banners.
 */
function timberShed(team: number): BuilderYardModel {
  const d = new Dressing();
  // Shared: the workbench, tools on the back wall, planks, a sawhorse, the pennant.
  const shared = new Kit();
  shared.box(1.4, 0.08, 0.5, TIMBER, -0.6, 0.75, -0.9);
  for (const dx of [-0.6, 0.6])
    for (const dz of [-0.2, 0.2]) shared.box(0.07, 0.75, 0.07, TIMBER_DARK, -0.6 + dx, 0.37, -0.9 + dz);
  shared.box(0.25, 0.08, 0.08, TIMBER_FRESH, -0.4, 0.83, -0.9);
  shared.box(0.1, 0.14, 0.1, GLOW, -1.1, 0.86, -0.9);
  sawhorse(shared, 0.7, -0.6);
  planks(shared, -1.25, 1.05, 1.2, 4);
  pennant(shared, team, -1.85, 1.4, 2.2);
  d.from(1, shared);
  // The back wall: planks (I–III), stone below (IV), all stone (V).
  const plankWall = (k: Kit, y0: number, h: number): void => {
    k.box(3.6, h, 0.06, PLANK, -0.2, y0 + h / 2, -1.48);
    for (let x = -1.9; x <= 1.5; x += 0.3) k.box(0.03, h, 0.07, TIMBER_DARK, x, y0 + h / 2, -1.47);
  };
  const stoneWall = (k: Kit, h: number): void => {
    k.box(3.6, h, 0.2, STONE, -0.2, h / 2, -1.5);
    for (let y = 0.3; y < h; y += 0.3) k.box(3.62, 0.025, 0.22, STONE_DARK, -0.2, y, -1.5);
  };
  const tools = (k: Kit): void => {
    toolRack(k, -1.0, 1.5, -1.38);
    toolRack(k, 0.6, 1.5, -1.38);
  };
  // I–II: the open shed with a pent roof; logs and the hoist in front.
  const open = (k: Kit, endWall: boolean): Kit => {
    for (const x of [-1.8, -0.2, 1.4])
      for (const z of [-1.4, 0.2]) k.cyl(0.08, z < 0 ? 2.0 : 2.3, TIMBER_DARK, x, z < 0 ? 1.0 : 1.15, z);
    k.box(3.6, 0.1, 0.12, TIMBER, -0.2, 2.3, 0.2);
    k.box(3.6, 0.1, 0.12, TIMBER, -0.2, 2.0, -1.4);
    k.box(3.8, 0.08, 2.0, SHINGLE, -0.2, 2.2, -0.6, [-0.19, 0, 0]);
    for (const t of [-0.5, 0, 0.5])
      k.box(3.82, 0.03, 0.05, 0x3a2d22, -0.2, 2.25 - t * 0.19, -0.6 + t, [-0.19, 0, 0]);
    k.box(3.8, 0.12, 0.05, team, -0.2, 2.25, 0.36);
    plankWall(k, 0, 1.9);
    tools(k);
    if (endWall) {
      k.box(0.06, 1.9, 1.6, PLANK, -1.85, 0.95, -0.6);
      for (let z = -1.3; z <= 0.1; z += 0.3) k.box(0.07, 1.9, 0.03, TIMBER_DARK, -1.84, 0.95, z);
    }
    return k;
  };
  const one = open(new Kit(), false);
  logPile(one, 0.6, 1.1, 1.4);
  hoist(one, 1.3, 0.95, 1.9);
  d.only(1, one);
  const two = open(new Kit(), true);
  hoist(two, 1.3, 0.95, 1.9);
  d.only(2, two);
  // From II: the sawpit out front.
  const pit = new Kit();
  sawpit(pit, 0.25, 1.1, 1.3);
  d.when((l) => l >= 2 && l <= 3, pit);
  // III: a timber-framed loft over the shed, boards seasoning inside, a taller hoist.
  const loft = (k: Kit, stone: boolean): Kit => {
    for (const x of [-1.8, -0.2, 1.4]) for (const z of [-1.4, 0.2]) k.cyl(0.09, 2.1, TIMBER_DARK, x, 1.05, z);
    if (stone) stoneWall(k, 1.1);
    plankWall(k, stone ? 1.1 : 0, stone ? 0.95 : 2.05);
    tools(k);
    k.box(3.5, 0.12, 1.8, TIMBER_DARK, -0.2, 2.1, -0.6);
    k.box(3.5, 0.9, 1.7, PLASTER, -0.2, 2.6, -0.65);
    for (const x of [-1.85, -1.0, -0.2, 0.6, 1.45]) k.box(0.1, 0.92, 1.72, TIMBER_DARK, x, 2.6, -0.65);
    for (const x of [-1.4, 1.0])
      k.box(0.07, 0.95, 0.06, TIMBER_DARK, x, 2.6, 0.22, [0, 0, x > 0 ? 0.6 : -0.6]);
    // The loft opening with boards stacked inside.
    k.box(0.9, 0.6, 0.05, 0x2a1d12, -0.2, 2.6, 0.21);
    for (let i = 0; i < 4; i++) k.box(0.8, 0.05, 0.1, TIMBER_FRESH, -0.2, 2.38 + i * 0.12, 0.2);
    k.gable(2.2, 3.9, 3.05, 0.9, stone ? SLATE : SHINGLE, -0.2, -0.65, 'x');
    k.box(3.9, 0.12, 0.06, team, -0.2, 2.1, 0.3);
    return k;
  };
  const three = loft(new Kit(), false);
  hoist(three, 1.3, 0.95, 2.4);
  d.only(3, three);
  // IV: on a stone footing, a guild sign, the treadwheel crane in place of the pit.
  const four = loft(new Kit(), true);
  d.only(4, four);
  const guild = new Kit();
  treadwheel(guild, 1.55, 0.6);
  // The sign: a board with a crossed saw and axe, on an iron bracket.
  guild.box(0.6, 0.04, 0.04, IRON, -1.6, 1.85, 0.5);
  guild.box(0.5, 0.4, 0.04, TIMBER, -1.5, 1.6, 0.52);
  guild.box(0.04, 0.38, 0.05, 0xb8c0c6, -1.5, 1.6, 0.55, [0, 0, 0.7]);
  guild.box(0.04, 0.38, 0.05, TIMBER_DARK, -1.5, 1.6, 0.55, [0, 0, -0.7]);
  guild.box(0.12, 0.08, 0.06, IRON, -1.42, 1.72, 0.56);
  sawpit(guild, 0.0, 1.15, 1.1);
  d.from(4, guild);
  // V: a stone workshop under slate, banners at the door.
  const five = new Kit();
  stoneWall(five, 2.1);
  for (const x of [-1.9, 1.5]) {
    five.box(0.25, 2.1, 1.9, STONE, x, 1.05, -0.6);
    for (let y = 0.3; y < 2.1; y += 0.3) five.box(0.27, 0.025, 1.92, STONE_DARK, x, y, -0.6);
  }
  tools(five);
  five.box(3.6, 0.15, 0.2, STONE_LIGHT, -0.2, 2.15, 0.2);
  for (const x of [-0.95, 0.55]) five.box(0.22, 2.1, 0.22, STONE, x, 1.05, 0.2);
  five.box(3.5, 0.8, 1.7, STONE, -0.2, 2.6, -0.65);
  for (let y = 2.4; y < 3.0; y += 0.3) five.box(3.52, 0.025, 1.72, STONE_DARK, -0.2, y, -0.65);
  five.window(-0.95, 2.6, 0.21, 'z+', 0.4, STONE_DARK);
  five.window(0.55, 2.6, 0.21, 'z+', 0.4, STONE_DARK);
  five.gable(2.2, 3.9, 3.0, 0.9, SLATE, -0.2, -0.65, 'x');
  banner(five, team, -1.55, 2.0, 0.32, 0.3, 0.8);
  banner(five, team, 1.15, 2.0, 0.32, 0.3, 0.8);
  d.from(5, five);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.95, 1.55, -1.6, 0.35, 3.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** A small log workshop with a lean-to, a sawpit with a log over it, beams stacked by the door. */
function carpentersLodge(team: number): BuilderYardModel {
  const k = new Kit();
  // The lodge: log walls with a door on +z.
  const cx = -0.65;
  const cz = -0.6;
  const w = 2.3;
  const d = 1.9;
  for (let row = 0; row < 6; row++) {
    const y = 0.11 + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    for (const s of [-1, 1]) k.log('z', cz - d / 2 - 0.12, cz + d / 2 + 0.12, y, cx + (s * w) / 2, 0.11, c);
    k.log('x', cx - w / 2 - 0.12, cx + w / 2 + 0.12, y + 0.1, cz - d / 2, 0.11, c);
    if (y > 1.0) k.log('x', cx - w / 2 - 0.12, cx + w / 2 + 0.12, y + 0.1, cz + d / 2, 0.11, c);
    else {
      k.log('x', cx - w / 2 - 0.12, cx - 0.35, y + 0.1, cz + d / 2, 0.11, c);
      k.log('x', cx + 0.35, cx + w / 2 + 0.12, y + 0.1, cz + d / 2, 0.11, c);
    }
  }
  k.gable(d + 0.5, w + 0.4, 1.3, 0.9, SHINGLE, cx, cz, 'x');
  k.box(0.62, 1.0, 0.06, 0x3a2616, cx, 0.5, cz + d / 2 + 0.06);
  k.box(0.8, 0.12, 0.12, team, cx, 1.08, cz + d / 2 + 0.08);
  k.window(cx + 0.85, 0.75, cz + d / 2 + 0.12, 'z+', 0.4);
  toolRack(k, cx - 0.8, 1.05, cz + d / 2 + 0.12);
  // A lean-to on the east side over a log pile.
  for (const z of [-1.45, 0.25]) k.cyl(0.06, 1.3, TIMBER_DARK, 1.85, 0.65, z);
  k.box(1.3, 0.06, 1.9, SHINGLE, 1.25, 1.42, -0.6, [0, 0, 0.18]);
  logPile(k, 1.25, -0.6, 1.0);
  // The sawpit in front: a framed hole with a log across it.
  k.box(1.6, 0.04, 0.7, 0x3d2c1c, 0.4, 0.02, 1.15);
  for (const s of [-1, 1]) k.box(1.7, 0.12, 0.1, TIMBER_DARK, 0.4, 0.06, 1.15 + s * 0.38);
  k.log('x', -0.45, 1.25, 0.2, 1.15, 0.13, LOGS[0]);
  k.box(0.03, 0.9, 0.18, 0xb8c0c6, 0.75, 0.55, 1.15);
  planks(k, -1.35, 1.2, 1.1, 3);
  banner(k, team, cx - 0.85, 1.25, cz + d / 2 + 0.13, 0.3, 0.6);
  return { root: k.mesh() as Group };
}

/** A fenced works yard: a little stone-footed hut, a tall hoist with a beam, a mortar trough, stacked timber. */
function worksYard(team: number): BuilderYardModel {
  const k = new Kit();
  // A low rail fence round the back and sides.
  for (const [x0, z0, x1, z1] of [
    [-1.9, -1.6, 1.9, -1.6],
    [-1.9, -1.6, -1.9, 1.5],
    [1.9, -1.6, 1.9, 1.5],
  ] as const) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / 0.75));
    for (let i = 0; i <= n; i++)
      k.box(0.07, 0.75, 0.07, TIMBER_DARK, x0 + ((x1 - x0) * i) / n, 0.37, z0 + ((z1 - z0) * i) / n);
    for (const y of [0.35, 0.65])
      k.box(x1 === x0 ? 0.04 : len, 0.05, x1 === x0 ? len : 0.04, TIMBER, (x0 + x1) / 2, y, (z0 + z1) / 2);
  }
  // The hut: stone footing, plank walls, a shingle roof.
  const hx = -1.05;
  const hz = -0.85;
  k.box(1.5, 0.35, 1.2, STONE, hx, 0.17, hz);
  k.box(1.5, 0.03, 1.22, STONE_DARK, hx, 0.35, hz);
  k.box(1.44, 0.95, 1.14, PLANK, hx, 0.82, hz);
  for (let x = -0.65; x <= 0.66; x += 0.26) k.box(0.03, 0.95, 1.16, TIMBER_DARK, hx + x, 0.82, hz);
  k.gable(1.5, 1.8, 1.3, 0.7, SHINGLE, hx, hz, 'x');
  k.box(0.5, 0.85, 0.05, 0x3a2616, hx, 0.77, hz + 0.6);
  k.box(0.66, 0.1, 0.1, team, hx, 1.25, hz + 0.62);
  // The tall hoist lifting a beam, a mortar trough and stones beside it.
  hoist(k, 0.9, -0.9, 2.6);
  k.box(0.9, 0.25, 0.4, TIMBER_DARK, 0.6, 0.13, 0.35);
  k.box(0.8, 0.05, 0.3, 0xb8b2a6, 0.6, 0.26, 0.35);
  for (let i = 0; i < 4; i++)
    k.stone(0.14, 1.35, 0.13 + (i % 2) * 0.18, 0.1 + i * 0.18, i % 2 ? STONE : STONE_DARK);
  planks(k, -0.9, 0.95, 1.4, 5);
  sawhorse(k, 0.75, 1.05);
  k.add(new CylinderGeometry(0.17, 0.17, 0.42, 9), 0x8a5a34, [1.55, 0.21, 1.2]);
  pennant(k, team, 1.75, -1.4, 2.4);
  return { root: k.mesh() as Group };
}

export const BUILDER_YARD_VARIANTS: readonly BuilderYardVariant[] = [
  {
    id: 'timber-shed',
    name: 'Timber Shed',
    description:
      'An open shed over the workbench and tool racks, plank stacks and a hoist; each level shows the wood skill it opens. II a sawpit with a half-sawn log (Sawpits); III a timber-framed loft of seasoning boards (Timber Lofts); IV a stone footing, a guild sign and a treadwheel crane (Guild Tools); V a stone workshop under slate.',
    round: 1,
    levels: 5,
    build: timberShed,
  },
  {
    id: 'carpenters-lodge',
    name: "Carpenter's Lodge",
    description:
      'A small log workshop with tools on the wall and a lean-to over a log pile; a sawpit with a log across it and planks by the door.',
    round: 1,
    build: carpentersLodge,
  },
  {
    id: 'works-yard',
    name: 'Works Yard',
    description:
      'A fenced yard: a stone-footed plank hut, a tall hoist lifting a beam, a mortar trough with stones, stacked timber and a sawhorse.',
    round: 1,
    build: worksYard,
  },
  {
    id: 'builders-works',
    name: "Builders' Works",
    description:
      'The Timber Yard recipe for the builders: their house at the back and a practice house going up beside it, further along each level (ready-made build stages: timber stacked, the frame, the walls, the roof going on), a builder hammering at it. II someone sawing on trestles, timber and a ladder; III the lime pit being stirred; IV a treadwheel crane, its wheel turning and a stone swinging on the jib, the banner; V stone stacked, a workbench. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 2,
    levels: 5,
    build: buildersWorks,
  },
  {
    id: 'master-builders',
    name: "Master Builders' Yard",
    description:
      'Your Timber Shed on the bigger plot, with the builders’ real work round it: a practice house going up on the right, further each level (timber stacked, the frame, the walls, the roof on; ready-made build stages) with a builder hammering at it, a carrier walking timber over (II), a treadwheel crane turning (III), a smoking lime kiln and someone mixing mortar (IV), stone stacked and a second builder (V).',
    round: 3,
    levels: 5,
    build: masterBuilders,
  },
  {
    id: 'scaffold-tower',
    name: 'Scaffold Tower',
    description:
      'The builders practise on a stone tower that rises a storey every level inside its scaffolding, sheerlegs swinging blocks up (II on), finished with battlements and the banner at V; their lodge on the left (a cottage, then the bigger house, slate at V), a mason dressing stone and a carrier in the yard, a lime kiln (III).',
    round: 3,
    levels: 5,
    build: scaffoldTower,
  },
  {
    id: 'carpenters-shed',
    name: "Carpenters' Shed",
    description:
      'Timber Shed’s props kept and each level still opening its wood skill, on a better-built shed with someone at every prop and the tools moving: I posts with knee braces under a pent roof, the bench with a carpenter, racks, planks, logs, a man adzing a beam on the sawhorses, a log swinging on the hoist; II a tool room with its stove, the sawpit with a sawyer and the saw going up and down; III a jettied loft with a board bundle swinging from its beam, a seasoning rack, a carrier with planks; IV stone below, a treadwheel crane turning, a turner at a pole lathe, the guild sign; V a stone workshop under slate with carved gables and a cupola, a house frame going up with two men on it.',
    round: 4,
    levels: 5,
    build: carpentersShed,
  },
  {
    id: 'builders-arch',
    name: "Builders' Yard: The Arch",
    description:
      'Carpenters’ Shed turned into a builders’ yard (your note: "still too much like the wood work… one main prop that would set it apart"): the woodwork goes (no sawpit, no adzing, no log hoist, no lathe) and the right of the yard holds a stone arch going up: setting-out stakes and the first stones of two piers (I), the piers full height on a timber centring (II), the arch stones rising from both sides with a mason on his scaffold (III), closed with its keystone (IV), the centring struck and a finished gateway with a coping and the team’s banner (V). Cut stone by the bench, the brickworks at the front.',
    round: 9,
    levels: 5,
    build: (team) => carpentersShed(team, 'arch'),
  },
  {
    id: 'builders-house',
    name: "Builders' Yard: The House",
    description:
      'Carpenters’ Shed as a builders’ yard whose main piece is a stone house going up course by course: strings and stakes and the footings (I), walls knee-high in a scaffold (II), shoulder-high (III), window openings and a door lintel, two scaffold lifts, masons at the wall top (IV), roofed in red tile with gables, a chimney and the topping-out flag (V). A mortar trough and a man mixing, blocks waiting.',
    round: 9,
    levels: 5,
    build: (team) => carpentersShed(team, 'house'),
  },
  {
    id: 'builders-crane',
    name: "Builders' Yard: The Great Crane",
    description:
      'Carpenters’ Shed as a builders’ yard whose main piece is the lifting crane, the builders’ great machine, taller every level: sheerlegs over a windlass lifting a block (I), a mast with a turning jib and a windlass (II), the jib worked by a treadwheel (III), a bigger roofed treadwheel (IV), the mast on a stone foot (V); the block on its rope going up and down onto a stone wall that rises beside it.',
    round: 9,
    levels: 5,
    build: (team) => carpentersShed(team, 'crane'),
  },
];

// ---------------------------------------------------------------- round 3: the bigger plot
// (user on the Builder's Yard: "I like the 4 ideas, but let's think even more, like the added
// animations and buildings; if bigger maybe will help"). 5.6 x 4.6 m.

const BY_PLOT = { minX: -2.73, maxX: 2.73, minZ: -2.23, maxZ: 2.23 };

/** A lime kiln: a squat stone drum smoking at the top (lime for mortar). */
function limeKiln(k: Kit, x: number, z: number): void {
  k.cyl(0.45, 0.9, STONE, x, 0.45, z, undefined, 10);
  k.cyl(0.3, 0.1, 0x3a3028, x, 0.92, z, undefined, 10);
  k.box(0.3, 0.3, 0.06, 0xff8a3a, x, 0.2, z + 0.44);
  k.smoke(x, 1.0, z, 0xd8d4cc, 0.6);
}

function builder(k: Kit, team: number, job: YardJob, x: number, z: number, yaw: number, seed: number): void {
  k.attach(yardPerson({ job, look: 'labourer', x, z, yaw, seed, team }));
}

function masterBuilders(team: number): BuilderYardModel {
  const base = timberShed(team);
  base.root.position.set(-0.75, 0, -0.55);
  const root = new Group();
  root.add(base.root);
  const d = new Dressing();
  root.add(d.root);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), BY_PLOT, [-0.3, 0.6]));
  // The practice house going up on the right: timber stacked (I), the frame, the walls, the roof.
  const stage = (data: PrebuiltData, w: number): Object3D => {
    const o = readyBody(data, team, w, w * 0.9, { roof: SHINGLE_ROOFS });
    o.position.set(1.85, 0, -1.2);
    return o;
  };
  d.only(1, readyProp(LUMBER_DATA, team, 1.9, -1.3, 0.1, 1.2));
  d.only(2, stage(STAGE_A_DATA, 1.5));
  d.only(3, stage(STAGE_B_DATA, 1.5));
  d.from(4, stage(STAGE_C_DATA, 1.6));
  // Builders hammering at it (I on), a carrier with timber (II on), the crane (III on).
  const crew = new Kit();
  builder(crew, team, 'hammer', 1.85, -0.25, Math.PI, 1);
  d.from(1, crew);
  const carry = new Kit();
  carry.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-2.2, 1.4],
        [0.9, 1.4],
        [0.9, 0.2],
        [-0.4, 0.9],
      ],
      seed: 2,
      team,
    }),
  );
  d.from(2, carry);
  const crane = new Kit();
  treadwheelCrane(crane, 0.9, -0.2, -0.6);
  d.from(3, crane);
  // Lime kiln and mortar (IV), stone stacked and a second builder (V).
  const four = new Kit();
  limeKiln(four, 2.2, 1.4);
  builder(four, team, 'pickup', 1.5, 1.6, Math.PI / 2, 3);
  d.from(4, four);
  const five = new Kit();
  for (let i = 0; i < 6; i++)
    five.box(0.3, 0.2, 0.22, STONE, -2.2 + (i % 3) * 0.34, 0.1 + Math.floor(i / 3) * 0.2, 1.75);
  builder(five, team, 'hammer', -1.2, 1.4, Math.PI, 4);
  d.from(5, five);
  const done = d.done();
  return {
    root,
    setLevel: (l, up) => {
      base.setLevel?.(l, up);
      done.setLevel(l, up);
    },
  };
}

/** A stone tower rising a storey each level inside its scaffolding, a hoist lifting blocks. */
function scaffoldTower(team: number): BuilderYardModel {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), BY_PLOT, [-0.5, 0.5]));
  const tx = 1.3;
  const tz = -1.0;
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    const h = 0.4 + lv * 0.75;
    k.box(1.6, h, 1.6, STONE, tx, h / 2, tz);
    for (let y = 0.35; y < h; y += 0.35) k.box(1.62, 0.025, 1.62, STONE_DARK, tx, y, tz);
    k.box(0.4, 0.9, 0.05, 0x2a1d12, tx, 0.45, tz + 0.81);
    if (lv >= 3) k.window(tx, h - 0.5, tz + 0.81, 'z+', 0.4, STONE_DARK);
    if (lv < 5) scaffold(k, tx - 0.95, tx + 0.95, tz - 0.95, tz + 0.95, h + 0.6);
    else {
      for (let i = 0; i < 4; i++)
        for (const s of [-1, 1])
          k.box(0.3, 0.3, 0.3, STONE_LIGHT_B, tx - 0.6 + i * 0.4, h + 0.15, tz + s * 0.65);
      banner(k, team, tx, h - 0.1, tz + 0.83, 0.4, 0.9);
    }
    d.only(lv, k);
  }
  const lift = new Kit();
  hoistY(lift, tx - 1.3, tz + 0.7, 2.6);
  d.from(2, lift);
  // The builders' lodge on the left (a shed, then the house), the yard between.
  const lodge = (data: PrebuiltData, w: number, slate: boolean): Object3D => {
    const o = readyBody(data, team, w, w * 0.85, { roof: slate ? SLATE_ROOFS : SHINGLE_ROOFS });
    o.position.set(-1.6, 0, -1.1);
    return o;
  };
  d.when((l) => l <= 2, lodge(HOME_A_DATA, 1.6, false));
  d.when((l) => l >= 3 && l <= 4, lodge(HOME_B_DATA, 1.9, false));
  d.from(5, lodge(HOME_B_DATA, 1.95, true));
  const yard = new Kit();
  for (let i = 0; i < 6; i++)
    yard.box(0.3, 0.2, 0.22, STONE, -0.5 + (i % 3) * 0.34, 0.1 + Math.floor(i / 3) * 0.2, 1.1);
  builder(yard, team, 'pound', -0.2, 0.6, 0, 1);
  yard.attach(
    yardPerson({
      job: 'carry',
      look: 'carter',
      path: [
        [-0.4, 1.5],
        [0.3, 0.2],
        [0.6, -0.3],
        [-0.6, 0.4],
      ],
      seed: 2,
      team,
    }),
  );
  d.from(1, yard);
  const more = new Kit();
  limeKiln(more, -2.1, 1.3);
  builder(more, team, 'pickup', -1.5, 1.5, -Math.PI / 2, 3);
  d.from(3, more);
  d.from(2, prop('Workbench', 2.1, 1.4, -Math.PI / 2, 0.5));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

const STONE_LIGHT_B = 0xb8b2a6;

/** Sheerlegs lifting a stone block (yardKit hoist with a block load). */
function hoistY(k: Kit, x: number, z: number, h: number): void {
  yardHoist(k, x, z, h, (g, y) => g.box(0.3, 0.22, 0.22, STONE_LIGHT_B, 0, y - 0.12, 0));
}
