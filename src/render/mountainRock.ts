/**
 * Mountains built as real low-poly rock, like the stone deposit's cliff (the
 * lab's rock face): one flat-shaded mesh per massif with broken ledges, crag
 * lumps and chipped corners, painted per face (rock/dark mix, darker steep
 * faces, moss on flat ledges, snow on high flat tops) and a few boulders
 * breaking out. It sits on the terrain and dives just under the grass where
 * the rock ends, so it reads as the mountain breaking out of the ground.
 * Render only: the sim's height field (walking, placement) is unchanged.
 */
import { BufferAttribute, BufferGeometry, Color, DodecahedronGeometry, Group, Mesh } from 'three';
import { smoothstep } from '../sim/core/math';
import { fbm2, hash2Unit } from '../sim/core/noise';
import { type Massif, terrainHeight, type TerrainSpec, terrainSlope } from '../sim/terrain';
import type { MountainStyle } from './catalog/mountains';
import { displace, mergeParts, PAINTED_FLAT, painted } from './models/geometryKit';
import { mountainAmount } from './terrainStyle';

type Carve = NonNullable<MountainStyle['carve']>;

export interface RockArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * A hole in the carved rock where something is cut into the mountain (a Mountain Face quarry
 * fills it with its own stone): a rectangle turned by `yaw` about (x, z), `halfW` to each side,
 * from `back` to `front` along its facing (local z).
 */
export interface RockCut {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly halfW: number;
  readonly back: number;
  readonly front: number;
}

