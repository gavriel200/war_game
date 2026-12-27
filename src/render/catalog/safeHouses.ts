/**
 * Safe House (user, 2026-12-26: "a place for the people to run when there is an attack, has a lot
 * of health so it will guard the people"; sim/systems/alarm.ts sends them in on the bell). Options
 * for the Design Lab: each reads at a glance as a strongroom (thick walls, a heavy door, no big
 * windows), small beside the hall. Fits the Safe House footprint (±1.9 × ±1.7 m, door toward +z).
 * `setSheltering` shows people are inside: the door shut and barred, a light in the slits.
 */
import { CylinderGeometry, Group, type Object3D } from 'three';
import {
  GLOW,
  GOLD,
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
  /** The building's level (I–III): round-2 looks grow with it; round-1 looks stay as they are. */
  setLevel?(level: number): void;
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

// ---------------------------------------------------------------- round 2 (lab note, 2026-12-27:
// "add some evolutions to it and make it more distinct and understandable that it's this"): three
// stages each (I timber, II on a stone footing, III all stone, matching the upgrades), and one sign
// they all share so a Safe House reads at a glance: a board over the door painted with a pale house
// sheltering three people, lanterns either side.

const PALE = 0xf2ead8;

/** The shelter sign: a board in your colour with a house and three heads, lanterns either side. */
function shelterSign(k: Kit, team: number, y: number, z: number): void {
  k.box(1.1, 0.72, 0.06, TIMBER_DARK, 0, y, z);
  k.box(1.0, 0.62, 0.03, team, 0, y, z + 0.035);
  // A pale roof over three little people (heads and bodies): shelter, read from afar.
  k.beam([-0.36, y + 0.04, z + 0.06], [0, y + 0.24, z + 0.06], 0.07, PALE);
  k.beam([0, y + 0.24, z + 0.06], [0.36, y + 0.04, z + 0.06], 0.07, PALE);
  for (const x of [-0.15, 0, 0.15]) {
    k.box(0.07, 0.07, 0.02, PALE, x, y - 0.02, z + 0.06);
    k.box(0.1, 0.13, 0.02, PALE, x, y - 0.14, z + 0.06);
  }
  for (const x of [-0.65, 0.65]) {
    k.box(0.05, 0.3, 0.05, IRON, x, y + 0.05, z + 0.05);
    k.box(0.14, 0.18, 0.14, GLOW, x, y - 0.15, z + 0.1);
  }
}

/** Three stage meshes and the shelter dressing, shown by level. */
function staged(stages: readonly Kit[], shelter: Kit): SafeHouseModel {
  const root = new Group();
  const meshes = stages.map((k) => {
    const m = k.mesh();
    root.add(m);
    return m;
  });
  const lit = shelter.mesh();
  lit.visible = false;
  root.add(lit);
  const show = (level: number): void => {
    const i = Math.min(Math.max(level, 1), stages.length) - 1;
    meshes.forEach((m, j) => (m.visible = j === i));
  };
  show(1);
  return {
    root,
    setSheltering(on) {
      lit.visible = on;
    },
    setLevel: show,
  };
}

/**
 * Shelter Tower (picked; lab note 2026-12-27: "improve it a bit, more detail, nicer looking; remove
 * the chimney"): a squat round tower, the shelter sign over its heavy door. I upright logs bound
 * with iron under a timber hoarding and shingles; II a stone ground floor in coursed blocks, the
 * hoarding above, slate; III all stone with a battered foot, a corbelled parapet and a slate turret
 * roof. Water barrels, grain sacks and firewood by the door: what the people inside will need.
 */
function shelterTower(team: number): SafeHouseModel {
  const STONES = [STONE_LIGHT, STONE, 0xc9c5bb, STONE_LIGHT] as const;
  /** Coursed stone blocks round a drum of radius r from y0 to y1, each course offset by half a block. */
  const coursed = (k: Kit, r: number, y0: number, y1: number): void => {
    k.add(new CylinderGeometry(r, r, y1 - y0, 16), 0x8f8a80, [0, (y0 + y1) / 2, 0], undefined, 0);
    const n = Math.round((Math.PI * 2 * r) / 0.55);
    let row = 0;
    for (let y = y0 + 0.17; y < y1 - 0.1; y += 0.36, row++)
      for (let i = 0; i < n; i++) {
        const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2;
        // Leave the doorway clear.
        if (Math.cos(a) > 0.93 && y < 1.75) continue;
        const w = 0.46 + ((i * 7 + row * 3) % 4) * 0.03;
        const c = STONES[(i * 5 + row * 3) % 4] ?? STONE;
        k.box(w, 0.31, 0.1, c, Math.sin(a) * (r + 0.03), y, Math.cos(a) * (r + 0.03), [0, a, 0]);
      }
  };
  /** A timber hoarding: a gallery jutting out on brackets, planked, with loopholes. */
  const hoarding = (k: Kit, r: number, y: number): void => {
    const out = r + 0.3;
    k.add(new CylinderGeometry(out, out, 0.75, 16), TIMBER, [0, y + 0.375, 0], undefined, 0.08);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const s = Math.sin(a);
      const c = Math.cos(a);
      k.box(0.05, 0.75, 0.05, TIMBER_DARK, s * (out + 0.02), y + 0.375, c * (out + 0.02), [0, a, 0]);
      k.beam([s * (r - 0.02), y - 0.5, c * (r - 0.02)], [s * out, y + 0.02, c * out], 0.09, TIMBER_DARK);
      if (i % 4 === 2)
        k.box(0.08, 0.26, 0.04, 0x1e1712, s * (out + 0.03), y + 0.42, c * (out + 0.03), [0, a, 0]);
    }
    k.add(new CylinderGeometry(out + 0.04, out + 0.04, 0.08, 16), TIMBER_DARK, [0, y + 0.02, 0]);
  };
  /** A pennant in your colour on a mast over a roof's point. */
  const pennant = (k: Kit, y: number): void => {
    k.cyl(0.04, 0.9, TIMBER_DARK, 0, y + 0.45, 0, undefined, 6);
    k.add(new CylinderGeometry(0.08, 0.08, 0.08, 8), GOLD, [0, y + 0.92, 0]);
    k.box(0.55, 0.24, 0.02, team, 0.3, y + 0.75, 0, [0, 0, -0.08]);
  };
  /** The door: heavy planks with iron straps and studs, a stone arch on the stone stages, a step. */
  const door = (k: Kit, r: number, stone: boolean): void => {
    const z = r + 0.04;
    k.box(1.1, 0.12, 0.5, STONE_LIGHT, 0, 0.06, z + 0.15);
    k.box(0.85, 1.4, 0.14, TIMBER_DARK, 0, 0.82, z);
    for (const y of [0.45, 0.85, 1.25]) k.box(0.9, 0.06, 0.04, IRON, 0, y, z + 0.08);
    for (const x of [-0.28, 0, 0.28])
      for (const y of [0.65, 1.05]) k.box(0.05, 0.05, 0.03, IRON, x, y, z + 0.09);
    k.box(0.08, 0.08, 0.06, IRON, 0.3, 0.85, z + 0.1);
    if (stone)
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI * (i / 6);
        k.box(
          0.2,
          0.26,
          0.2,
          i % 2 ? STONE_LIGHT : STONE,
          Math.cos(a) * 0.55,
          1.5 + Math.sin(a) * 0.4,
          z + 0.02,
          [0, 0, a - Math.PI / 2],
        );
      }
    else {
      for (const x of [-0.5, 0.5]) k.box(0.14, 1.65, 0.14, TIMBER, x, 0.82, z + 0.03);
      k.box(1.2, 0.16, 0.18, TIMBER, 0, 1.62, z + 0.03);
    }
  };
  /** What the people inside will need: water barrels, grain sacks, firewood against the wall. */
  const supplies = (k: Kit, r: number): void => {
    for (const [x, z] of [
      [-0.95, r + 0.2],
      [-1.35, r - 0.25],
    ] as const) {
      k.cyl(0.22, 0.55, TIMBER, x, 0.28, z, undefined, 10);
      for (const dy of [0.1, 0.45]) k.cyl(0.235, 0.04, IRON, x, dy, z, undefined, 10);
      k.cyl(0.2, 0.02, 0x5a86b0, x, 0.56, z, undefined, 10);
    }
    for (const [x, z, s] of [
      [0.95, r + 0.25, 1],
      [1.25, r + 0.05, 0.9],
      [1.05, r + 0.15, 0.8],
    ] as const)
      k.add(new CylinderGeometry(0.15 * s, 0.2 * s, 0.38 * s, 8), 0xd8c49a, [
        x,
        0.19 * s + (s < 0.85 ? 0.3 : 0),
        z,
      ]);
    // Split firewood stacked against the right side.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 4 - row; i++) {
        const a = 1.25 + (i - (3 - row) / 2) * 0.13;
        k.cyl(
          0.08,
          0.55,
          LOGS[(i + row) % 3] ?? TIMBER,
          Math.sin(a) * (r + 0.2),
          0.09 + row * 0.15,
          Math.cos(a) * (r + 0.2),
          [Math.PI / 2, a, 0],
        );
      }
  };
  const tower = (stage: number): Kit => {
    const k = new Kit();
    const r = 1.45 + stage * 0.05;
    const h = 2.3 + stage * 0.5;
    // A footing of fieldstones, wider at the bottom (battered) once it is all stone.
    k.add(
      new CylinderGeometry(r + 0.12, r + (stage === 3 ? 0.4 : 0.25), stage === 3 ? 0.7 : 0.3, 16),
      STONE_DARK,
      [0, stage === 3 ? 0.35 : 0.15, 0],
    );
    if (stage === 1) {
      k.add(
        new CylinderGeometry(r - 0.1, r - 0.1, h, 14),
        LOGS[1] ?? TIMBER,
        [0, h / 2 + 0.2, 0],
        undefined,
        0,
      );
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        if (Math.cos(a) > 0.95) continue;
        k.cyl(0.19, h, LOGS[i % 3] ?? TIMBER, Math.sin(a) * r, h / 2 + 0.2, Math.cos(a) * r);
      }
      for (const y of [0.8, h - 0.2])
        k.add(new CylinderGeometry(r + 0.2, r + 0.2, 0.08, 16, 1, true), IRON, [0, y, 0], undefined, 0);
      hoarding(k, r, h + 0.2);
      k.cone(r + 0.62, 1.5, SHINGLE, 0, h + 0.95 + 0.75, 0, 12);
      pennant(k, h + 2.45);
    } else if (stage === 2) {
      const stoneH = h * 0.6;
      coursed(k, r, 0.2, stoneH + 0.2);
      k.add(
        new CylinderGeometry(r - 0.02, r - 0.02, h - stoneH, 16),
        LOGS[0],
        [0, stoneH + (h - stoneH) / 2 + 0.2, 0],
        undefined,
        0,
      );
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        k.box(
          0.08,
          h - stoneH,
          0.06,
          TIMBER_DARK,
          Math.sin(a) * r,
          stoneH + (h - stoneH) / 2 + 0.2,
          Math.cos(a) * r,
          [0, a, 0],
        );
      }
      hoarding(k, r, h + 0.2);
      k.cone(r + 0.62, 1.6, SLATE, 0, h + 0.95 + 0.8, 0, 12);
      pennant(k, h + 2.55);
    } else {
      coursed(k, r, 0.2, h + 0.2);
      // A corbelled parapet: a ring of corbels, then merlons, a slate turret roof rising inside.
      const top = h + 0.2;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        k.box(0.2, 0.28, 0.3, STONE_LIGHT, Math.sin(a) * (r + 0.1), top - 0.1, Math.cos(a) * (r + 0.1), [
          0,
          a,
          0,
        ]);
      }
      k.add(new CylinderGeometry(r + 0.22, r + 0.22, 0.3, 16), STONE, [0, top + 0.15, 0]);
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        k.box(0.38, 0.4, 0.26, STONE_LIGHT, Math.sin(a) * (r + 0.12), top + 0.5, Math.cos(a) * (r + 0.12), [
          0,
          a,
          0,
        ]);
      }
      k.add(new CylinderGeometry(r - 0.35, r - 0.35, 0.7, 14), STONE, [0, top + 0.5, 0]);
      k.cone(r - 0.1, 1.7, SLATE, 0, top + 1.7, 0, 12);
      k.add(new CylinderGeometry(r - 0.1, r - 0.1, 0.06, 12), TIMBER_DARK, [0, top + 0.86, 0]);
      pennant(k, top + 2.5);
    }
    // Arrow slits round the body.
    for (const a of [-1.1, -0.6, 0.6, 1.1, 2.2, -2.2]) {
      const y = stage === 1 ? 1.9 : 1.95;
      k.box(0.1, 0.36, 0.06, 0x1e1712, Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05), [0, a, 0]);
    }
    door(k, r, stage > 1);
    shelterSign(k, team, 2.3, r + 0.1);
    supplies(k, r);
    return k;
  };
  // Sheltering: the door barred, the front slits lit (deep enough to show on every stage).
  const lit = new Kit();
  lit.box(1.0, 0.09, 0.3, IRON, 0, 0.85, 1.65);
  for (const a of [-1.1, -0.6, 0.6, 1.1])
    lit.box(0.08, 0.3, 0.26, GLOW, Math.sin(a) * 1.58, 1.93, Math.cos(a) * 1.58, [0, a, 0]);
  return staged([tower(1), tower(2), tower(3)], lit);
}

