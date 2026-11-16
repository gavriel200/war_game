/**
 * A building that can be under construction (the mining workshop; later any
 * built building). While unfinished, the model rises out of the ground with
 * the work done (a clipping plane cuts it off at that height), a faint ghost
 * shows the finished shape, and a bar shows the progress.
 */
import {
  Box3,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Plane,
  type Quaternion,
  Vector3,
} from 'three';
import { buildFraction } from '../../sim/buildings';
import { BUILDING_DEFS } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import { AmountBar } from './amountBar';
import { type RingState, SelectionRing } from './selectionRing';

export interface BuildingFrame {
  time: number;
  ring: RingState;
  cameraQuat: Quaternion;
}

export interface BuildingView {
  readonly root: Group;
  /** Raycast target; carries `userData.entityId` and `userData.pickKind = 'building'`. */
  readonly pickTarget: Object3D;
  update(building: Building, world: World, f: BuildingFrame): void;
}

export class ConstructionView implements BuildingView {
  readonly root = new Group();
  readonly pickTarget: Object3D;
  private readonly ring: SelectionRing;
  private readonly bar = new AmountBar(1.6, 0.16);
  private readonly ghost: Object3D;
  /** Cuts the model off above the built height... */
  private readonly clip = new Plane(new Vector3(0, -1, 0), 0);
  /** ...and the ghost below it, so the ghost only shows what's still to build. */
  private readonly ghostClip = new Plane(new Vector3(0, 1, 0), 0);
  private readonly ghostMaterial = new MeshBasicMaterial({
    color: 0xfff4dc,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    clippingPlanes: [this.ghostClip],
  });
  private readonly height: number;
  /** Original materials while the model is shown clipped; null once built. */
  private originals: Map<Mesh, Material | Material[]> | null = new Map();

  /**
   * @param refresh called every frame once the building is finished (e.g. to
   *   show stored goods)
   */
  constructor(
    building: Building,
    world: World,
    model: Object3D,
    teamColor: number,
    private readonly refresh?: (building: Building) => void,
  ) {
    this.pickTarget = model;
    model.userData['entityId'] = building.id;
    model.userData['pickKind'] = 'building';
    this.ring = new SelectionRing(BUILDING_DEFS[building.kind].radius + 0.9, teamColor);
    this.height = new Box3().setFromObject(model).max.y;
    this.bar.root.position.y = this.height + 0.8;

    this.ghost = model.clone();
    this.ghost.traverse((o) => {
      if (o instanceof Mesh) {
        o.material = this.ghostMaterial;
        o.castShadow = false;
        o.raycast = () => undefined;
      }
    });
    this.root.add(model, this.ghost, this.ring.root, this.bar.root);
    const { x, z } = building.pos;
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);

    // Clipped copies of the materials, so only this building is cut off.
    model.traverse((o) => {
      if (!(o instanceof Mesh) || !this.originals) return;
      this.originals.set(o, o.material);
      const clone = (m: Material): Material => {
        const c = m.clone();
        c.clippingPlanes = [this.clip];
        c.clipShadows = true;
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
    });
    if (building.complete) this.finish();
  }

  update(building: Building, _world: World, f: BuildingFrame): void {
    this.ring.update(f.ring, f.time);
    if (building.complete) {
      if (this.originals) this.finish();
      this.refresh?.(building);
      return;
    }
    const progress = buildFraction(building);
    // Always show a little (the foundation) so a fresh site is visible.
    const top = this.root.position.y + this.height * (0.04 + 0.96 * progress);
    this.clip.constant = top;
    this.ghostClip.constant = -top;
    this.bar.update(progress, 1, f.cameraQuat);
  }

  /** Puts the shared materials back and drops the construction extras. */
  private finish(): void {
    if (!this.originals) return;
    for (const [mesh, material] of this.originals) {
      const clipped = mesh.material;
      for (const m of Array.isArray(clipped) ? clipped : [clipped]) m.dispose();
      mesh.material = material;
    }
    this.originals = null;
    this.ghost.removeFromParent();
    this.ghostMaterial.dispose();
    this.bar.root.removeFromParent();
  }
}
