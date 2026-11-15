import { type BufferGeometry, Group, Mesh, type Object3D, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import type { Vec2 } from '../../sim/core/vec2';
import { type Massif, terrainHeight, type TerrainSpec } from '../../sim/terrain';
import type { ResourceNode } from '../../sim/types';
import type { World } from '../../sim/world';
import type { StoneDepositStyle } from '../catalog/stoneDeposits';
import { PAINTED_FLAT } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

const SHAPES = 3;
const geometryCache = new Map<string, BufferGeometry>();

function depositGeometry(style: StoneDepositStyle, shape: number, foot: boolean): BufferGeometry {
  const key = `${style.id}|${shape}|${foot ? 'foot' : 'field'}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    const seed = shape * 7919 + 13;
    geo = foot && style.buildFoot ? style.buildFoot(seed) : style.build(seed);
    geometryCache.set(key, geo);
  }
  return geo;
}

/** The mountain a deposit sits at the foot of, if any. */
function mountainAt(terrain: TerrainSpec, pos: Vec2): Massif | undefined {
  return terrain.massifs.find((m) => Math.hypot(pos.x - m.x, pos.z - m.z) < m.radius * 1.45);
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
    const mountain = style.buildFoot ? mountainAt(world.terrain, node.pos) : undefined;
    const geometry = depositGeometry(style, shape, mountain !== undefined);
    this.pickTarget = new Mesh(geometry, PAINTED_FLAT);
    this.pickTarget.castShadow = true;
    this.pickTarget.receiveShadow = true;
    // At a mountain: face away from the peak so the back merges into the slope.
    this.pickTarget.rotation.y = mountain
      ? Math.atan2(node.pos.x - mountain.x, node.pos.z - mountain.z) +
        (hash2Unit(node.id, 11, world.seed) - 0.5) * 0.5
      : hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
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
