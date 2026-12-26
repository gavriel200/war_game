/** Screen → world queries: what is under the cursor, which units are in a box. */
import { type Mesh, type Object3D, type PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import type { Vec2 } from '../sim/core/vec2';
import type { EntityId } from '../sim/types';
import type { Hover, WorldView } from '../render/worldView';

/** Max screen distance (px) from a unit's center that still counts as clicking it. */
const UNIT_PICK_RADIUS = 22;

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * What the input controller asks of a view: the 3D scene (Picker) or the
 * strategic map (ui/strategicMap.ts), so every order works on both.
 */
export interface PickSource {
  ground(clientX: number, clientY: number): Vec2 | null;
  node(clientX: number, clientY: number): EntityId | null;
  building(clientX: number, clientY: number): EntityId | null;
  pick(clientX: number, clientY: number): Hover | null;
  unit(clientX: number, clientY: number): EntityId | null;
  unitsInRect(rect: ScreenRect): EntityId[];
  unitsOnScreen(): EntityId[];
}

export class Picker implements PickSource {
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly tmp = new Vector3();
  /** Scratch for a unit's anchor and the points round it (worldToScreen uses `tmp`). */
  private readonly tmpA = new Vector3();
  private readonly tmp2 = new Vector3();

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly view: WorldView,
    private readonly terrainMesh: Mesh,
  ) {}

  /** Ground point under the cursor. */
  ground(clientX: number, clientY: number): Vec2 | null {
    this.setRay(clientX, clientY);
    const hit = this.raycaster.intersectObject(this.terrainMesh, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }

  /** Resource node (tree, stone deposit…) under the cursor. */
  node(clientX: number, clientY: number): EntityId | null {
    this.setRay(clientX, clientY);
    const hit = this.raycaster.intersectObjects(this.view.nodePickTargets(), true)[0];
    return hit ? (findPickable(hit.object)?.id ?? null) : null;
  }

  /** Building (or construction site) under the cursor. */
  building(clientX: number, clientY: number): EntityId | null {
    this.setRay(clientX, clientY);
    const hit = this.raycaster.intersectObjects(this.view.buildingPickTargets(), true)[0];
    if (hit) return findPickable(hit.object)?.id ?? null;
    return this.buildingUnderGround();
  }

  /** Whatever is under the cursor: units first (screen-space), then the nearest building or node. */
  pick(clientX: number, clientY: number): Hover | null {
    const unitId = this.unit(clientX, clientY);
    if (unitId !== null) return { kind: 'unit', id: unitId };
    this.setRay(clientX, clientY);
    const targets = [...this.view.buildingPickTargets(), ...this.view.nodePickTargets()];
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    if (hit) return findPickable(hit.object);
    const building = this.buildingUnderGround();
    return building !== null ? { kind: 'building', id: building } : null;
  }

  /** The building whose footprint holds the ground under the current ray (base, yard, gaps). */
  private buildingUnderGround(): EntityId | null {
    const g = this.raycaster.intersectObject(this.terrainMesh, false)[0];
    return g ? this.view.buildingNear({ x: g.point.x, z: g.point.z }) : null;
  }

  /**
   * The unit under the cursor (user: "easier clicking"): each body counts as a capsule on screen
   * from its feet to the top of its head, as wide as its shoulders, never thinner than
   * UNIT_PICK_RADIUS pixels round its middle; the nearest wins.
   */
  unit(clientX: number, clientY: number): EntityId | null {
    let best: EntityId | null = null;
    let bestScore = Infinity;
    for (const id of this.view.unitIds()) {
      const anchor = this.view.unitAnchor(id, this.tmpA);
      if (!anchor) continue;
      const mid = this.worldToScreen(anchor);
      if (!mid) continue;
      // Feet (the anchor is about chest high) and the head, on screen.
      const foot = this.worldToScreen(this.tmp2.copy(anchor).setY(anchor.y - 1.1));
      const head = this.worldToScreen(this.tmp2.copy(anchor).setY(anchor.y + 0.7));
      let d: number;
      let width = UNIT_PICK_RADIUS;
      if (foot && head) {
        d = segmentDistance(clientX, clientY, foot, head);
        // Shoulder width: a third of the body's height on screen.
        width = Math.max(UNIT_PICK_RADIUS * 0.6, Math.hypot(head.x - foot.x, head.y - foot.y) * 0.32);
        d = Math.min(d, Math.hypot(mid.x - clientX, mid.y - clientY) - (UNIT_PICK_RADIUS - width));
      } else d = Math.hypot(mid.x - clientX, mid.y - clientY) - (UNIT_PICK_RADIUS - width);
      if (d > width) continue;
      // Ties to the one nearer its middle.
      const score = d + Math.hypot(mid.x - clientX, mid.y - clientY) * 0.01;
      if (score < bestScore) {
        best = id;
        bestScore = score;
      }
    }
    return best;
  }

  /** Units whose center projects inside the screen rectangle. */
  unitsInRect(rect: ScreenRect): EntityId[] {
    const result: EntityId[] = [];
    for (const id of this.view.unitIds()) {
      const s = this.toScreen(id);
      if (s && s.x >= rect.left && s.x <= rect.right && s.y >= rect.top && s.y <= rect.bottom)
        result.push(id);
    }
    return result;
  }

  /** Units currently visible on screen. */
  unitsOnScreen(): EntityId[] {
    const r = this.canvas.getBoundingClientRect();
    return this.unitsInRect({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }

  /** Projects a world point to client (CSS pixel) coordinates. Null if behind the camera. */
  worldToScreen(point: Vector3): { x: number; y: number } | null {
    const v = this.tmp.copy(point).project(this.camera);
    if (v.z > 1) return null;
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** A point in normalised device coordinates, and whether it lies behind the camera. */
  projectNdc(point: Vector3): { x: number; y: number; behind: boolean } {
    const v = this.tmp.copy(point).project(this.camera);
    return { x: v.x, y: v.y, behind: v.z > 1 };
  }

  private toScreen(id: EntityId): { x: number; y: number } | null {
    const anchor = this.view.unitAnchor(id, this.tmp);
    return anchor ? this.worldToScreen(anchor) : null;
  }

  private setRay(clientX: number, clientY: number): void {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }
}

/** Walks up from a hit mesh to the object tagged with `entityId` + `pickKind`. */
function findPickable(object: Object3D | null): Hover | null {
  for (let o = object; o; o = o.parent) {
    const id: unknown = o.userData['entityId'];
    const kind: unknown = o.userData['pickKind'];
    if (typeof id === 'number' && (kind === 'node' || kind === 'building')) return { kind, id };
  }
  return null;
}

/** Screen distance from (x, y) to the segment a–b. */
function segmentDistance(
  x: number,
  y: number,
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const l2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / l2));
  return Math.hypot(a.x + vx * t - x, a.y + vy * t - y);
}
