/**
 * Small helpers for building low-poly models out of primitives as a Group of
 * meshes (used where parts animate or take the team color: workers, buildings).
 * Materials are cached per color so identical parts share one material.
 */
import {
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';

const materialCache = new Map<string, MeshStandardMaterial>();

/** Shared flat-shaded material. Never mutate the returned instance. */
export function flatMaterial(color: ColorRepresentation, roughness = 0.9): MeshStandardMaterial {
  const key = `${String(color)}|${roughness}`;
  let material = materialCache.get(key);
  if (!material) {
    material = new MeshStandardMaterial({ color, roughness, metalness: 0, flatShading: true });
    materialCache.set(key, material);
  }
  return material;
}

/** Shared self-lit material (flames, glowing windows). */
export function glowMaterial(color: ColorRepresentation): MeshStandardMaterial {
  const key = `glow|${String(color)}`;
  let material = materialCache.get(key);
  if (!material) {
    material = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 1 });
    materialCache.set(key, material);
  }
  return material;
}

export interface PartOptions {
  rotation?: [number, number, number];
  scale?: [number, number, number];
  castShadow?: boolean;
  glow?: boolean;
}

/** A shadow-casting mesh at (x, y, z), optionally added to `parent`. */
export function part(
  geometry: BufferGeometry,
  color: ColorRepresentation,
  x: number,
  y: number,
  z: number,
  parent?: Object3D,
  options: PartOptions = {},
): Mesh {
  const mesh = new Mesh(geometry, options.glow ? glowMaterial(color) : flatMaterial(color));
  mesh.position.set(x, y, z);
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.scale) mesh.scale.set(...options.scale);
  mesh.castShadow = options.castShadow ?? !options.glow;
  mesh.receiveShadow = true;
  parent?.add(mesh);
  return mesh;
}

/** An empty transform node at (x, y, z) under `parent`. */
export function pivot(parent: Object3D, x: number, y: number, z: number): Group {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** Team color darkened (`factor` < 1) or lightened (> 1), as 0xRRGGBB. */
export function shade(color: number, factor: number): number {
  return new Color(color).multiplyScalar(factor).getHex();
}
