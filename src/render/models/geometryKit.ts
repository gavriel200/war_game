/**
 * Builds single-mesh models from primitives: each part is transformed and
 * "painted" with vertex colors, then all parts merge into one geometry.
 * One geometry + one shared material = one draw call per model, and it can be
 * instanced. Used for trees, rocks and ground flora.
 */
import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  Euler,
  Matrix4,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2Unit } from '../../sim/core/noise';
import { swayInWind } from '../wind';

/** Shared materials for painted (vertex-colored) geometry. Never mutate. */
export const PAINTED_FLAT = new MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.9,
  metalness: 0,
});
export const PAINTED_SMOOTH = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
/** For grass blades whose normals point up (shade like the ground); sways in the wind. */
export const PAINTED_GRASS = swayInWind(new MeshLambertMaterial({ vertexColors: true }), 1.1);
/** Bushes and flowers scattered over the land: the flat look, swaying a little. */
export const PAINTED_FLORA = swayInWind(PAINTED_FLAT.clone(), 0.12);
/** Trees: flat and smooth looks, their crowns swaying gently (tall, so a small amp). */
export const PAINTED_TREE_FLAT = swayInWind(PAINTED_FLAT.clone(), 0.0035);
export const PAINTED_TREE_SMOOTH = swayInWind(PAINTED_SMOOTH.clone(), 0.0035);

export type Vec3Tuple = [number, number, number];

/** Material color swaps of the World Colors pick (catalog/worldColors.ts); null = none. */
let colorSwap: ReadonlyMap<number, number> | null = null;

/**
 * Sets the color swap applied when parts are painted from now on. The game
 * sets it once before building any model; the lab around each preview.
 */
export function setColorSwap(swap: ReadonlyMap<number, number> | null): void {
  colorSwap = swap && swap.size > 0 ? swap : null;
}

/** The swap in force (to restore it after a temporary one). */
export function currentColorSwap(): ReadonlyMap<number, number> | null {
  return colorSwap;
}

export interface PaintOptions {
  at?: Vec3Tuple;
  rot?: Vec3Tuple;
  scale?: number | Vec3Tuple;
  /** Per-face brightness variation (0 = flat color). Default 0.05. */
  jitter?: number;
  /** Varies the jitter pattern between parts. */
  seed?: number;
}

const tmpMatrix = new Matrix4();
const tmpQuat = new Quaternion();
const tmpEuler = new Euler();
const tmpPos = new Vector3();
const tmpScale = new Vector3();

/** Copy of `source`, transformed and painted. `source` is not modified. */
export function painted(
  source: BufferGeometry,
  color: ColorRepresentation,
  o: PaintOptions = {},
): BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }

  const s = o.scale ?? 1;
  tmpScale.set(...(typeof s === 'number' ? ([s, s, s] as Vec3Tuple) : s));
  tmpQuat.setFromEuler(tmpEuler.set(...(o.rot ?? [0, 0, 0])));
  tmpPos.set(...(o.at ?? [0, 0, 0]));
  g.applyMatrix4(tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));

  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const base = new Color(typeof color === 'number' ? (colorSwap?.get(color) ?? color) : color);
  const c = new Color();
  const jitter = o.jitter ?? 0.05;
  const seed = o.seed ?? 0;
  for (let tri = 0; tri < count / 3; tri++) {
    c.copy(base).multiplyScalar(1 + (hash2Unit(tri, seed, 17) - 0.5) * 2 * jitter);
    for (let v = 0; v < 3; v++) {
      const i = (tri * 3 + v) * 3;
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  return g;
}

/** Merges painted parts into one geometry (disposes the parts). */
export function mergeParts(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('mergeParts: incompatible geometries');
  for (const p of parts) p.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export interface ShadeOptions {
  /** Color multiplier at the lowest point (fake ambient occlusion). */
  bottom?: number;
  /** Color multiplier at the highest point (sun-lit tops). */
  top?: number;
  /** Extra multiplier for downward-facing faces (undersides of branches). */
  underside?: number;
}

/**
 * Bakes cheap lighting detail into vertex colors: darker near the base and on
 * undersides, lighter on top. Makes low-poly models read as much richer.
 */
export function shadeVertical(geo: BufferGeometry, o: ShadeOptions = {}): BufferGeometry {
  const bottom = o.bottom ?? 0.7;
  const top = o.top ?? 1.08;
  const underside = o.underside ?? 0.8;
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  if (!box) return geo;
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  const span = Math.max(1e-6, box.max.y - box.min.y);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - box.min.y) / span;
    let k = bottom + (top - bottom) * t;
    if (nor && nor.getY(i) < -0.2) k *= underside;
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Pushes vertices in or out from the geometry's center by a random amount,
 * for lumpy natural shapes (rocks). Vertices at the same position move
 * together, so faces stay connected.
 */
export function displace(geo: BufferGeometry, amount: number, seed: number): BufferGeometry {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const h = hash2Unit(Math.round(x * 997 + z * 131), Math.round(y * 991), seed) - 0.5;
    const k = 1 + (h * 2 * amount) / len;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  pos.needsUpdate = true;
  return geo;
}
