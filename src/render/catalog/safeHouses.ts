/**
 * Safe House (user, 2026-12-26: "a place for the people to run when there is an attack, has a lot
 * of health so it will guard the people"; sim/systems/alarm.ts sends them in on the bell). Options
 * for the Design Lab: each reads at a glance as a strongroom (thick walls, a heavy door, no big
 * windows), small beside the hall. Fits the Safe House footprint (±1.9 × ±1.7 m, door toward +z).
 * `setSheltering` shows people are inside: the door shut and barred, a light in the slits.
 */
import { CylinderGeometry, type Object3D } from 'three';
import {
  GLOW,
  IRON,
  Kit,
  LOGS,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import type { VariantMeta } from './types';

export interface SafeHouseModel {
  root: Object3D;
  /** People inside (true): the door barred and the slits lit. */
  setSheltering(on: boolean): void;
}

export interface SafeHouseVariant extends VariantMeta {
  build(teamColor: number): SafeHouseModel;
}

const TURF = 0x5a7a3a;
const EARTH = 0x7a6248;

/** The barred door and the lit slits, shown while people shelter inside. */
function shelterParts(doorZ: number, doorY: number, slits: readonly [number, number, number][]): Kit {
  const k = new Kit();
  k.box(0.9, 0.08, 0.08, IRON, 0, doorY, doorZ + 0.08);
  for (const [x, y, z] of slits) k.box(0.08, 0.26, 0.04, GLOW, x, y, z);
  return k;
}

function finish(k: Kit, shelter: Kit): SafeHouseModel {
  const root = k.mesh();
  const lit = shelter.mesh();
  lit.visible = false;
  root.add(lit);
  return {
    root,
    setSheltering(on) {
      lit.visible = on;
    },
  };
}

/** Stone Strongroom: a squat block of dressed stone, arrow slits, an iron-strapped door, slate roof. */
function stoneStrongroom(team: number): SafeHouseModel {
  const k = new Kit();
  k.box(3.6, 0.3, 3.2, STONE_DARK, 0, 0.15, 0);
  k.box(3.3, 2.0, 2.9, STONE, 0, 1.3, 0);
  // Courses of stone, so it reads as masonry.
  for (let y = 0.7; y < 2.3; y += 0.4) k.box(3.34, 0.04, 2.94, STONE_LIGHT, 0, y, 0);
  // Corner buttresses.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.4, 2.1, 0.4, STONE_DARK, sx * 1.62, 1.2, sz * 1.42);
  k.gable(3.6, 3.2, 2.3, 0.7, SLATE, 0, 0, 'x');
  // Heavy door with iron straps, a team shield over it.
  k.box(0.9, 1.3, 0.12, TIMBER_DARK, 0, 0.95, 1.48);
  for (const y of [0.55, 0.95, 1.35]) k.box(0.95, 0.06, 0.04, IRON, 0, y, 1.55);
  k.box(0.5, 0.5, 0.05, team, 0, 1.95, 1.47);
  // Arrow slits.
  const slits: [number, number, number][] = [];
  for (const x of [-1.05, 1.05]) {
    k.box(0.1, 0.32, 0.04, 0x1e1712, x, 1.5, 1.47);
    slits.push([x, 1.5, 1.49]);
  }
  return finish(k, shelterParts(1.48, 0.95, slits));
}

/** Log Blockhouse: thick logs, an upper storey jutting out over the ground floor, loopholes. */
function logBlockhouse(team: number): SafeHouseModel {
  const k = new Kit();
  k.box(3.4, 0.25, 3.0, STONE_DARK, 0, 0.12, 0);
  // Ground floor: logs crossing at the corners.
  for (let i = 0; i < 5; i++) {
    const y = 0.4 + i * 0.3;
    for (const z of [-1.3, 1.3]) k.log('x', -1.6, 1.6, y, z, 0.15, LOGS[(i + 1) % 3] ?? TIMBER);
    for (const x of [-1.5, 1.5]) k.log('z', -1.4, 1.4, y + 0.15, x, 0.15, LOGS[i % 3] ?? TIMBER);
  }
  // Upper storey, wider, on its beams.
  for (const x of [-1.2, 0, 1.2]) k.box(0.18, 0.18, 3.5, TIMBER_DARK, x, 1.95, 0);
  k.box(3.7, 0.9, 3.3, LOGS[0], 0, 2.5, 0);
  for (let y = 2.15; y < 2.95; y += 0.22) k.box(3.74, 0.03, 3.34, TIMBER_DARK, 0, y, 0);
  k.cone(2.7, 1.1, SHINGLE, 0, 3.5, 0, 4);
  const slits: [number, number, number][] = [];
  for (const x of [-1.1, 0, 1.1]) {
    k.box(0.1, 0.22, 0.04, 0x1e1712, x, 2.5, 1.66);
    slits.push([x, 2.5, 1.68]);
  }
  k.box(0.85, 1.2, 0.12, TIMBER_DARK, 0, 0.85, 1.42);
  for (const y of [0.5, 1.2]) k.box(0.9, 0.06, 0.04, IRON, 0, y, 1.5);
  k.box(0.7, 0.35, 0.05, team, 0, 2.95, 1.66);
  return finish(k, shelterParts(1.42, 0.85, slits));
}

/** Earth Refuge: a mound of earth and turf on stone walls, a stone-framed door dug into the front. */
function earthRefuge(team: number): SafeHouseModel {
  const k = new Kit();
  // The mound: earth banks round low stone walls, turf over the top.
  k.box(3.6, 0.9, 3.2, STONE_DARK, 0, 0.45, 0);
  k.add(new CylinderGeometry(1.3, 2.0, 1.2, 8), EARTH, [0, 1.4, 0], [0, Math.PI / 8, 0]);
  k.add(new CylinderGeometry(0.2, 1.35, 0.7, 8), TURF, [0, 2.35, 0], [0, Math.PI / 8, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.stone(0.22, Math.cos(a) * 1.75, 0.2, Math.sin(a) * 1.5, i % 2 ? STONE : STONE_DARK);
  }
  // The way in: a stone-framed door in a cut through the bank.
  for (const x of [-0.6, 0.6]) k.box(0.3, 1.3, 0.5, STONE_LIGHT, x, 0.65, 1.45);
  k.box(1.5, 0.3, 0.55, STONE_LIGHT, 0, 1.4, 1.45);
  k.box(0.85, 1.2, 0.1, TIMBER_DARK, 0, 0.6, 1.5);
  k.box(0.9, 0.06, 0.04, IRON, 0, 0.9, 1.56);
  // A smoke hole and a team pennant on a pole in the turf.
  k.cyl(0.18, 0.3, STONE, 0.5, 2.6, -0.3);
  k.smoke(0.5, 2.8, -0.3, 0x9a948a, 0.6);
  k.cyl(0.04, 1.4, TIMBER, -0.6, 3.0, 0.2);
  k.box(0.5, 0.3, 0.03, team, -0.33, 3.5, 0.2);
  return finish(k, shelterParts(1.5, 0.9, [[0, 1.4, 1.75]]));
}

export const SAFE_HOUSE_VARIANTS: readonly SafeHouseVariant[] = [
  {
    id: 'stone-strongroom',
    name: 'Stone Strongroom',
    description:
      'A squat block of dressed stone with corner buttresses, arrow slits and an iron-strapped door under your shield, a slate roof. When people shelter inside, the door is barred and the slits glow.',
    round: 1,
    build: stoneStrongroom,
  },
  {
    id: 'log-blockhouse',
    name: 'Log Blockhouse',
    description:
      'Thick logs crossing at the corners, an upper storey jutting out over the ground floor with loopholes, a steep shingle cap and your colours over the door. Barred and lit when people shelter inside.',
    round: 1,
    build: logBlockhouse,
  },
  {
    id: 'earth-refuge',
    name: 'Earth Refuge',
    description:
      'A mound of earth and turf over low stone walls, a stone-framed door dug into the front, a smoke hole and a pennant in your colour on top. Barred and lit when people shelter inside.',
    round: 1,
    build: earthRefuge,
  },
];