/** Fortified Longhouse: I a log house with shutters barred, II a stone plinth and buttresses, III stone walls in a ring of stakes. */
function fortifiedLonghouse(team: number): SafeHouseModel {
  const house = (stage: number): Kit => {
    const k = new Kit();
    k.box(3.7, 0.25, 3.3, STONE_DARK, 0, 0.12, 0);
    if (stage === 1) {
      for (let i = 0; i < 6; i++) {
        const y = 0.4 + i * 0.28;
        for (const z of [-1.2, 1.2]) k.log('x', -1.6, 1.6, y, z, 0.14, LOGS[i % 3] ?? TIMBER);
        for (const x of [-1.5, 1.5]) k.log('z', -1.3, 1.3, y + 0.14, x, 0.14, LOGS[(i + 1) % 3] ?? TIMBER);
      }
    } else {
      k.box(3.2, 0.9, 2.6, STONE, 0, 0.7, 0);
      if (stage === 2) k.box(3.1, 1.0, 2.5, LOGS[0], 0, 1.65, 0);
      else {
        k.box(3.2, 1.1, 2.6, STONE, 0, 1.7, 0);
        for (let y = 0.6; y < 2.2; y += 0.4) k.box(3.24, 0.04, 2.64, STONE_LIGHT, 0, y, 0);
      }
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) k.box(0.35, 1.6, 0.35, STONE_DARK, sx * 1.6, 0.85, sz * 1.3);
    }
    k.gable(3.0, 3.6, 2.15, 1.1, stage === 1 ? SHINGLE : SLATE, 0, 0, 'x');
    // Shutters barred across.
    for (const x of [-1.0, 1.0]) {
      k.box(0.5, 0.45, 0.06, TIMBER_DARK, x, 1.5, 1.33);
      k.box(0.6, 0.06, 0.04, IRON, x, 1.5, 1.38);
    }
    k.box(0.9, 1.4, 0.14, TIMBER_DARK, 0, 0.9, 1.33);
    for (const y of [0.5, 1.0, 1.45]) k.box(0.95, 0.06, 0.04, IRON, 0, y, 1.42);
    shelterSign(k, team, 2.0, 1.4);
    if (stage === 3) {
      // A ring of sharpened stakes round it.
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue;
        const x = Math.sin(a) * 2.0;
        const z = Math.cos(a) * 1.85;
        if (z > 1.5 && Math.abs(x) < 0.7) continue;
        k.cone(0.07, 0.8, TIMBER, x, 0.4, z, 5, [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.0]);
      }
    }
    return k;
  };
  return staged(
    [house(1), house(2), house(3)],
    shelterParts(1.33, 0.9, [
      [-1.0, 1.5, 1.4],
      [1.0, 1.5, 1.4],
    ]),
  );
}

