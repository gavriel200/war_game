/**
 * Unit vectors in six directions (every 60°), and the same set turned by
 * 30°, as constants: sim code spreads things in rings with these instead
 * of Math.cos/sin, which aren't bit-identical across browsers (CLAUDE.md #1).
 */
import type { Vec2 } from './vec2';

const H = 0.8660254037844386; // sqrt(3) / 2

/** Directions at 0°, 60°, … 300° (x = cos, z = sin). */
export const HEX_DIRS: readonly Vec2[] = [
  { x: 1, z: 0 },
  { x: 0.5, z: H },
  { x: -0.5, z: H },
  { x: -1, z: 0 },
  { x: -0.5, z: -H },
  { x: 0.5, z: -H },
];

/** Directions at 30°, 90°, … 330°. */
export const HEX_DIRS_TURNED: readonly Vec2[] = [
  { x: H, z: 0.5 },
  { x: 0, z: 1 },
  { x: -H, z: 0.5 },
  { x: -H, z: -0.5 },
  { x: 0, z: -1 },
  { x: H, z: -0.5 },
];
