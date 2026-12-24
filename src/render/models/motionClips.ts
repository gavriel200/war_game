/**
 * Motion-captured style clips on our rig (user: "most important, better
 * animations… take parts of already done work and add ours"). The Quaternius
 * Universal Animation Library (CC0), retargeted onto our joints by
 * tools/models/blenderRetarget.py, played back through the same pose path as
 * our hand-keyed animation (humanAnimation.ts), so follow-through, personal
 * styles, tools, loads and shields all still apply. A Motion Set says which
 * clip plays for which action; actions without one keep the hand-keyed pose.
 */
import { Euler, Quaternion } from 'three';
import type { HumanTool } from './humanRig';

export interface ClipData {
  readonly frames: number;
  /** Int16 local quaternions (x, y, z, w per joint per frame, ×32767); base64. */
  readonly q: string;
  /** Int16 hips rise per frame, thousandths of the hip height; base64. */
  readonly lift: string;
}

export interface ClipLibrary {
  readonly fps: number;
  /** Our joint per quaternion slot (the 14 rig joints plus lHand, rHand). */
  readonly joints: readonly string[];
  readonly clips: Readonly<Record<string, ClipData>>;
}

/** How one action plays a clip. */
export interface MotionUse {
  readonly clip: string;
  /** Where in the clip (0–1) the blow lands, so it meets the sim's impact at swing 0. */
  readonly impact?: number;
  /** The tool's turn in the hand for this clip (the hand bone differs from our keyed grip). */
  readonly tool?: readonly [number, number, number];
  /**
   * The part of the clip (0–1) a timed action keeps working in, played back and forth: a clip
   * that kneels down first and stands up at the end loops only its kneeling work.
   */
  readonly span?: readonly [number, number];
}

export interface MotionSet {
  readonly library: ClipLibrary;
  /** Per animation action (humanAnimation.ts HumanAction names). */
  readonly actions: Readonly<Record<string, MotionUse>>;
  /** Rest variations, picked per person by their style. */
  readonly idles?: readonly MotionUse[];
  /** Soldiers at rest (a weapon held ready). */
  readonly guard?: MotionUse;
  /**
   * How much of the clips' forward lean of the spine and head to keep (the library's mannequin
   * stoops; on our people a full lean reads as a heavy slouch).
   */
  readonly posture?: number;
  /** Tools whose own (hand-keyed) animation is kept for these actions. */
  readonly keep?: Readonly<Partial<Record<HumanTool, readonly string[]>>>;
  /**
   * Plays the clips mirrored, left for right. The retargeted library came out with its working
   * arm on our left (user: "the fighter only attacks with the shield… the chop is with the wrong
   * hand, without the axe"); mirrored, the blow lands with the weapon hand.
   */
  readonly mirror?: boolean;
  /**
   * Several blows for an action, taken in turn one blow after another (user: "add like 2–3
   * animations for attack, just to make it a bit more live"); null = our hand-keyed one.
   */
  readonly variants?: Readonly<Partial<Record<string, readonly (MotionUse | null)[]>>>;
}

let current: MotionSet | null = null;

/** The animation pick (Animation category): clips for the actions it covers, or none (hand-keyed). */
export function setMotionSet(set: MotionSet | null): void {
  current = set;
}

export function currentMotionSet(): MotionSet | null {
  return current;
}

interface Decoded {
  frames: number;
  q: Int16Array;
  lift: Int16Array;
}

const decoded = new WeakMap<ClipData, Decoded>();

function decode(c: ClipData): Decoded {
  let d = decoded.get(c);
  if (d) return d;
  const bytes = (b64: string): Int16Array => {
    const s = atob(b64);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Int16Array(u.buffer);
  };
  d = { frames: c.frames, q: bytes(c.q), lift: bytes(c.lift) };
  decoded.set(c, d);
  return d;
}

/** A clip's length in seconds. */
export function clipSeconds(lib: ClipLibrary, name: string): number {
  const c = lib.clips[name];
  return c ? c.frames / lib.fps : 1;
}

const qa = new Quaternion();
const qb = new Quaternion();
const e = new Euler();

/**
 * The clip at `t` (0–1, looping) blended between frames: each joint's local
 * rotation as XYZ Euler angles into `angles[joint]`, the hands' as
 * quaternions into `hands`; returns the hips' rise as a fraction of the hip height.
 */
export function sampleClip(
  lib: ClipLibrary,
  name: string,
  t: number,
  angles: Record<string, [number, number, number]>,
  hands: { lHand: Quaternion; rHand: Quaternion },
): number {
  const c = lib.clips[name];
  if (!c) return 0;
  const d = decode(c);
  const n = lib.joints.length;
  const pos = (((t % 1) + 1) % 1) * (d.frames - 1);
  const f0 = Math.floor(pos);
  const f1 = Math.min(d.frames - 1, f0 + 1);
  const k = pos - f0;
  for (let j = 0; j < n; j++) {
    const a = (f0 * n + j) * 4;
    const b = (f1 * n + j) * 4;
    qa.set(
      (d.q[a] ?? 0) / 32767,
      (d.q[a + 1] ?? 0) / 32767,
      (d.q[a + 2] ?? 0) / 32767,
      (d.q[a + 3] ?? 32767) / 32767,
    );
    qb.set(
      (d.q[b] ?? 0) / 32767,
      (d.q[b + 1] ?? 0) / 32767,
      (d.q[b + 2] ?? 0) / 32767,
      (d.q[b + 3] ?? 32767) / 32767,
    );
    qa.normalize().slerp(qb.normalize(), k);
    const joint = lib.joints[j] ?? '';
    if (joint === 'lHand' || joint === 'rHand') {
      hands[joint].copy(qa);
      continue;
    }
    const out = angles[joint];
    if (!out) continue;
    e.setFromQuaternion(qa, 'XYZ');
    out[0] = e.x;
    out[1] = e.y;
    out[2] = e.z;
  }
  const l0 = (d.lift[f0] ?? 0) / 1000;
  const l1 = (d.lift[f1] ?? 0) / 1000;
  return l0 + (l1 - l0) * k;
}
