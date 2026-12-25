/**
 * Guard posts and patrol rounds drawn on the ground (user, 2026-12-25: "make it visible what the
 * patrol way is"; from their `todos`: "patrol - make it visible what is the patrol way"):
 * a guard post is a dashed ring of its radius round a pin; a patrol is its closed round as a
 * dashed ribbon with chevrons pointing the way it walks and a disc at each point. Shown for the
 * posts of selected soldiers, for all of them while Ctrl is held, and as a live preview
 * while a post is being set. Rebuilt only when what's shown changes (a handful of meshes).
 */
import {
  type BufferGeometry,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShapeGeometry,
  Shape,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight } from '../sim/terrain';
import type { World } from '../sim/world';

const GUARD = 0x8fd0ff;
const PATROL = 0xffd36b;
const PREVIEW = 0xffffff;
const LIFT = 0.18;

export interface PostPreview {
  kind: 'guard' | 'patrol';
  points: readonly Vec2[];
  /** Where the cursor is on the ground (the next point), if anywhere. */
  cursor: Vec2 | null;
}

export class PostRoutes {
  readonly root = new Group();
  private readonly mats = new Map<number, MeshBasicMaterial>();
  private key = '';

  constructor() {
    this.root.name = 'post-routes';
    this.root.renderOrder = 4;
  }

  /**
   * Shows the posts of `owner` whose ids are in `show` (or all of them with `all`), and the post
   * being set (`preview`).
   */
  update(
    world: World,
    owner: number,
    show: ReadonlySet<number>,
    all: boolean,
    preview: PostPreview | null,
  ): void {
    const posts = (world.players[owner]?.posts ?? []).filter((p) => all || show.has(p.id));
    const key =
      posts
        .map((p) => `${p.id}:${p.kind}:${p.radius}:${p.points.map((q) => `${q.x},${q.z}`).join(';')}`)
        .join('|') +
      (preview
        ? `#${preview.kind}:${preview.points.map((q) => `${q.x},${q.z}`).join(';')}:${
            preview.cursor ? `${preview.cursor.x.toFixed(1)},${preview.cursor.z.toFixed(1)}` : ''
          }`
        : '');
    if (key === this.key) return;
    this.key = key;
    this.clear();
    for (const p of posts)
      this.drawPost(world, p.kind, p.points, p.radius, p.kind === 'guard' ? GUARD : PATROL, true);
    if (preview) {
      const pts = preview.cursor ? [...preview.points, preview.cursor] : [...preview.points];
      if (pts.length > 0)
        this.drawPost(world, preview.kind, pts, 10, PREVIEW, preview.kind === 'patrol' && pts.length > 2);
    }
  }

  private material(color: number): MeshBasicMaterial {
    let m = this.mats.get(color);
    if (!m) {
      m = new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: DoubleSide,
      });
      this.mats.set(color, m);
    }
    return m;
  }

  private drawPost(
    world: World,
    kind: 'guard' | 'patrol',
    points: readonly Vec2[],
    radius: number,
    color: number,
    closed: boolean,
  ): void {
    const parts: BufferGeometry[] = [];
    const y = (x: number, z: number): number => terrainHeight(world.terrain, x, z) + LIFT;
    const first = points[0];
    if (!first) return;
    if (kind === 'guard' || points.length === 1) {
      // The pin: a post with a pennant, and a dashed ring of the guard radius.
      parts.push(
        new CylinderGeometry(0.06, 0.06, 1.6, 6).translate(first.x, y(first.x, first.z) + 0.8, first.z),
      );
      parts.push(
        new BoxGeometry(0.5, 0.3, 0.03).translate(first.x + 0.27, y(first.x, first.z) + 1.45, first.z),
      );
      const n = Math.max(24, Math.round(radius * 5));
      for (let i = 0; i < n; i += 2) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        dash(
          parts,
          y,
          { x: first.x + Math.sin(a0) * radius, z: first.z + Math.cos(a0) * radius },
          {
            x: first.x + Math.sin(a1) * radius,
            z: first.z + Math.cos(a1) * radius,
          },
        );
      }
    } else {
      const legs = closed ? points.length : points.length - 1;
      for (let i = 0; i < legs; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if (!a || !b) continue;
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.max(1, Math.floor(len / 0.9));
        for (let s = 0; s < steps; s += 1) {
          const t0 = s / steps;
          const t1 = Math.min(1, t0 + 0.55 / steps);
          dash(
            parts,
            y,
            { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 },
            { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 },
          );
        }
        // Chevrons pointing the way the round is walked.
        for (let d = 1.5; d < len - 0.5; d += 3) {
          const t = d / len;
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          parts.push(chevron(x, y(x, z) + 0.02, z, Math.atan2(b.x - a.x, b.z - a.z)));
        }
      }
      for (const p of points)
        parts.push(new CylinderGeometry(0.35, 0.35, 0.04, 12).translate(p.x, y(p.x, p.z), p.z));
    }
    if (parts.length === 0) return;
    const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    for (const g of parts) g.dispose();
    if (!geo) return;
    const mesh = new Mesh(geo, this.material(color));
    mesh.renderOrder = 4;
    this.root.add(mesh);
  }

  private clear(): void {
    for (const c of [...this.root.children]) {
      this.root.remove(c);
      if (c instanceof Mesh) c.geometry.dispose();
    }
  }

  dispose(): void {
    this.clear();
    for (const m of this.mats.values()) m.dispose();
  }
}

/** A flat dash from a to b on the ground. */
function dash(parts: BufferGeometry[], y: (x: number, z: number) => number, a: Vec2, b: Vec2): void {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  if (len < 0.01) return;
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  parts.push(
    new BoxGeometry(0.16, 0.02, len).rotateY(Math.atan2(b.x - a.x, b.z - a.z)).translate(mx, y(mx, mz), mz),
  );
}

/** A flat arrowhead at (x, y, z) pointing along `yaw`. */
function chevron(x: number, y: number, z: number, yaw: number): BufferGeometry {
  const s = new Shape();
  s.moveTo(-0.32, -0.2);
  s.lineTo(0, 0.25);
  s.lineTo(0.32, -0.2);
  s.lineTo(0.18, -0.2);
  s.lineTo(0, 0.07);
  s.lineTo(-0.18, -0.2);
  s.closePath();
  return new ShapeGeometry(s)
    .rotateX(Math.PI / 2)
    .rotateY(yaw)
    .translate(x, y, z);
}
