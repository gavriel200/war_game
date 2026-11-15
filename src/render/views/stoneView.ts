import { type BufferGeometry, Group, Mesh, type Object3D, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode } from '../../sim/types';
import type { World } from '../../sim/world';
import type { StoneDepositStyle } from '../catalog/stoneDeposits';
import { PAINTED_FLAT } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

const SHAPES = 3;
const geometryCache = new Map<string, BufferGeometry>();

function depositGeometry(style: StoneDepositStyle, shape: number): BufferGeometry {
  const key = `${style.id}|${shape}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = style.build(shape * 7919 + 13);
    geometryCache.set(key, geo);
  }
  return geo;
}

/** A stone deposit: shows a stone bar on hover/selection and shrinks as it's quarried. */
export class StoneView implements NodeView {
  readonly root = new Group();
  readonly pickTarget: Mesh;
  readonly displayName = 'Stone deposit';
  private readonly ring = new SelectionRing(1.65, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(1.3, 0.14);
  private readonly baseScale: number;

  constructor(node: ResourceNode, world: World, style: StoneDepositStyle) {
    const shape = Math.floor(hash2Unit(node.id, 9, world.seed) * SHAPES);
    const geometry = depositGeometry(style, shape);
    this.pickTarget = new Mesh(geometry, PAINTED_FLAT);
    this.pickTarget.castShadow = true;
    this.pickTarget.receiveShadow = true;
    this.pickTarget.rotation.y = hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.baseScale = 0.9 + hash2Unit(node.id, 13, world.seed) * 0.2;
    this.bar.root.position.y = (geometry.boundingBox?.max.y ?? 1.2) * this.baseScale + 0.7;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    // Sink slightly so the base never floats on slopes.
    this.root.position.set(
      node.pos.x,
      terrainHeight(world.terrain, node.pos.x, node.pos.z) - 0.08,
      node.pos.z,
    );
    this.applyScale(node);
  }

  update(node: ResourceNode, _dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    this.applyScale(node);
    this.ring.update(ring, time);
    this.bar.update(node.amount / RESOURCE_NODE_DEFS[node.kind].amount, ring === 'none' ? 0 : 1, cameraQuat);
  }

  createRemains(): Object3D | null {
    return null;
  }

  private applyScale(node: ResourceNode): void {
    const full = RESOURCE_NODE_DEFS[node.kind].amount;
    this.pickTarget.scale.setScalar(this.baseScale * (0.55 + 0.45 * Math.min(1, node.amount / full)));
  }
}
