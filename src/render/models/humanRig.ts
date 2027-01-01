/**
 * Anatomical skeleton shared by all human models: hips (pelvis), a two-part
 * spine (torso = lower back/waist, chest = upper back), neck, shoulders,
 * elbows, hips, knees and ankles. Body parts are attached
 * to the joints by `dressHuman`; `animateHuman` poses the joints.
 * Models face +z and stand on y = 0. Total height is about 1.45 m.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  type Object3D,
  SphereGeometry,
} from 'three';
import { currentPeopleShape } from './peopleShape';
import type { ResourceType } from '../../sim/types';
import { part, pivot } from './modelKit';

export const JOINTS = [
  'hips',
  'torso',
  'chest',
  'neck',
  'lShoulder',
  'lElbow',
  'rShoulder',
  'rElbow',
  'lHip',
  'lKnee',
  'lAnkle',
  'rHip',
  'rKnee',
  'rAnkle',
] as const;

export type JointName = (typeof JOINTS)[number];

export interface Proportions {
  thigh: number;
  shin: number;
  ankle: number;
  torso: number;
  /** Height of the chest joint above the waist (the spine's bend point). */
  chest: number;
  neck: number;
  shoulderHalf: number;
  hipHalf: number;
  upperArm: number;
  forearm: number;
}

export const DEFAULT_PROPORTIONS: Proportions = {
  thigh: 0.33,
  shin: 0.31,
  ankle: 0.07,
  torso: 0.43,
  chest: 0.2,
  neck: 0.05,
  // Shoulders sit inside the chest (they used to poke out of the torso).
  shoulderHalf: 0.158,
  // Legs set a little wider: they almost touched at the top.
  hipHalf: 0.085,
  upperArm: 0.25,
  forearm: 0.23,
};

export interface HumanModel {
  root: Group;
  joints: Record<JointName, Group>;
  /** Hand attachment points (at the end of the forearm). */
  lHand: Group;
  rHand: Group;
  proportions: Proportions;
  hipHeight: number;
  /** Which tool this person works with (woodcutters: axe, miners: pickaxe). */
  tool: HumanTool;
  /** The tool held in the right hand. */
  handTool: Object3D;
  /** The same tool hung on the belt while the hands are busy carrying. */
  beltTool: Object3D;
  /** Loads carried in front of the chest, one per resource (only one shows at a time). */
  loads: Record<ResourceType, Group>;
  /** Chest height, used for picking and popups. */
  centerHeight: number;
  /** A shield on the left forearm (melee militia), shown once Wicker Shields is researched. */
  shield?: Object3D;
}

const HANDLE = new CylinderGeometry(0.016, 0.02, 0.72, 6);
const BLADE = new BoxGeometry(0.025, 0.13, 0.15);
const POLL = new BoxGeometry(0.035, 0.06, 0.05);
const LOG = new CylinderGeometry(0.07, 0.07, 0.62, 7);
const PICK_HANDLE = new CylinderGeometry(0.017, 0.021, 0.76, 6);
const PICK_HEAD = new ConeGeometry(0.03, 0.26, 5);
const PICK_COLLAR = new BoxGeometry(0.06, 0.07, 0.07);
const ORE = new DodecahedronGeometry(0.09, 0);
const HAMMER_HANDLE = new CylinderGeometry(0.015, 0.018, 0.42, 6);
const HAMMER_HEAD = new BoxGeometry(0.06, 0.06, 0.16);
// Thin at the grip (+y, in the fist), thick at the striking end (lab note, 2026-12-31: "the club
// is held the wrong way": its head was in the hand).
const CLUB = new CylinderGeometry(0.022, 0.06, 0.56, 7);
const SPEAR_SHAFT = new CylinderGeometry(0.016, 0.018, 1.7, 6);
const SPEAR_POINT = new CylinderGeometry(0, 0.022, 0.16, 6);
const JAVELIN_SHAFT = new CylinderGeometry(0.013, 0.014, 1.1, 6);
const SLING_CORD = new CylinderGeometry(0.004, 0.004, 0.42, 3);
const SLING_POUCH = new SphereGeometry(0.04, 6, 4);
const STAFF = new CylinderGeometry(0.018, 0.022, 1.3, 6);
const STAFF_KNOB = new SphereGeometry(0.03, 6, 4);

