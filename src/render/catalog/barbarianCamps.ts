/**
 * Barbarian camps (user, 2026-12-26: barbarians "that don't really build much, a small base, they
 * just gather stuff"; sim/barbarians.ts): the store a camp keeps its plunder and gatherings in.
 * Rough, not a town: hides, stakes and turf, a fire, and the goods heaped in the open (the heap
 * grows with what the camp holds, the bounty you take when you burn it). Fits the storehouse
 * footprint (±2.2 × ±1.85 m, door toward +z).
 */
import { ConeGeometry, CylinderGeometry, type Object3D, SphereGeometry } from 'three';
import { Kit, LOGS, STONE, STONE_DARK, TIMBER, TIMBER_DARK } from './levelKit';
import type { VariantMeta } from './types';

export interface BarbarianCampModel {
  root: Object3D;
  /** Shows how much the camp holds (0–1 of a full heap). */
  setStock(fill: number): void;
}

export interface BarbarianCampVariant extends VariantMeta {
  build(teamColor: number): BarbarianCampModel;
}

const HIDE = 0x8a6a4a;
const HIDE_DARK = 0x6a4e34;
const TURF = 0x5a7a3a;
const SACK = 0xc9b48a;
const BONE = 0xe8dcc0;
const EMBER = 0xff8a3a;

/** The goods heap: logs, sacks, a crate and stones, in a group that grows with the stock. */
function heap(): Kit {
  const g = new Kit();
  for (let i = 0; i < 4; i++)
    g.log(
      'x',
      -0.5,
      0.5,
      0.12 + Math.floor(i / 2) * 0.22,
      -0.2 + (i % 2) * 0.24,
      0.11,
      LOGS[i % 3] ?? TIMBER,
    );
  g.add(new CylinderGeometry(0.16, 0.2, 0.36, 8), SACK, [0.55, 0.18, 0.1]);
  g.add(new CylinderGeometry(0.15, 0.19, 0.32, 8), SACK, [0.62, 0.16, -0.25]);
  g.box(0.4, 0.32, 0.36, TIMBER, -0.75, 0.16, 0.1, [0, 0.3, 0]);
  for (let i = 0; i < 3; i++) g.stone(0.13, -0.3 + i * 0.25, 0.1, 0.45, i % 2 ? STONE : STONE_DARK);
  g.add(new SphereGeometry(0.08, 6, 4), 0xe2b64a, [0.2, 0.42, 0.0]);
  return g;
}

/** A fire pit with stones round it and a thread of smoke. */
function firePit(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.stone(0.1, x + Math.cos(a) * 0.32, 0.06, z + Math.sin(a) * 0.32, STONE_DARK);
  }
  k.add(new ConeGeometry(0.18, 0.3, 6), EMBER, [x, 0.15, z]);
  k.smoke(x, 0.3, z, 0x7a746c, 0.7);
}

/** A totem: a pole with a skull, rags in the team colour. */
function totem(k: Kit, team: number, x: number, z: number): void {
  k.cyl(0.07, 2.4, TIMBER_DARK, x, 1.2, z, undefined, 6);
  k.add(new SphereGeometry(0.14, 7, 5), BONE, [x, 2.5, z]);
  for (const s of [-1, 1])
    k.add(new ConeGeometry(0.04, 0.3, 4), BONE, [x + s * 0.15, 2.62, z], [0, 0, -s * 0.9]);
  k.box(0.04, 0.6, 0.3, team, x + 0.08, 1.9, z, [0, 0, 0.1]);
  k.box(0.04, 0.45, 0.22, team, x - 0.08, 1.4, z + 0.05, [0, 0, -0.12]);
}

/** A hide tent: a cone of skins on poles, the poles sticking out at the top. */
function hideTent(k: Kit, x: number, z: number, r: number, c: number): void {
  k.add(new ConeGeometry(r, r * 1.7, 8), c, [x, (r * 1.7) / 2, z]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    k.beam(
      [x + Math.cos(a) * r * 0.9, 0, z + Math.sin(a) * r * 0.9],
      [x - Math.cos(a) * 0.12, r * 1.95, z - Math.sin(a) * 0.12],
      0.04,
      TIMBER_DARK,
    );
  }
  k.box(0.35, 0.55, 0.04, 0x2a1d12, x, 0.28, z + r * 0.62, [0.5, 0, 0]);
}

function finish(k: Kit, heapKit: Kit, x: number, z: number): BarbarianCampModel {
  const root = k.mesh();
  const pile = heapKit.mesh();
  pile.position.set(x, 0, z);
  root.add(pile);
  return {
    root,
    setStock: (fill) => {
      const s = 0.45 + 0.75 * Math.max(0, Math.min(1, fill));
      pile.scale.setScalar(s);
    },
  };
}

