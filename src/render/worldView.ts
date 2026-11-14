/**
 * Mirrors the simulation World into the Three.js scene.
 *
 * Each frame it reconciles: creates views for new entities, updates existing
 * ones, removes views whose entity is gone. Views never mutate the World.
 */
import { type Camera, Group, type Object3D, type Scene, type Vector3 } from 'three';
import type { ActiveDesign } from '../design/design';
import type { EntityId } from '../sim/types';
import { getPlayer, type World } from '../sim/world';
import { TownHallView } from './views/townHallView';
import { TreeView } from './views/treeView';
import { ringState } from './views/selectionRing';
import { WorkerView } from './views/workerView';

export type PickKind = 'unit' | 'building' | 'tree';

export interface Hover {
  kind: PickKind;
  id: EntityId;
}

/** Read-only view of what is selected (implemented by input/Selection). */
export interface SelectionView {
  readonly units: ReadonlySet<EntityId>;
  readonly building: EntityId | null;
  readonly node: EntityId | null;
}

export interface FrameInfo {
  alpha: number;
  dt: number;
  time: number;
  camera: Camera;
  selection: SelectionView;
  hover: Hover | null;
}

export class WorldView {
  private readonly root = new Group();
  private readonly units = new Map<EntityId, WorkerView>();
  private readonly trees = new Map<EntityId, TreeView>();
  private readonly buildings = new Map<EntityId, TownHallView>();

  constructor(
    scene: Scene,
    world: World,
    private readonly design: ActiveDesign,
  ) {
    this.root.name = 'world';
    scene.add(this.root);
    for (const building of world.buildings.values()) {
      const view = new TownHallView(building, world, design.townHall, getPlayer(world, building.owner).color);
      this.buildings.set(building.id, view);
      this.root.add(view.root);
    }
  }

  sync(world: World, f: FrameInfo): void {
    const isHovered = (kind: PickKind, id: EntityId): boolean => f.hover?.kind === kind && f.hover.id === id;

    // Units
    for (const unit of world.units.values()) {
      let view = this.units.get(unit.id);
      if (!view) {
        view = new WorkerView(this.design.worker, getPlayer(world, unit.owner).color);
        this.units.set(unit.id, view);
        this.root.add(view.root);
      }
      const ring = ringState(f.selection.units.has(unit.id), isHovered('unit', unit.id));
      view.update(unit, world, f.alpha, f.dt, f.time, ring);
    }
    for (const [id, view] of this.units) {
      if (!world.units.has(id)) {
        this.root.remove(view.root);
        this.units.delete(id);
      }
    }

    // Trees
    for (const node of world.nodes.values()) {
      let view = this.trees.get(node.id);
      if (!view) {
        view = new TreeView(node, world, this.design.trees);
        this.trees.set(node.id, view);
        this.root.add(view.root);
      }
      const ring = ringState(f.selection.node === node.id, isHovered('tree', node.id));
      view.update(node, f.dt, f.time, ring, f.camera.quaternion);
    }
    for (const [id, view] of this.trees) {
      if (!world.nodes.has(id)) {
        this.root.remove(view.root);
        this.root.add(view.createStump());
        this.trees.delete(id);
      }
    }

    // Buildings
    for (const [id, view] of this.buildings) {
      const building = world.buildings.get(id);
      if (!building) continue;
      const ring = ringState(f.selection.building === id, isHovered('building', id));
      view.update(getPlayer(world, building.owner).stockpile.wood, f.time, ring);
    }
  }

  treePickTargets(): Object3D[] {
    return [...this.trees.values()].map((t) => t.pickTarget);
  }

  buildingPickTargets(): Object3D[] {
    return [...this.buildings.values()].map((b) => b.pickTarget);
  }

  /** Display name of a tree's species ("Pine", "Oak"…). */
  treeSpecies(id: EntityId): string | undefined {
    return this.trees.get(id)?.speciesName;
  }

  /** Writes the on-screen anchor point of a unit (chest height) into `out`. */
  unitAnchor(id: EntityId, out: Vector3): Vector3 | null {
    const view = this.units.get(id);
    if (!view) return null;
    return out.copy(view.root.position).setY(view.root.position.y + view.model.centerHeight);
  }

  unitIds(): IterableIterator<EntityId> {
    return this.units.keys();
  }
}