/** Whether (x, z) is inside `cut` (grown by `margin`, shrunk when negative). */
export function inRockCut(cut: RockCut, x: number, z: number, margin = 0): boolean {
  const dx = x - cut.x;
  const dz = z - cut.z;
  const c = Math.cos(cut.yaw);
  const s = Math.sin(cut.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= cut.halfW + margin && lz >= cut.back - margin && lz <= cut.front + margin;
}

/** How far past a massif's radius its rock can reach. */
const REACH = 1.45;
/** Below this rock amount the mesh dives under the grass (and cells are skipped). */
const EDGE = 0.12;
/** How deep (m) the rock's rim sinks under the terrain. */
const SINK = 0.6;
/** Same green as the lab's rock face. */
const MOSS = new Color(0x6b8f45);

/** All massifs' rock in `style` (null when the style isn't carved); `area` clips it (lab patches). */
export function createMountainRock(
  spec: TerrainSpec,
  style: MountainStyle,
  area?: RockArea,
  cuts: readonly RockCut[] = [],
): Group | null {
  const carve = style.carve;
  if (!carve) return null;
  const group = new Group();
  group.name = 'mountain-rock';
  for (const m of spec.massifs) {
    const reach = m.radius * REACH;
    if (area && (m.x + reach < area.minX || m.x - reach > area.maxX)) continue;
    if (area && (m.z + reach < area.minZ || m.z - reach > area.maxZ)) continue;
    const mesh = new Mesh(massifGeometry(spec, style, carve, m, area, cuts), PAINTED_FLAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/**
 * Height change (m) like the lab's rock face, scaled to `c`: heights pulled
 * toward ledges whose edges wobble, crag lumps and chipped corners.
 */
function carveOffset(seed: number, x: number, z: number, y: number, c: Carve): number {
  // Noise frequencies follow the ledge size, so bigger ledges get bigger lumps.
  const f = 1.1 / c.ledge;
  const wobble = (fbm2(x * 0.5 * f, z * 0.5 * f, seed + 41, 2) - 0.5) * 0.8 * c.ledge;
  const k = (y + wobble) / c.ledge;
  const ledge = (Math.floor(k) + smoothstep(0.55, 0.85, k - Math.floor(k))) * c.ledge - wobble;
  let d = (ledge - y) * c.ledgeStrength;
  d += (fbm2(x * 0.35 * f, z * 0.35 * f, seed + 42, 3) - 0.5) * c.crag;
  return d;
}

/**
 * The height of the mountain's visible rock at (x, z) (the terrain where there is no carved rock),
 * as massifGeometry lifts it, without the per-facet chips: for things cut into the mountain (the
 * Mountain Face), so they follow the stone the player sees rather than the smooth height field.
 */
export function rockSurfaceHeight(spec: TerrainSpec, style: MountainStyle, x: number, z: number): number {
  const ground = terrainHeight(spec, x, z);
  const c = style.carve;
  if (!c) return ground;
  const slope = terrainSlope(spec, x, z);
  const rock = mountainAmount(ground, slope);
  const w = rock * (0.35 + 0.65 * smoothstep(0.6, 1, slope));
  const lift = c.ledge * c.ledgeStrength * 0.45 + c.crag * 0.4 + c.chips * 0.5;
  let y = ground + w * (carveOffset(spec.seed, x, z, ground, c) + lift);
  y = Math.max(y, ground + 0.08 * w);
  y -= (1 - smoothstep(EDGE, EDGE + 0.3, rock)) * SINK;
  return Math.max(y, ground);
}

interface RockVertex {
  x: number;
  y: number;
  z: number;
  /** Rock amount 0–1 (0 = grass). */
  rock: number;
}

function massifGeometry(
  spec: TerrainSpec,
  style: MountainStyle,
  c: Carve,
  m: Massif,
  area: RockArea | undefined,
  cuts: readonly RockCut[] = [],
): BufferGeometry {
  const reach = m.radius * REACH;
  // Grid aligned to world multiples of the facet size, so lab patches and the
  // game build identical rock.
  const i0 = Math.floor((m.x - reach) / c.facet);
  const i1 = Math.ceil((m.x + reach) / c.facet);
  const j0 = Math.floor((m.z - reach) / c.facet);
  const j1 = Math.ceil((m.z + reach) / c.facet);
  const cols = i1 - i0 + 1;
  const lift = c.ledge * c.ledgeStrength * 0.45 + c.crag * 0.4 + c.chips * 0.5;
  const verts: RockVertex[] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      // Jitter sideways so facets aren't a regular grid.
      const x = (i + (hash2Unit(i, j, spec.seed + 61) - 0.5) * 0.46) * c.facet;
      const z = (j + (hash2Unit(i, j, spec.seed + 62) - 0.5) * 0.46) * c.facet;
      const ground = terrainHeight(spec, x, z);
      const slope = terrainSlope(spec, x, z);
      const rock = mountainAmount(ground, slope);
      // Full carving on steep (unwalkable) rock, lighter where units can walk.
      const w = rock * (0.35 + 0.65 * smoothstep(0.6, 1, slope));
      const chip = (hash2Unit(i, j, spec.seed + 63) - 0.5) * c.chips;
      // Lifted so the carving never dips under the smooth terrain (it would
      // show through as smooth patches); the rim sinks under the grass.
      let y = ground + w * (carveOffset(spec.seed, x, z, ground, c) + chip + lift);
      y = Math.max(y, ground + 0.08 * w);
      y -= (1 - smoothstep(EDGE, EDGE + 0.3, rock)) * SINK;
      verts.push({ x, y, z, rock });
    }
  }

  const tris: RockVertex[] = [];
  const inArea = (v: RockVertex): boolean =>
    !area || (v.x >= area.minX && v.x <= area.maxX && v.z >= area.minZ && v.z <= area.maxZ);
  for (let j = 0; j < j1 - j0; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = verts[j * cols + i];
      const b = verts[j * cols + i + 1];
      const d = verts[(j + 1) * cols + i];
      const e = verts[(j + 1) * cols + i + 1];
      if (!a || !b || !d || !e) continue;
      if (Math.max(a.rock, b.rock, d.rock, e.rock) < EDGE) continue;
      if (!inArea(a) || !inArea(b) || !inArea(d) || !inArea(e)) continue;
      // Left open where something is cut into the mountain.
      if (cuts.length > 0) {
        const cx = (a.x + b.x + d.x + e.x) / 4;
        const cz = (a.z + b.z + d.z + e.z) / 4;
        if (cuts.some((cut) => inRockCut(cut, cx, cz, -0.5))) continue;
      }
      // Counter-clockwise from above (normals up).
      tris.push(a, d, b, b, d, e);
    }
  }

  const positions = new Float32Array(tris.length * 3);
  tris.forEach((v, k) => {
    positions[k * 3] = v.x;
    positions[k * 3 + 1] = v.y;
    positions[k * 3 + 2] = v.z;
  });
  const face = new BufferGeometry();
  face.setAttribute('position', new BufferAttribute(positions, 3));
  face.computeVertexNormals();
  paintFaces(face, style, c, spec.seed);

  const parts = [face, ...outcrops(spec, style, c, m, area)];
  return parts.length > 1 ? mergeParts(parts) : face;
}

/** Per-face colors, the way the lab's rock face paints them. */
function paintFaces(face: BufferGeometry, style: MountainStyle, c: Carve, seed: number): void {
  const p = face.getAttribute('position');
  const n = face.getAttribute('normal');
  const colors = new Float32Array(p.count * 3);
  const rock = new Color(style.rock);
  const dark = new Color(style.rockDark);
  const cliff = new Color(style.cliff);
  const low = style.gradient ? new Color(style.gradient.low) : undefined;
  const high = style.gradient ? new Color(style.gradient.high) : undefined;
  const strata = style.strata ? new Color(style.strata.color) : undefined;
  const snow = style.snow ? new Color(style.snow.color) : undefined;
  const col = new Color();
  for (let tri = 0; tri < p.count / 3; tri++) {
    const i = tri * 3;
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const up = n.getY(i);
    if (low && high && style.gradient) col.lerpColors(low, high, smoothstep(5, style.gradient.top, cy));
    else col.copy(rock);
    col.lerp(dark, fbm2(cx * 0.25, cz * 0.25 + cy * 0.4, seed + 45, 2) * 0.8);
    col.lerp(cliff, smoothstep(0.75, 0.45, up) * 0.7);
    if (style.strata && strata && (cy / style.strata.spacing) % 1 < 0.3) col.lerp(strata, 0.45);
    const mossy = smoothstep(0.8, 0.94, up) * smoothstep(0.45, 0.6, fbm2(cx * 0.3, cz * 0.3, seed + 46, 2));
    col.lerp(MOSS, mossy * c.moss * 0.85);
    if (style.snow && snow) {
      const edge = (fbm2(cx * 0.2, cz * 0.2, seed + 333, 2) - 0.5) * 3;
      col.lerp(
        snow,
        smoothstep(style.snow.level, style.snow.level + 1.5, cy + edge) * smoothstep(0.62, 0.8, up),
      );
    }
    col.multiplyScalar(1 + (hash2Unit(tri, 7, seed + 47) - 0.5) * 2 * c.jitter);
    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = col.r;
      colors[(i + v) * 3 + 1] = col.g;
      colors[(i + v) * 3 + 2] = col.b;
    }
  }
  face.setAttribute('color', new BufferAttribute(colors, 3));
}

