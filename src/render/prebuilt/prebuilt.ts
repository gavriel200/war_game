/**
 * Ready-made models, worn in our own look (user: "check out prebuilt models…
 * I love what we have in terms of style, keep it; take a prebuilt model and
 * edit it"). The data comes from tools/models/importKayKit.ts: positions and,
 * per triangle, the KayKit palette swatch it was painted with and how far down
 * that swatch's gradient. Here each swatch becomes one of *our* palette colours
 * (so World Colors repaints them and the team swatches take the player's
 * colour), triangles get our slight colour jitter and the ground-dark shading
 * of the hand-built models. Parts named at import can move by themselves.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, type Object3D } from 'three';
import { hash2Unit } from '../../sim/core/noise';
import { currentColorSwap, PAINTED_FLAT, shadeVertical } from '../models/geometryKit';
import { type Motion, movingPart } from '../models/moving';

export interface PrebuiltPart {
  readonly name: string;
  readonly pivot: readonly [number, number, number];
  /** Int16 x, y, z per vertex (three per triangle), times `quantum`; base64. */
  readonly positions: string;
  /** Per triangle: KayKit palette swatch (row * 8 + column); base64 bytes. */
  readonly swatch: string;
  /** Per triangle: position down the swatch's gradient, 0 (top, light) – 255; base64 bytes. */
  readonly shade: string;
}

export interface PrebuiltData {
  readonly quantum: number;
  readonly parts: readonly PrebuiltPart[];
}

/** Marks a swatch as the owner's colour. */
export const TEAM = -1;

/**
 * KayKit's 32 palette swatches as our colours (catalog/levelKit.ts and
 * STYLE_PROMPT.md): stone, timber, plaster, tile and thatch from our palette,
 * the blue swatches (KayKit's team colour in its blue models) as the team.
 */
export const OUR_SWATCHES: readonly number[] = [
  // Row 0: ink, white, light grey, slate grey, charcoal, clay, red-brown, orange.
  0x3a3a3a,
  0xf3e4c0,
  0xb8b2a6,
  0x86847e,
  0x3a3a3a,
  0xc4683a,
  0x9a5a38,
  0xd8783a,
  // Row 1: sky, TEAM blue, brown, yellow-orange, leaf green, tan, grey-brown, dark brown.
  0x8fb8d8,
  TEAM,
  0x8a5e36,
  0xe3b553,
  0x7cb84a,
  0xc8a06a,
  0x9d978c,
  0x5e4432,
  // Row 2: olive, teal green, grey, sand, sand, cream, red, coral.
  0x9a9a48,
  0x4f8a5a,
  0x7d786f,
  0xead9b5,
  0xead9b5,
  0xf3e4c0,
  0xb5452c,
  0xb5452c,
  // Row 3: TEAM blue, red, gold, green, orange, linen, taupe, dark taupe.
  TEAM,
  0xa8302a,
  0xe2b64a,
  0x4f8a5a,
  0xd8783a,
  0xd9cdb0,
  0x8a7a68,
  0x5e4e40,
];

/**
 * Our swatches with the team blue moved off the building (KayKit paints roofs
 * and flags alike in it; our rule keeps the team colour to banners and cloth):
 * roofs get `roof` instead.
 */
export function roofedSwatches(roof: number): readonly number[] {
  return OUR_SWATCHES.map((c) => (c === TEAM ? roof : c));
}

export interface PrebuiltOptions {
  /** Scale so the model's ground plan fits `w` x `d` (meters), centered. */
  fit?: { w: number; d: number };
  /** Plain scale (instead of `fit`). */
  scale?: number;
  /** Turn about y (rad) before fitting: put the model's door toward +z. */
  yaw?: number;
  /** Swatch colours (default OUR_SWATCHES); a style may change roofs, walls… */
  swatches?: readonly number[];
  /** How much of KayKit's gradient to keep (0 flat, 1 full); default 0.35. */
  gradient?: number;
}

const bytes = (b64: string): Uint8Array => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

const c = new Color();
const teamC = new Color();

