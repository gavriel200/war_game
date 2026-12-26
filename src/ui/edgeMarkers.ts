/**
 * Ctrl highlights out of view (user, 2026-12-26: "when holding Ctrl it should show stuff that is
 * out of view"): each mark off the screen becomes a marker at the screen edge, pointing toward
 * it; marks of one kind in the same direction merge into one ("3 idle"). Pure: screen math in,
 * markers out.
 */
import type { Vec2 } from '../sim/core/vec2';

/** A mark as the camera sees it: normalised device coordinates, and whether it is behind. */
export interface ProjectedMark {
  kind: string;
  /** What one of it is called on an edge marker ("idle", "Forest 820"…). */
  name: string;
  pos: Vec2;
  ndcX: number;
  ndcY: number;
  behind: boolean;
}

/** The part of the screen the map shows (inside the HUD bars), in pixels. */
export interface ViewRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface EdgeMarker {
  x: number;
  y: number;
  /** Direction toward the mark (radians, screen space: 0 = right, π/2 = down). */
  angle: number;
  text: string;
  kind: string;
  /** Where clicking takes the camera (the nearest of the merged marks). */
  pos: Vec2;
  /** Which way the marker reaches from (x, y): it stays on the screen at the side edges. */
  align: 'left' | 'center' | 'right';
}

/** A marker's rough size on screen (px), for keeping them apart. */
function sizeOf(text: string): { w: number; h: number } {
  return { w: 30 + text.length * 6.2, h: 22 };
}

const SECTORS = 12;

/** Where a mark sits on screen (pixels), or null when it is off the view rect. */
export function onScreen(m: ProjectedMark, view: ViewRect): { x: number; y: number } | null {
  if (m.behind) return null;
  const x = ((m.ndcX + 1) / 2) * view.width;
  const y = ((1 - m.ndcY) / 2) * view.height;
  if (x < view.left || x > view.right || y < view.top || y > view.bottom) return null;
  return { x, y };
}

/** Edge markers for the marks off the view rect, merged by kind and direction. */
export function edgeMarkers(marks: readonly ProjectedMark[], view: ViewRect, inset = 26): EdgeMarker[] {
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const hw = (view.right - view.left) / 2 - inset;
  const hh = (view.bottom - view.top) / 2 - inset;
  const groups = new Map<
    string,
    { count: number; name: string; kind: string; dx: number; dy: number; best: number; pos: Vec2 }
  >();
  for (const m of marks) {
    if (onScreen(m, view)) continue;
    // Screen direction from the view's middle; behind the camera the projection flips.
    let sx = ((m.ndcX + 1) / 2) * view.width - cx;
    let sy = ((1 - m.ndcY) / 2) * view.height - cy;
    if (m.behind) {
      sx = -sx;
      sy = -sy;
    }
    if (sx === 0 && sy === 0) sy = 1;
    const angle = Math.atan2(sy, sx);
    const sector = Math.round((angle / (2 * Math.PI)) * SECTORS + SECTORS) % SECTORS;
    const key = `${m.kind}:${sector}`;
    const far = Math.hypot(sx, sy);
    const g = groups.get(key);
    if (!g) groups.set(key, { count: 1, name: m.name, kind: m.kind, dx: sx, dy: sy, best: far, pos: m.pos });
    else {
      g.count++;
      if (far < g.best) {
        g.best = far;
        g.dx = sx;
        g.dy = sy;
        g.pos = m.pos;
        g.name = m.name;
      }
    }
  }
  const out: EdgeMarker[] = [];
  for (const g of groups.values()) {
    const angle = Math.atan2(g.dy, g.dx);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const scale = Math.min(
      Math.abs(c) > 1e-6 ? hw / Math.abs(c) : Infinity,
      Math.abs(s) > 1e-6 ? hh / Math.abs(s) : Infinity,
    );
    const x = cx + c * scale;
    const y = cy + s * scale;
    const side = x <= cx - hw + 1 ? 'left' : x >= cx + hw - 1 ? 'right' : 'center';
    out.push({
      x,
      y,
      angle,
      text: g.count > 1 ? `${g.count} ${plural(g.kind, g.name)}` : g.name,
      kind: g.kind,
      pos: g.pos,
      align: side,
    });
  }
  spreadOut(out);
  // Never past the screen's sides.
  for (const m of out) {
    const { w } = sizeOf(m.text);
    if (m.align === 'center') m.x = Math.min(view.right - w / 2 - 4, Math.max(view.left + w / 2 + 4, m.x));
  }
  return out;
}

/**
 * Moves markers along their edge until none overlap: top and bottom ones sideways, side ones up
 * or down (the nearest to the middle stays put).
 */
function spreadOut(markers: EdgeMarker[]): void {
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const box = (m: EdgeMarker) => {
    const { w, h } = sizeOf(m.text);
    const x0 = m.align === 'left' ? m.x : m.align === 'right' ? m.x - w : m.x - w / 2;
    return { x0, x1: x0 + w, y0: m.y - h / 2, y1: m.y + h / 2 };
  };
  const order = [...markers].sort((a, b) => Math.abs(Math.cos(a.angle)) - Math.abs(Math.cos(b.angle)));
  for (const m of order) {
    const vertical = m.align !== 'center';
    for (let tries = 0; tries < 40; tries++) {
      const b = box(m);
      const hit = placed.find((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
      if (!hit) break;
      if (vertical)
        m.y = Math.sin(m.angle) >= 0 ? hit.y1 + (b.y1 - b.y0) / 2 + 2 : hit.y0 - (b.y1 - b.y0) / 2 - 2;
      else m.x = Math.cos(m.angle) >= 0 ? hit.x1 + (b.x1 - b.x0) / 2 + 4 : hit.x0 - (b.x1 - b.x0) / 2 - 4;
    }
    placed.push(box(m));
  }
}

/** "3 idle", "2 forests"… a merged marker's text. */
function plural(kind: string, name: string): string {
  switch (kind) {
    case 'idle':
      return 'idle';
    case 'blueprint':
      return 'sites need builders';
    case 'building':
      return 'buildings';
    case 'full':
      return 'stores full';
    case 'paused':
      return 'research paused';
    case 'wood':
      return 'forests';
    case 'stone':
      return 'stone fields';
    case 'gold':
      return 'gold veins';
    default:
      return name;
  }
}
