/**
 * The Mine Adit (user, seventh lab batch, on the workshop: "like 13 and 14 [Prospector's Lodge,
 * Quarry Office], like the side wall with more pickaxe related, maybe some big stones and the
 * wall thing, maybe some support stuff like in a mine, like to create a tunnel, have that there").
 *
 * A rock face across the back of the yard, big boulders heaped up into a hillside, with a tunnel
 * (an adit) driven into it whose supports grow every level: two crude props in a rough hole (I),
 * a squared timber set and a plank track (II), a lined tunnel of receding sets with rails and an
 * ore cart running out (III), a stone-arched portal and a headframe over a shaft with its wheel
 * turning (IV), a dressed stone portal with the team's banner and lanterns (V). Down the left
 * side, the tool wall: a few picks on pegs (I) growing into a roofed rack of picks, hammers,
 * wedges and a grindstone (IV–V). Miners at the face, a barrow or cart of ore, a sorter at the
 * heap. No smithing (that comes later).
 *
 * Inside `BUILDING_DEFS.miningWorkshop` (3.8 × 3.2 m), door side +z.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  GLOW,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import type { WorkshopModel } from './workshops';
import { enclosure, fenceFor, litter } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const ROCK = 0x8a847a;
const ROCK_DARK = 0x6e6a62;
const TURF = 0x5f8a3a;
const DARK = 0x18120c;
const PLANK = 0xb08a58;
const ORE = 0x8a6a4a;
const ORE_GLINT = 0xc9a24a;
const AX = -0.2;
const AZ = -1.05;

function miner(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'labourer',
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** The hillside: boulders heaped across the back, turf on top, getting bigger with the level. */
function hillside(k: Kit, level: number): void {
  const rows: readonly (readonly [number, number, number, number])[] = [
    [-1.6, 0.25, -1.25, 0.38],
    [-1.05, 0.3, -1.35, 0.36],
    [0.65, 0.3, -1.32, 0.38],
    [1.2, 0.25, -1.25, 0.4],
    [1.65, 0.3, -1.2, 0.32],
    [-1.35, 0.75, -1.35, 0.34],
    [0.95, 0.75, -1.35, 0.36],
    [1.5, 0.7, -1.3, 0.3],
    [-1.6, 1.05, -1.3, 0.3],
    [-0.75, 1.0, -1.4, 0.34],
    [0.35, 1.05, -1.4, 0.34],
    [1.25, 1.15, -1.35, 0.3],
  ];
  rows.forEach(([x, y, z, r], i) => k.stone(r, x, y, z, i % 3 === 0 ? ROCK_DARK : ROCK));
  // The face over the adit and the top, then turf.
  k.box(3.6, 0.5, 0.7, ROCK_DARK, 0, 1.4, -1.35);
  for (const [x, s] of [
    [-1.3, 1],
    [-0.2, 1.2],
    [0.9, 1],
    [1.6, 0.8],
  ] as const)
    k.add(new SphereGeometry(0.42 * s, 6, 4), TURF, [x, 1.7, -1.35], undefined, 0.08);
  // Big loose stones fallen in front (more the deeper it's worked).
  for (let i = 0; i < 2 + level; i++)
    k.stone(
      0.14 + (i % 3) * 0.05,
      -1.4 + ((i * 0.83) % 2.8),
      0.1,
      -0.55 + ((i * 0.37) % 0.4),
      i % 2 ? STONE : ROCK_DARK,
    );
}

/** The adit and its supports, by level. */
function adit(k: Kit, team: number, level: number): void {
  // The dark mouth.
  k.box(0.85, 1.15, 0.1, DARK, AX, 0.58, AZ - 0.2);
  if (level === 1) {
    for (const s of [-1, 1])
      k.cyl(0.06, 1.2, LOGS[s > 0 ? 0 : 2], AX + s * 0.38, 0.58, AZ - 0.08, [0, 0, s * 0.12], 6);
    k.log('x', AX - 0.5, AX + 0.5, 1.15, AZ - 0.08, 0.07, LOGS[1]);
    return;
  }
  if (level === 2 || level === 3) {
    // Squared timber sets: posts, a cap, wedges; III has three receding into the dark.
    const sets = level === 2 ? 1 : 3;
    for (let i = 0; i < sets; i++) {
      const z = AZ - 0.02 - i * 0.22;
      const shade = i === 0 ? TIMBER : TIMBER_DARK;
      for (const s of [-1, 1]) k.box(0.12, 1.2, 0.12, shade, AX + s * 0.42, 0.6, z);
      k.box(1.0, 0.14, 0.14, shade, AX, 1.22, z);
      for (const s of [-1, 1]) k.box(0.1, 0.08, 0.1, TIMBER_DARK, AX + s * 0.3, 1.1, z);
    }
    if (level === 3) k.add(new SphereGeometry(0.06, 6, 4), GLOW, [AX + 0.3, 1.05, AZ + 0.06], undefined, 0);
    return;
  }
  // IV–V: a stone portal, an arch of voussoirs, the team's banner and lanterns at V.
  const dressed = level >= 5;
  for (const s of [-1, 1]) {
    k.box(0.32, 1.1, 0.35, dressed ? STONE_LIGHT : STONE, AX + s * 0.6, 0.55, AZ);
    for (let y = 0.25; y < 1.1; y += 0.28) k.box(0.34, 0.025, 0.37, STONE_DARK, AX + s * 0.6, y, AZ);
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (i / 6);
    k.box(
      0.22,
      0.2,
      0.36,
      dressed ? STONE_LIGHT : STONE,
      AX + Math.cos(a) * 0.6,
      1.1 + Math.sin(a) * 0.35,
      AZ,
      [0, 0, a - Math.PI / 2],
    );
  }
  for (const s of [-1, 1]) k.box(0.12, 1.15, 0.12, TIMBER_DARK, AX + s * 0.38, 0.58, AZ - 0.15);
  if (dressed) {
    k.box(0.5, 0.12, 0.05, team, AX, 1.6, AZ + 0.2);
    for (const s of [-1, 1]) {
      k.box(0.04, 0.2, 0.04, IRON, AX + s * 0.82, 1.2, AZ + 0.2);
      k.add(new SphereGeometry(0.06, 6, 4), GLOW, [AX + s * 0.82, 1.08, AZ + 0.22], undefined, 0);
    }
  }
}

