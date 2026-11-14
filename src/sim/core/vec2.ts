/**
 * A point or direction on the ground plane.
 * Uses x/z (not x/y) so it maps 1:1 onto the 3D world, where y is up.
 */
export interface Vec2 {
  x: number;
  z: number;
}

export function vec2(x: number, z: number): Vec2 {
  return { x, z };
}

export function copyVec2(v: Vec2): Vec2 {
  return { x: v.x, z: v.z };
}

export function distanceSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.sqrt(distanceSq(a, b));
}

export function length(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}
