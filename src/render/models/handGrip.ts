/**
 * Two-handed grips: after a pose is set, bends the left arm (two-bone IK)
 * so the left hand lands on a point of the tool in the right hand (a spear
 * shaft held in both hands). Keyframes then only need the right arm; the
 * left hand follows the shaft wherever it goes.
 */
import { Quaternion, Vector3 } from 'three';
import type { HumanModel } from './humanRig';

const target = new Vector3();
const shoulder = new Vector3();
const toTarget = new Vector3();
const bent = new Vector3();
const elbow = new Vector3();
const want = new Vector3();
const a1 = new Vector3();
const a2 = new Vector3();
const across = new Vector3();
const aim = new Quaternion();
const swivel = new Quaternion();
/** The elbow points down and out to the left (in chest space), as when holding a pole. */
const ELBOW_DOWN = new Vector3(-0.55, -0.8, -0.2).normalize();

/**
 * Puts the left hand on `point` (in the hand tool's own space, e.g. 0.42 m
 * along a spear shaft: (0, -0.42, 0)). Stops short if out of reach.
 * Returns how far the hand stayed from the point (m).
 */
export function gripLeftHand(m: HumanModel, point: Vector3): number {
  const chest = m.joints.chest;
  const lShoulder = m.joints.lShoulder;
  const lElbow = m.joints.lElbow;
  m.root.updateMatrixWorld(true);
  target.copy(point);
  m.handTool.localToWorld(target);
  chest.worldToLocal(target);
  shoulder.copy(lShoulder.position);
  toTarget.subVectors(target, shoulder);
  const a = m.proportions.upperArm;
  const b = m.proportions.forearm;
  const reach = Math.min(toTarget.length(), (a + b) * 0.995);
  const gap = toTarget.length() - reach;
  // Elbow flex from the law of cosines (0 = straight arm).
  const cosE = Math.min(1, Math.max(-1, (a * a + b * b - reach * reach) / (2 * a * b)));
  const flex = Math.PI - Math.acos(cosE);
  lElbow.rotation.set(-flex, 0, 0);
  // Where the hand sits with that flex and no shoulder turn: down the arm, the forearm forward.
  bent.set(0, -a - b * Math.cos(flex), b * Math.sin(flex)).normalize();
  toTarget.normalize();
  aim.setFromUnitVectors(bent, toTarget);
  // Turn the arm about the shoulder→hand line so the elbow hangs down and out.
  elbow.set(0, -1, 0).applyQuaternion(aim);
  a1.copy(elbow).addScaledVector(toTarget, -elbow.dot(toTarget));
  want.copy(ELBOW_DOWN);
  a2.copy(want).addScaledVector(toTarget, -want.dot(toTarget));
  if (a1.lengthSq() > 1e-8 && a2.lengthSq() > 1e-8) {
    a1.normalize();
    a2.normalize();
    const angle = Math.atan2(toTarget.dot(across.crossVectors(a1, a2)), a1.dot(a2));
    swivel.setFromAxisAngle(toTarget, angle);
    aim.premultiply(swivel);
  }
  lShoulder.quaternion.copy(aim);
  return gap;
}

const probe = new Vector3();
const shoulderWorld = new Vector3();
const best = new Vector3();

/**
 * Puts the left hand on the tool's shaft (its -y axis) wherever it reaches
 * best between `near` and `far` m ahead of the right hand: the guiding hand
 * slides along the shaft as the rear hand drives it. Returns the gap left (m).
 */
export function gripLeftHandOnShaft(m: HumanModel, near: number, far: number): number {
  m.root.updateMatrixWorld(true);
  m.joints.lShoulder.getWorldPosition(shoulderWorld);
  let bestD = Infinity;
  for (let i = 0; i <= 8; i++) {
    const along = near + ((far - near) * i) / 8;
    probe.set(0, -along, 0);
    m.handTool.localToWorld(probe);
    const d = probe.distanceToSquared(shoulderWorld);
    // The middle of the reach is the most natural grip; past it the arm would be straight.
    const reach = m.proportions.upperArm + m.proportions.forearm;
    const score = Math.abs(Math.sqrt(d) - reach * 0.8);
    if (score < bestD) {
      bestD = score;
      best.set(0, -along, 0);
    }
  }
  return gripLeftHand(m, best);
}
