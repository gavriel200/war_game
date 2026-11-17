/**
 * Lowers a terrain-hugging mesh where the ground is dug (trenches), keeping
 * its original heights so it can be redone whenever the ground changes.
 * Only vertices whose dip changed are touched; normals are recomputed only
 * if something moved.
 */
import type { BufferAttribute, Mesh } from 'three';
import type { World } from '../sim/world';
import { groundDip } from './groundDip';

type DipFn = (world: World, x: number, z: number) => number;

interface DipState {
  base: Float32Array;
  dip: Float32Array;
}

const states = new WeakMap<Mesh, DipState>();

/**
 * Applies the current trench dips to `mesh` (positions in world x/z, y up, no
 * transform). `dipAt` gives the depth: the trench's shape by default; the
 * terrain mesh passes `terrainDipAt` (a wider hole under the overlay).
 */
export function applyGroundDip(mesh: Mesh, world: World, dipAt: DipFn = groundDip): void {
  const pos = mesh.geometry.getAttribute('position') as BufferAttribute;
  let state = states.get(mesh);
  if (!state) {
    const base = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) base[i] = pos.getY(i);
    state = { base, dip: new Float32Array(pos.count) };
    states.set(mesh, state);
  }
  let changed = false;
  for (let i = 0; i < pos.count; i++) {
    const d = dipAt(world, pos.getX(i), pos.getZ(i));
    if (d === state.dip[i]) continue;
    state.dip[i] = d;
    pos.setY(i, (state.base[i] ?? 0) - d);
    changed = true;
  }
  if (!changed) return;
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}
