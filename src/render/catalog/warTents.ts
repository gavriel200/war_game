/**
 * War Tent (user, 2026-12-27: tactics are researched at "a new building: War Tent"; the alarm bell
 * and the war horn are learned there, then formations). Options for the Design Lab: each reads at
 * a glance as the army's command tent (canvas, banners, a table of plans) and carries the town's
 * signal: a bell on a frame and a horn on a post. Fits the War Tent footprint (±3.0 × ±2.6 m,
 * open side toward +z).
 */
import { CylinderGeometry, type Object3D } from 'three';
import { GOLD, IRON, Kit, STONE_DARK, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';
import { warCamp, type WarTentModel } from './warCamp';

export type { WarTentModel } from './warCamp';

export interface WarTentVariant extends VariantMeta {
  build(teamColor: number): WarTentModel;
}

/** Round-1 looks: one model at every level. */
const still =
  (fn: (team: number) => Object3D) =>
  (team: number): WarTentModel => ({ root: fn(team) });

const CANVAS = 0xe8dcc0;
const CANVAS_DARK = 0xc9b892;
const BRONZE = 0xb07a3a;
const HORN = 0xe6d6a8;
const MAP = 0xd8c08a;

/** The town's signal: a bronze bell in a small timber frame, a horn hung on a post. */
function signals(k: Kit, x: number, z: number): void {
  for (const dx of [-0.35, 0.35]) k.box(0.1, 1.3, 0.1, TIMBER_DARK, x + dx, 0.65, z);
  k.box(0.9, 0.1, 0.12, TIMBER_DARK, x, 1.32, z);
  k.cone(0.2, 0.32, BRONZE, x, 1.08, z, 8);
  k.cyl(0.05, 0.08, IRON, x, 0.9, z);
  k.box(0.08, 1.1, 0.08, TIMBER, x + 0.9, 0.55, z);
  k.add(new CylinderGeometry(0.03, 0.1, 0.55, 6), HORN, [x + 0.97, 0.95, z + 0.05], [0, 0, 1.1]);
}

/** A table with the plans of battle on it. */
function planTable(k: Kit, x: number, z: number): void {
  for (const dx of [-0.45, 0.45])
    for (const dz of [-0.25, 0.25]) k.box(0.07, 0.6, 0.07, TIMBER_DARK, x + dx, 0.3, z + dz);
  k.box(1.1, 0.06, 0.7, TIMBER, x, 0.62, z);
  k.box(0.9, 0.01, 0.5, MAP, x, 0.66, z);
  for (const [dx, dz] of [
    [-0.2, -0.1],
    [0.15, 0.1],
    [0.25, -0.12],
  ] as const)
    k.box(0.06, 0.08, 0.06, IRON, x + dx, 0.71, z + dz);
}

/** Command Pavilion: a round tent striped in your colour under a tall pole and pennant. */
function commandPavilion(team: number): Object3D {
  const k = new Kit();
  k.add(new CylinderGeometry(2.0, 2.0, 1.6, 12), CANVAS, [0, 0.8, -0.4], [0, 0, 0], 0);
  for (let i = 0; i < 12; i += 2) {
    const a = (i / 12) * Math.PI * 2;
    k.box(0.5, 1.6, 0.04, team, Math.sin(a) * 2.01, 0.8, -0.4 + Math.cos(a) * 2.01, [0, a, 0]);
  }
  k.cone(2.3, 1.6, CANVAS_DARK, 0, 2.4, -0.4, 12);
  // Scalloped valance in your colour round the roof's edge.
  k.add(new CylinderGeometry(2.32, 2.32, 0.22, 12, 1, true), team, [0, 1.62, -0.4], [0, 0, 0], 0);
  k.cyl(0.06, 1.4, TIMBER_DARK, 0, 3.6, -0.4);
  k.box(0.7, 0.35, 0.03, team, 0.36, 4.05, -0.4);
  k.cyl(0.07, 0.07, GOLD, 0, 4.32, -0.4);
  // The open door flap.
  k.box(0.9, 1.4, 0.05, 0x2e231a, 0, 0.7, 1.6);
  k.box(0.5, 1.5, 0.05, CANVAS_DARK, 0.75, 0.75, 1.75, [0, -0.6, 0]);
  planTable(k, -1.4, 1.8);
  signals(k, 1.5, 1.9);
  return k.mesh();
}

/** Campaign Tent: a long ridge tent with an awning on poles, banners at both ends, shields stacked. */
function campaignTent(team: number): Object3D {
  const k = new Kit();
  k.box(4.4, 1.0, 2.8, CANVAS, 0, 0.5, -0.8);
  k.gable(3.0, 4.6, 1.0, 1.4, CANVAS_DARK, 0, -0.8, 'x');
  // A stripe in your colour along the eaves.
  for (const z of [-2.25, 0.65]) k.box(4.6, 0.18, 0.04, team, 0, 1.0, z);
  // The awning: canvas on two poles over the table.
  for (const x of [-1.6, 1.6]) k.box(0.08, 1.9, 0.08, TIMBER_DARK, x, 0.95, 1.9);
  k.box(3.6, 0.05, 1.4, CANVAS, 0, 1.85, 1.25, [0.18, 0, 0]);
  k.box(1.0, 1.0, 0.05, 0x2e231a, 0, 0.6, 0.62);
  planTable(k, 0, 1.4);
  // Banners at both ends.
  for (const x of [-2.6, 2.6]) {
    k.cyl(0.05, 2.8, TIMBER_DARK, x, 1.4, 0.6);
    k.box(0.04, 0.9, 0.55, team, x, 2.3, 0.33);
  }
  // Shields stacked against the wall.
  for (let i = 0; i < 3; i++)
    k.cyl(0.32, 0.06, i % 2 ? team : TIMBER, -1.8 + i * 0.25, 0.35, 0.72, [Math.PI / 2 - 0.25, 0, 0], 10);
  signals(k, 2.0, -2.4);
  return k.mesh();
}

/** Field Lodge: a timber frame on stone footings with a canvas roof, open to the front, a sand table inside. */
function fieldLodge(team: number): Object3D {
  const k = new Kit();
  k.box(4.6, 0.2, 3.6, STONE_DARK, 0, 0.1, -0.5);
  for (const x of [-2.1, 0, 2.1]) for (const z of [-2.1, 1.1]) k.box(0.22, 2.0, 0.22, TIMBER, x, 1.1, z);
  for (const z of [-2.1, 1.1]) k.box(4.5, 0.18, 0.2, TIMBER_DARK, 0, 2.1, z);
  k.gable(3.8, 4.9, 2.2, 1.2, CANVAS, 0, -0.5, 'x');
  // Back wall of planks; your banner hung on it.
  k.box(4.2, 1.9, 0.1, TIMBER_FRESH, 0, 1.15, -2.05);
  k.box(1.2, 1.2, 0.04, team, 0, 1.3, -1.98);
  // The sand table with little blocks for the companies.
  k.box(2.0, 0.55, 1.2, TIMBER_DARK, 0, 0.47, -0.6);
  k.box(1.9, 0.05, 1.1, MAP, 0, 0.77, -0.6);
  for (let i = 0; i < 5; i++)
    k.box(0.14, 0.1, 0.08, i % 2 ? team : 0x8a2e2a, -0.6 + i * 0.3, 0.85, -0.6 + ((i * 37) % 5) * 0.1 - 0.2);
  // Spears in a rack at the side.
  for (let i = 0; i < 4; i++) k.beam([-2.6 + i * 0.12, 0.1, 0.8], [-2.5 + i * 0.12, 2.0, 0.6], 0.04, TIMBER);
  signals(k, 1.7, 1.9);
  return k.mesh();
}

export const WAR_TENT_VARIANTS: readonly WarTentVariant[] = [
  {
    id: 'command-pavilion',
    name: 'Command Pavilion',
    description:
      'A round tent striped in your colour under a tall pole and pennant, the door flap tied open, a table of battle plans before it, the town bell on its frame and a horn on a post.',
    round: 1,
    build: still(commandPavilion),
  },
  {
    id: 'campaign-tent',
    name: 'Campaign Tent',
    description:
      'A long ridge tent with an awning on poles over the plans table, banners at both ends, shields stacked against the wall, the bell and horn behind.',
    round: 1,
    build: still(campaignTent),
  },
  {
    id: 'field-lodge',
    name: 'Field Lodge',
    description:
      'A timber frame on stone footings with a canvas roof, open at the front: a sand table with blocks for the companies, your banner on the back wall, a spear rack, the bell and horn out front.',
    round: 1,
    build: still(fieldLodge),
  },
  {
    id: 'war-camp',
    name: 'War Camp',
    description:
      'Round 2 (your note on Command Pavilion: evolutions, bigger, one thing that makes it distinct, better details). Always marked by the great war standard (a swallow-tailed banner in your colour, taller each level), the map table with the captains over it, the bell and the horn, and a war-horn sign. I a captain’s bivouac: a ridge tent, a campfire, the map on a board over barrels, a bell on a tripod. II a command tent: a striped round pavilion with a dagged valance, the map table under an awning, a bell frame, a weapon rack. III a war camp: a bigger pavilion, an officers’ tent, men sparring, the bell under a roof. IV a grand pavilion in two tiers, the map table on a platform with three commanders, a timber lookout with the bell, banners at the gate, a messenger. V a marshal’s court: the pavilion on a stone plinth, a stone bell tower, captured shields as trophies, an avenue of banners.',
    round: 2,
    levels: 5,
    build: warCamp,
  },
];