/** What a human holds in the right hand ('staff' and 'none' are not weapons: scouts). */
export type HumanTool =
  'axe' | 'pickaxe' | 'hammer' | 'club' | 'spear' | 'sling' | 'javelin' | 'staff' | 'none';

function buildAxe(parent: Group): Group {
  // Handle continues along the arm (-y); the blade's edge leads the swing (+z).
  const axe = pivot(parent, 0, 0, 0);
  part(HANDLE, 0x6b4a2f, 0, -0.26, 0, axe);
  part(BLADE, 0xa3abb2, 0, -0.57, 0.075, axe);
  part(POLL, 0x7d848a, 0, -0.57, -0.03, axe);
  return axe;
}

/**
 * Double-pointed pick: handle along the arm (-y), head across it pointing
 * forward and back (±z) with the points curving slightly toward the hand.
 */
function buildPickaxe(parent: Group): Group {
  const pick = pivot(parent, 0, 0, 0);
  part(PICK_HANDLE, 0x6b4a2f, 0, -0.28, 0, pick);
  part(PICK_COLLAR, 0x5d6368, 0, -0.62, 0, pick);
  part(PICK_HEAD, 0x8e969c, 0, -0.6, 0.14, pick, { rotation: [Math.PI / 2 - 0.25, 0, 0] });
  part(PICK_HEAD, 0x8e969c, 0, -0.6, -0.14, pick, { rotation: [-Math.PI / 2 + 0.25, 0, 0] });
  return pick;
}

/** Builder's hammer: short handle along the arm (-y), a squat iron head across it (±z). */
/** A wooden club: a knotty, thick-ended cudgel. */
function buildClub(parent: Group): Group {
  const club = pivot(parent, 0, 0, 0);
  part(CLUB, 0x7a5232, 0, -0.24, 0, club);
  return club;
}

/** A wooden spear with a fire-hardened point, held near its middle. */
function buildSpear(parent: Group): Group {
  const spear = pivot(parent, 0, 0, 0);
  part(SPEAR_SHAFT, 0x8a6a42, 0, -0.35, 0, spear);
  part(SPEAR_POINT, 0x3a2a1c, 0, -1.28, 0, spear, { rotation: [Math.PI, 0, 0] });
  return spear;
}

/** A light javelin, held for the throw. */
function buildJavelin(parent: Group): Group {
  const javelin = pivot(parent, 0, 0, 0);
  part(JAVELIN_SHAFT, 0x9a7a4a, 0, -0.25, 0, javelin);
  part(SPEAR_POINT, 0x5d6368, 0, -0.85, 0, javelin, { rotation: [Math.PI, 0, 0] });
  return javelin;
}

/** A sling: two cords and a leather pouch with a stone. */
function buildSling(parent: Group): Group {
  const sling = pivot(parent, 0, 0, 0);
  for (const x of [-0.02, 0.02]) part(SLING_CORD, 0xc9b48a, x, -0.21, 0, sling);
  part(SLING_POUCH, 0x6a4428, 0, -0.43, 0, sling);
  return sling;
}

/** A walking staff, held upright: a traveller's, not a weapon. */
function buildStaff(parent: Group): Group {
  const staff = pivot(parent, 0, 0, 0);
  // Gripped near the top, so most of it reaches down to the ground.
  part(STAFF, 0x8a6a42, 0, -0.47, 0, staff);
  part(STAFF_KNOB, 0x6b4a2f, 0, 0.19, 0, staff);
  return staff;
}

/** Empty hands. */
function buildNothing(parent: Group): Group {
  return pivot(parent, 0, 0, 0);
}

function buildHammer(parent: Group): Group {
  const hammer = pivot(parent, 0, 0, 0);
  part(HAMMER_HANDLE, 0x6b4a2f, 0, -0.17, 0, hammer);
  part(HAMMER_HEAD, 0x6e757a, 0, -0.36, 0, hammer);
  return hammer;
}

