/**
 * Far figures baked from the real models (user on Block Folk: "make sure they
 * look like the main figures, armour and colours wise, horses too; low poly,
 * looks the same from far"). The chosen worker, soldier, scout or horse is
 * built once at rest and every visible part becomes one box in that part's
 * colour, turned like the part: a hat is a hat, a shield a flat board, a spear
 * a long stick. Tiny details drop out. Parts in the team colour (found by
 * building with a marker colour) go to the team channel, tinted per unit.
 * About 150–300 triangles a figure, drawn instanced (render/farCrowd.ts).
 */
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three';
import type { FarFigure, FarRole } from './catalog/farFigures';
import { mergeParts, painted } from './models/geometryKit';

/** Builds the full model a far role stands for, in team colour `team` (null: nothing to bake). */
export type FarSource = (role: FarRole, team: number) => Object3D | null;

/** The name of a source's horse: drawn as a horse shape in its colours, not baked part by part. */
export const FAR_HORSE = 'far-horse';

/** A colour no outfit uses: parts in it are the team's. */
export const FAR_MARKER = 0xff00fe;

const box = new Box3();
const size = new Vector3();
const center = new Vector3();
const toRoot = new Matrix4();
const rootInverse = new Matrix4();
const c = new Color();

/** Smaller parts than this (m³ of their box) are left out, unless long (a spear, a staff). */
const MIN_VOLUME = 0.00035;
const MIN_LENGTH = 0.45;

/** The model as two merged geometries: its own colours, and the team-coloured parts in white. */
export function bakeFigure(model: Object3D): FarFigure {
  model.updateMatrixWorld(true);
  rootInverse.copy(model.matrixWorld).invert();
  const plain: BufferGeometry[] = [];
  const team: BufferGeometry[] = [];
  /** A box of `sz` at `at` in the current part's frame (toRoot), in `color` or the team's. */
  const addBox = (color: number, sz: Vector3, at: Vector3, round: boolean): void => {
    const k = round ? 0.86 : 1;
    const g = new BoxGeometry(
      Math.max(0.02, sz.x * k),
      Math.max(0.02, sz.y * (round ? 0.95 : 1)),
      Math.max(0.02, sz.z * k),
    );
    g.translate(at.x, at.y, at.z);
    g.applyMatrix4(toRoot);
    const isTeam = isMarker(color);
    (isTeam ? team : plain).push(painted(g, isTeam ? 0xffffff : color, { jitter: 0 }));
  };
  const horse = model.getObjectByName(FAR_HORSE);
  const horseWasVisible = horse?.visible ?? false;
  if (horse) horse.visible = false;
  model.traverseVisible((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    box.copy(geo.boundingBox);
    box.getSize(size).multiply(mesh.getWorldScale(center));
    const volume = size.x * size.y * size.z;
    if (volume < MIN_VOLUME && Math.max(size.x, size.y, size.z) < MIN_LENGTH) return;
    const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
      MeshStandardMaterial | undefined;
    if (!m || m.visible === false || (m.transparent && m.opacity < 0.5)) return;
    toRoot.multiplyMatrices(rootInverse, mesh.matrixWorld);
    const round =
      geo.type.includes('Sphere') || geo.type.includes('Cylinder') || geo.type.includes('Icosahedron');
    const col = geo.getAttribute('color');
    if (!(m.vertexColors && col)) {
      geo.boundingBox.getSize(size);
      geo.boundingBox.getCenter(center);
      addBox(m.color.getHex(), size, center, round);
      return;
    }
    // A merged painted part (several colours in one mesh, like a horse's body with its saddle
    // and team cloth): the colour covering the most area for its box, and the team-coloured
    // triangles in a box of their own.
    const { main, mainBox, teamBox } = splitColors(geo, m.color);
    if (!mainBox.isEmpty()) addBox(main, mainBox.getSize(size), mainBox.getCenter(center), round);
    if (!teamBox.isEmpty()) {
      teamBox.expandByScalar(0.015);
      addBox(FAR_MARKER, teamBox.getSize(size), teamBox.getCenter(center), false);
    }
  });
  if (horse) horse.visible = horseWasVisible;
  return { plain: mergeAll(plain), team: mergeAll(team) };
}

