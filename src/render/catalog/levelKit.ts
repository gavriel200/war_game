/**
 * Shared pieces for building level looks (town hall, storehouse and
 * scriptorium growth): a merged-geometry builder, the dressing that shows
 * what a building has at each level, scaffolding for an upgrade under way,
 * and a staked-out plot. No level board on the building (the user asked for
 * the numbers to go: the level shows in the UI).
 */
import {
  Box3,
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { mergeParts, PAINTED_FLAT, painted, shadeVertical, type Vec3Tuple } from '../models/geometryKit';
import { type Motion, movingPart } from '../models/moving';
import { chimneySmoke } from '../models/smoke';
import { gableRoof } from './townHalls';
import type { ResourceType } from '../../sim/types';
import type { VariantMeta } from './types';

export const TIMBER = 0x8a5e36;
export const TIMBER_DARK = 0x4f3622;
export const TIMBER_FRESH = 0xc8a06a;
export const LOGS = [0x7a5232, 0x6b4a2f, 0x86593a] as const;
export const LOG_END = 0xc79a64;
export const STONE = 0x9d978c;
export const STONE_DARK = 0x7d786f;
export const STONE_LIGHT = 0xb8b2a6;
export const SHINGLE = 0x4a3a2c;
export const SHINGLE_DARK = 0x3a2d22;
export const SLATE = 0x56606a;
export const PLASTER = 0xece2c8;
export const GOLD = 0xe2b64a;
export const IRON = 0x3a3a3a;
export const GLOW = 0xffcf6a;
export const WINDOW = 0x2e231a;

/** Accumulates painted parts and merges them into one shaded mesh. */
export class Kit {
  private readonly parts: BufferGeometry[] = [];
  private readonly smokes: Object3D[] = [];

  /** Living smoke rising from a chimney top at (x, y, z) (animates itself; see models/smoke.ts). */
  smoke(x: number, y: number, z: number, color = 0xc8c4bc, size = 1): this {
    this.smokes.push(chimneySmoke(x, y, z, color, size, this.smokes.length + Math.abs(x * 3 + z * 7)));
    return this;
  }

  /**
   * Builds `fn`'s pieces around (0, 0) and sets them down at (x, z) turned by
   * `yaw`: props placed naturally, not on a grid, still merged into one mesh.
   */
  group(x: number, z: number, yaw: number, fn: (k: Kit) => void): this {
    const sub = new Kit();
    fn(sub);
    if (sub.parts.length > 0) {
      const g = mergeParts(sub.parts.splice(0));
      g.rotateY(yaw);
      g.translate(x, 0, z);
      this.parts.push(g);
    }
    if (sub.smokes.length > 0) {
      const wrap = new Group();
      wrap.position.set(x, 0, z);
      wrap.rotation.y = yaw;
      wrap.add(...sub.smokes.splice(0));
      this.smokes.push(wrap);
    }
    return this;
  }

  /**
   * Builds `fn`'s pieces (a station, a person) and moves them outward from the
   * building's centre by `fx`, `fz` (1 = where drawn): a yard made bigger keeps
   * every prop its size but spaces the stations out (user: "make bigger so we can
   * space things out").
   */
  spread(fx: number, fz: number, fn: (k: Kit) => void): this {
    const sub = new Kit();
    fn(sub);
    const box = new Box3();
    for (const p of sub.parts) {
      p.computeBoundingBox();
      if (p.boundingBox) box.union(p.boundingBox);
    }
    for (const o of sub.smokes) box.union(new Box3().setFromObject(o));
    if (box.isEmpty()) return this;
    const dx = ((box.min.x + box.max.x) / 2) * (fx - 1);
    const dz = ((box.min.z + box.max.z) / 2) * (fz - 1);
    if (sub.parts.length > 0) this.parts.push(mergeParts(sub.parts.splice(0)).translate(dx, 0, dz));
    if (sub.smokes.length > 0) {
      const wrap = new Group();
      wrap.position.set(dx, 0, dz);
      wrap.add(...sub.smokes.splice(0));
      this.smokes.push(wrap);
    }
    return this;
  }

  /** Builds `fn`'s pieces and lifts them `y` m (merged into this kit; no live objects). */
  raised(y: number, fn: (k: Kit) => void): this {
    const sub = new Kit();
    fn(sub);
    if (sub.parts.length > 0) this.parts.push(mergeParts(sub.parts.splice(0)).translate(0, y, 0));
    return this;
  }

  /**
   * A part that moves by itself (models/moving.ts): `fn` builds it around its
   * pivot, which stands at (x, y, z). One more draw per part: keep them few.
   */
  moving(x: number, y: number, z: number, motion: Motion, fn: (k: Kit) => void, phase = 0): this {
    const sub = new Kit();
    fn(sub);
    this.smokes.push(movingPart(sub.mesh(), x, y, z, motion, phase));
    return this;
  }

  /** A live object (a moving person…) carried along with the kit's pieces, placed by `group`. */
  attach(obj: Object3D): this {
    this.smokes.push(obj);
    return this;
  }

  add(geo: BufferGeometry, color: number, at: Vec3Tuple, rot?: Vec3Tuple, jitter = 0.06): this {
    this.parts.push(painted(geo, color, rot ? { at, rot, jitter, seed: this.parts.length } : { at, jitter }));
    return this;
  }

  box(
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    rot?: Vec3Tuple,
  ): this {
    return this.add(new BoxGeometry(w, h, d), color, [x, y, z], rot);
  }

  /**
   * A beam, pole or rope of thickness `t` running straight from `a` to `b`: for struts and ropes
   * that must meet what they hold (hand-tilted boxes drift off their ends).
   */
  beam(a: Vec3Tuple, b: Vec3Tuple, t: number, color: number): this {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    const g = new BoxGeometry(t, len, t);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.divideScalar(len)));
    return this.add(g, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }

  /** A post or log: `r` radius, `h` length, standing on y (rotate to lay it down). */
  cyl(r: number, h: number, color: number, x: number, y: number, z: number, rot?: Vec3Tuple, seg = 7): this {
    return this.add(new CylinderGeometry(r, r * 1.05, h, seg), color, [x, y, z], rot);
  }

  cone(r: number, h: number, color: number, x: number, y: number, z: number, seg = 4, rot?: Vec3Tuple): this {
    const g = new ConeGeometry(r, h, seg);
    if (seg === 4) g.rotateY(Math.PI / 4);
    return this.add(g, color, [x, y, z], rot);
  }

  /** A horizontal log from `from` to `to` along x or z, with pale cut ends. */
  log(axis: 'x' | 'z', from: number, to: number, y: number, across: number, r: number, color: number): this {
    const rot: Vec3Tuple = axis === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
    const at = (t: number): Vec3Tuple => (axis === 'x' ? [t, y, across] : [across, y, t]);
    this.add(new CylinderGeometry(r, r * 1.04, to - from, 7), color, at((from + to) / 2), rot, 0.1);
    for (const end of [from, to])
      this.add(new CylinderGeometry(r * 0.92, r * 0.92, 0.015, 7), LOG_END, at(end), rot);
    return this;
  }

  /** A gable roof slab pair: ridge along z (or x) at height `y + rise`, eaves at `y`. */
  gable(
    w: number,
    d: number,
    y: number,
    rise: number,
    color: number,
    x: number,
    z: number,
    along: 'x' | 'z',
  ): this {
    const g = gableRoof(w, rise, d);
    if (along === 'x') g.rotateY(Math.PI / 2);
    this.add(g, color, [x, y, z]);
    // Shingle courses down each slope.
    const half = w / 2;
    for (const t of [0.3, 0.6]) {
      for (const side of [-1, 1]) {
        const off = side * half * (1 - t);
        const yy = y + rise * t + 0.03;
        if (along === 'z') this.box(0.04, 0.04, d + 0.02, SHINGLE_DARK, x + off, yy, z);
        else this.box(d + 0.02, 0.04, 0.04, SHINGLE_DARK, x, yy, z + off);
      }
    }
    return this;
  }

  /** A rough fieldstone. */
  stone(r: number, x: number, y: number, z: number, color = STONE): this {
    return this.add(new DodecahedronGeometry(r, 0), color, [x, y, z], [x * 3.1, z * 2.3, 0], 0.12);
  }

  /** Arched window glowing from inside, facing `face` (+z, -z, +x or -x). */
  window(
    x: number,
    y: number,
    z: number,
    face: 'x+' | 'x-' | 'z+' | 'z-',
    h = 0.55,
    frame = TIMBER_DARK,
  ): this {
    const rot: Vec3Tuple = face === 'x+' || face === 'x-' ? [0, Math.PI / 2, 0] : [0, 0, 0];
    const out = face === 'x+' || face === 'z+' ? 1 : -1;
    const dx = face[0] === 'x' ? out * 0.02 : 0;
    const dz = face[0] === 'z' ? out * 0.02 : 0;
    this.add(new BoxGeometry(0.3, h, 0.05), GLOW, [x, y, z], rot, 0);
    this.add(new BoxGeometry(0.04, h, 0.06), frame, [x + dx, y, z + dz], rot);
    this.add(new BoxGeometry(0.4, 0.06, 0.08), frame, [x + dx, y - h / 2, z + dz], rot);
    this.add(new BoxGeometry(0.4, 0.06, 0.08), frame, [x + dx, y + h / 2, z + dz], rot);
    return this;
  }

  /** One mesh (shaded like the buildings), or an empty group when nothing was added. */
  mesh(): Object3D {
    if (this.smokes.length > 0) {
      const g = new Group();
      const smokes = this.smokes.splice(0);
      if (this.parts.length > 0) g.add(this.mesh());
      g.add(...smokes);
      return g;
    }
    if (this.parts.length === 0) return new Group();
    const m = new Mesh(
      shadeVertical(mergeParts(this.parts.splice(0)), { bottom: 0.82, top: 1.05, underside: 0.85 }),
      PAINTED_FLAT,
    );
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}

/**
 * A kit's pieces made `s` times bigger round the building's centre (user: "make it all bigger to
 * space things up"): buildings, props and machines grow; people keep their size but stand, and
 * walk their rounds, `s` times further out.
 */
export function enlarged(k: Kit, s: number): Object3D {
  return enlargeObject(k.mesh(), s);
}

/** enlarged() for any built piece (a kit's mesh, a ready-made prop, a group of them). */
export function enlargeObject(obj: Object3D, s: number): Object3D {
  const grow = (o: Object3D): void => {
    if (o instanceof Mesh) {
      o.geometry.scale(s, s, s);
      return;
    }
    o.position.multiplyScalar(s);
    if (o.userData['yardPerson']) {
      o.scale.setScalar(s);
      for (const c of o.children) c.scale.multiplyScalar(1 / s);
      return;
    }
    // A wrapper (from group or spread) holding people: move what it holds, don't scale it.
    let people = false;
    o.traverse((c) => {
      if (c.userData['yardPerson']) people = true;
    });
    if (people) for (const c of o.children) grow(c);
    else o.scale.multiplyScalar(s);
  };
  if (obj instanceof Mesh) grow(obj);
  else for (const c of obj.children) grow(c);
  return obj;
}

/** A building's extra pieces per level, added on top of its chosen model. */
export interface LevelDressing {
  root: Group;
  /**
   * Shows what the building has at `level` (1 = as built); `upgrading`
   * shows the work on the next level under way (scaffolding, materials).
   */
  setLevel(level: number, upgrading: boolean): void;
  /** What a store keeps, for dressings that show it (a sign). */
  setFocus?(resources: readonly ResourceType[]): void;
}

export interface LevelStyle extends VariantMeta {
  /** Fitted to the chosen model of its building (see the category description). */
  build(teamColor: number): LevelDressing;
}

/** Collects pieces by when they show, and switches them with the level. */
export class Dressing {
  readonly root = new Group();
  private readonly pieces: { obj: Object3D; show: (level: number, upgrading: boolean) => boolean }[] = [];

  /** Shown from `level` on. */
  from(level: number, obj: Object3D | Kit): this {
    return this.when((l) => l >= level, obj);
  }

  /** Shown only at `level` (replaced later). */
  only(level: number, obj: Object3D | Kit): this {
    return this.when((l) => l === level, obj);
  }

  /** Shown while the upgrade to `level` is under way. */
  building(level: number, obj: Object3D | Kit): this {
    return this.when((l, up) => up && l === level - 1, obj);
  }

  when(show: (level: number, upgrading: boolean) => boolean, obj: Object3D | Kit): this {
    const o = obj instanceof Kit ? obj.mesh() : obj;
    this.root.add(o);
    this.pieces.push({ obj: o, show });
    return this;
  }

  done(): LevelDressing {
    const set = (level: number, upgrading: boolean): void => {
      for (const p of this.pieces) p.obj.visible = p.show(level, upgrading);
    };
    set(1, false);
    return { root: this.root, setLevel: set };
  }
}

/**
 * Scaffolding around a box (x/z extents, up to `h`): poles, ledgers every
 * meter, plank decks, a ladder and a cross brace, in fresh light timber.
 */
export function scaffold(k: Kit, minX: number, maxX: number, minZ: number, maxZ: number, h: number): Kit {
  const poles: [number, number][] = [];
  const nx = Math.max(1, Math.round((maxX - minX) / 1.1));
  const nz = Math.max(1, Math.round((maxZ - minZ) / 1.1));
  for (let i = 0; i <= nx; i++) {
    const x = minX + ((maxX - minX) * i) / nx;
    poles.push([x, minZ], [x, maxZ]);
  }
  for (let j = 1; j < nz; j++) {
    const z = minZ + ((maxZ - minZ) * j) / nz;
    poles.push([minX, z], [maxX, z]);
  }
  for (const [x, z] of poles) k.cyl(0.035, h, TIMBER_FRESH, x, h / 2, z, undefined, 5);
  for (let y = 0.9; y < h; y += 1.0) {
    for (const z of [minZ, maxZ]) k.box(maxX - minX + 0.1, 0.05, 0.05, TIMBER_FRESH, (minX + maxX) / 2, y, z);
    for (const x of [minX, maxX]) k.box(0.05, 0.05, maxZ - minZ + 0.1, TIMBER_FRESH, x, y, (minZ + maxZ) / 2);
    // Plank decks on two sides.
    k.box(maxX - minX, 0.035, 0.32, 0xb08a58, (minX + maxX) / 2, y + 0.04, maxZ - 0.18);
    k.box(0.32, 0.035, maxZ - minZ, 0xb08a58, minX + 0.18, y + 0.04, (minZ + maxZ) / 2);
  }
  // A cross brace on the front face.
  const len = Math.hypot(maxX - minX, Math.min(h, 2));
  const ang = Math.atan2(Math.min(h, 2), maxX - minX);
  k.box(len, 0.04, 0.04, TIMBER_FRESH, (minX + maxX) / 2, Math.min(h, 2) / 2 + 0.1, maxZ + 0.04, [0, 0, ang]);
  // A ladder at the front corner.
  for (const dx of [-0.16, 0.16]) k.box(0.04, h * 0.9, 0.04, TIMBER, maxX - 0.3 + dx, h * 0.45, maxZ + 0.12);
  for (let y = 0.3; y < h * 0.9; y += 0.32) k.box(0.32, 0.03, 0.03, TIMBER, maxX - 0.3, y, maxZ + 0.12);
  return k;
}

/** A staked-out plot (corner pegs and a line) with a stack of fresh logs and some stone: room to grow. */
export function plot(k: Kit, minX: number, maxX: number, minZ: number, maxZ: number): Kit {
  for (const x of [minX, maxX])
    for (const z of [minZ, maxZ]) k.box(0.06, 0.45, 0.06, TIMBER_FRESH, x, 0.22, z);
  for (const z of [minZ, maxZ]) k.box(maxX - minX, 0.012, 0.012, 0xe8dcc0, (minX + maxX) / 2, 0.38, z);
  for (const x of [minX, maxX]) k.box(0.012, 0.012, maxZ - minZ, 0xe8dcc0, x, 0.38, (minZ + maxZ) / 2);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const layers = [4, 3, 2];
  layers.forEach((n, layer) => {
    for (let i = 0; i < n; i++)
      k.log(
        'z',
        cz - 0.9,
        cz + 0.9,
        0.13 + layer * 0.22,
        cx - 0.1 + (i - (n - 1) / 2) * 0.25,
        0.11,
        LOGS[(i + layer) % 3] ?? TIMBER,
      );
  });
  for (let i = 0; i < 5; i++)
    k.stone(0.14 + (i % 2) * 0.04, cx + 0.45, 0.12, minZ + 0.35 + i * 0.22, i % 2 ? STONE : STONE_DARK);
  return k;
}

/** A staked-out plot with dressed stone blocks and rubble, no timber: room to grow, in stone. */
export function stonePlot(k: Kit, minX: number, maxX: number, minZ: number, maxZ: number): Kit {
  for (const x of [minX, maxX])
    for (const z of [minZ, maxZ]) k.box(0.06, 0.45, 0.06, TIMBER_FRESH, x, 0.22, z);
  for (const z of [minZ, maxZ]) k.box(maxX - minX, 0.012, 0.012, 0xe8dcc0, (minX + maxX) / 2, 0.38, z);
  for (const x of [minX, maxX]) k.box(0.012, 0.012, maxZ - minZ, 0xe8dcc0, x, 0.38, (minZ + maxZ) / 2);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  // A neat stack of dressed blocks and a heap of rubble.
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 3 - layer; i++)
      for (let j = 0; j < 2; j++)
        k.box(
          0.42,
          0.24,
          0.3,
          (i + j + layer) % 2 ? STONE_LIGHT : STONE,
          cx + (i - (2 - layer) / 2) * 0.44,
          0.12 + layer * 0.25,
          cz - 0.9 + j * 0.32,
        );
  for (let i = 0; i < 9; i++)
    k.stone(
      0.12 + (i % 3) * 0.04,
      cx - 0.25 + (i % 3) * 0.25,
      0.1 + Math.floor(i / 3) * 0.1,
      cz + 0.55 + (i % 2) * 0.2,
      i % 2 ? STONE : STONE_DARK,
    );
  return k;
}