/** Refuge Cellar: a small house over a cellar people go down into; the cellar hatch grows into a stone vault. */
function refugeCellar(team: number): SafeHouseModel {
  const cellar = (stage: number): Kit => {
    const k = new Kit();
    // The earth bank over the cellar, higher each stage.
    const bank = 0.4 + stage * 0.25;
    k.box(3.7, bank, 3.3, EARTH, 0, bank / 2, 0);
    k.box(3.8, 0.12, 3.4, TURF, 0, bank + 0.04, 0);
    // The cellar way in: steps down between walls, a slanted hatch over it.
    const wall = stage === 1 ? TIMBER : STONE_LIGHT;
    for (const x of [-0.7, 0.7]) k.box(0.25, bank + 0.3, 1.1, wall, x, (bank + 0.3) / 2, 1.3);
    k.box(1.2, 0.08, 1.2, TIMBER_DARK, 0, bank + 0.2, 1.25, [0.5, 0, 0]);
    k.box(1.25, 0.06, 0.06, IRON, 0, bank + 0.25, 1.2);
    // On top: a hut (I), a stone hut (II), a stone vault with a lookout (III).
    if (stage === 1) {
      k.box(1.8, 1.0, 1.6, TIMBER, -0.3, bank + 0.6, -0.5);
      k.gable(1.9, 1.8, bank + 1.1, 0.7, SHINGLE, -0.3, -0.5, 'z');
    } else if (stage === 2) {
      k.box(2.0, 1.1, 1.7, STONE, -0.3, bank + 0.65, -0.5);
      k.gable(2.1, 1.9, bank + 1.2, 0.75, SLATE, -0.3, -0.5, 'z');
    } else {
      k.add(
        new CylinderGeometry(1.1, 1.1, 2.4, 10, 1, false, 0, Math.PI),
        STONE,
        [-0.2, bank + 0.1, -0.6],
        [0, 0, Math.PI / 2],
        0,
      );
      k.box(0.6, 1.4, 0.6, STONE_LIGHT, 0.9, bank + 1.3, -0.9);
      for (const x of [0.72, 1.08]) k.box(0.18, 0.25, 0.6, STONE_LIGHT, x, bank + 2.1, -0.9);
    }
    shelterSign(k, team, bank + 0.85, 1.85);
    k.cyl(0.05, 1.6, TIMBER, 1.4, bank + 0.8, 1.2);
    k.box(0.5, 0.32, 0.03, team, 1.65, bank + 1.4, 1.2);
    return k;
  };
  return staged([cellar(1), cellar(2), cellar(3)], shelterParts(1.25, 0.9, []));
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
  {
    id: 'shelter-tower',
    name: 'Shelter Tower',
    description:
      'Round 2 (your note: evolutions, and plainly a Safe House), then more detail and no chimney: a squat round tower, the shelter sign over its iron-strapped door (a pale house with three people, lanterns either side), water barrels, grain sacks and firewood by it. I upright logs bound with iron under a timber hoarding and shingles; II a ground floor of coursed stone blocks under the hoarding, slate; III all stone with a battered foot, a corbelled parapet and a slate turret roof, your pennant on top.',
    round: 2,
    build: shelterTower,
  },
  {
    id: 'fortified-longhouse',
    name: 'Fortified Longhouse',
    description:
      'Round 2: a longhouse shut tight, shutters barred across, the shelter sign over the iron-strapped door. I logs; II a stone plinth with buttresses, slate roof; III stone walls inside a ring of sharpened stakes.',
    round: 2,
    build: fortifiedLonghouse,
  },
  {
    id: 'refuge-cellar',
    name: 'Refuge Cellar',
    description:
      'Round 2: people go down into a cellar under an earth bank, through a hatch between walls, the shelter sign over the steps. I a timber hut on top; II a stone hut and stone walls; III a stone vault with a lookout, the bank higher.',
    round: 2,
    build: refugeCellar,
  },
];
