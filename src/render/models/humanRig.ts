/**
 * Anatomical skeleton shared by all human models: hips (pelvis), a two-part
 * spine (torso = lower back/waist, chest = upper back), neck, shoulders,
 * elbows, hips, knees and ankles. Body parts are attached
 * to the joints by `dressHuman`; `animateHuman` poses the joints.
 * Models face +z and stand on y = 0. Total height is about 1.45 m.
 */
import { BoxGeometry, CylinderGeometry, Group, type Object3D } from 'three';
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
  /** Two-handed felling axe held in the right hand. */
  handAxe: Object3D;
  /** The same axe hung on the belt while the hands are busy. */
  beltAxe: Object3D;
  /** Log bundle carried in front of the chest. */
  carry: Group;
  /** Chest height, used for picking and popups. */
  centerHeight: number;
}

const HANDLE = new CylinderGeometry(0.016, 0.02, 0.72, 6);
const BLADE = new BoxGeometry(0.025, 0.13, 0.15);
const POLL = new BoxGeometry(0.035, 0.06, 0.05);
const LOG = new CylinderGeometry(0.07, 0.07, 0.62, 7);

function buildAxe(parent: Group): Group {
  // Handle continues along the arm (-y); the blade's edge leads the swing (+z).
  const axe = pivot(parent, 0, 0, 0);
  part(HANDLE, 0x6b4a2f, 0, -0.26, 0, axe);
  part(BLADE, 0xa3abb2, 0, -0.57, 0.075, axe);
  part(POLL, 0x7d848a, 0, -0.57, -0.03, axe);
  return axe;
}

export function createHumanRig(p: Proportions = DEFAULT_PROPORTIONS): HumanModel {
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

  const handAxe = buildAxe(rHand);
  const beltHolder = pivot(hips, -0.15, 0.0, 0.02);
  beltHolder.rotation.set(0.15, 0, 0.25);
  const beltAxe = buildAxe(beltHolder);
  beltAxe.scale.setScalar(0.8);
  beltAxe.position.y = 0.32;
  beltAxe.visible = false;

  // Held low against the belly, resting on the forearms.
  const carry = pivot(chest, 0, 0.0, 0.2);
  part(LOG, 0x6b4a2f, 0, 0, 0, carry, { rotation: [0, 0, Math.PI / 2] });
  part(LOG, 0x4f3622, 0, 0.11, -0.02, carry, { rotation: [0, 0, Math.PI / 2] });
  part(LOG, 0x7a5636, 0, 0.05, 0.1, carry, { rotation: [0, 0, Math.PI / 2] });
  carry.visible = false;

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
    handAxe,
    beltAxe,
    carry,
    centerHeight: hipHeight + p.torso * 0.6,
  };
}