/** The track out of the adit: planks and a barrow (II), rails and a cart running (III on). */
function track(k: Kit, level: number): void {
  if (level === 2) {
    for (let i = 0; i < 6; i++) k.box(0.5, 0.03, 0.22, PLANK, AX, 0.02, AZ + 0.25 + i * 0.25);
    k.group(AX + 0.5, 0.4, 0.4, (g) => {
      g.box(0.45, 0.2, 0.55, PLANK, 0, 0.3, 0);
      g.add(new TorusGeometry(0.13, 0.03, 4, 10), TIMBER_DARK, [0, 0.15, 0.35], [0, Math.PI / 2, 0]);
      for (const s of [-1, 1]) g.box(0.04, 0.04, 0.6, TIMBER, s * 0.18, 0.3, -0.45);
      g.add(new SphereGeometry(0.14, 6, 4), ORE, [0, 0.42, 0]);
    });
    return;
  }
  if (level < 3) return;
  for (let i = 0; i < 7; i++) k.box(0.6, 0.04, 0.08, TIMBER_DARK, AX, 0.03, AZ + 0.2 + i * 0.3);
  for (const s of [-1, 1]) k.box(0.04, 0.05, 2.0, level >= 4 ? IRON : TIMBER, AX + s * 0.2, 0.07, AZ + 1.15);
  k.moving(AX, 0, AZ + 1.0, { kind: 'slide', axis: 'z', amp: 0.6, period: 6 }, (g) => {
    g.box(0.5, 0.3, 0.6, PLANK, 0, 0.32, 0);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        g.add(
          new CylinderGeometry(0.08, 0.08, 0.05, 8),
          IRON,
          [sx * 0.24, 0.12, sz * 0.2],
          [0, 0, Math.PI / 2],
        );
    g.add(new SphereGeometry(0.2, 6, 4), ORE, [0, 0.5, 0]);
    g.add(new SphereGeometry(0.05, 4, 3), ORE_GLINT, [0.1, 0.62, 0.05]);
  });
}

/** The tool wall down the left side: picks on pegs → a rack → a roofed rack with a grindstone. */
function toolWall(k: Kit, level: number): void {
  const x = -1.78;
  const z0 = -0.45;
  const z1 = 1.1;
  const pick = (z: number, y: number): void => {
    k.box(0.03, 0.6, 0.03, TIMBER, x + 0.08, y, z);
    k.box(0.04, 0.04, 0.34, IRON, x + 0.08, y + 0.3, z, [0.25, 0, 0]);
  };
  if (level === 1) {
    k.cyl(0.05, 1.1, TIMBER_DARK, x + 0.05, 0.55, 0.2, undefined, 5);
    pick(0.1, 0.55);
    pick(0.3, 0.55);
    return;
  }
  const n = level === 2 ? 4 : level === 3 ? 6 : 8;
  k.box(0.06, 1.3, z1 - z0, PLANK, x, 0.65, (z0 + z1) / 2);
  k.box(0.08, 0.06, z1 - z0, TIMBER_DARK, x + 0.04, 1.0, (z0 + z1) / 2);
  for (let i = 0; i < n; i++) pick(z0 + 0.12 + (i * (z1 - z0 - 0.24)) / Math.max(1, n - 1), 0.7);
  if (level >= 3) {
    // Wedges and sledgehammers below.
    for (let i = 0; i < 3; i++) k.box(0.1, 0.06, 0.08, IRON, x + 0.15, 0.05, z0 + 0.3 + i * 0.25);
    k.box(0.03, 0.03, 0.6, TIMBER, x + 0.25, 0.08, 0.8, [0, 0.3, 0]);
    k.box(0.12, 0.12, 0.16, IRON, x + 0.15, 0.08, 1.05);
  }
  if (level >= 4) {
    k.box(0.6, 0.05, z1 - z0 + 0.3, level >= 5 ? SLATE : SHINGLE, x + 0.2, 1.4, (z0 + z1) / 2, [0, 0, -0.35]);
    for (const z of [z0, z1]) k.box(0.06, 1.3, 0.06, TIMBER_DARK, x + 0.45, 0.65, z);
    // A grindstone turning, for the picks.
    k.box(0.08, 0.45, 0.3, TIMBER_DARK, x + 0.7, 0.22, 0.25);
    k.box(0.08, 0.45, 0.3, TIMBER_DARK, x + 1.0, 0.22, 0.25);
    k.moving(x + 0.85, 0.48, 0.25, { kind: 'spin', axis: 'x', speed: 2.2 }, (g) =>
      g.add(new CylinderGeometry(0.22, 0.22, 0.1, 12), STONE_LIGHT, [0, 0, 0], [0, 0, Math.PI / 2]),
    );
  }
}

