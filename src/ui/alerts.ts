/**
 * Where you're being attacked: hits on your units and buildings (and walls
 * breached, buildings lost) gathered into a few alert spots, so the minimap
 * can pulse red there and the screen edge can point at fights out of view
 * (user: "attacking enemies should show some red on minimap like where, and
 * edge of the screen if it's outside of view"). Pure: fed with positions and
 * times by the game, no DOM.
 */
import type { Vec2 } from '../sim/core/vec2';

export type AlertKind = 'attack' | 'breach' | 'lost';

export interface Alert {
  readonly id: number;
  /** Where (the latest hit in this spot). */
  pos: Vec2;
  kind: AlertKind;
  /** Hits gathered into this spot. */
  hits: number;
  /** Seconds (game clock) of the first and latest hit. */
  since: number;
  last: number;
}

/** Hits within this distance (m) of an alert join it. */
export const ALERT_MERGE_DISTANCE = 18;
/** An alert ends this many seconds after its latest hit. */
export const ALERT_SECONDS = 8;

/** Worse kinds win when hits merge (a breach stays a breach). */
const RANK: Record<AlertKind, number> = { attack: 0, lost: 1, breach: 2 };

export class AlertTracker {
  private readonly list: Alert[] = [];
  private nextId = 1;

  /** Live alerts, newest hit first. */
  get alerts(): readonly Alert[] {
    return this.list;
  }

  /** Records a hit at `pos` at time `now` (s); returns the alert it joined or started. */
  report(pos: Vec2, now: number, kind: AlertKind = 'attack'): Alert {
    const near = this.list.find(
      (a) => (a.pos.x - pos.x) ** 2 + (a.pos.z - pos.z) ** 2 <= ALERT_MERGE_DISTANCE ** 2,
    );
    if (near) {
      near.pos = { x: pos.x, z: pos.z };
      near.hits++;
      near.last = now;
      if (RANK[kind] > RANK[near.kind]) near.kind = kind;
      this.sort();
      return near;
    }
    const alert: Alert = {
      id: this.nextId++,
      pos: { x: pos.x, z: pos.z },
      kind,
      hits: 1,
      since: now,
      last: now,
    };
    this.list.unshift(alert);
    return alert;
  }

  /** Drops alerts with no hit for ALERT_SECONDS. */
  update(now: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (a && now - a.last > ALERT_SECONDS) this.list.splice(i, 1);
    }
  }

  /** The alert to jump to (the most recent), if any. */
  latest(): Alert | null {
    return this.list[0] ?? null;
  }

  private sort(): void {
    this.list.sort((a, b) => b.last - a.last || b.id - a.id);
  }
}

/**
 * Where an off-screen point's arrow sits on the screen edge: the point where
 * the line from the screen center toward it leaves the rectangle inset by
 * `margin`, and the angle (radians, 0 = right, clockwise in screen y-down).
 * `x`/`y` are the point's screen position (may be far outside); null when
 * it is on screen (inside the inset rectangle).
 */
export function edgeArrow(
  x: number,
  y: number,
  width: number,
  height: number,
  margin: number,
): { x: number; y: number; angle: number } | null {
  const cx = width / 2;
  const cy = height / 2;
  const hw = cx - margin;
  const hh = cy - margin;
  const dx = x - cx;
  const dy = y - cy;
  if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
  const t = Math.min(dx !== 0 ? hw / Math.abs(dx) : Infinity, dy !== 0 ? hh / Math.abs(dy) : Infinity);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}
