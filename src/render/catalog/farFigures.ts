/**
 * Far-away people (user: "use more simple models when zooming out"): what a
 * unit turns into once the camera is far from it. A full figure is ~2,400
 * triangles, a dozen bones and its own draw call; seen from far it is a few
 * pixels tall. A far figure is one small still mesh per role, drawn for every
 * unit of that role at once (render/farCrowd.ts), so a crowd of hundreds
 * costs a handful of draw calls.
 *
 * Each figure has two parts: `plain` (painted in its own colors) and `team`
 * (white, tinted with the owner's color per unit), since the team color is
 * what has to read from far. Built standing at the origin, facing +z, feet
 * at y = 0, about as tall as the full model.
 */
import {
  BufferGeometry,
  BoxGeometry,
  Float32BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
} from 'three';
import { mergeParts, painted, type PaintOptions } from '../models/geometryKit';
import type { Object3D } from 'three';
import { bakeFigure, coatColors, FAR_HORSE, FAR_MARKER, type FarSource } from '../farBake';
import type { VariantMeta } from './types';

/** What a far figure shows: its trade or weapon, and whether it rides. */
export type FarRole =
  | 'worker'
  | 'miner'
  | 'builder'
  | 'scout'
  | 'clubman'
  | 'spearman'
  | 'slinger'
  | 'javelineer'
  | 'rider'
  | 'horseSpearman'
  | 'horseSlinger'
  | 'horseJavelineer'
  | 'mountedScout'
  | 'horse';

export const FAR_ROLES: readonly FarRole[] = [
  'worker',
  'miner',
  'builder',
  'scout',
  'clubman',
  'spearman',
  'slinger',
  'javelineer',
  'rider',
  'horseSpearman',
  'horseSlinger',
  'horseJavelineer',
  'mountedScout',
  'horse',
];

export interface FarFigure {
  /** Painted in its own colors (may be empty). */
  plain: BufferGeometry;
  /** Tinted with the team color per unit (may be empty). */
  team: BufferGeometry;
}

export interface FarFigureStyle extends VariantMeta {
  /** `source` builds the full model a role stands for (styles baked from the real looks use it). */
  build(role: FarRole, source?: FarSource): FarFigure;
}

const SKIN = 0xd9a87e;
const DARK = 0x3b3029;
const WOOD = 0x8a6a45;
const IRON = 0x8d9298;
const HORSE = 0x7a5233;
const HORSE_DARK = 0x4a3220;
const STONE_GRAY = 0x8a8680;

const NO_JITTER = { jitter: 0 };
const BOX = new BoxGeometry(1, 1, 1);
const BALL = new IcosahedronGeometry(1, 0);
const DIAMOND = new OctahedronGeometry(1, 0);

function box(
  color: number,
  size: [number, number, number],
  at: [number, number, number],
  o: PaintOptions = {},
) {
  return painted(BOX, color, { ...NO_JITTER, ...o, at, scale: size });
}

function stick(color: number, length: number, at: [number, number, number], rot: [number, number, number]) {
  return painted(new CylinderGeometry(0.025, 0.025, length, 4, 1), color, { ...NO_JITTER, at, rot });
}

function mounted(role: FarRole): boolean {
  return (
    role === 'rider' ||
    role === 'horseSpearman' ||
    role === 'horseSlinger' ||
    role === 'horseJavelineer' ||
    role === 'mountedScout'
  );
}

/** The trade a role shows in its hand (riders show what they'd carry on foot). */
function tool(
  role: FarRole,
): 'axe' | 'pick' | 'hammer' | 'staff' | 'club' | 'spear' | 'sling' | 'javelin' | null {
  switch (role) {
    case 'worker':
      return 'axe';
    case 'miner':
      return 'pick';
    case 'builder':
      return 'hammer';
    case 'scout':
    case 'mountedScout':
      return 'staff';
    case 'clubman':
    case 'rider':
      return 'club';
    case 'spearman':
    case 'horseSpearman':
      return 'spear';
    case 'slinger':
    case 'horseSlinger':
      return 'sling';
    case 'javelineer':
    case 'horseJavelineer':
      return 'javelin';
    case 'horse':
      return null;
  }
}

