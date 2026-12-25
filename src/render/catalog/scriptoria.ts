/**
 * Scriptorium options: a house of learning where scholars study topics
 * alongside the town hall. Every option keeps its walls and props inside the
 * sim footprint (4.0 x 3.4 m, `BUILDING_DEFS.scriptorium`), has its door on
 * +z and shows the team color in something built in (no flags). Tall
 * windows, books and scrolls tell it apart from a house.
 */
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { part, pivot, shade } from '../models/modelKit';
import { gableRoof } from './townHalls';
import { SCRIPTORIUM_SCIENCE } from './scriptoriumScience';
import { growingStudy } from './growingStudy';
import { SCRIPTORIUM_TOWERS } from './scriptoriumTowers';
import type { VariantMeta } from './types';
import { cloisterGarden } from './workYards';

export interface ScriptoriumModel {
  root: Group;
  /**
   * Shows the building at `level` (towers grow a storey per level);
   * `upgrading` shows the work on the next one. Round 1 looks have no levels.
   */
  setLevel?(level: number, upgrading: boolean): void;
}

export interface ScriptoriumVariant extends VariantMeta {
  build(teamColor: number): ScriptoriumModel;
}

const STONE = 0xa39d92;
const STONE_DARK = 0x7d786f;
const PLASTER = 0xece2c8;
const TIMBER = 0x6b4a2f;
const TIMBER_DARK = 0x4f3622;
const SLATE = 0x56606a;
const SHINGLE = 0x6a4a30;
const THATCH = 0xc49a52;
const GLASS = 0x2c3a4a;
const GLOW = 0xffcf6a;
const PARCHMENT = 0xe8d9b0;
const BOOK = [0x8a2f2a, 0x2f4f7a, 0x4f6a2f, 0x7a5a2a] as const;

/** A tall arched window on a wall facing +z (at z), lit warm from inside. */
function archWindow(parent: Group, x: number, y: number, z: number, h = 0.7, frame = STONE_DARK): void {
  part(new BoxGeometry(0.34, h, 0.04), GLASS, x, y, z, parent);
  part(new CylinderGeometry(0.17, 0.17, 0.04, 10, 1, false, 0, Math.PI), GLASS, x, y + h / 2, z, parent, {
    rotation: [Math.PI / 2, 0, Math.PI / 2],
  });
  part(new BoxGeometry(0.04, h, 0.05), frame, x, y, z + 0.005, parent);
  part(new BoxGeometry(0.42, 0.06, 0.06), frame, x, y - h / 2, z + 0.01, parent);
  part(new BoxGeometry(0.2, h * 0.5, 0.01), GLOW, x, y - h * 0.15, z - 0.01, parent, { glow: true });
}

/** A gable roof over a w x d body whose ridge runs along x. */
function roof(parent: Group, w: number, d: number, y: number, rise: number, color: number): void {
  const r = pivot(parent, 0, y, 0);
  r.rotation.y = Math.PI / 2;
  part(gableRoof(d + 0.35, rise, w + 0.3), color, 0, 0, 0, r);
  const half = d / 2 + 0.17;
  const slope = Math.atan2(rise, half);
  for (const side of [-1, 1])
    for (const t of [0.25, 0.5, 0.75])
      part(
        new BoxGeometry(0.03, 0.03, w + 0.32),
        shade(color, 0.78),
        side * half * (1 - t),
        rise * t + 0.015,
        0,
        r,
        {
          rotation: [0, 0, -side * (Math.PI / 2 - slope)],
          castShadow: false,
        },
      );
  part(new BoxGeometry(0.1, 0.1, w + 0.4), shade(color, 0.7), 0, rise, 0, r, {
    rotation: [0, 0, Math.PI / 4],
  });
}

/** A door on the +z wall at z, with the team color in its painted panels. */
function door(parent: Group, team: number, x: number, z: number, h = 1.0): void {
  part(new BoxGeometry(0.6, h, 0.04), TIMBER_DARK, x, h / 2, z, parent);
  for (const dx of [-0.14, 0.14])
    part(new BoxGeometry(0.2, h * 0.7, 0.01), team, x + dx, h * 0.45, z + 0.025, parent);
  part(new SphereGeometry(0.03, 6, 4), 0x5d6368, x + 0.2, h * 0.5, z + 0.04, parent);
}