/**
 * The Mine Adit in five levels (see the module comment): I a rough hole with two props, a miner
 * at the face, two picks on a post; II a squared timber set, a plank track and a barrow of ore,
 * the tool wall, a heap; III a lined tunnel of sets with rails and an ore cart running out, a
 * lantern, a sorter at the heap; IV a stone-arched portal, iron rails, a headframe over a shaft
 * with its wheel turning, a roofed tool rack with a grindstone; V a dressed portal with the
 * banner and lanterns, a stone office, two miners.
 */
export function mineAdit(team: number): WorkshopModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(3.7, 0.03, 3.1, 0x8a7a62, 0, 0.012, 0);
  litter(ground, AX, AZ + 0.6, 0.6, STONE_DARK, 10, 5);
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(
      k,
      fenceFor(level),
      { minX: -1.82, maxX: 1.82, minZ: -1.52, maxZ: 1.52 },
      [-0.5, 0.3],
      ['back'],
    );
    hillside(k, level);
    adit(k, team, level);
    track(k, level);
    toolWall(k, level);
    // The ore heap at the front right, growing.
    const heap = 0.25 + level * 0.06;
    k.add(new SphereGeometry(heap, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), ORE, [0.55, 0, 1.0]);
    for (let i = 0; i < level; i++)
      k.add(new SphereGeometry(0.05, 4, 3), ORE_GLINT, [
        0.4 + (i % 3) * 0.12,
        heap * 0.6,
        0.9 + (i % 2) * 0.15,
      ]);
    miner(k, team, 'mine', AX + 0.55, AZ + 0.45, Math.PI + 0.5, 401);
    if (level >= 2)
      k.attach(
        yardPerson({
          job: 'carry',
          look: 'labourer',
          path: [
            [AX + 0.2, AZ + 0.5],
            [0.45, 1.3],
            [0.55, 1.2],
            [AX + 0.3, AZ + 0.4],
          ],
          seed: 402,
          team,
        }),
      );
    if (level >= 3) miner(k, team, 'pickup', 0.05, 1.05, Math.PI / 2, 403, 'woman');
    if (level >= 4) {
      // The headframe over a shaft at the right: two legs, a wheel turning on top, a rope down.
      const hx = 1.2;
      const hz = -0.35;
      k.box(0.7, 0.06, 0.7, TIMBER_DARK, hx, 0.04, hz);
      k.box(0.55, 0.02, 0.55, DARK, hx, 0.05, hz);
      for (const s of [-1, 1]) k.box(0.09, 2.2, 0.09, TIMBER_DARK, hx + s * 0.3, 1.05, hz, [0, 0, -s * 0.12]);
      k.box(0.09, 2.0, 0.09, TIMBER_DARK, hx, 0.95, hz + 0.5, [-0.25, 0, 0]);
      k.moving(hx, 2.05, hz, { kind: 'spin', axis: 'x', speed: 1.4 }, (g) => {
        g.add(new TorusGeometry(0.28, 0.03, 4, 14), TIMBER, [0, 0, 0], [0, Math.PI / 2, 0]);
        for (let i = 0; i < 3; i++) g.box(0.03, 0.56, 0.03, TIMBER_DARK, 0, 0, 0, [(i / 3) * Math.PI, 0, 0]);
      });
      k.cyl(0.008, 1.7, 0xc9b48a, hx, 1.15, hz + 0.28, undefined, 3);
    }
    if (level >= 5) {
      // A small stone office by the gate, its door and window, a second miner.
      k.box(0.9, 1.3, 0.8, STONE, 1.35, 0.65, 0.65);
      k.gable(0.95, 1.0, 1.3, 0.45, SLATE, 1.35, 0.65, 'z');
      k.box(0.35, 0.8, 0.04, 0x3a2616, 0.89, 0.4, 0.65, [0, Math.PI / 2, 0]);
      k.window(1.35, 0.85, 1.06, 'z+', 0.35, STONE_DARK);
      banner(k, team, 1.8, 1.2, 0.65, 0.2, 0.5, Math.PI / 2);
      miner(k, team, 'mine', AX - 0.55, AZ + 0.45, Math.PI - 0.5, 404);
    }
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), AX - 0.7, AX + 0.7, AZ - 0.25, AZ + 0.4, 1.8));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}
