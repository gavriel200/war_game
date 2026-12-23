/**
 * Moving parts on buildings (user: "animations or something for it"): a saw
 * that saws, a grindstone that turns, a hoisted log that sways. Like chimney
 * smoke, each part moves itself just before it's drawn, so a model gets its
 * life without the game or the lab wiring an update call. Visual only; the
 * time comes from the page clock. Keep them few (each is one more draw).
 */
import { Group, type Object3D } from 'three';

export type Axis = 'x' | 'y' | 'z';

export type Motion =
  /** Turns round `axis` at `speed` rad/s. */
  | { readonly kind: 'spin'; readonly axis: Axis; readonly speed: number }
  /** Slides back and forth along `axis` by ±`amp` m every `period` s. */
  | { readonly kind: 'slide'; readonly axis: Axis; readonly amp: number; readonly period: number }
  /** Swings round `axis` by ±`amp` rad about `base` rad every `period` s. */
  | {
      readonly kind: 'swing';
      readonly axis: Axis;
      readonly amp: number;
      readonly period: number;
      readonly base?: number;
    };

/** Where `motion` puts the part at time `t` (s): an offset along, or an angle round, its axis. */
export function motionAt(motion: Motion, t: number): number {
  if (motion.kind === 'spin') return (t * motion.speed) % (Math.PI * 2);
  const wave = Math.sin((t / motion.period) * Math.PI * 2) * motion.amp;
  return motion.kind === 'swing' ? (motion.base ?? 0) + wave : wave;
}

/**
 * Wraps `part` (built around its pivot) in a group at (x, y, z) that moves it
 * by `motion`; `phase` (s) desyncs neighbours.
 */
export function movingPart(
  part: Object3D,
  x: number,
  y: number,
  z: number,
  motion: Motion,
  phase = 0,
): Group {
  const root = new Group();
  root.position.set(x, y, z);
  root.add(part);
  const move = (): void => {
    const v = motionAt(motion, performance.now() / 1000 + phase);
    if (motion.kind === 'slide') part.position[motion.axis] = v;
    else part.rotation[motion.axis] = v;
    part.updateMatrixWorld();
  };
  // onBeforeRender runs for meshes only: hook every mesh in the part.
  part.traverse((o) => {
    if ('isMesh' in o) o.onBeforeRender = move;
  });
  return root;
}