/** A writing desk with an open book and a candle. */
function desk(parent: Group, x: number, z: number, rotY = 0): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  part(new BoxGeometry(0.7, 0.05, 0.45), TIMBER, 0, 0.72, 0, g, { rotation: [0.25, 0, 0] });
  for (const sx of [-0.3, 0.3]) part(new BoxGeometry(0.05, 0.72, 0.4), TIMBER_DARK, sx, 0.36, 0, g);
  part(new BoxGeometry(0.4, 0.03, 0.28), PARCHMENT, 0, 0.77, 0, g, { rotation: [0.25, 0, 0] });
  part(new CylinderGeometry(0.025, 0.025, 0.1, 6), 0xf2ead2, 0.28, 0.82, -0.1, g);
  part(new SphereGeometry(0.025, 6, 4), GLOW, 0.28, 0.89, -0.1, g, { glow: true });
}

/** A rack of rolled scrolls. */
function scrollRack(parent: Group, x: number, z: number, rotY = 0): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  part(new BoxGeometry(0.7, 0.9, 0.3), TIMBER, 0, 0.45, 0, g);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 5; i++)
      part(
        new CylinderGeometry(0.045, 0.045, 0.3, 6),
        PARCHMENT,
        -0.24 + i * 0.12,
        0.18 + row * 0.27,
        0.02,
        g,
        {
          rotation: [Math.PI / 2, 0, 0],
        },
      );
}

/** A shelf of coloured books, against a wall. */
function bookshelf(parent: Group, x: number, z: number, rotY = 0): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  part(new BoxGeometry(0.8, 1.1, 0.28), TIMBER_DARK, 0, 0.55, 0, g);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 6; i++)
      part(
        new BoxGeometry(0.09, 0.24, 0.2),
        BOOK[(i + row) % 4] ?? BOOK[0],
        -0.28 + i * 0.11,
        0.22 + row * 0.33,
        0.04,
        g,
      );
}

// ---------------------------------------------------------------- variants

function stoneChapter(team: number): ScriptoriumModel {
  const root = new Group();
  const w = 3.4;
  const d = 2.6;
  part(new BoxGeometry(w + 0.15, 0.2, d + 0.15), STONE_DARK, 0, 0.1, -0.2, root);
  part(new BoxGeometry(w, 1.8, d), STONE, 0, 1.1, -0.2, root);
  for (const x of [-1.2, -0.6, 0.6, 1.2]) archWindow(root, x, 1.2, d / 2 - 0.18);
  roof(pivot(root, 0, 0, -0.2), w, d, 2.0, 1.1, SLATE);
  door(root, team, 0, d / 2 - 0.18, 1.1);
  // An open bell-cote on the ridge, a team-painted bell hanging in it.
  const bell = pivot(root, 0, 3.0, -0.2);
  for (const x of [-0.24, 0.24]) part(new BoxGeometry(0.12, 0.6, 0.3), STONE, x, 0.3, 0, bell);
  part(new BoxGeometry(0.66, 0.1, 0.38), STONE_DARK, 0, 0.62, 0, bell);
  part(new ConeGeometry(0.2, 0.36, 4), SLATE, 0, 0.85, 0, bell, { rotation: [0, Math.PI / 4, 0] });
  part(new ConeGeometry(0.13, 0.22, 10, 1, true), team, 0, 0.36, 0, bell);
  desk(root, 1.35, 1.2, -0.4);
  scrollRack(root, -1.45, 1.25, 0.3);
  return { root };
}

function timberHall(team: number): ScriptoriumModel {
  const root = new Group();
  const w = 3.6;
  const d = 2.5;
  part(new BoxGeometry(w + 0.1, 0.25, d + 0.1), STONE, 0, 0.125, -0.3, root);
  part(new BoxGeometry(w, 1.6, d), PLASTER, 0, 1.05, -0.3, root);
  for (const x of [-1.8, -0.9, 0, 0.9, 1.8])
    part(new BoxGeometry(0.1, 1.6, 0.05), TIMBER_DARK, x, 1.05, d / 2 - 0.28, root);
  part(new BoxGeometry(w + 0.05, 0.1, 0.06), TIMBER_DARK, 0, 1.85, d / 2 - 0.28, root);
  for (const x of [-1.35, -0.45, 0.9]) archWindow(root, x, 1.15, d / 2 - 0.27, 0.6, TIMBER_DARK);
  roof(pivot(root, 0, 0, -0.3), w, d, 1.85, 1.0, SHINGLE);
  door(root, team, 0.45, d / 2 - 0.27);
  // Team-coloured carved board with an open book over the door.
  part(new BoxGeometry(0.7, 0.32, 0.04), team, 0.45, 1.5, d / 2 - 0.25, root);
  part(new BoxGeometry(0.34, 0.16, 0.02), PARCHMENT, 0.45, 1.5, d / 2 - 0.22, root, { rotation: [0, 0, 0] });
  desk(root, -1.3, 1.15, 0.3);
  bookshelf(root, 1.45, 1.2, -0.5);
  return { root };
}

