/**
 * The strategic map's view: which world point is at the screen's center and
 * how many pixels a meter takes. Pure math (tested): world x maps right,
 * world z down (north up), like the minimap.
 */
import type { Vec2 } from '../sim/core/vec2';

export interface MapTransform {
  /** World point at the center of the view. */
  cx: number;
  cz: number;
  /** Screen pixels per meter. */
  scale: number;
  /** View size (CSS px). */
  width: number;
  height: number;
}

export function worldToScreen(t: MapTransform, p: Vec2): { x: number; y: number } {
  return { x: t.width / 2 + (p.x - t.cx) * t.scale, y: t.height / 2 + (p.z - t.cz) * t.scale };
}

export function screenToWorld(t: MapTransform, x: number, y: number): Vec2 {
  return { x: t.cx + (x - t.width / 2) / t.scale, z: t.cz + (y - t.height / 2) / t.scale };
}

/** The scale at which the whole playable square (±half) fits the view with a margin. */
export function fitScale(t: MapTransform, half: number, margin = 0.92): number {
  return (Math.min(t.width, t.height) * margin) / (half * 2);
}

/**
 * Zooms by `factor` keeping the world point under (x, y) where it is, the
 * scale held within [min, max]; then keeps the map in view.
 */
export function zoomAt(
  t: MapTransform,
  x: number,
  y: number,
  factor: number,
  min: number,
  max: number,
  half: number,
): void {
  const anchor = screenToWorld(t, x, y);
  t.scale = Math.min(max, Math.max(min, t.scale * factor));
  t.cx = anchor.x - (x - t.width / 2) / t.scale;
  t.cz = anchor.z - (y - t.height / 2) / t.scale;
  clampCenter(t, half);
}

/** Pans by a screen delta (dragging the map: it follows the pointer). */
export function panBy(t: MapTransform, dx: number, dy: number, half: number): void {
  t.cx -= dx / t.scale;
  t.cz -= dy / t.scale;
  clampCenter(t, half);
}

/** Keeps the center over the map; when the whole map fits, centers it. */
export function clampCenter(t: MapTransform, half: number): void {
  const spanX = t.width / t.scale / 2;
  const spanZ = t.height / t.scale / 2;
  t.cx = spanX >= half ? 0 : Math.min(half - spanX, Math.max(-half + spanX, t.cx));
  t.cz = spanZ >= half ? 0 : Math.min(half - spanZ, Math.max(-half + spanZ, t.cz));
}