/**
 * How many levels the level looks show (I as built … V). Buildings with
 * fewer levels in the sim never reach the last ones.
 */
export const LEVEL_LOOKS = 5;

/** A cloth banner hanging from a rod against a wall facing +z (rotate with `rotY`). */
export function banner(
  k: Kit,
  team: number,
  x: number,
  top: number,
  z: number,
  w: number,
  h: number,
  rotY = 0,
): Kit {
  const rot: Vec3Tuple = [0, rotY, 0];
  const ox = Math.sin(rotY);
  const oz = Math.cos(rotY);
  k.add(
    new CylinderGeometry(0.025, 0.025, w + 0.16, 5),
    TIMBER_DARK,
    [x + ox * 0.03, top, z + oz * 0.03],
    [0, rotY, Math.PI / 2],
  );
  k.add(new BoxGeometry(w, h, 0.03), team, [x + ox * 0.04, top - h / 2, z + oz * 0.04], rot, 0.03);
  k.add(new BoxGeometry(w, 0.07, 0.04), GOLD, [x + ox * 0.045, top - h + 0.04, z + oz * 0.045], rot);
  k.add(
    new BoxGeometry(w * 0.3, w * 0.3, 0.04),
    GOLD,
    [x + ox * 0.05, top - h * 0.45, z + oz * 0.05],
    [0, rotY, Math.PI / 4],
  );
  return k;
}