function roundTower(team: number): ScriptoriumModel {
  const root = new Group();
  // A squat round tower with a conical roof beside a low reading room.
  const tower = pivot(root, -0.9, 0, -0.4);
  part(new CylinderGeometry(1.0, 1.1, 2.6, 14), STONE, 0, 1.3, 0, tower);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    part(new BoxGeometry(0.22, 0.2, 0.2), STONE_DARK, Math.cos(a) * 1.02, 2.6, Math.sin(a) * 1.02, tower, {
      rotation: [0, -a, 0],
    });
  }
  part(new ConeGeometry(1.25, 1.3, 14), SLATE, 0, 3.3, 0, tower);
  part(new TorusGeometry(1.06, 0.05, 4, 20), team, 0, 2.2, 0, tower, { rotation: [Math.PI / 2, 0, 0] });
  archWindow(tower, 0, 1.6, 1.02);
  const room = pivot(root, 0.95, 0, 0.1);
  part(new BoxGeometry(1.7, 1.3, 1.9), PLASTER, 0, 0.65, 0, room);
  roof(room, 1.7, 1.9, 1.3, 0.75, SHINGLE);
  archWindow(room, 0.35, 0.8, 0.96, 0.5, TIMBER_DARK);
  door(room, team, -0.35, 0.96, 0.95);
  scrollRack(root, 1.5, 1.35, -0.2);
  return { root };
}

function cloister(team: number): ScriptoriumModel {
  const root = new Group();
  // A long house at the back and an arcaded walk round a small herb garden.
  part(new BoxGeometry(3.6, 1.6, 1.3), STONE, 0, 0.8, -0.95, root);
  roof(pivot(root, 0, 0, -0.95), 3.6, 1.3, 1.6, 0.75, SLATE);
  for (const x of [-1.2, 0, 1.2]) archWindow(root, x, 0.95, -0.28, 0.55);
  // Arcade: columns with a lean-to roof on both sides of the garden.
  for (const x of [-1.6, 1.6])
    for (const z of [-0.2, 0.5, 1.2]) part(new CylinderGeometry(0.08, 0.09, 1.2, 8), STONE, x, 0.6, z, root);
  for (const x of [-1.6, 1.6])
    part(new BoxGeometry(0.6, 0.06, 1.7), SLATE, x, 1.25, 0.5, root, {
      rotation: [0, 0, x > 0 ? -0.2 : 0.2],
    });
  // Garden beds and a well.
  for (const [x, z] of [
    [-0.6, 0.3],
    [0.6, 0.3],
    [-0.6, 1.05],
    [0.6, 1.05],
  ] as const) {
    part(new BoxGeometry(0.75, 0.08, 0.5), 0x5a4026, x, 0.04, z, root);
    for (let i = 0; i < 3; i++)
      part(new SphereGeometry(0.08, 6, 4), 0x5c8f3e, x - 0.22 + i * 0.22, 0.12, z, root);
  }
  part(new CylinderGeometry(0.22, 0.24, 0.4, 10), STONE_DARK, 0, 0.2, 0.68, root);
  part(new TorusGeometry(0.23, 0.035, 4, 12), team, 0, 0.4, 0.68, root, { rotation: [Math.PI / 2, 0, 0] });
  door(root, team, 0, -0.28, 1.0);
  desk(root, 1.0, -0.05, 0);
  return { root };
}

