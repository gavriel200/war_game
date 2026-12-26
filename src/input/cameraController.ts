/**
 * RTS camera: orbits a focus point on the ground.
 * Pan with WASD / arrows / screen edges, zoom with the wheel, rotate with
 * middle-drag left/right or Q/E, tilt with middle-drag up/down or R/F
 * (from almost ground level to straight top-down). Zooming also nudges the
 * pitch so the default feel stays the classic ~45°.
 */
import { type PerspectiveCamera, Vector3 } from 'three';
import { clamp, lerp } from '../sim/core/math';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';

const MIN_DISTANCE = 10;
const MAX_DISTANCE = 100;
/** On small maps, zooming out stops at this many times the playable half-size. */
const MAX_DISTANCE_PER_HALF_SIZE = 2.6;
// Pitch (radians above the horizon) flattens as you zoom in. At the default
// distance this gives ~45°, the classic RTS view.
const MIN_PITCH = 0.62;
const MAX_PITCH = 1.18;
const DEFAULT_DISTANCE = 36;
/** Start looking diagonally across the map (camera at +x/+z, 45° around). */
const DEFAULT_YAW = Math.PI / 4;
const EDGE_PAN_PX = 8;
const ROTATE_KEY_SPEED = 1.8; // rad/s
const ROTATE_DRAG_SPEED = 0.006; // rad/px
const TILT_DRAG_SPEED = 0.005; // rad/px
const TILT_KEY_SPEED = 1.2; // rad/s
/** Lowest view: just above the horizon, almost at ground level. */
const PITCH_FLOOR = 0.1;
/** Highest view: practically straight down (exactly 90° breaks lookAt). */
const PITCH_CEILING = 1.54;
const ZOOM_SENSITIVITY = 0.0012;
const SMOOTHING = 10; // higher = snappier

