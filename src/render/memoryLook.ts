/**
 * The look of what is remembered but not seen now (user, 2026-12-26: "when out of view stuff needs
 * to be even more greyed out"): trees, stones and other players' buildings out of sight swap to a
 * greyed, darker copy of their materials. The fog veil only lies on the ground, so without this
 * anything taller stood out bright. Copies are made once per material and shared; a swap happens
 * only when something goes in or out of sight.
 */
import { Color, type Material, Mesh, type Object3D } from 'three';

const copies = new Map<Material, Material>();
const LIVE = 'liveMaterial';
const tmp = new Color();

/** How much of the color stays (the rest goes grey), and how bright the result is. */
const KEEP_COLOR = 0.25;
const BRIGHTNESS = 0.5;

/** The greyed copy of `m` (the same material if it has no color to grey). */
export function memoryMaterial(m: Material): Material {
  const hit = copies.get(m);
  if (hit) return hit;
  let out: Material = m;
  if ('color' in m && m.color instanceof Color) {
    const c = m.clone();
    c.onBeforeCompile = m.onBeforeCompile;
    c.customProgramCacheKey = m.customProgramCacheKey;
    const col = (c as Material & { color: Color }).color;
    const l = col.r * 0.3 + col.g * 0.59 + col.b * 0.11;
    tmp.setRGB(l, l, l).lerp(col, KEEP_COLOR).multiplyScalar(BRIGHTNESS);
    col.copy(tmp);
    if ('emissive' in c && c.emissive instanceof Color) c.emissive.setRGB(0, 0, 0);
    out = c;
  }
  copies.set(m, out);
  return out;
}

/** Greys (or brings back) everything drawn under `root`. */
export function setMemoryLook(root: Object3D, on: boolean): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const live = (o.userData[LIVE] as Material | Material[] | undefined) ?? o.material;
    if (on) {
      o.userData[LIVE] = live;
      o.material = Array.isArray(live) ? live.map(memoryMaterial) : memoryMaterial(live);
    } else if (o.userData[LIVE]) {
      o.material = live;
      o.userData[LIVE] = undefined;
    }
  });
}