/** Hide Tents: two tents of skins, a fire pit, a skull totem, the plunder heaped in the open. */
function hideTents(team: number): BarbarianCampModel {
  const k = new Kit();
  k.box(4.2, 0.03, 3.4, 0x8a7458, 0, 0.015, 0);
  hideTent(k, -1.3, -0.8, 0.85, HIDE);
  hideTent(k, 0.4, -1.0, 0.7, HIDE_DARK);
  firePit(k, -0.3, 0.6);
  totem(k, team, 1.75, 1.35);
  // A drying rack with a hide stretched on it.
  for (const s of [-1, 1]) k.box(0.06, 1.2, 0.06, TIMBER_DARK, 1.5 + s * 0.45, 0.6, -0.9);
  k.box(1.0, 0.05, 0.05, TIMBER_DARK, 1.5, 1.15, -0.9);
  k.box(0.8, 0.7, 0.03, HIDE, 1.5, 0.75, -0.9);
  return finish(k, heap(), 1.0, 0.4);
}

/** Log Stockade: a ring of sharpened stakes round a lean-to and the heap, a gap for a gate. */
function logStockade(team: number): BarbarianCampModel {
  const k = new Kit();
  k.box(4.2, 0.03, 3.4, 0x7a6448, 0, 0.015, 0);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * 2.05;
    const z = Math.sin(a) * 1.65;
    if (z > 1.2 && Math.abs(x) < 0.6) continue; // the way in
    const h = 1.1 + ((i * 37) % 5) * 0.08;
    k.cyl(0.09, h, LOGS[i % 3] ?? TIMBER, x, h / 2, z, undefined, 6);
    k.add(new ConeGeometry(0.09, 0.22, 6), LOGS[i % 3] ?? TIMBER, [x, h + 0.1, z]);
  }
  // The lean-to against the back.
  for (const s of [-1, 1]) k.box(0.08, 1.3, 0.08, TIMBER_DARK, s * 0.8, 0.65, -0.4);
  k.box(1.9, 0.06, 1.2, HIDE_DARK, 0, 1.0, -0.85, [0.45, 0, 0]);
  firePit(k, 0.9, 0.5);
  totem(k, team, -0.75, 1.45);
  return finish(k, heap(), -0.6, 0.35);
}

/** Raider Longhouse: a low turf-roofed hut, antlers over the door, the heap and a fire outside. */
function raiderLonghouse(team: number): BarbarianCampModel {
  const k = new Kit();
  k.box(4.2, 0.03, 3.4, 0x857055, 0, 0.015, 0);
  // Low walls of logs, the turf roof down to the ground at the sides.
  for (let i = 0; i < 3; i++) k.log('x', -1.5, 1.5, 0.15 + i * 0.22, -0.7, 0.12, LOGS[i % 3] ?? TIMBER);
  for (let i = 0; i < 3; i++) k.log('x', -1.5, 1.5, 0.15 + i * 0.22, -1.6, 0.12, LOGS[(i + 1) % 3] ?? TIMBER);
  k.gable(1.4, 3.2, 0.7, 0.75, TURF, 0, -1.15, 'x');
  k.box(0.45, 0.55, 0.04, 0x2a1d12, 0, 0.3, -0.62);
  for (const s of [-1, 1]) {
    k.add(new CylinderGeometry(0.025, 0.035, 0.45, 5), BONE, [s * 0.18, 1.0, -0.6], [0, 0, -s * 0.7]);
    k.add(new CylinderGeometry(0.02, 0.025, 0.2, 5), BONE, [s * 0.28, 1.15, -0.6], [0, 0, -s * 0.1]);
  }
  k.box(0.5, 0.3, 0.03, team, 0, 0.75, -0.6);
  firePit(k, -1.2, 0.7);
  totem(k, team, 1.75, 1.3);
  return finish(k, heap(), 0.6, 0.6);
}

export const BARBARIAN_CAMP_VARIANTS: readonly BarbarianCampVariant[] = [
  {
    id: 'hide-tents',
    name: 'Hide Tents',
    description:
      'Two tents of skins on poles, a fire pit with smoke, a drying rack with a hide, a skull totem with rags in their colour, and the plunder heaped in the open (logs, sacks, a crate, stones, a glint of gold): the heap grows with what the camp holds.',
    round: 1,
    build: hideTents,
  },
  {
    id: 'log-stockade',
    name: 'Log Stockade',
    description:
      'A ring of sharpened stakes with a gap for a way in, a hide lean-to at the back, a fire and the skull totem, the plunder heaped inside.',
    round: 1,
    build: logStockade,
  },
  {
    id: 'raider-longhouse',
    name: 'Raider Longhouse',
    description:
      'A low log hut under a turf roof, antlers and a red cloth over the door, a fire and the totem outside, the plunder heaped by the door.',
    round: 1,
    build: raiderLonghouse,
  },
];
