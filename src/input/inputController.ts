/**
 * Translates mouse/keyboard input into selection changes and sim Commands.
 * This layer never mutates the World directly; it only calls `issue`.
 * Also runs building placement: a preview follows the cursor until the
 * player clicks a valid spot (or cancels).
 */
import type { Effects } from '../render/effects';
import type { PlacementGhost } from '../render/placementGhost';
import type { Hover } from '../render/worldView';
import { checkPlacement } from '../sim/buildingPlacement';
import type { Command } from '../sim/commands';
import { BUILDING_DEFS, UNIT_DEFS } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import { canGather } from '../sim/systems/gathering';
import type { BuildingKind, EntityId, PlayerId } from '../sim/types';
import type { World } from '../sim/world';
import { chooseBuilders } from './orders';
import type { Picker, ScreenRect } from './picking';
import type { Selection } from './selection';

/** Building sites snap to this grid (m), so rows of buildings line up. */
const PLACEMENT_SNAP = 0.5;

/** Pixels the mouse must move before a left press becomes a box selection. */
const DRAG_THRESHOLD = 5;

export interface InputDeps {
  canvas: HTMLCanvasElement;
  world: World;
  playerId: PlayerId;
  picker: Picker;
  selection: Selection;
  effects: Effects;
  issue: (command: Command) => void;
  /** Shows (or hides, with null) the box-selection rectangle. */
  showSelectBox: (rect: ScreenRect | null) => void;
  ghost: PlacementGhost;
}

export class InputController {
  /** What is under the cursor this frame (for highlights). */
  hover: Hover | null = null;
  private pointer: { x: number; y: number } | null = null;
  private overCanvas = false;
  private dragStart: { x: number; y: number } | null = null;
  private boxSelecting = false;
  private readonly abort = new AbortController();
  /** The building being placed, if any. */
  private placingKind: BuildingKind | null = null;
  private placingSpot: Vec2 | null = null;

