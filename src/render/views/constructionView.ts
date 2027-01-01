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
import { buildFraction, siteCost } from '../../sim/buildings';
import { BUILDING_DEFS, RESOURCE_TYPES } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import { TURN_STEPS } from '../../sim/footprint';
import type { Building, ResourceType } from '../../sim/types';
import type { World } from '../../sim/world';
import { AmountBar } from './amountBar';
import { buildGoodsPile, type GoodsPile, showItems } from './goodsPile';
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
  /** What turns with the building: the model, its ghost, the site's piles. */
  private readonly body = new Group();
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
  /** Delivered materials stacked beside the site, used up as it's built. */
  private readonly piles: { resource: ResourceType; pile: GoodsPile }[] = [];
  /**
   * The yard's people (catalog yardPerson), hidden while the site is built (user: "when building,
   * the person inside with an animation shouldn't be there; they appear once it's done").
   */
  private readonly people: Object3D[] = [];
  /** Original materials while the model is shown clipped; null once built (or never clipped). */
  private originals: Map<Mesh, Material | Material[]> | null = new Map();
  private finished = false;

  /**
   * @param refresh called every frame once the building is finished (e.g. to
   *   show stored goods), with the world and the time in seconds
   * @param ownBuild for a model that shows its own building stages (the Quarry's staked site,
   *   footing, frame, roof): called with the progress instead of clipping it and showing a ghost
   */
  constructor(
    building: Building,
    world: World,
    model: Object3D,
    teamColor: number,
    private readonly refresh?: (building: Building, world: World, time: number) => void,
    private readonly ownBuild?: (progress: number) => void,
  ) {
    this.pickTarget = model;
    model.userData['entityId'] = building.id;
    model.userData['pickKind'] = 'building';
    this.ring = new SelectionRing(BUILDING_DEFS[building.kind].radius + 0.9, teamColor);
    this.height = visibleHeight(model);
    this.bar.root.position.y = this.height + 0.8;

    model.traverse((o) => {
      if (o.userData['yardPerson']) this.people.push(o);
    });
    for (const p of this.people) p.visible = false;
    this.ghost = model.clone();
    const ghostPeople: Object3D[] = [];
    this.ghost.traverse((o) => {
      if (o.userData['yardPerson']) ghostPeople.push(o);
    });
    for (const p of ghostPeople) p.removeFromParent();
    this.ghost.traverse((o) => {
      if (o instanceof Mesh) {
        o.material = this.ghostMaterial;
        o.castShadow = false;
        o.raycast = () => undefined;
      }
    });
    // The model, its ghost and the site's piles turn with the building (Building.turn); the ring and
    // bar stay unturned (the bar faces the camera).
    this.body.rotation.y = (building.turn * 2 * Math.PI) / TURN_STEPS;
    this.body.add(model);
    if (!ownBuild) this.body.add(this.ghost);
    else this.originals = null;
    this.root.add(this.body, this.ring.root, this.bar.root);
    this.buildPiles(building);
    const { x, z } = building.pos;
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);

    // Clipped copies of the materials, so only this building is cut off.
    if (this.originals)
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

  update(building: Building, world: World, f: BuildingFrame): void {
    this.ring.update(f.ring, f.time);
    if (building.complete) {
      if (!this.finished) this.finish();
      this.refresh?.(building, world, f.time);
      return;
    }
    const progress = buildFraction(building);
    this.updatePiles(building, progress);
    this.ownBuild?.(progress);
    // Always show a little (the foundation) so a fresh site is visible.
    const top = this.root.position.y + this.height * (0.04 + 0.96 * progress);
    this.clip.constant = top;
    this.ghostClip.constant = -top;
    this.bar.update(progress, 1, f.cameraQuat);
  }

  /** Up to six logs / stone blocks per material, by the site's front-right corner. */
  private buildPiles(building: Building): void {
    const cost = siteCost(building);
    let front = 1.5;
    let side = 1.5;
    for (const part of BUILDING_DEFS[building.kind].footprint) {
      if (part.shape !== 'rect') continue;
      front = Math.max(front, part.maxZ);
      side = Math.max(side, part.maxX);
    }
    let slot = 0;
    for (const r of RESOURCE_TYPES) {
      if ((cost[r] ?? 0) <= 0) continue;
      const pile = buildGoodsPile(r, 6);
      pile.root.position.set(side + 0.7, 0, front - 0.6 - slot * 1.1);
      slot++;
      showItems(pile, 0);
      this.body.add(pile.root);
      this.piles.push({ resource: r, pile });
    }
  }

  /** Shows what has been brought and not yet built in. */
  private updatePiles(building: Building, progress: number): void {
    const cost = siteCost(building);
    for (const p of this.piles) {
      const total = cost[p.resource] ?? 0;
      const left = total > 0 ? Math.max(0, building.delivered[p.resource] - total * progress) / total : 0;
      showItems(p.pile, Math.ceil(left * p.pile.items.length));
    }
  }

  /** Puts the shared materials back and drops the construction extras. */
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.ownBuild?.(1);
    for (const [mesh, material] of this.originals ?? []) {
      const clipped = mesh.material;
      for (const m of Array.isArray(clipped) ? clipped : [clipped]) m.dispose();
      mesh.material = material;
    }
    this.originals = null;
    for (const p of this.people) p.visible = true;
    this.ghost.removeFromParent();
    this.ghostMaterial.dispose();
    for (const p of this.piles) p.pile.root.removeFromParent();
    this.bar.root.removeFromParent();
  }
}

/** Top of what is shown (level pieces still to come are hidden and don't count). */
function visibleHeight(model: Object3D): number {
  model.updateMatrixWorld(true);
  const box = new Box3();
  const part = new Box3();
  model.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    if (b) box.union(part.copy(b).applyMatrix4(o.matrixWorld));
  });
  return box.isEmpty() ? 1 : box.max.y;
}
