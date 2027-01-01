/**
 * A Mountain Rock (sim/quarry.ts) in the picked look: the hill shows how much is left as it is
 * mined (MountainRockModel.setAmount), with an amount bar when hovered or selected.
 */
import { Group, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode } from '../../sim/types';
import type { World } from '../../sim/world';
import type { MountainRockModel, MountainRockVariant } from '../catalog/mountainRocks';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';
import { rockFront } from '../../sim/quarry';
import type { MountainStyle } from '../catalog/mountains';
import { rockSurfaceHeight } from '../mountainRock';

export class MountainRockView implements NodeView {
  readonly root = new Group();
  readonly pickTarget: Group;
  readonly displayName = 'Mountain Rock';
  private readonly model: MountainRockModel;
  private readonly ring = new SelectionRing(
    RESOURCE_NODE_DEFS.mountainRock.radius + 0.4,
    RESOURCE_RING_COLOR,
  );
  private readonly bar = new AmountBar(2.4, 0.2);
  private shown = -1;
  private readonly world: World;
  /** The Quarry it turned to face (its cut side toward the yard), once one stands by it. */
  private facing: number | null = null;
  private lastFaceCheck = -1;

  constructor(node: ResourceNode, world: World, look: MountainRockVariant, mountains?: MountainStyle) {
    this.world = world;
    this.model = look.build(node.id);
    this.pickTarget = new Group();
    this.pickTarget.add(this.model.root);
    // Its cut face out of the mountain, downhill: where a Quarry for it will stand.
    const front = rockFront(world, node);
    this.pickTarget.rotation.y = Math.atan2(front.x, front.z);
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.bar.root.position.y = 6.5;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    // Set on the ground at its front (the low side), so its back sinks into the mountain and its
    // front never hangs over the plain (lab note, 2026-12-31: "many floating parts").
    const base = Math.min(
      terrainHeight(world.terrain, node.pos.x, node.pos.z),
      terrainHeight(world.terrain, node.pos.x + front.x * 2.8, node.pos.z + front.z * 2.8),
    );
    this.root.position.set(node.pos.x, base - 0.2, node.pos.z);
    // A look cut into the mountain follows the stone the player sees.
    const yaw = this.pickTarget.rotation.y;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const rootY = base - 0.2;
    const at = (x: number, z: number): [number, number] => [
      node.pos.x + x * c + z * sn,
      node.pos.z - x * sn + z * c,
    ];
    this.model.fit?.({
      top: (x, z) => {
        const [wx, wz] = at(x, z);
        return (
          (mountains
            ? rockSurfaceHeight(world.terrain, mountains, wx, wz)
            : terrainHeight(world.terrain, wx, wz)) - rootY
        );
      },
      bare: (x, z) => {
        const [wx, wz] = at(x, z);
        return terrainHeight(world.terrain, wx, wz) - rootY;
      },
      rock: mountains?.rock ?? 0x8f8a80,
      rockDark: mountains?.rockDark ?? 0x6f6a62,
    });
  }

  update(node: ResourceNode, _dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    const left = node.amount / RESOURCE_NODE_DEFS.mountainRock.amount;
    // Re-shaped only when the look would change (it has a handful of stages).
    const step = Math.round(left * 40);
    if (step !== this.shown) {
      this.shown = step;
      this.model.setAmount(left);
    }
    if (time - this.lastFaceCheck > 1) {
      this.lastFaceCheck = time;
      this.faceQuarry(node);
    }
    this.ring.update(ring, time);
    this.bar.update(left, ring === 'none' ? 0 : 1, cameraQuat);
  }

  /** Turns the cut face (+z) toward the Quarry working it, so yard and rock read as one. */
  private faceQuarry(node: ResourceNode): void {
    for (const b of this.world.buildings.values()) {
      if (b.kind !== 'quarry' || b.rockId !== node.id || b.id === this.facing) continue;
      this.facing = b.id;
      this.pickTarget.rotation.y = Math.atan2(b.pos.x - node.pos.x, b.pos.z - node.pos.z);
      return;
    }
  }

  createRemains(): null {
    return null;
  }
}

/** A Quarry yard's stone: drawn by the Quarry itself (its stacks), so nothing here. */
export class YardStoneView implements NodeView {
  readonly root = new Group();
  readonly pickTarget = new Group();
  readonly displayName = 'Quarry yard';
  readonly settled = true;

  update(): void {
    // The Quarry's own model shows the stock.
  }

  createRemains(): null {
    return null;
  }
}