/** A tool held in the right hand at (x, y), pointing up; long ones (spears) reach high. */
function held(kind: ReturnType<typeof tool>, x: number, y: number): BufferGeometry[] {
  switch (kind) {
    case 'axe':
      return [
        stick(WOOD, 0.7, [x, y + 0.2, 0.08], [0.3, 0, 0]),
        box(IRON, [0.05, 0.14, 0.16], [x, y + 0.5, 0.2]),
      ];
    case 'pick':
      return [
        stick(WOOD, 0.7, [x, y + 0.2, 0.08], [0.3, 0, 0]),
        box(IRON, [0.05, 0.05, 0.4], [x, y + 0.52, 0.18]),
      ];
    case 'hammer':
      return [
        stick(WOOD, 0.5, [x, y + 0.1, 0.08], [0.3, 0, 0]),
        box(IRON, [0.12, 0.12, 0.2], [x, y + 0.36, 0.15]),
      ];
    case 'staff':
      return [stick(WOOD, 1.6, [x, y + 0.3, 0.1], [0, 0, 0])];
    case 'club':
      return [
        painted(new ConeGeometry(0.07, 0.6, 5), WOOD, {
          ...NO_JITTER,
          at: [x, y + 0.2, 0.12],
          rot: [Math.PI + 0.3, 0, 0],
        }),
      ];
    case 'spear':
      return [
        stick(WOOD, 2.0, [x, y + 0.45, 0.1], [0, 0, 0]),
        painted(new ConeGeometry(0.05, 0.18, 4), IRON, { ...NO_JITTER, at: [x, y + 1.5, 0.1] }),
      ];
    case 'javelin':
      // Trailed low, point forward (a spear stands upright): short and level, not a pole.
      return [
        stick(WOOD, 1.0, [x, y - 0.12, 0.22], [Math.PI / 2 - 0.15, 0, 0]),
        painted(new ConeGeometry(0.04, 0.14, 4), IRON, {
          ...NO_JITTER,
          at: [x, y - 0.05, 0.78],
          rot: [Math.PI / 2 - 0.15, 0, 0],
        }),
      ];
    case 'sling':
      return [box(DARK, [0.03, 0.4, 0.03], [x, y - 0.1, 0.08])];
    case null:
      return [];
  }
}

/** A blocky horse, nose toward +z (back at y ≈ 1.15), in a coat and a darker mane and legs. */
function horseBody(coat = HORSE, dark = HORSE_DARK): BufferGeometry[] {
  return [
    box(coat, [0.4, 0.42, 1.2], [0, 1.0, 0]),
    // The neck rises forward from the chest to the head (user: "neck of the horse is weird": it
    // leaned back over the body), the mane along its top edge.
    box(coat, [0.24, 0.55, 0.3], [0, 1.32, 0.6], { rot: [0.55, 0, 0] }),
    box(coat, [0.2, 0.22, 0.42], [0, 1.6, 0.86], { rot: [0.35, 0, 0] }),
    box(dark, [0.06, 0.46, 0.1], [0, 1.42, 0.5], { rot: [0.55, 0, 0] }),
    ...[-1, 1].flatMap((side) => [-0.45, 0.45].map((z) => box(dark, [0.1, 0.8, 0.1], [side * 0.13, 0.4, z]))),
    box(dark, [0.07, 0.48, 0.09], [0, 1.0, -0.66], { rot: [0.4, 0, 0] }),
  ];
}

/** The chosen horse as the far horse shape, in its coat (largest colour) and darkest common colour. */
function likenessHorse(model: Object3D): BufferGeometry[] {
  const horse = model.getObjectByName(FAR_HORSE);
  if (!horse) return [];
  const colors = coatColors(horse);
  const coat = colors[0] ?? HORSE;
  const lum = (h: number): number => ((h >> 16) & 255) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11;
  const dark = colors.slice(1, 5).sort((a, b) => lum(a) - lum(b))[0] ?? HORSE_DARK;
  return horseBody(coat, lum(dark) < lum(coat) ? dark : HORSE_DARK);
}

/** Lifts a figure built for the ground into the saddle (legs straddling, shown shorter). */
const SADDLE_LIFT = 0.75;

function lift(parts: BufferGeometry[], dy: number): BufferGeometry[] {
  for (const p of parts) p.translate(0, dy, 0);
  return parts;
}

function figure(plain: BufferGeometry[], team: BufferGeometry[]): FarFigure {
  return { plain: merged(plain), team: merged(team) };
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  if (parts.length > 0) return mergeParts(parts);
  const empty = new BufferGeometry();
  empty.setAttribute('position', new Float32BufferAttribute([], 3));
  empty.setAttribute('normal', new Float32BufferAttribute([], 3));
  empty.setAttribute('color', new Float32BufferAttribute([], 3));
  return empty;
}

/** Round 1, #1: board-game pawns. The fewest triangles; the team color is the whole body. */
function pawn(role: FarRole): FarFigure {
  if (role === 'horse') return figure(horseBody(), []);
  const plain = [
    painted(BALL, SKIN, { ...NO_JITTER, at: [0, 1.5, 0], scale: 0.17 }),
    ...held(tool(role), 0.3, 0.75),
  ];
  const team = [
    painted(new ConeGeometry(0.3, 1.2, 6), 0xffffff, { ...NO_JITTER, at: [0, 0.72, 0] }),
    painted(new CylinderGeometry(0.3, 0.32, 0.1, 6), 0xffffff, { ...NO_JITTER, at: [0, 0.05, 0] }),
  ];
  if (!mounted(role)) return figure(plain, team);
  return figure([...horseBody(), ...lift(plain, SADDLE_LIFT)], lift(team, SADDLE_LIFT));
}