/** Big boulders breaking out of the steeper rock, like on the deposit cliff. */
function outcrops(
  spec: TerrainSpec,
  style: MountainStyle,
  c: Carve,
  m: Massif,
  area: RockArea | undefined,
): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < c.outcrops * 6 && parts.length < c.outcrops; k++) {
    const angle = hash2Unit(m.x | 0, k, spec.seed + 71) * Math.PI * 2;
    const dist = m.radius * (0.25 + 0.75 * hash2Unit(m.z | 0, k, spec.seed + 72));
    const x = m.x + Math.cos(angle) * dist;
    const z = m.z + Math.sin(angle) * dist;
    if (area && (x < area.minX + 3 || x > area.maxX - 3 || z < area.minZ + 3 || z > area.maxZ - 3)) continue;
    const y = terrainHeight(spec, x, z);
    if (mountainAmount(y, terrainSlope(spec, x, z)) < 0.7) continue;
    if (style.snow && y > style.snow.level + 1) continue;
    const r = 1.1 + hash2Unit(k, 3, spec.seed + 73) * 1.2;
    parts.push(
      displace(
        painted(new DodecahedronGeometry(r, 0), k % 2 ? style.rockDark : style.rock, {
          at: [x, y + r * 0.35, z],
          scale: [1.3, 0.75, 1],
          rot: [0.3 * k, k * 1.7, 0.2],
          jitter: 0.14,
          seed: 50 + k,
        }),
        r * 0.12,
        60 + k,
      ),
    );
  }
  return parts;
}
