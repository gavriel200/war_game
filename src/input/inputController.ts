/**
 * Translates mouse/keyboard input into selection changes and sim Commands.
 * This layer never mutates the World directly; it only calls `issue`.
 * Also runs building placement: a preview follows the cursor until the
 * player clicks a valid spot (or cancels).
 */
import { quarrySpot, rockFor, yardOf } from '../sim/quarry';
import { FORMATIONS, formationAllowed, formationSlots, sharedFormation } from '../sim/formations';
import { isSite, needsRepair } from '../sim/buildings';
import type { Effects } from '../render/effects';
import type { PlacementGhost } from '../render/placementGhost';
import type { Hover } from '../render/worldView';
import { checkLinePlacement, checkPlacement, type PlacementResult } from '../sim/buildingPlacement';
import { buildLimit, mayStartAnother, ownedCount } from '../sim/buildLimits';
import { lineCost, roadUpgradeShare } from '../sim/buildings';
import type { Command } from '../sim/commands';
import { POSTS, BUILDING_DEFS, UNIT_DEFS } from '../sim/config';
import { nextStance, stanceOf } from '../sim/stances';
import type { Vec2 } from '../sim/core/vec2';
import { TURN_STEPS } from '../sim/footprint';
import { wallWalkNear } from '../sim/walls';
import { polylineLength } from '../sim/ground';
import { canGather } from '../sim/systems/gathering';
import { accepts } from '../sim/storage';
import type {
  BuildingKind,
  Cost,
  EntityId,
  FormationKind,
  PlayerId,
  ResourceType,
  RouteMode,
  Unit,
} from '../sim/types';
import type { World } from '../sim/world';
import type { PickSource, ScreenRect } from './picking';
import type { Selection } from './selection';

/** What the placement preview currently shows. */
export interface PlacementPreview {
  result: PlacementResult;
  /** Line placement: length of the piece being laid (m), once a start is set. */
  length: number | null;
  /** Line placement: the start point has been clicked. */
  started: boolean;
  /** Line placement: the price of the piece being laid (road upgrades cost less), once started. */
  cost: Cost | null;
  /** Line placement: share (0–1) of it that upgrades an existing road. */
  upgradeShare: number;
}

/** Building sites snap to this grid (m), so rows of buildings line up. */
const PLACEMENT_SNAP = 0.5;

/** Pixels the mouse must move before a left press becomes a box selection. */
const DRAG_THRESHOLD = 5;

export interface InputDeps {
  canvas: HTMLCanvasElement;
  world: World;
  playerId: PlayerId;
  picker: PickSource;
  selection: Selection;
  effects: Effects;
  issue: (command: Command) => void;
  /** Shows (or hides, with null) the box-selection rectangle. */
  showSelectBox: (rect: ScreenRect | null) => void;
  ghost: PlacementGhost;
  /** How move orders choose their way (the HUD's route switch). */
  routeMode: () => RouteMode;
  /** The player left placing (to go back to the Build menu). */
  onPlacementExit?: () => void;
  /** A full-screen menu is open: game keys are the menu's. */
  menuOpen?: () => boolean;
  /** Shows the mark where soldiers were sent to attack an area (the plain move ping when not given). */
  attackMarker?: (pos: Vec2) => void;
}

export class InputController {
  /** What is under the cursor this frame (for highlights). */
  hover: Hover | null = null;
  private pointer: { x: number; y: number } | null = null;
  private overCanvas = false;
  private dragStart: { x: number; y: number } | null = null;
  private boxSelecting = false;
  /**
   * Right button held (Total War style): a click gives the order on release; a drag with a
   * formation selected draws its front line (where it stands, how wide, which way it faces).
   */
  private rightStart: { x: number; y: number } | null = null;
  private rightLine: { from: Vec2; to: Vec2 } | null = null;
  private readonly abort = new AbortController();
  /** The building being placed, if any. */
  private placingKind: BuildingKind | null = null;
  /** Setting a standing order for soldiers: click the spot (guard) or the points (patrol). */
  private postMode: { kind: 'guard' | 'patrol'; unitIds: EntityId[]; points: Vec2[] } | null = null;
  /** Soldiers waiting for the spot to attack (Z, or the panel's Attack area): one click sends them. */
  private attackMode: EntityId[] | null = null;
  private placingStore: ResourceType | null = null;
  /** The level the building is placed at (built straight at a researched level). */
  private placingLevel = 1;
  /**
   * How far the building being placed is turned, in steps of a full turn (sim/footprint.ts
   * TURN_STEPS; fractional while Q or E is held, rounded when placed). Kept between placements.
   */
  private placingTurn = 0;
  /** Q / E held: −1, 0 or 1 (turning the building being placed). */
  private turning = 0;
  private lastUpdate = 0;
  private placingSpot: Vec2 | null = null;
  /** Corners of the line being laid (line placement). */
  private linePoints: Vec2[] = [];
  private preview: PlacementPreview = {
    result: 'ok',
    length: null,
    started: false,
    cost: null,
    upgradeShare: 0,
  };

