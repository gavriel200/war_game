/** A gold deposit: painted rock plus its shiny gold parts; shrinks as it's mined. */
import { Group, Mesh, type Object3D, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode } from '../../sim/types';
import type { World } from '../../sim/world';
import { GOLD_MATERIAL, type GoldDepositGeometry, type GoldDepositStyle } from '../catalog/goldDeposits';
import { PAINTED_FLAT } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

const SHAPES = 3;
const cache = new Map<string, GoldDepositGeometry>();

function goldGeometry(style: GoldDepositStyle, shape: number): GoldDepositGeometry {
  const key = `${style.id}|${shape}`;
  let geo = cache.get(key);
  if (!geo) {
    geo = style.build(shape * 6151 + 29);
    cache.set(key, geo);
  }
  return geo;
}

export class GoldView implements NodeView {
  readonly root = new Group();
  readonly pickTarget = new Group();
  readonly displayName = 'Gold deposit';
  private readonly ring = new SelectionRing(1.45, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(1.2, 0.14);
  private readonly baseScale: number;

  constructor(node: ResourceNode, world: World, style: GoldDepositStyle) {
    const geo = goldGeometry(style, Math.floor(hash2Unit(node.id, 9, world.seed) * SHAPES));
    for (const [geometry, material] of [
      [geo.rock, PAINTED_FLAT],
      [geo.gold, GOLD_MATERIAL],
    ] as const) {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.pickTarget.add(mesh);
    }
    this.pickTarget.rotation.y = hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.baseScale = 0.92 + hash2Unit(node.id, 13, world.seed) * 0.16;
    geo.rock.computeBoundingBox();
    this.bar.root.position.y = (geo.rock.boundingBox?.max.y ?? 1) * this.baseScale + 0.7;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    // Sink slightly so the base never floats on gentle slopes.
    this.root.position.set(
      node.pos.x,
      terrainHeight(world.terrain, node.pos.x, node.pos.z) - 0.06,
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