/** A small heap of ore chunks held in front of the belly. */
function oreLoad(parent: Group, colors: readonly number[]): Group {
  const load = pivot(parent, 0, 0.02, 0.2);
  const spots: [number, number, number][] = [
    [-0.08, 0, 0],
    [0.08, 0, 0.02],
    [0, 0.07, 0.03],
    [0, 0.01, 0.1],
  ];
  spots.forEach(([x, y, z], i) =>
    part(ORE, colors[i % colors.length] ?? 0x9a958c, x, y, z, load, { rotation: [i, i * 2, 0] }),
  );
  load.visible = false;
  return load;
}

const TOOL_BUILDERS: Record<HumanTool, (parent: Group) => Group> = {
  axe: buildAxe,
  pickaxe: buildPickaxe,
  hammer: buildHammer,
  club: buildClub,
  spear: buildSpear,
  sling: buildSling,
  javelin: buildJavelin,
  staff: buildStaff,
  none: buildNothing,
};

export function createHumanRig(p: Proportions = DEFAULT_PROPORTIONS, tool: HumanTool = 'axe'): HumanModel {
  const root = new Group();
  const hipHeight = p.thigh + p.shin + p.ankle;

  const hips = pivot(root, 0, hipHeight, 0);
  const torso = pivot(hips, 0, 0.02, 0);
  const chest = pivot(torso, 0, p.chest, 0);
  const upper = p.torso - p.chest;
  // Neck slightly forward, as in a real spine; shoulders a touch forward too.
  const neck = pivot(chest, 0, upper, 0.008);
  const lShoulder = pivot(chest, -p.shoulderHalf, upper - 0.05, 0.005);
  const rShoulder = pivot(chest, p.shoulderHalf, upper - 0.05, 0.005);
  const lElbow = pivot(lShoulder, 0, -p.upperArm, 0);
  const rElbow = pivot(rShoulder, 0, -p.upperArm, 0);
  const lHand = pivot(lElbow, 0, -p.forearm, 0);
  const rHand = pivot(rElbow, 0, -p.forearm, 0);
  const lHip = pivot(hips, -p.hipHalf, -0.03, 0);
  const rHip = pivot(hips, p.hipHalf, -0.03, 0);
  const lKnee = pivot(lHip, 0, -p.thigh, 0);
  const rKnee = pivot(rHip, 0, -p.thigh, 0);
  const lAnkle = pivot(lKnee, 0, -p.shin, 0);
  const rAnkle = pivot(rKnee, 0, -p.shin, 0);

  const buildTool = TOOL_BUILDERS[tool];
  const handTool = buildTool(rHand);
  const beltHolder = pivot(hips, -0.15, 0.0, 0.02);
  beltHolder.rotation.set(0.15, 0, 0.25);
  const beltTool = buildTool(beltHolder);
  beltTool.scale.setScalar(0.8);
  beltTool.position.y = 0.32;
  beltTool.visible = false;

  // Held low against the belly, resting on the forearms.
  const logs = pivot(chest, 0, 0.0, 0.2);
  part(LOG, 0x6b4a2f, 0, 0, 0, logs, { rotation: [0, 0, Math.PI / 2] });
  part(LOG, 0x4f3622, 0, 0.11, -0.02, logs, { rotation: [0, 0, Math.PI / 2] });
  part(LOG, 0x7a5636, 0, 0.05, 0.1, logs, { rotation: [0, 0, Math.PI / 2] });
  logs.visible = false;
  const loads: Record<ResourceType, Group> = {
    wood: logs,
    stone: oreLoad(chest, [0xa9a59c, 0x96928a, 0xb8b4ab]),
    gold: oreLoad(chest, [0x8f877c, 0xf2c23a, 0xffd65a, 0x8f877c]),
  };

  // People Style: big heads and hands read at RTS zoom; the head grows about the neck.
  const shape = currentPeopleShape();
  neck.scale.setScalar(shape.head);
  lHand.scale.setScalar(shape.hands);
  rHand.scale.setScalar(shape.hands);
  root.scale.setScalar(shape.scale);

  return {
    root,
    joints: {
      hips,
      torso,
      chest,
      neck,
      lShoulder,
      lElbow,
      rShoulder,
      rElbow,
      lHip,
      lKnee,
      lAnkle,
      rHip,
      rKnee,
      rAnkle,
    },
    lHand,
    rHand,
    proportions: p,
    hipHeight,
    tool,
    handTool,
    beltTool,
    loads,
    centerHeight: hipHeight + p.torso * 0.6,
  };
}