export class CameraController {
  /** Point on the ground the camera looks at. */
  readonly focus = new Vector3();
  private readonly goal = new Vector3();
  private yaw = DEFAULT_YAW;
  private distance = DEFAULT_DISTANCE;
  private targetDistance = DEFAULT_DISTANCE;
  /** User tilt added to the zoom-based pitch (radians). */
  private tilt = 0;
  private targetTilt = 0;
  private readonly keys = new Set<string>();
  private pointer: { x: number; y: number } | null = null;
  private drag: { x: number; y: number } | null = null;
  private readonly abort = new AbortController();
  /** Zoom-out limit for this map (MAX_DISTANCE on big maps). */
  private readonly maxDistance: number;
  /** Off while the strategic map is open: no panning, zooming or turning. */
  enabled = true;
  /** No player panning while the game menu is open (separate from `enabled`, which the map owns). */
  suspended = false;
  /** Settings (ui/settings.ts): pan at the screen edges, and how fast panning goes. */
  edgePan = true;
  /** True while placing a building: Q and E turn it, not the camera. */
  turnKeysTaken = false;
  panSpeed = 1;
  /** Called when the wheel zooms out further at the zoom-out limit (opens the strategic map). */
  onZoomOutPastLimit: (() => void) | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    private readonly terrain: TerrainSpec,
  ) {
    this.maxDistance = Math.min(MAX_DISTANCE, terrain.playableHalfSize * MAX_DISTANCE_PER_HALF_SIZE);
    const signal = this.abort.signal;
    window.addEventListener('keydown', (e) => this.keys.add(e.code), { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => this.keys.clear(), { signal });
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { signal, passive: false });
    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal });
    window.addEventListener('pointermove', (e) => this.onPointerMove(e), { signal });
    window.addEventListener('pointerup', (e) => e.button === 1 && (this.drag = null), { signal });
    // Stop edge-panning when the mouse leaves the window.
    document.documentElement.addEventListener('mouseleave', () => (this.pointer = null), { signal });
  }

  get viewDistance(): number {
    return this.distance;
  }

  /** Smoothly flies the camera to look at a world position. */
  flyTo(pos: Vec2): void {
    this.goal.set(pos.x, 0, pos.z);
  }

  /** Instantly places the camera, optionally at a given zoom distance. */
  /** Where the camera looks from (for a saved game). */
  get view(): { x: number; z: number; distance: number; yaw: number; tilt: number } {
    return {
      x: this.focus.x,
      z: this.focus.z,
      distance: this.targetDistance,
      yaw: this.yaw,
      tilt: this.targetTilt,
    };
  }

  /** Back to a saved view. */
  restoreView(v: { x: number; z: number; distance: number; yaw: number; tilt: number }): void {
    this.jumpTo({ x: v.x, z: v.z }, v.distance);
    this.yaw = v.yaw;
    this.tilt = this.targetTilt = v.tilt;
  }

  jumpTo(pos: Vec2, distance?: number): void {
    this.goal.set(pos.x, 0, pos.z);
    this.focus.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z), pos.z);
    if (distance !== undefined) {
      this.distance = this.targetDistance = clamp(distance, MIN_DISTANCE, this.maxDistance);
    }
  }

  get atZoomOutLimit(): boolean {
    return this.targetDistance >= this.maxDistance - 1e-3;
  }

  update(dt: number): void {
    if (!this.enabled) return;
    // Keyboard + edge panning, relative to the view direction.
    let forward = 0;
    let right = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    if (this.edgePan && this.pointer && this.drag === null) {
      if (this.pointer.y <= EDGE_PAN_PX) forward += 1;
      if (this.pointer.y >= window.innerHeight - EDGE_PAN_PX) forward -= 1;
      if (this.pointer.x <= EDGE_PAN_PX) right -= 1;
      if (this.pointer.x >= window.innerWidth - EDGE_PAN_PX) right += 1;
    }
    if (!this.suspended && (forward !== 0 || right !== 0)) {
      const speed = this.distance * 1.1 * this.panSpeed * dt;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      this.goal.x += (-sin * forward + cos * right) * speed;
      this.goal.z += (-cos * forward - sin * right) * speed;
    }
    const h = this.terrain.playableHalfSize;
    this.goal.x = clamp(this.goal.x, -h, h);
    this.goal.z = clamp(this.goal.z, -h, h);

    // Q / E turn the view, unless a building being placed takes them (it turns instead).
    if (!this.turnKeysTaken) {
      if (this.keys.has('KeyQ')) this.yaw -= ROTATE_KEY_SPEED * dt;
      if (this.keys.has('KeyE')) this.yaw += ROTATE_KEY_SPEED * dt;
    }
    if (this.keys.has('KeyR')) this.addTilt(TILT_KEY_SPEED * dt);
    if (this.keys.has('KeyF')) this.addTilt(-TILT_KEY_SPEED * dt);

    // Smooth toward goals.
    const k = Math.min(1, dt * SMOOTHING);
    this.tilt = lerp(this.tilt, this.targetTilt, k);
    this.focus.x = lerp(this.focus.x, this.goal.x, k);
    this.focus.z = lerp(this.focus.z, this.goal.z, k);
    this.focus.y = lerp(
      this.focus.y,
      Math.max(0, terrainHeight(this.terrain, this.focus.x, this.focus.z)),
      k,
    );
    this.distance = lerp(this.distance, this.targetDistance, k);

    // Place the camera.
    const pitch = clamp(this.basePitch() + this.tilt, PITCH_FLOOR, PITCH_CEILING);
    const horizontal = Math.cos(pitch) * this.distance;
    const cam = this.camera.position;
    cam.set(
      this.focus.x + Math.sin(this.yaw) * horizontal,
      this.focus.y + Math.sin(pitch) * this.distance,
      this.focus.z + Math.cos(this.yaw) * horizontal,
    );
    cam.y = Math.max(cam.y, terrainHeight(this.terrain, cam.x, cam.z) + 1.2);
    this.camera.lookAt(this.focus);
  }

  /** Back to the default angle (keeps position and zoom). */
  resetTilt(): void {
    this.targetTilt = 0;
  }

  /** Zoom-based pitch: flatter up close, steeper far out. */
  private basePitch(): number {
    const t = (this.distance - MIN_DISTANCE) / (MAX_DISTANCE - MIN_DISTANCE);
    return lerp(MIN_PITCH, MAX_PITCH, t);
  }

  /** Changes the tilt, keeping the resulting pitch within the allowed range. */
  private addTilt(delta: number): void {
    const base = this.basePitch();
    this.targetTilt = clamp(this.targetTilt + delta, PITCH_FLOOR - base, PITCH_CEILING - base);
  }

  dispose(): void {
    this.abort.abort();
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    if (!this.enabled) return;
    if (e.deltaY > 0 && this.atZoomOutLimit && this.distance >= this.maxDistance * 0.98) {
      this.onZoomOutPastLimit?.();
      return;
    }
    // User preference: wheel up (deltaY < 0) zooms in, wheel down zooms out.
    this.targetDistance = clamp(
      this.targetDistance * Math.exp(e.deltaY * ZOOM_SENSITIVITY),
      MIN_DISTANCE,
      this.maxDistance,
    );
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button !== 1 || !this.enabled) return;
    e.preventDefault(); // no browser auto-scroll
    this.drag = { x: e.clientX, y: e.clientY };
  }

  /** Middle-drag: left/right rotates, up/down tilts (drag up = look more from above). */
  private onPointerMove(e: PointerEvent): void {
    this.pointer = { x: e.clientX, y: e.clientY };
    if (this.drag !== null) {
      this.yaw -= (e.clientX - this.drag.x) * ROTATE_DRAG_SPEED;
      // User preference: dragging down tilts toward top-down, up toward ground level
      // (like pulling the view by its top edge).
      this.addTilt((e.clientY - this.drag.y) * TILT_DRAG_SPEED);
      this.drag = { x: e.clientX, y: e.clientY };
    }
  }
}