  /** Answers "what's under the cursor" from another view from now on (the strategic map, or back to 3D). */
  usePicker(picker: PickSource): void {
    this.deps.picker = picker;
  }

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
    window.addEventListener(
      'keyup',
      (e) => {
        if ((e.code === 'KeyQ' && this.turning < 0) || (e.code === 'KeyE' && this.turning > 0))
          this.turning = 0;
      },
      { signal },
    );
    window.addEventListener('blur', () => (this.turning = 0), { signal });
  }

  /** Where the cursor is over the game view (client pixels), or null when it is elsewhere. */
  get pointerOnView(): { x: number; y: number } | null {
    return this.pointer && this.overCanvas && !this.boxSelecting ? this.pointer : null;
  }

  get placing(): BuildingKind | null {
    return this.placingKind;
  }

  /** Storehouse being placed: the resource it will keep. */
  get placingStoreResource(): ResourceType | null {
    return this.placingKind ? this.placingStore : null;
  }

  /** What the placement preview shows right now (for the HUD readout). */
  get placementPreview(): PlacementPreview | null {
    return this.placingKind ? this.preview : null;
  }

  /** Starts placing a building: a preview follows the cursor until a click places it. */
  /** Starts setting a guard post (one click) or a patrol (clicks, then right-click / Enter) for soldiers. */
  startPost(kind: 'guard' | 'patrol', unitIds: readonly EntityId[]): void {
    if (unitIds.length === 0) return;
    this.exitPlacement();
    this.attackMode = null;
    this.postMode = { kind, unitIds: [...unitIds], points: [] };
  }

  /** The post being set (its points so far and the cursor on the ground), for drawing; or null. */
  get postPreview(): { kind: 'guard' | 'patrol'; points: readonly Vec2[]; cursor: Vec2 | null } | null {
    const m = this.postMode;
    if (!m) return null;
    const cursor =
      this.pointer && this.overCanvas ? this.deps.picker.ground(this.pointer.x, this.pointer.y) : null;
    return { kind: m.kind, points: m.points, cursor: cursor ? { x: cursor.x, z: cursor.z } : null };
  }

  /**
   * Starts an attack on an area (user, 2026-12-27: "send them to attack an area rather than someone
   * specific"): the next click on the ground marches the soldiers there in their formation, fighting
   * every enemy they meet on the way and round the spot.
   */
  startAttackArea(unitIds: readonly EntityId[]): void {
    if (unitIds.length === 0) return;
    this.exitPlacement();
    this.postMode = null;
    this.attackMode = [...unitIds];
  }

  /** What to do next while setting a post or an attack (shown as the hint), or null. */
  get postHint(): string | null {
    if (this.attackMode) {
      const n = this.attackMode.length;
      return `<b>Attack area</b> · click where ${n} soldier${n === 1 ? '' : 's'} will attack, fighting all they meet · Esc to cancel`;
    }
    const m = this.postMode;
    if (!m) return null;
    const n = m.unitIds.length;
    if (m.kind === 'guard')
      return `<b>Guard</b> · click the spot ${n} soldier${n === 1 ? '' : 's'} will guard · Esc to cancel`;
    return `<b>Patrol</b> · click the points of the round (${m.points.length} so far) · right-click or Enter to finish · Esc to cancel`;
  }

  private finishPost(): void {
    const m = this.postMode;
    this.postMode = null;
    if (!m || m.points.length === 0) return;
    // A patrol of one point is a guard post there.
    const post = m.kind === 'patrol' && m.points.length >= 2 ? 'patrol' : 'guard';
    this.deps.issue({
      type: 'setPost',
      playerId: this.deps.playerId,
      unitIds: m.unitIds,
      post,
      points: m.points,
    });
  }

  /** Moving a building: its id while its new spot is being picked (placing its kind). */
  private movingId: number | null = null;

  /** Picks a new spot for building `id` of `kind` (one click places it; Esc cancels). */
  startMove(id: number, kind: BuildingKind): void {
    this.startPlacement(kind);
    this.movingId = id;
    this.placingTurn = this.deps.world.buildings.get(id)?.turn ?? 0;
    this.turning = 0;
  }

  /** The quarter turns the building being placed is at (for the placing hint). */
  get placingTurnNow(): number {
    return Math.round(this.placingTurn) % TURN_STEPS;
  }

  /** Whether Q and E turn a building now (the camera leaves them alone). */
  get turnKeysTaken(): boolean {
    return this.placingKind !== null && !BUILDING_DEFS[this.placingKind].line;
  }

  startPlacement(kind: BuildingKind, store: ResourceType | null = null, level = 1): void {
    this.movingId = null;
    this.placingKind = kind;
    this.placingStore = store;
    this.placingLevel = level;
    this.linePoints = [];
    this.dragStart = null;
    this.boxSelecting = false;
    this.deps.showSelectBox(null);
  }

  cancelPlacement(): void {
    this.placingKind = null;
    this.movingId = null;
    this.placingSpot = null;
    this.linePoints = [];
    this.deps.ghost.hide();
  }

  /** The player leaves placing (right-click / Esc with nothing pending): tell the game. */
  private exitPlacement(): void {
    this.cancelPlacement();
    this.deps.onPlacementExit?.();
  }

  /** Refreshes hover state once per frame (cheaper than on every mousemove). */
  update(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastUpdate) / 1000);
    this.lastUpdate = now;
    // Q / E held: the building turns smoothly (half a turn a second), at any angle.
    if (this.turning !== 0 && this.turnKeysTaken)
      this.placingTurn = (this.placingTurn + this.turning * TURN_STEPS * 0.5 * dt + TURN_STEPS) % TURN_STEPS;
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
    let spot = {
      x: Math.round(ground.x / PLACEMENT_SNAP) * PLACEMENT_SNAP,
      z: Math.round(ground.z / PLACEMENT_SNAP) * PLACEMENT_SNAP,
    };
    // A Quarry goes where its rock says: in front of the cut face, facing it (lab note,
    // 2026-12-31: the stone's place in the mountain first, then the quarry based on it).
    if (kind === 'quarry') {
      const rock = rockFor(this.deps.world, ground);
      if (rock) {
        const at = quarrySpot(this.deps.world, rock);
        spot = at.pos;
        this.placingTurn = at.turn;
      }
    }
    this.placingSpot = spot;
    const line = BUILDING_DEFS[kind].line;
    if (line) {
      // Lines: each click adds a corner; the preview runs through them to the cursor.
      const points = [...this.linePoints, spot];
      const started = this.linePoints.length > 0;
      const result = started
        ? checkLinePlacement(this.deps.world, points, line.width)
        : checkLinePlacement(this.deps.world, [spot, { x: spot.x + 1, z: spot.z }], line.width);
      const ok = started ? result === 'ok' : result !== 'blocked' && result !== 'outOfBounds';
      const length = polylineLength(points);
      const upgradeShare = started ? roadUpgradeShare(this.deps.world, line, points) : 0;
      this.preview = {
        result: started || !ok ? result : 'ok',
        length: started ? length : null,
        started,
        cost: started ? lineCost(line, Math.ceil(length), upgradeShare) : null,
        upgradeShare,
      };
      this.deps.ghost.showPolyline(
        started ? points : [spot, { x: spot.x + 0.01, z: spot.z }],
        line.width,
        ok,
      );
      this.setCursor(ok ? 'crosshair' : 'not-allowed');
      return;
    }
    const result = this.placementResult(kind, spot);
    const ok = result === 'ok';
    this.preview = { result, length: null, started: false, cost: null, upgradeShare: 0 };
    this.deps.ghost.show(kind, spot, ok, this.placingStore, this.placingTurn);
    this.setCursor(ok ? 'copy' : 'not-allowed');
  }

  /** Line placement click: adds a corner (if the line so far stays valid). */
  private addLinePoint(kind: BuildingKind): void {
    const spot = this.placingSpot;
    const line = BUILDING_DEFS[kind].line;
    if (!spot || !line) return;
    const points = [...this.linePoints, spot];
    if (points.length >= 2 && checkLinePlacement(this.deps.world, points, line.width) !== 'ok') return;
    this.linePoints = points;
  }

  /** Lays the whole line clicked so far as one site. Returns whether it did. */
  private finishLine(kind: BuildingKind): boolean {
    const line = BUILDING_DEFS[kind].line;
    if (!line || this.linePoints.length < 2) return false;
    if (checkLinePlacement(this.deps.world, this.linePoints, line.width) !== 'ok') return false;
    this.deps.issue({
      type: 'placeLine',
      playerId: this.deps.playerId,
      building: kind,
      points: this.linePoints,
    });
    this.linePoints = [];
    return true;
  }

  /** Places the building at the previewed spot, if allowed. Returns whether it was placed. */
  private place(kind: BuildingKind): boolean {
    const { world, playerId } = this.deps;
    const spot = this.placingSpot;
    if (this.movingId !== null) {
      // The sim checks the spot without the building itself in the way (a short shift is fine).
      if (!spot) return false;
      this.deps.issue({
        type: 'moveBuilding',
        playerId,
        buildingId: this.movingId,
        pos: spot,
        turn: this.placingTurnNow,
      });
      this.deps.effects.movePing(spot);
      this.exitPlacement();
      return true;
    }
    if (!spot || this.placementResult(kind, spot) !== 'ok') return false;
    // A blueprint: the player sends builders to it (right-click it, or + on its panel).
    this.deps.issue({
      type: 'placeBuilding',
      playerId,
      building: kind,
      pos: spot,
      unitIds: [],
      ...(this.placingStore ? { store: this.placingStore } : {}),
      ...(this.placingLevel > 1 ? { level: this.placingLevel } : {}),
      ...(this.placingTurnNow ? { turn: this.placingTurnNow } : {}),
    });
    this.deps.effects.movePing(spot);
    // A town is founded once, and a limited building stops at its limit: nothing more to place.
    const max = buildLimit(world, playerId, kind);
    if (kind === 'townHall' || (max !== null && ownedCount(world, playerId, kind) + 1 >= max))
      this.exitPlacement();
    return true;
  }

  /** The spot's placement check, after the player's limit for `kind` (a moved building has none). */
  private placementResult(kind: BuildingKind, spot: Vec2): PlacementResult {
    const { world, playerId } = this.deps;
    if (this.movingId === null && !mayStartAnother(world, playerId, kind)) return 'atLimit';
    return checkPlacement(world, playerId, kind, spot, this.placingTurnNow);
  }

  dispose(): void {
    this.abort.abort();
  }

  // ---------------------------------------------------------------- handlers

  private onPointerDown(e: PointerEvent): void {
    if (this.attackMode) {
      const unitIds = this.attackMode;
      this.attackMode = null;
      if (e.button !== 0) return;
      const p = this.deps.picker.ground(e.clientX, e.clientY);
      if (!p) return;
      if (this.deps.attackMarker) this.deps.attackMarker({ x: p.x, z: p.z });
      else this.deps.effects.movePing({ x: p.x, z: p.z });
      this.deps.issue({
        type: 'attackMove',
        playerId: this.deps.playerId,
        unitIds,
        target: { x: p.x, z: p.z },
      });
      return;
    }
    if (this.postMode) {
      if (e.button === 0) {
        const p = this.deps.picker.ground(e.clientX, e.clientY);
        if (!p) return;
        this.postMode.points.push({ x: p.x, z: p.z });
        this.deps.effects.movePing({ x: p.x, z: p.z });
        if (this.postMode.kind === 'guard' || this.postMode.points.length >= POSTS.maxPatrolPoints)
          this.finishPost();
      } else if (e.button === 2) this.finishPost();
      return;
    }
    if (this.placingKind) {
      const isLine = BUILDING_DEFS[this.placingKind].line !== undefined;
      if (e.button === 0) {
        // Keeps placing the same thing until the player exits.
        if (isLine) this.addLinePoint(this.placingKind);
        else this.place(this.placingKind);
      } else if (e.button === 2) {
        // Right-click lays a line that has corners; with nothing pending it exits placing.
        if (!(isLine && this.finishLine(this.placingKind))) this.exitPlacement();
      }
      return;
    }
    if (e.button === 0) {
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.boxSelecting = false;
    } else if (e.button === 2) {
      this.rightStart = { x: e.clientX, y: e.clientY };
      this.rightLine = null;
    }
  }

  /** The selected soldiers' shared formation, if they have one they may use (else null). */
  private selectedFormation(): { units: Unit[]; kind: FormationKind } | null {
    const { selection, world, playerId } = this.deps;
    const units = selection
      .unitIds()
      .map((id) => world.units.get(id))
      .filter((u): u is Unit => u !== undefined);
    if (units.length < 2) return null;
    const kind = sharedFormation(units);
    return kind !== null && formationAllowed(world, playerId, kind) ? { units, kind } : null;
  }

  /** Where a drawn front line puts the group: its middle, which way it faces, how wide. */
  private lineOrder(units: readonly Unit[], from: Vec2, to: Vec2): { at: Vec2; facing: Vec2; width: number } {
    const at = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    let cx = 0;
    let cz = 0;
    for (const u of units) {
      cx += u.pos.x / units.length;
      cz += u.pos.z / units.length;
    }
    // Square to the line, on the far side from where the group stands now (it faces its advance).
    let facing = { x: -(to.z - from.z), z: to.x - from.x };
    if (facing.x * (at.x - cx) + facing.z * (at.z - cz) < 0) facing = { x: -facing.x, z: -facing.z };
    return { at, facing, width: Math.hypot(to.x - from.x, to.z - from.z) };
  }

  /** While right-dragging: the drawn line's spots, shown on the ground. */
  private updateRightDrag(x: number, y: number): void {
    if (!this.rightStart) return;
    const dx = x - this.rightStart.x;
    const dy = y - this.rightStart.y;
    if (!this.rightLine && dx * dx + dy * dy <= DRAG_THRESHOLD * DRAG_THRESHOLD * 4) return;
    const formed = this.selectedFormation();
    const from = this.deps.picker.ground(this.rightStart.x, this.rightStart.y);
    const to = this.deps.picker.ground(x, y);
    if (!formed || !from || !to) return;
    this.rightLine = { from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z } };
    const o = this.lineOrder(formed.units, this.rightLine.from, this.rightLine.to);
    this.deps.effects.formationPreview([
      ...formationSlots(formed.units, formed.kind, o.at, o.facing, o.width).values(),
    ]);
  }

  /** Right button up: the drawn line's order, or the click's. */
  private finishRight(): void {
    const start = this.rightStart;
    const line = this.rightLine;
    this.rightStart = null;
    this.rightLine = null;
    this.deps.effects.formationPreview(null);
    if (!start) return;
    const formed = line ? this.selectedFormation() : null;
    if (line && formed) {
      const o = this.lineOrder(formed.units, line.from, line.to);
      const { playerId, selection } = this.deps;
      this.deps.issue({
        type: 'move',
        playerId,
        unitIds: selection.unitIds(),
        target: o.at,
        facing: o.facing,
        width: o.width,
        route: this.deps.routeMode(),
      });
      this.deps.effects.movePing(o.at);
      return;
    }
    this.commandAt(start.x, start.y);
  }

  /** V: the selected soldiers take the next formation they may use (after the last: none). */
  private cycleFormation(): void {
    const { selection, world, playerId } = this.deps;
    const units = selection
      .unitIds()
      .map((id) => world.units.get(id))
      .filter((u): u is Unit => u !== undefined && UNIT_DEFS[u.kind].damage > 0);
    if (units.length < 2) return;
    const allowed = FORMATIONS.filter((k) => formationAllowed(world, playerId, k));
    if (allowed.length === 0) return;
    const now = sharedFormation(units);
    const next = now === null ? allowed[0] : allowed[allowed.indexOf(now) + 1];
    this.deps.issue({
      type: 'setFormation',
      playerId,
      unitIds: units.map((u) => u.id),
      formation: next ?? null,
    });
  }

  private onPointerMove(e: PointerEvent): void {
    this.pointer = { x: e.clientX, y: e.clientY };
    if (this.rightStart) this.updateRightDrag(e.clientX, e.clientY);
    if (!this.dragStart) return;
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    if (!this.boxSelecting && dx * dx + dy * dy > DRAG_THRESHOLD * DRAG_THRESHOLD) this.boxSelecting = true;
    if (this.boxSelecting) this.deps.showSelectBox(this.dragRect(e.clientX, e.clientY));
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.button === 2) {
      this.finishRight();
      return;
    }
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
    if (this.deps.menuOpen?.()) return;
    if (this.attackMode) {
      if (e.code === 'Escape') this.attackMode = null;
      return;
    }
    if (this.postMode) {
      if (e.code === 'Escape') this.postMode = null;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') this.finishPost();
      return;
    }
    // Soldiers selected: V their next formation.
    if (e.code === 'KeyV' && !this.placingKind && !e.ctrlKey && !e.metaKey) {
      this.cycleFormation();
      return;
    }
    // Soldiers selected: Z attack an area.
    if (e.code === 'KeyZ' && !this.placingKind && !e.ctrlKey && !e.metaKey) {
      const soldiers = selection.unitIds().filter((id) => {
        const u = this.deps.world.units.get(id);
        return u !== undefined && UNIT_DEFS[u.kind].damage > 0;
      });
      if (soldiers.length > 0) this.startAttackArea(soldiers);
      return;
    }
    // Soldiers selected: O cycles their stance (Hold Ground → Defensive → Aggressive).
    if (e.code === 'KeyO' && !this.placingKind && !e.ctrlKey && !e.metaKey) {
      const soldiers = selection
        .unitIds()
        .map((id) => this.deps.world.units.get(id))
        .filter((u): u is Unit => u !== undefined && UNIT_DEFS[u.kind].damage > 0);
      const first = soldiers[0];
      if (!first) return;
      const next = nextStance(this.deps.world, this.deps.playerId, stanceOf(this.deps.world, first));
      if (next)
        this.deps.issue({
          type: 'setStance',
          playerId: this.deps.playerId,
          unitIds: soldiers.map((u) => u.id),
          stance: next,
        });
      return;
    }
    // Soldiers selected: K guard a spot, J patrol.
    if ((e.code === 'KeyK' || e.code === 'KeyJ') && !this.placingKind) {
      const soldiers = selection.unitIds().filter((id) => {
        const u = this.deps.world.units.get(id);
        return u !== undefined && UNIT_DEFS[u.kind].damage > 0;
      });
      if (soldiers.length > 0) this.startPost(e.code === 'KeyK' ? 'guard' : 'patrol', soldiers);
      return;
    }
    if (e.code === 'Escape') {
      // A line in progress is dropped first; otherwise Esc leaves placing.
      if (this.placingKind && this.linePoints.length > 0) this.linePoints = [];
      else if (this.placingKind) this.exitPlacement();
      else selection.clear();
    }
    // Q / E turn the building being placed (user, 2026-12-26: "rotate the buildings using q and e
    // and have it go smooth"); see update().
    if ((e.code === 'KeyQ' || e.code === 'KeyE') && this.turnKeysTaken && !e.ctrlKey && !e.metaKey) {
      this.turning = e.code === 'KeyQ' ? -1 : 1;
      e.preventDefault();
      return;
    }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.placingKind)
      this.finishLine(this.placingKind);
    // C: the war horn (call to arms), again to stand the soldiers down.
    if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !this.placingKind) {
      const player = this.deps.world.players[this.deps.playerId];
      this.deps.issue({ type: 'soundHorn', playerId: this.deps.playerId, on: !(player?.horn ?? false) });
      return;
    }
    if (e.code === 'KeyX' && selection.unitCount > 0) {
      this.deps.issue({ type: 'stop', playerId: this.deps.playerId, unitIds: selection.unitIds() });
    }
  }

  // ---------------------------------------------------------------- helpers

  /**
   * Right-click with units selected, by what is under the cursor:
   * - a resource some of them can gather → gather (workers wood, miners stone and gold);
   * - an enemy unit or building → soldiers attack it;
   * - your construction site, or a building being upgraded → build it; damaged → repair it;
   * - your building with research under way → go in and study (learners);
   * - your store that takes what some of them carry → put it away there;
   * - your building that retrains some of them → go train there (workers at a workshop);
   * - anything else → move there.
   */
  private commandAt(x: number, y: number): void {
    const { selection, picker, world, playerId, effects } = this.deps;
    if (selection.unitCount === 0) return;
    const unitIds = selection.unitIds();

    // An enemy unit under the cursor: soldiers attack it.
    const unitUnder = picker.unit(x, y);
    const enemy = unitUnder === null ? undefined : world.units.get(unitUnder);
    if (enemy && enemy.owner !== playerId) {
      this.deps.issue({ type: 'attack', playerId, unitIds, targetId: enemy.id });
      effects.gatherPing(enemy.pos);
      return;
    }

    const buildingId = picker.building(x, y);
    const building = buildingId === null ? undefined : world.buildings.get(buildingId);
    // An enemy building: soldiers attack it.
    if (building && building.owner !== playerId) {
      const soldiers = unitIds.some((id) => {
        const u = world.units.get(id);
        return u !== undefined && UNIT_DEFS[u.kind].damage > 0;
      });
      if (soldiers) {
        this.deps.issue({ type: 'attack', playerId, unitIds, targetId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
    }
    if (building && building.owner === playerId) {
      const units = unitIds.map((id) => world.units.get(id));
      if (
        (isSite(building) || needsRepair(building)) &&
        units.some((u) => u !== undefined && UNIT_DEFS[u.kind].builds)
      ) {
        this.deps.issue({ type: 'build', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      // Carrying units sent to a store put their loads away there.
      const carrying = unitIds.filter((id) => world.units.get(id)?.cargo);
      const takes = (r: ResourceType) => building.complete && accepts(building, r);
      if (
        carrying.some((id) => {
          const c = world.units.get(id)?.cargo;
          return c !== null && c !== undefined && takes(c.resource);
        })
      ) {
        this.deps.issue({ type: 'putAway', playerId, unitIds: carrying, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      // Workers sent to a ranch go wrangling.
      if (building.complete && building.kind === 'ranch' && units.some((u) => u?.kind === 'worker')) {
        this.deps.issue({ type: 'wrangle', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      // Throwers sent to a watchtower go up and shoot from the top.
      if (
        building.complete &&
        building.kind === 'watchtower' &&
        units.some((u) => u !== undefined && UNIT_DEFS[u.kind].ranged)
      ) {
        this.deps.issue({ type: 'garrison', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      // Soldiers sent to their hall go in to drill.
      if (
        building.complete &&
        units.some((u) => u !== undefined && UNIT_DEFS[u.kind].drillsAt === building.kind)
      ) {
        this.deps.issue({ type: 'drill', playerId, unitIds, buildingId: building.id });
        effects.gatherPing(building.pos);
        return;
      }
      // Workers sent to a building with research under way go in as learners.
      if (building.complete && building.research.length > 0) {
        const learners = unitIds.filter((id) => {
          const u = world.units.get(id);
          return u !== undefined && UNIT_DEFS[u.kind].studies;
        });
        if (learners.length > 0) {
          this.deps.issue({ type: 'study', playerId, unitIds: learners, buildingId: building.id });
          effects.gatherPing(building.pos);
          return;
        }
      }
      // Workers (and miners) sent to a Quarry carry the stone in its yard to town (user,
      // 2026-12-28: "you could also assign workers to start carrying what is already there").
      if (building.kind === 'quarry' && building.complete) {
        const yard = yardOf(world, building);
        const carriers = yard
          ? unitIds.filter((id) => {
              const u = world.units.get(id);
              return u !== undefined && canGather(u, yard);
            })
          : [];
        if (yard && carriers.length > 0) {
          this.deps.issue({ type: 'gather', playerId, unitIds: carriers, nodeId: yard.id });
          effects.gatherPing(yard.pos);
          return;
        }
      }
      // Workers sent to a Forester's Lodge work there as foresters.
      if (building.complete && BUILDING_DEFS[building.kind].forestry) {
        const tenders = unitIds.filter((id) => {
          const u = world.units.get(id);
          return u !== undefined && UNIT_DEFS[u.kind].tends;
        });
        if (tenders.length > 0) {
          this.deps.issue({ type: 'tend', playerId, unitIds: tenders, buildingId: building.id });
          effects.gatherPing(building.pos);
          return;
        }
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
    // Soldiers right-clicked onto your own wall-walk go up onto it and stand guard there.
    if (
      ground &&
      unitIds.some((id) => (UNIT_DEFS[world.units.get(id)?.kind ?? 'worker'].damage ?? 0) > 0) &&
      wallWalkNear(world, playerId, { x: ground.x, z: ground.z }, 1.2)
    ) {
      this.deps.issue({ type: 'manWall', playerId, unitIds, at: { x: ground.x, z: ground.z } });
      effects.movePing(ground);
      return;
    }
    if (ground) {
      this.deps.issue({ type: 'move', playerId, unitIds, target: ground, route: this.deps.routeMode() });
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
