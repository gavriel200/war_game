/**
 * Ready-made props in our painted look (user: "a yard of tools and working
 * stations… parts of the relevant parts"): Quaternius Fantasy Props MegaKit
 * (CC0) pieces (workbenches, anvils, whetstones, tools, barrels, crates…),
 * converted by tools/models/importStatic.ts to flat colours, drawn with our
 * per-triangle jitter, storybook grade and ground-dark shading.
 */
import { BufferAttribute, BufferGeometry, Color, Mesh } from 'three';
import { hash2Unit } from '../../sim/core/noise';
import { PAINTED_FLAT, shadeVertical } from '../models/geometryKit';

export interface PaintedPropData {
  readonly quantum: number;
  /** Int16 x, y, z per vertex (three per triangle), times quantum, standing on y = 0; base64. */
  readonly positions: string;
  /** RGB bytes per triangle; base64. */
  readonly colors: string;
}

const bytes = (b64: string): Uint8Array => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

const cache = new WeakMap<PaintedPropData, BufferGeometry>();
const c = new Color();
const hsl = { h: 0, s: 0, l: 0 };

/** The prop's geometry (shared; scale and turn it with the mesh). */
export function paintedPropGeometry(data: PaintedPropData): BufferGeometry {
  let g = cache.get(data);
  if (g) return g;
  const raw = bytes(data.positions);
  const q = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
  const pos = Float32Array.from(q, (v) => v * data.quantum);
  const rgb = bytes(data.colors);
  const col = new Float32Array(q.length);
  for (let t = 0; t < rgb.length / 3; t++) {
    c.setRGB((rgb[t * 3] ?? 0) / 255, (rgb[t * 3 + 1] ?? 0) / 255, (rgb[t * 3 + 2] ?? 0) / 255, 'srgb');
    // Our storybook grade: a little lighter and richer than the painted texture.
    c.getHSL(hsl, 'srgb');
    c.setHSL(hsl.h, Math.min(1, hsl.s * 1.12), hsl.l + (1 - hsl.l) * 0.18 * (1 - hsl.l), 'srgb');
    c.multiplyScalar(1 + (hash2Unit(t, 5, 17) - 0.5) * 0.08);
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (t * 3 + v) * 3);
  }
  g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.computeVertexNormals();
  shadeVertical(g, { bottom: 0.85, top: 1.05, underside: 0.85 });
  cache.set(data, g);
  return g;
}

/** The prop at (x, z), turned by `yaw`, at `scale`. */
export function paintedProp(data: PaintedPropData, x: number, z: number, yaw = 0, scale = 1, y = 0): Mesh {
  const m = new Mesh(paintedPropGeometry(data), PAINTED_FLAT);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
