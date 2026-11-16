/**
 * The player's current selection (UI state, not part of the simulation).
 * Either a group of own units, or a single building, or a single resource node.
 */
import type { SelectionView } from '../render/worldView';
import type { EntityId } from '../sim/types';
import { isInside, type World } from '../sim/world';

export type SelectionKind = 'none' | 'units' | 'building' | 'node';

export class Selection implements SelectionView {
  private readonly unitSet = new Set<EntityId>();
  private buildingId: EntityId | null = null;
  private nodeId: EntityId | null = null;
  /** Increments on every change; lets the HUD skip redundant updates. */
  version = 0;

  get kind(): SelectionKind {
    if (this.unitSet.size > 0) return 'units';
    if (this.buildingId !== null) return 'building';
    if (this.nodeId !== null) return 'node';
    return 'none';
  }

  get units(): ReadonlySet<EntityId> {
    return this.unitSet;
  }

  get building(): EntityId | null {
    return this.buildingId;
  }

  get node(): EntityId | null {
    return this.nodeId;
  }

  get unitCount(): number {
    return this.unitSet.size;
  }

  unitIds(): EntityId[] {
    return [...this.unitSet];
  }

  /** Replaces the selection with these units, or adds them when `additive`. */
  selectUnits(ids: Iterable<EntityId>, additive = false): void {
    if (!additive) this.reset();
    else this.clearNonUnits();
    for (const id of ids) this.unitSet.add(id);
    this.version++;
  }

  toggleUnit(id: EntityId): void {
    this.clearNonUnits();
    if (!this.unitSet.delete(id)) this.unitSet.add(id);
    this.version++;
  }

  selectBuilding(id: EntityId): void {
    this.reset();
    this.buildingId = id;
    this.version++;
  }

  selectNode(id: EntityId): void {
    this.reset();
    this.nodeId = id;
    this.version++;
  }

  clear(): void {
    if (this.kind === 'none') return;
    this.reset();
    this.version++;
  }

  /** Drops entities that no longer exist (e.g. a depleted tree). */
  prune(world: World): void {
    for (const id of this.unitSet) {
      // Gone, or inside a building (retraining) where it can't take orders.
      const unit = world.units.get(id);
      if (!unit || isInside(unit)) {
        this.unitSet.delete(id);
        this.version++;
      }
    }
    if (this.buildingId !== null && !world.buildings.has(this.buildingId)) {
      this.buildingId = null;
      this.version++;
    }
    if (this.nodeId !== null && !world.nodes.has(this.nodeId)) {
      this.nodeId = null;
      this.version++;
    }
  }

  private reset(): void {
    this.unitSet.clear();
    this.clearNonUnits();
  }

  private clearNonUnits(): void {
    this.buildingId = null;
    this.nodeId = null;
  }
}
