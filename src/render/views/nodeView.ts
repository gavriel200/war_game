/** Common shape of resource-node views (trees, stone deposits, …). */
import type { Group, Object3D, Quaternion } from 'three';
import type { ResourceNode } from '../../sim/types';
import type { RingState } from './selectionRing';

export interface NodeView {
  readonly root: Group;
  /** Raycast target; carries `userData.entityId` and `userData.pickKind = 'node'`. */
  readonly pickTarget: Object3D;
  /** Display name ("Pine", "Stone deposit"…). */
  readonly displayName: string;
  update(node: ResourceNode, dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void;
  /**
   * Nothing on it moves until the node changes (a standing tree no one is
   * chopping): the world view stops three.js recomputing its matrices.
   */
  readonly settled?: boolean;
  /** What stays behind when the node is used up (stump, rubble), if anything. */
  createRemains(): Object3D | null;
}