/**
 * A model's colours by the area they cover, largest first (team-marker colours left out):
 * a horse's coat, then its mane and legs.
 */
export function coatColors(obj: Object3D): number[] {
  const area = new Map<number, number>();
  obj.updateMatrixWorld(true);
  obj.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
      MeshStandardMaterial | undefined;
    if (!m) return;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    const index = geo.getIndex();
    const count = index ? index.count : pos.count;
    for (let t = 0; t + 2 < count; t += 3) {
      const i0 = index ? index.getX(t) : t;
      for (let v = 0; v < 3; v++) tri[v]?.fromBufferAttribute(pos, index ? index.getX(t + v) : t + v);
      const [p0, p1, p2] = tri as [Vector3, Vector3, Vector3];
      const a = ab.subVectors(p1, p0).cross(ac.subVectors(p2, p0)).length();
      const hex = (
        m.vertexColors && col
          ? c.setRGB(col.getX(i0), col.getY(i0), col.getZ(i0)).multiply(m.color)
          : c.copy(m.color)
      ).getHex();
      if (isMarker(hex)) continue;
      const key = hex & 0xf0f0f0;
      area.set(key, (area.get(key) ?? 0) + a);
    }
  });
  return [...area].sort((p, q) => q[1] - p[1]).map(([k]) => k | 0x080808);
}

/** Marker magenta, also shaded darker or lighter (models shade the team colour): no outfit uses it. */
function isMarker(color: number): boolean {
  c.setHex(color);
  const top = Math.max(c.r, c.b);
  return top > 0.1 && c.g < top * 0.25 && Math.abs(c.r - c.b) < top * 0.15;
}

const tri = [new Vector3(), new Vector3(), new Vector3()];
const ab = new Vector3();
const ac = new Vector3();

/** Splits a vertex-coloured part: its main colour (by area) with that colour's box, and the team triangles' box. */
function splitColors(geo: BufferGeometry, tint: Color): { main: number; mainBox: Box3; teamBox: Box3 } {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  const index = geo.getIndex();
  const count = index ? index.count : pos.count;
  const area = new Map<number, number>();
  const boxes = new Map<number, Box3>();
  const teamBox = new Box3();
  for (let t = 0; t + 2 < count; t += 3) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let v = 0; v < 3; v++) {
      const i = index ? index.getX(t + v) : t + v;
      tri[v]?.fromBufferAttribute(pos, i);
      r += col.getX(i) / 3;
      g += col.getY(i) / 3;
      b += col.getZ(i) / 3;
    }
    const [p0, p1, p2] = tri as [Vector3, Vector3, Vector3];
    const hex = c.setRGB(r, g, b).multiply(tint).getHex();
    if (isMarker(hex)) {
      teamBox.expandByPoint(p0).expandByPoint(p1).expandByPoint(p2);
      continue;
    }
    // Colours a little apart (painted jitter) count as one.
    const key = hex & 0xf0f0f0;
    const a = ab.subVectors(p1, p0).cross(ac.subVectors(p2, p0)).length() / 2;
    area.set(key, (area.get(key) ?? 0) + a);
    let bx = boxes.get(key);
    if (!bx) boxes.set(key, (bx = new Box3()));
    bx.expandByPoint(p0).expandByPoint(p1).expandByPoint(p2);
  }
  let main = 0;
  let best = -1;
  for (const [key, a] of area)
    if (a > best) {
      best = a;
      main = key | 0x080808;
    }
  // The main colour's box, grown by every other non-team colour (they're on the same part).
  const mainBox = new Box3();
  for (const bx of boxes.values()) mainBox.union(bx);
  return { main, mainBox, teamBox };
}

function mergeAll(parts: BufferGeometry[]): BufferGeometry {
  if (parts.length > 0) return mergeParts(parts);
  const empty = new BufferGeometry();
  for (const name of ['position', 'normal', 'color'])
    empty.setAttribute(name, new Float32BufferAttribute([], 3));
  return empty;
}
