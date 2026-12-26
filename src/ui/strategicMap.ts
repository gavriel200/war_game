/**
 * The strategic map (user: "allow a full zoomout for topdown view with
 * simple 2d showing the map"): zooming out past the 3D camera's limit (or
 * Tab) lays a flat map over the game. It is a full command view: it answers
 * the input controller's "what is under the cursor" (PickSource), so
 * selecting, box-selecting and every right-click order work here as in 3D.
 * Wheel and middle-drag zoom and pan it; zooming in past its closest scale
 * goes back to 3D at the cursor. The 3D scene isn't drawn meanwhile.
 */
import type { ActiveDesign } from '../design/design';
import type { PickSource, ScreenRect } from '../input/picking';
import type { Hover } from '../render/worldView';
import { BUILDING_DEFS } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import type { EntityId } from '../sim/types';
import type { World } from '../sim/world';
import { MapPainter, type MapScene } from './mapPainter';
import {
  clampCenter,
  fitScale,
  type MapTransform,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from './mapTransform';
import type { MinimapFog } from './minimap';

/** Closest zoom (px per meter); one more wheel step in returns to 3D. */
const MAX_SCALE = 16;
const ZOOM_STEP = 1.0015;
const KEY_PAN_SPEED = 900; // px/s
const UNIT_PICK_PX = 12;
const NODE_PICK_PX = 9;

export interface StrategicMapEvents {
  /** Zoomed in past the map's closest scale: back to 3D looking at `at`. */
  onExit(at: Vec2): void;
}

export class StrategicMap implements PickSource {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly painter: MapPainter;
  private readonly t: MapTransform = { cx: 0, cz: 0, scale: 4, width: 1, height: 1 };
  private readonly half: number;
  private readonly keys = new Set<string>();
  private drag: { x: number; y: number } | null = null;
  private readonly abort = new AbortController();
  private shown = false;
  /** Screen px at the bottom covered by the HUD (the selection panel): the map fits above it. */
  private bottomInset = 0;

  constructor(
    private readonly input: HTMLCanvasElement,
    private readonly world: World,
    design: ActiveDesign,
    private readonly localPlayer: number,
    private readonly fog: () => MinimapFog | undefined,
    private readonly events: StrategicMapEvents,
  ) {
    this.half = world.terrain.playableHalfSize;
    this.painter = new MapPainter(world, design, design.strategicMap);
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'strategic-map hidden';
    // Under the HUD, over the 3D canvas; the 3D canvas still gets the pointer
    // (the input controller listens there) and asks this map what's under it.
    this.canvas.style.pointerEvents = 'none';
    input.insertAdjacentElement('afterend', this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    const signal = this.abort.signal;
    input.addEventListener('wheel', (e) => this.onWheel(e), { signal, passive: false });
    input.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal });
    window.addEventListener('pointermove', (e) => this.onPointerMove(e), { signal });
    window.addEventListener('pointerup', (e) => e.button === 1 && (this.drag = null), { signal });
    window.addEventListener('keydown', (e) => this.keys.add(e.code), { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => this.keys.clear(), { signal });
    window.addEventListener('resize', () => this.shown && this.resize(), { signal });
  }

  /**
   * How much of the bottom the HUD covers (user, 2026-12-26: the selected units' panel hid part of
   * the map): the whole map fits above it and can be panned out from under it.
   */
  setBottomInset(px: number): void {
    const next = Math.max(0, Math.round(px));
    if (Math.abs(next - this.bottomInset) < 2) return;
    this.bottomInset = next;
    if (this.shown) this.resize();
  }

  get open(): boolean {
    return this.shown;
  }

  /**
   * Opens the map: the whole land in view, centered; or, coming from zooming out of the 3D view
   * (`focus`), at its closest zoom over that spot, so zooming out and back in are one path
   * (user, 2026-12-26: "the zoom out to top-down view and zoom in back are not the same").
   */
  show(focus?: Vec2): void {
    this.shown = true;
    this.canvas.classList.remove('hidden');
    this.resize();
    this.t.scale = focus ? MAX_SCALE : fitScale(this.t, this.half);
    this.t.cx = focus?.x ?? 0;
    this.t.cz = focus?.z ?? 0;
    clampCenter(this.t, this.half);
  }

  hide(): void {
    this.shown = false;
    this.drag = null;
    this.canvas.classList.add('hidden');
  }

  /** Pans with the keys, then paints. Call every frame while open. */
  update(dt: number, scene: Omit<MapScene, 'world' | 'fog'>): void {
    if (!this.shown) return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (dx !== 0 || dy !== 0) panBy(this.t, -dx * KEY_PAN_SPEED * dt, -dy * KEY_PAN_SPEED * dt, this.half);
    const dpr = this.canvas.width / Math.max(1, this.t.width);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.painter.paint(this.ctx, this.t, { ...scene, world: this.world, fog: this.fog() });
  }

  dispose(): void {
    this.abort.abort();
    this.canvas.remove();
  }

  // ---- PickSource: what is under a screen point (client coordinates)

  ground(clientX: number, clientY: number): Vec2 | null {
    const p = this.toWorld(clientX, clientY);
    return Math.abs(p.x) <= this.half && Math.abs(p.z) <= this.half ? p : null;
  }

  node(clientX: number, clientY: number): EntityId | null {
    const fog = this.fog();
    let best: EntityId | null = null;
    let bestSq = NODE_PICK_PX * NODE_PICK_PX;
    for (const n of this.world.nodes.values()) {
      if (fog?.enabled && !fog.wasSeen(n.pos.x, n.pos.z)) continue;
      const d = this.screenDistSq(n.pos, clientX, clientY);
      if (d < bestSq) {
        best = n.id;
        bestSq = d;
      }
    }
    return best;
  }

  building(clientX: number, clientY: number): EntityId | null {
    const fog = this.fog();
    const r = this.canvas.getBoundingClientRect();
    for (const b of this.world.buildings.values()) {
      if (b.line) continue;
      if (fog?.enabled && !fog.wasSeen(b.pos.x, b.pos.z)) continue;
      const p = worldToScreen(this.t, b.pos);
      const half = Math.max(6, Math.min(24, BUILDING_DEFS[b.kind].radius * this.t.scale * 0.85)) + 2;
      if (Math.abs(clientX - r.left - p.x) <= half && Math.abs(clientY - r.top - p.y) <= half) return b.id;
    }
    return null;
  }

  pick(clientX: number, clientY: number): Hover | null {
    const unit = this.unit(clientX, clientY);
    if (unit !== null) return { kind: 'unit', id: unit };
    const building = this.building(clientX, clientY);
    if (building !== null) return { kind: 'building', id: building };
    const node = this.node(clientX, clientY);
    return node !== null ? { kind: 'node', id: node } : null;
  }

  unit(clientX: number, clientY: number): EntityId | null {
    let best: EntityId | null = null;
    let bestSq = UNIT_PICK_PX * UNIT_PICK_PX;
    for (const id of this.visibleUnits()) {
      const u = this.world.units.get(id);
      if (!u) continue;
      const d = this.screenDistSq(u.pos, clientX, clientY);
      if (d < bestSq) {
        best = id;
        bestSq = d;
      }
    }
    return best;
  }

  unitsInRect(rect: ScreenRect): EntityId[] {
    const r = this.canvas.getBoundingClientRect();
    const out: EntityId[] = [];
    for (const id of this.visibleUnits()) {
      const u = this.world.units.get(id);
      if (!u) continue;
      const p = worldToScreen(this.t, u.pos);
      const x = p.x + r.left;
      const y = p.y + r.top;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) out.push(id);
    }
    return out;
  }

  unitsOnScreen(): EntityId[] {
    const r = this.canvas.getBoundingClientRect();
    return this.unitsInRect({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }

  // ---- internals

  /** Units a player could see here: their own, and others under clear sky. */
  private *visibleUnits(): Generator<EntityId> {
    const fog = this.fog();
    for (const u of this.world.units.values()) {
      if (fog?.enabled && u.owner !== this.localPlayer && !fog.seen(u.pos.x, u.pos.z)) continue;
      yield u.id;
    }
  }

  private toWorld(clientX: number, clientY: number): Vec2 {
    const r = this.canvas.getBoundingClientRect();
    return screenToWorld(this.t, clientX - r.left, clientY - r.top);
  }

  private screenDistSq(p: Vec2, clientX: number, clientY: number): number {
    const r = this.canvas.getBoundingClientRect();
    const s = worldToScreen(this.t, p);
    const dx = s.x + r.left - clientX;
    const dy = s.y + r.top - clientY;
    return dx * dx + dy * dy;
  }

  private resize(): void {
    const w = this.input.clientWidth;
    const h = this.input.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Showing the whole map before: stays the whole map in the new size (the panel came or went).
    const wasFit = Math.abs(this.t.scale - fitScale(this.t, this.half)) < 1e-6;
    this.t.width = w;
    // The view (fit, centre, panning limits) is the part above the panel; the canvas stays full height.
    this.t.height = Math.max(1, h - this.bottomInset);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const min = fitScale(this.t, this.half);
    if (this.t.scale < min || wasFit) this.t.scale = min;
    clampCenter(this.t, this.half);
  }

  private onWheel(e: WheelEvent): void {
    if (!this.shown) return;
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    // Wheel up (deltaY < 0) zooms in, like the 3D camera; past the closest scale, back to 3D.
    if (e.deltaY < 0 && this.t.scale >= MAX_SCALE - 1e-6) {
      this.events.onExit(screenToWorld(this.t, x, y));
      return;
    }
    zoomAt(this.t, x, y, ZOOM_STEP ** -e.deltaY, fitScale(this.t, this.half), MAX_SCALE, this.half);
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.shown || e.button !== 1) return;
    e.preventDefault();
    this.drag = { x: e.clientX, y: e.clientY };
  }

  /** Middle-drag pans: the map follows the pointer. */
  private onPointerMove(e: PointerEvent): void {
    if (!this.shown || !this.drag) return;
    panBy(this.t, e.clientX - this.drag.x, e.clientY - this.drag.y, this.half);
    this.drag = { x: e.clientX, y: e.clientY };
  }
}