/** Round 1, #2: blocky folk. Legs, tunic, head and the tool of the trade, still readable. */
function blockFolk(role: FarRole): FarFigure {
  if (role === 'horse') return figure(horseBody(), []);
  const ride = mounted(role);
  const plain = [
    box(SKIN, [0.24, 0.26, 0.24], [0, 1.52, 0]),
    box(DARK, [0.26, 0.1, 0.26], [0, 1.68, 0]),
    ...(ride
      ? [box(DARK, [0.5, 0.18, 0.14], [0, 0.7, 0.08])]
      : [-0.09, 0.09].map((x) => box(DARK, [0.12, 0.78, 0.14], [x, 0.39, 0]))),
    box(SKIN, [0.1, 0.36, 0.1], [-0.27, 1.06, 0]),
    box(SKIN, [0.1, 0.36, 0.1], [0.27, 1.06, 0.04]),
    ...held(tool(role), 0.27, 0.86),
  ];
  const team = [box(0xffffff, [0.44, 0.62, 0.28], [0, 1.08, 0])];
  if (role === 'clubman' || role === 'spearman' || role === 'rider' || role === 'horseSpearman')
    team.push(
      painted(new CylinderGeometry(0.2, 0.2, 0.05, 7), 0xffffff, {
        ...NO_JITTER,
        at: [-0.3, 1.05, 0.08],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  if (!ride) return figure(plain, team);
  return figure([...horseBody(), ...lift(plain, SADDLE_LIFT)], lift(team, SADDLE_LIFT));
}

/** Round 1, #3: hooded cloaks. A cone cloak and hood in team color, the tool sticking out. */
function cloaked(role: FarRole): FarFigure {
  if (role === 'horse') return figure(horseBody(), []);
  const plain = [
    painted(BALL, SKIN, { ...NO_JITTER, at: [0, 1.48, 0.05], scale: [0.13, 0.15, 0.12] }),
    box(DARK, [0.32, 0.08, 0.32], [0, 0.04, 0]),
    ...held(tool(role), 0.3, 0.8),
  ];
  const team = [
    painted(new ConeGeometry(0.34, 1.35, 7, 1, true), 0xffffff, { ...NO_JITTER, at: [0, 0.75, 0] }),
    painted(new ConeGeometry(0.18, 0.4, 7), 0xffffff, { ...NO_JITTER, at: [0, 1.62, -0.02] }),
  ];
  if (!mounted(role)) return figure(plain, team);
  return figure([...horseBody(), ...lift(plain, SADDLE_LIFT)], lift(team, SADDLE_LIFT));
}

/** Round 1, #4: banner folk. Blocky folk with a small team pennant on a pole: whose they are, from any distance. */
function bannerFolk(role: FarRole): FarFigure {
  const base = blockFolk(role);
  if (role === 'horse') return base;
  const dy = mounted(role) ? SADDLE_LIFT : 0;
  const plain = [base.plain, stick(STONE_GRAY, 0.9, [-0.16, 1.95 + dy, -0.14], [0, 0, 0])];
  const team = [
    base.team,
    painted(DIAMOND, 0xffffff, { ...NO_JITTER, at: [-0.16, 2.3 + dy, -0.14], scale: [0.04, 0.16, 0.2] }),
  ];
  return figure(plain, team);
}

export const FAR_FIGURE_STYLES: readonly FarFigureStyle[] = [
  {
    id: 'pawns',
    name: 'Pawns',
    description:
      'Board-game pawns: a cone body all in team color, a round head and the tool of the trade. The fewest triangles; reads like a strategy map.',
    round: 1,
    build: pawn,
  },
  {
    id: 'block-folk',
    name: 'Block Folk',
    description:
      'Little blocky people: legs, a team-colored tunic, head and hat, the tool in hand; melee men carry a team shield.',
    round: 1,
    build: blockFolk,
  },
  {
    id: 'hooded-cloaks',
    name: 'Hooded Cloaks',
    description: 'Hooded figures in long team-colored cloaks, face and tool showing. Soft and simple.',
    round: 1,
    build: cloaked,
  },
  {
    id: 'banner-folk',
    name: 'Banner Folk',
    description:
      'Block Folk with a small team pennant above the head, so whose they are reads even at the farthest zoom.',
    round: 1,
    build: bannerFolk,
  },
  {
    id: 'likeness',
    name: 'Likeness',
    description:
      'Baked from your chosen people, soldiers and horses: every part of the real figure as one block in its own colour, so far away they wear the same hats, armour, tunics, shields and weapons, and the same horse. About 200 triangles each; changes by itself when you pick another look.',
    round: 2,
    build: (role, source) => {
      const model = source?.(role, FAR_MARKER);
      if (!model) return blockFolk(role);
      const baked = bakeFigure(model);
      const horse = likenessHorse(model);
      if (horse.length === 0) return baked;
      return figure([...horse, baked.plain], [baked.team]);
    },
  },
];