function logLibrary(team: number): ScriptoriumModel {
  const root = new Group();
  const w = 3.4;
  const d = 2.4;
  part(new BoxGeometry(w, 1.5, d), 0x7a5232, 0, 0.75, -0.35, root);
  for (let y = 0.15; y < 1.5; y += 0.18) {
    part(new BoxGeometry(w + 0.08, 0.035, 0.03), 0x5a3b24, 0, y, d / 2 - 0.34, root);
  }
  roof(pivot(root, 0, 0, -0.35), w, d, 1.5, 1.05, THATCH);
  for (const x of [-1.1, 1.1]) archWindow(root, x, 0.95, d / 2 - 0.33, 0.55, TIMBER_DARK);
  door(root, team, 0, d / 2 - 0.33, 1.0);
  // A porch with team-dyed cloth valance, benches with books and a scroll rack.
  part(new BoxGeometry(1.4, 0.05, 0.7), SHINGLE, 0, 1.35, 1.15, root, { rotation: [0.25, 0, 0] });
  part(new BoxGeometry(1.4, 0.16, 0.02), team, 0, 1.2, 1.5, root);
  for (const x of [-0.65, 0.65])
    part(new CylinderGeometry(0.05, 0.05, 1.3, 6), TIMBER_DARK, x, 0.65, 1.45, root);
  bookshelf(root, -1.45, 1.1, 0.4);
  scrollRack(root, 1.45, 1.1, -0.4);
  return { root };
}

export const SCRIPTORIUM_VARIANTS: readonly ScriptoriumVariant[] = [
  {
    id: 'stone-chapter',
    name: 'Stone Chapter House',
    description:
      'Fieldstone hall with tall arched windows lit from inside, a slate roof and a team bell over the door.',
    round: 1,
    build: stoneChapter,
  },
  {
    id: 'timber-hall',
    name: 'Timbered Hall',
    description:
      'Plastered, timber-framed hall with arched windows and a team board with an open book over the door.',
    round: 1,
    build: timberHall,
  },
  {
    id: 'round-tower',
    name: 'Round Tower',
    description: 'A squat stone tower with a conical roof and a team band, beside a small reading room.',
    round: 1,
    build: roundTower,
  },
  {
    id: 'cloister',
    name: 'Cloister',
    description: 'A long stone house behind an arcaded walk round a herb garden and a team-ringed well.',
    round: 1,
    build: cloister,
  },
  {
    id: 'log-library',
    name: 'Log Library',
    description: 'Thatched log house with a porch (team-dyed valance), bookshelves and scroll racks outside.',
    round: 1,
    build: logLibrary,
  },
  ...SCRIPTORIUM_TOWERS,
  ...SCRIPTORIUM_SCIENCE,
  {
    id: 'cloister-garden',
    name: 'Cloister Garden',
    description:
      'The Timber Yard recipe for the scholars: a walled garden round their hall, a scholar writing at a lectern from the first day. I a cottage; II the chapel hall (ready-made), herb beds and someone tending them; III more beds, the well and a reading table; IV a study tower, a stone footing and an armillary sphere slowly turning; V slate, a bench, a third herb bed. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 5,
    levels: 5,
    build: cloisterGarden,
  },
  {
    id: 'growing-study',
    name: 'Growing Study',
    description:
      'Alchemist’s House starting with almost nothing and filling up as learning grows: I a log hut, a scholar reading on a bench by the door, a pot of herbs — that’s all; II a plank loft, a writing desk under an awning with a scribe, a shelf of five books, one herb bed being tended; III a timber-framed floor, the first flasks, a small cauldron with green smoke, a star chart, a scholar walking; IV stone below, a copper still, a telescope, a reading porch lined with shelves, two at study; V all stone, a domed observing turret, a turning armillary, the athanor, an orrery on the roof, an apprentice carrying books.',
    round: 6,
    levels: 5,
    build: growingStudy,
  },
  {
    id: 'growing-study-roomy',
    name: 'Growing Study: Roomy',
    description:
      'Growing Study on a bigger plot (your note: "a bit cramped by the final one, make bigger as needed"): the house where it was, every station in the yard (the still, the telescope, the turret, the athanor, the armillary, the lecterns, the book cart) moved a fifth further out, with walking room between them; the fence wider to match.',
    round: 9,
    levels: 5,
    build: (team) => growingStudy(team, 1.22),
  },
  {
    id: 'growing-study-tower',
    name: 'Growing Study: Tower Study',
    description:
      'Growing Study roomy, and at V the domed observing turret built onto the house instead of standing in the yard: a tall round stone tower at the house’s back corner rising over the roof, windows up its face, the dome and telescope on top. The yard keeps only the athanor, the armillary and the book things, so the last level stops being crowded.',
    round: 9,
    levels: 5,
    build: (team) => growingStudy(team, 1.22, 'house'),
  },
];