  constructor(private readonly deps: InputDeps) {
    const { canvas } = deps;
    const signal = this.abort.signal;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal });
    canvas.addEventListener('dblclick', (e) => this.onDoubleClick(e), { signal });
    canvas.addEventListener('pointerenter', () => (this.overCanvas = true), { signal });
    canvas.addEventListener('pointerleave', () => (this.overCanvas = false), { signal });
    window.addEventListener('pointermove', (e) => this.onPointerMove(e), { signal });
    window.addEventListener('pointerup', (e) => this.onPointerUp(e), { signal });
    window.addEventListener('keydown', (e) => this.onKeyDown(e), { signal });
  }

  get placing(): BuildingKind | null {
    return this.placingKind;
  }

  /** Starts placing a building: a preview follows the cursor until a click places it. */
  startPlacement(kind: BuildingKind): void {
    this.placingKind = kind;
    this.dragStart = null;
    this.boxSelecting = false;
    this.deps.showSelectBox(null);
  }

  cancelPlacement(): void {
    this.placingKind = null;
    this.placingSpot = null;
    this.deps.ghost.hide();
  }

  /** Refreshes hover state once per frame (cheaper than on every mousemove). */
  update(): void {
    if (this.placingKind) {
      this.hover = null;
      this.updatePlacement(this.placingKind);
      return;
    }
    this.hover =
      this.pointer && this.overCanvas && !this.boxSelecting ? this.pickSelectable(this.pointer) : null;
    this.setCursor(this.hover ? 'pointer' : 'default');
  }

  private updatePlacement(kind: BuildingKind): void {
    const ground =
      this.pointer && this.overCanvas ? this.deps.picker.ground(this.pointer.x, this.pointer.y) : null;
    if (!ground) {
      this.placingSpot = null;
      this.deps.ghost.hide();
      return;
    }
    const spot = {
      x: Math.round(ground.x / PLACEMENT_SNAP) * PLACEMENT_SNAP,
      z: Math.round(ground.z / PLACEMENT_SNAP) * PLACEMENT_SNAP,
    };
    this.placingSpot = spot;
    const ok = checkPlacement(this.deps.world, this.deps.playerId, kind, spot) === 'ok';
    this.deps.ghost.show(kind, spot, ok);
    this.setCursor(ok ? 'copy' : 'not-allowed');
  }

  /** Places the building at the previewed spot, if allowed. Returns whether it was placed. */
  private place(kind: BuildingKind): boolean {
    const { world, playerId, selection } = this.deps;
    const spot = this.placingSpot;
    if (!spot || checkPlacement(world, playerId, kind, spot) !== 'ok') return false;
    const unitIds = chooseBuilders(world, playerId, selection.unitIds(), spot);
    this.deps.issue({ type: 'placeBuilding', playerId, building: kind, pos: spot, unitIds });
    this.deps.effects.movePing(spot);
    return true;
  }

  dispose(): void {
    this.abort.abort();
  }

  // ---------------------------------------------------------------- handlers

  private onPointerDown(e: PointerEvent): void {
    if (this.placingKind) {
      if (e.button === 0) {
        // Shift keeps placing (more of the same) if the player can afford it.
        if (this.place(this.placingKind) && !e.shiftKey) this.cancelPlacement();
      } else if (e.button === 2) {
        this.cancelPlacement();
      }
      return;
    }
    if (e.button === 0) {
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.boxSelecting = false;
    } else if (e.button === 2) {
      this.commandAt(e.clientX, e.clientY);
    }
  }

  private onPointerMove(e: PointerEvent): void {
    this.pointer = { x: e.clientX, y: e.clientY };
    if (!this.dragStart) return;
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    if (!this.boxSelecting && dx * dx + dy * dy > DRAG_THRESHOLD * DRAG_THRESHOLD) this.boxSelecting = true;
    if (this.boxSelecting) this.deps.showSelectBox(this.dragRect(e.clientX, e.clientY));
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.button !== 0 || !this.dragStart) return;
    const { selection, picker } = this.deps;

    if (this.boxSelecting) {
      const ids = picker.unitsInRect(this.dragRect(e.clientX, e.clientY)).filter((id) => this.ownsUnit(id));
      if (ids.length > 0 || !e.shiftKey) selection.selectUnits(ids, e.shiftKey);
      this.deps.showSelectBox(null);
    } else {
      this.clickSelect(this.pickSelectable({ x: e.clientX, y: e.clientY }), e.shiftKey);
    }
    this.dragStart = null;
    this.boxSelecting = false;
  }

  private clickSelect(target: Hover | null, shift: boolean): void {
    const { selection } = this.deps;
    if (!target) {
      if (!shift) selection.clear();
      return;
    }
    switch (target.kind) {
      case 'unit':
        if (shift) selection.toggleUnit(target.id);
        else selection.selectUnits([target.id]);
        return;
      case 'building':
        selection.selectBuilding(target.id);
        return;
      case 'node':
        selection.selectNode(target.id);
        return;
    }
  }

  /** Double-click a unit: select all of your units of that kind on screen. */
  private onDoubleClick(e: MouseEvent): void {
    const { picker, selection, world } = this.deps;
    const id = picker.unit(e.clientX, e.clientY);
    const kind = id === null ? undefined : world.units.get(id)?.kind;
    if (kind === undefined) return;
    selection.selectUnits(
      picker.unitsOnScreen().filter((u) => this.ownsUnit(u) && world.units.get(u)?.kind === kind),
    );
  }

  private onKeyDown(e: KeyboardEvent): void {
    const { selection } = this.deps;
    if (e.code === 'Escape') {
      if (this.placingKind) this.cancelPlacement();
      else selection.clear();
    }
    if (e.code === 'KeyX' && selection.unitCount > 0) {
      this.deps.issue({ type: 'stop', playerId: this.deps.playerId, unitIds: selection.unitIds() });
    }
  }

  // ---------------------------------------------------------------- helpers

  /**
   * Right-click with units selected, by what is under the cursor:
   * - a resource some of them can gather → gather (workers wood, miners stone and gold);
   * - your construction site → build it;
   * - your building that retrains some of them → go train there (workers at a workshop);
   * - anything else → move there.
   */
  private commandAt(x: number, y: number): void {
    const { selection, picker, world, playerId, effects } = this.deps;
    if (selection.unitCount === 0) return;
    const unitIds = selection.unitIds();

    const buildingId = picker.building(x, y);
    const building = buildingId === null ? undefined : world.buildings.get(buildingId);
    if (building && building.owner === playerId) {
      const units = unitIds.map((id) => world.units.get(id));
      if (!building.complete && units.some((u) => u !== undefined && UNIT_DEFS[u.kind].builds)) {
        this.deps.issue({ type: 'build', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      const retrains = BUILDING_DEFS[building.kind].retrains;
      if (
        building.complete &&
        units.some((u) => u !== undefined && retrains.some((r) => r.from === u.kind))
      ) {
        this.deps.issue({ type: 'retrain', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
    }

    const nodeId = picker.node(x, y);
    const node = nodeId === null ? undefined : world.nodes.get(nodeId);
    const gatherable =
      node &&
      unitIds.some((id) => {
        const unit = world.units.get(id);
        return unit !== undefined && canGather(unit, node);
      });
    if (node && gatherable) {
      this.deps.issue({ type: 'gather', playerId, unitIds, nodeId: node.id });
      effects.gatherPing(node.pos);
      return;
    }

    const ground = picker.ground(x, y);
    if (ground) {
      this.deps.issue({ type: 'move', playerId, unitIds, target: ground });
      effects.movePing(ground);
    }
  }

  /** What a click at this point would select (only own units count as units). */
  private pickSelectable(p: { x: number; y: number }): Hover | null {
    const hit = this.deps.picker.pick(p.x, p.y);
    if (hit?.kind === 'unit' && !this.ownsUnit(hit.id)) return null;
    return hit;
  }

  private ownsUnit(id: EntityId): boolean {
    return this.deps.world.units.get(id)?.owner === this.deps.playerId;
  }

  private dragRect(x: number, y: number): ScreenRect {
    const start = this.dragStart ?? { x, y };
    return {
      left: Math.min(start.x, x),
      top: Math.min(start.y, y),
      right: Math.max(start.x, x),
      bottom: Math.max(start.y, y),
    };
  }

  private setCursor(cursor: string): void {
    if (this.deps.canvas.style.cursor !== cursor) this.deps.canvas.style.cursor = cursor;
  }
}
