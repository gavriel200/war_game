/**
 * Freezing a subtree's matrices. Every frame three.js recomposes the matrix
 * of every object in the scene (`matrixWorldAutoUpdate = false` only skips
 * one node's own multiply: its children are still visited and recomposed).
 * Hundreds of trees that stand still were the biggest share of that.
 *
 * A frozen root keeps the matrices it had and three.js doesn't descend into
 * it at all. Only for subtrees whose parent never moves (the world group).
 */
import type { Object3D } from 'three';

function skip(): void {}

/** Brings a (possibly frozen) subtree's matrices up to date, e.g. after its contents changed. */
export function refreshMatrices(root: Object3D): void {
  Object.getPrototypeOf(root).updateMatrixWorld.call(root, true);
}

/** Freezes (or thaws) `root`'s whole subtree; freezing first brings its matrices up to date. */
export function setMatricesFrozen(root: Object3D, frozen: boolean): void {
  const isFrozen = Object.prototype.hasOwnProperty.call(root, 'updateMatrixWorld');
  if (frozen === isFrozen) return;
  if (frozen) {
    root.updateMatrixWorld(true);
    root.updateMatrixWorld = skip;
  } else {
    Reflect.deleteProperty(root, 'updateMatrixWorld');
  }
}
