/**
 * Builder's Yard options: where building is studied (better levels, fences,
 * roads) and builders are trained. Every option keeps its walls and props
 * inside the sim footprint (4.0 x 3.4 m, `BUILDING_DEFS.builderYard`), has
 * its door or open side on +z and shows the team color. Stacked timber,
 * a hoist and tools tell it apart from a house.
 */
import { CylinderGeometry, type Group, TorusGeometry } from 'three';
import {
  banner,
  GLOW,
  IRON,
  Kit,
  LOGS,
  SHINGLE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import type { VariantMeta } from './types';

export interface BuilderYardModel {
  root: Group;
}

export interface BuilderYardVariant extends VariantMeta {
  build(teamColor: number): BuilderYardModel;
}

const PLANK = 0xb08a58;
const ROPE = 0xc9b48a;

/** A stack of sawn planks along x, `n` high, at (x, z). */
function planks(k: Kit, x: number, z: number, len: number, n: number): void {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++)
      k.box(len, 0.06, 0.2, i % 2 ? PLANK : TIMBER_FRESH, x, 0.08 + i * 0.07, z - 0.22 + j * 0.22);
  for (const dx of [-len / 2 + 0.15, len / 2 - 0.15]) k.box(0.1, 0.06, 0.7, TIMBER_DARK, x + dx, 0.03, z);
}

/** A pile of logs along x at (x, z). */
function logPile(k: Kit, x: number, z: number, len: number): void {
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
function sawhorse(k: Kit, x: number, z: number): void {
  for (const dx of [-0.35, 0.35])
    for (const s of [-1, 1]) k.box(0.05, 0.62, 0.05, TIMBER_DARK, x + dx, 0.3, z + s * 0.1, [s * 0.35, 0, 0]);
  k.box(0.8, 0.06, 0.06, TIMBER_DARK, x, 0.58, z);
  k.log('x', x - 0.6, x + 0.6, 0.72, z, 0.1, LOGS[1]);
  k.box(0.02, 0.22, 0.4, 0xb8c0c6, x + 0.1, 0.9, z, [0, 0, 0.2]);
}

/** A tool rack on a wall facing +z: saws, an axe, a mallet. */
function toolRack(k: Kit, x: number, y: number, z: number): void {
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
function pennant(k: Kit, team: number, x: number, z: number, h: number): void {
  k.cyl(0.035, h, TIMBER_DARK, x, h / 2, z);
  k.box(0.5, 0.28, 0.02, team, x + 0.27, h - 0.2, z);
}

// ---------------------------------------------------------------- styles

/** An open timber shed over the workbench, plank stacks and logs, a hoist at the side. */
function timberShed(team: number): BuilderYardModel {
  const k = new Kit();
  // The shed: six posts, a pent roof sloping back.
  for (const x of [-1.8, -0.2, 1.4])
    for (const z of [-1.4, 0.2]) k.cyl(0.08, z < 0 ? 2.0 : 2.3, TIMBER_DARK, x, z < 0 ? 1.0 : 1.15, z);
  k.box(3.6, 0.1, 0.12, TIMBER, -0.2, 2.3, 0.2);
  k.box(3.6, 0.1, 0.12, TIMBER, -0.2, 2.0, -1.4);
  k.box(3.8, 0.08, 2.0, SHINGLE, -0.2, 2.2, -0.6, [-0.19, 0, 0]);
  k.box(3.8, 0.12, 0.05, team, -0.2, 2.25, 0.36);
  // Back wall of planks, the tool rack on it.
  k.box(3.6, 1.9, 0.06, PLANK, -0.2, 0.95, -1.48);
  for (let x = -1.9; x <= 1.5; x += 0.3) k.box(0.03, 1.9, 0.07, TIMBER_DARK, x, 0.95, -1.47);
  toolRack(k, -1.0, 1.5, -1.43);
  toolRack(k, 0.6, 1.5, -1.43);
  // A workbench with a plane and a lantern.
  k.box(1.4, 0.08, 0.5, TIMBER, -0.6, 0.75, -0.9);
  for (const dx of [-0.6, 0.6])
    for (const dz of [-0.2, 0.2]) k.box(0.07, 0.75, 0.07, TIMBER_DARK, -0.6 + dx, 0.37, -0.9 + dz);
  k.box(0.25, 0.08, 0.08, TIMBER_FRESH, -0.4, 0.83, -0.9);
  k.box(0.1, 0.14, 0.1, GLOW, -1.1, 0.86, -0.9);
  sawhorse(k, 0.7, -0.6);
  planks(k, -1.1, 1.05, 1.5, 4);
  logPile(k, 0.6, 1.1, 1.4);
  hoist(k, 1.3, 0.95, 1.9);
  pennant(k, team, -1.85, 1.4, 2.2);
  return { root: k.mesh() as Group };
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
      'An open shed with a pent roof over the workbench and tool racks, plank stacks and a log pile out front, an A-frame hoist at the side.',
    round: 1,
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
];
