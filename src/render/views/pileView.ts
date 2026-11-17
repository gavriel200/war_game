/**
 * Loose goods on the ground (a dropped load, a demolished building's
 * materials): a stack of logs or blocks that grows and shrinks with the
 * amount, with an amount bar when hovered or selected.
 */
import { Group, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode, ResourceType } from '../../sim/types';
import type { World } from '../../sim/world';
import { AmountBar } from './amountBar';
import { buildGoodsPile, type GoodsPile, showItems } from './goodsPile';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

/** Items drawn at most, and how much one item stands for. */
const MAX_ITEMS = 10;
const PER_ITEM = 5;

const NAMES: Record<ResourceType, string> = { wood: 'Wood pile', stone: 'Stone pile', gold: 'Gold pile' };

export class PileView implements NodeView {
  readonly root = new Group();
  readonly pickTarget: Group;
  readonly displayName: string;
  private readonly pile: GoodsPile;
  private readonly ring = new SelectionRing(0.8, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(0.9, 0.12);
  /** The most this pile has held (the bar's full mark). */
  private most: number;

  constructor(node: ResourceNode, world: World) {
    const resource = RESOURCE_NODE_DEFS[node.kind].resource;
    this.displayName = NAMES[resource];
    this.pile = buildGoodsPile(resource, MAX_ITEMS);
    this.pickTarget = this.pile.root;
    this.pickTarget.rotation.y = hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    for (const m of this.pile.items) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.bar.root.position.y = 1.1;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    this.root.position.set(node.pos.x, terrainHeight(world.terrain, node.pos.x, node.pos.z), node.pos.z);
    this.most = node.amount;
  }

  update(node: ResourceNode, _dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    this.most = Math.max(this.most, node.amount);
    showItems(this.pile, Math.min(MAX_ITEMS, Math.max(1, Math.ceil(node.amount / PER_ITEM))));
    // Big piles (a demolished hall's worth) are drawn a little larger.
    this.pickTarget.scale.setScalar(Math.min(1.6, 1 + Math.max(0, node.amount - MAX_ITEMS * PER_ITEM) / 200));
    this.ring.update(ring, time);
    this.bar.update(node.amount / this.most, ring === 'none' ? 0 : 1, cameraQuat);
  }

  createRemains(): null {
    return null;
  }
}