/** One part's triangles as painted geometry (non-indexed, colour per triangle). */
function partGeometry(
  part: PrebuiltPart,
  data: PrebuiltData,
  team: number,
  o: PrebuiltOptions,
  seed: number,
): BufferGeometry {
  const raw = bytes(part.positions);
  const q = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
  const swatch = bytes(part.swatch);
  const shade = bytes(part.shade);
  const pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = (q[i] ?? 0) * data.quantum;
  const col = new Float32Array(q.length);
  const swap = currentColorSwap();
  const table = o.swatches ?? OUR_SWATCHES;
  const grad = o.gradient ?? 0.35;
  teamC.set(team);
  for (let t = 0; t < swatch.length; t++) {
    const hex = table[swatch[t] ?? 0] ?? 0xff00ff;
    if (hex === TEAM) c.copy(teamC);
    else c.set(swap?.get(hex) ?? hex);
    // Keep a little of the gradient (lighter up top), and our per-triangle jitter.
    const g = 1 + grad * (0.12 - ((shade[t] ?? 0) / 255) * 0.24);
    c.multiplyScalar(g * (1 + (hash2Unit(t, seed, 17) - 0.5) * 0.1));
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (t * 3 + v) * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  return geo;
}

/**
 * The model as one merged geometry (moving parts included, standing still):
 * for instanced use (town houses) and anything that doesn't animate.
 */
export function prebuiltGeometry(data: PrebuiltData, team: number, o: PrebuiltOptions = {}): BufferGeometry {
  const parts = data.parts.map((p, i) => {
    const g = partGeometry(p, data, team, o, i * 7);
    g.translate(p.pivot[0], p.pivot[1], p.pivot[2]);
    return g;
  });
  const merged = mergeAll(parts);
  place(merged, data, o);
  return shadeVertical(merged, { bottom: 0.82, top: 1.05, underside: 0.85 });
}

/**
 * The model as a group: the body merged into one mesh, and each named moving
 * part animating itself by `motions[name]` (models/moving.ts).
 */
export function prebuiltModel(
  data: PrebuiltData,
  team: number,
  o: PrebuiltOptions = {},
  motions: Readonly<Record<string, Motion>> = {},
): Object3D {
  const root = new Group();
  // Fitted on the whole model, so moving parts scale with it.
  const { scale, yaw, dx, dz } = placement(data, o);
  data.parts.forEach((p, i) => {
    const g = partGeometry(p, data, team, o, i * 7);
    const motion = motions[p.name];
    if (!motion) g.translate(p.pivot[0], p.pivot[1], p.pivot[2]);
    g.rotateY(yaw);
    g.scale(scale, scale, scale);
    if (!motion) g.translate(dx, 0, dz);
    g.computeVertexNormals();
    const mesh = new Mesh(shadeVertical(g, { bottom: 0.82, top: 1.05, underside: 0.85 }), PAINTED_FLAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (!motion) {
      root.add(mesh);
      return;
    }
    // The pivot, turned and scaled like the rest.
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const px = (p.pivot[0] * cs + p.pivot[2] * sn) * scale + dx;
    const pz = (-p.pivot[0] * sn + p.pivot[2] * cs) * scale + dz;
    root.add(movingPart(mesh, px, p.pivot[1] * scale, pz, motion, i * 0.3));
  });
  return root;
}

function mergeAll(parts: BufferGeometry[]): BufferGeometry {
  let n = 0;
  for (const g of parts) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let at = 0;
  for (const g of parts) {
    pos.set(g.getAttribute('position').array as Float32Array, at * 3);
    col.set(g.getAttribute('color').array as Float32Array, at * 3);
    at += g.getAttribute('position').count;
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('color', new BufferAttribute(col, 3));
  return out;
}

const cache = new WeakMap<
  PrebuiltData,
  Map<string, { scale: number; yaw: number; dx: number; dz: number }>
>();

/** Scale and offset that put the (turned) model's ground plan in `fit`, centered. */
function placement(
  data: PrebuiltData,
  o: PrebuiltOptions,
): { scale: number; yaw: number; dx: number; dz: number } {
  const yaw = o.yaw ?? 0;
  const key = `${yaw}:${o.fit?.w}:${o.fit?.d}:${o.scale}`;
  let byKey = cache.get(data);
  if (!byKey) cache.set(data, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit) return hit;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  for (const p of data.parts) {
    const raw = bytes(p.positions);
    const q = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
    for (let i = 0; i < q.length; i += 3) {
      const x = (q[i] ?? 0) * data.quantum + p.pivot[0];
      const z = (q[i + 2] ?? 0) * data.quantum + p.pivot[2];
      const rx = x * cs + z * sn;
      const rz = -x * sn + z * cs;
      minX = Math.min(minX, rx);
      maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz);
      maxZ = Math.max(maxZ, rz);
    }
  }
  const scale = o.fit ? Math.min(o.fit.w / (maxX - minX), o.fit.d / (maxZ - minZ)) : (o.scale ?? 1);
  const out = { scale, yaw, dx: (-(minX + maxX) / 2) * scale, dz: (-(minZ + maxZ) / 2) * scale };
  byKey.set(key, out);
  return out;
}

function place(g: BufferGeometry, data: PrebuiltData, o: PrebuiltOptions): void {
  const { scale, yaw, dx, dz } = placement(data, o);
  g.rotateY(yaw);
  g.scale(scale, scale, scale);
  g.translate(dx, 0, dz);
  g.computeVertexNormals();
}
