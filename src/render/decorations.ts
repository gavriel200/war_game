/**
 * Purely visual scatter: grass tufts, flowers/plants and rocks, in the chosen
 * catalog styles. Seeded with its own RNG, so it never affects the simulation.
 * Everything is instanced: one draw call per geometry.
 */
import { type BufferGeometry, Color, Group, InstancedMesh, type Material, Matrix4, Object3D } from 'three';
import type { GroundChange } from './groundChanges';
import { BUILDING_DEFS, MAP_LAYOUTS } from '../sim/config';
import { createRng, rngFloat, rngInt, rngRange, type Rng } from '../sim/core/rng';
import { distanceSq } from '../sim/core/vec2';
import { cellIndex } from '../sim/nav/navGrid';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { World } from '../sim/world';
import type { FloraStyle } from './catalog/flora';
import type { GroundStyle } from './catalog/grounds';
import type { RockStyle } from './catalog/rocks';
import { PAINTED_FLAT, PAINTED_FLORA, PAINTED_GRASS } from './models/geometryKit';
import { groundBareness } from './terrainStyle';
import { TRENCH_RIM, trenchDistance } from './groundDip';

/** Geometry variants generated per rock style (instanced separately). */
const ROCK_SHAPES = 8;
/** Decorative rocks keep at least this far (m) from stone deposits. */
const STONE_CLEARANCE = 7;

export interface ScatterArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ScatterOptions {
  spec: TerrainSpec;
  seed: number;
  area: ScatterArea;
  ground: GroundStyle;
  rocks: RockStyle;
  flora: FloraStyle;
  /** Multiplier on the styles' full-map counts (scale by area for small patches). */
  density: number;
  /** True where nothing may be placed (e.g. inside buildings). */
  blocked?: (x: number, z: number, padding: number) => boolean;
  /** True close to a resource node (rocks avoid them; see createDecorations). */
  nearResource?: (x: number, z: number) => boolean;
  /** Ground height; defaults to the terrain height field. */
  heightAt?: (x: number, z: number) => number;
  /** Bare-dirt amount (0–1); defaults to the ground style's dirt patches. */
  dirtAt?: (x: number, z: number) => number;
  /** Default true. */
  includeRocks?: boolean;
}

/** Area the catalog counts are tuned for (m²): the frontier map, where they were picked. */
export const FULL_MAP_AREA = (2 * (MAP_LAYOUTS.frontier.playableHalfSize + 8)) ** 2;

export function createDecorations(
  world: World,
  design: { ground: GroundStyle; rocks: RockStyle; flora: FloraStyle },
): Group {
  const h = world.terrain.playableHalfSize + 8;
  return scatterGroundDetail({
    spec: world.terrain,
    seed: world.seed ^ 0x5eed_dec0,
    area: { minX: -h, maxX: h, minZ: -h, maxZ: h },
    ...design,
    // Same density per m² on every map size.
    density: (2 * h) ** 2 / FULL_MAP_AREA,
    blocked: (x, z, padding) => {
      for (const b of world.buildings.values()) {
        const r = BUILDING_DEFS[b.kind].radius + padding;
        if (distanceSq({ x, z }, b.pos) < r * r) return true;
      }
      return false;
    },
    nearResource: (x, z) => {
      for (const n of world.nodes.values()) {
        // Decorative rocks stay well clear of stone deposits, so a boulder
        // in the grass is never mistaken for one (user feedback).
        const keep = n.kind === 'stoneDeposit' ? STONE_CLEARANCE : 1.5;
        if (distanceSq({ x, z }, n.pos) < keep * keep) return true;
      }
      return false;
    },
  });
}

interface Ground {
  height: (x: number, z: number) => number;
  dirt: (x: number, z: number) => number;
}

export function scatterGroundDetail(o: ScatterOptions): Group {
  const rng = createRng(o.seed);
  const ground: Ground = {
    height: o.heightAt ?? ((x, z) => terrainHeight(o.spec, x, z)),
    dirt: o.dirtAt ?? ((x, z) => groundBareness(o.spec, o.ground, x, z)),
  };
  const group = new Group();
  group.name = 'decorations';
  group.add(scatterTufts(o, ground, rng));
  for (const item of o.flora.items) {
    const count = Math.round(item.count * o.density);
    group.add(scatterItem(o, ground, rng, item.build(), count, item.scale, item.cluster));
  }
  if (o.includeRocks ?? true) {
    for (let shape = 0; shape < ROCK_SHAPES; shape++) {
      const count = Math.round((o.rocks.count * o.density) / ROCK_SHAPES);
      group.add(scatterRocks(o, ground, rng, o.rocks.build(o.seed + shape * 101), count));
    }
  }
  return group;
}

function randomPoint(rng: Rng, a: ScatterArea): { x: number; z: number } {
  return { x: rngRange(rng, a.minX, a.maxX), z: rngRange(rng, a.minZ, a.maxZ) };
}

function instanced(
  geometry: BufferGeometry,
  material: Material,
  capacity: number,
  name: string,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.name = name;
  mesh.count = 0;
  return mesh;
}

function scatterTufts(o: ScatterOptions, ground: Ground, rng: Rng): InstancedMesh {
  const target = Math.round(o.flora.tuftCount * o.density);
  const mesh = instanced(o.flora.tuft(), PAINTED_GRASS, target, 'grass');
  const dummy = new Object3D();
  const color = new Color();
  const [minS, maxS] = o.flora.tuftScale;

  let placed = 0;
  for (let attempt = 0; attempt < target * 3 && placed < target; attempt++) {
    const p = randomPoint(rng, o.area);
    if (ground.dirt(p.x, p.z) > 0.3) continue;
    if (o.blocked?.(p.x, p.z, 1)) continue;
    const y = ground.height(p.x, p.z);
    if (y > 8) continue;

    dummy.position.set(p.x, y - 0.02, p.z);
    dummy.rotation.set(0, rngFloat(rng) * Math.PI * 2, 0);
    const s = rngRange(rng, minS, maxS);
    dummy.scale.set(s, s * rngRange(rng, 0.8, 1.3), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    const shade = o.ground.tuftShades[rngInt(rng, 0, o.ground.tuftShades.length)] ?? o.ground.grassMid;
    mesh.setColorAt(placed, color.set(shade).multiplyScalar(rngRange(rng, 0.85, 1.1)));
    placed++;
  }
  mesh.count = placed;
  return mesh;
}

function scatterItem(
  o: ScatterOptions,
  ground: Ground,
  rng: Rng,
  geometry: BufferGeometry,
  target: number,
  scale: readonly [number, number],
  cluster: readonly [number, number] | undefined,
): InstancedMesh {
  const mesh = instanced(geometry, PAINTED_FLORA, target, 'flora');
  mesh.castShadow = (geometry.boundingSphere?.radius ?? 0) > 0.3;
  mesh.receiveShadow = true;
  const dummy = new Object3D();
  const [minC, maxC] = cluster ?? [1, 2];

  let placed = 0;
  for (let attempt = 0; attempt < target * 4 && placed < target; attempt++) {
    const center = randomPoint(rng, o.area);
    const size = rngInt(rng, minC, maxC);
    const spread = cluster ? 1.2 : 0;
    for (let i = 0; i < size && placed < target; i++) {
      const p = {
        x: center.x + rngRange(rng, -spread, spread),
        z: center.z + rngRange(rng, -spread, spread),
      };
      if (ground.dirt(p.x, p.z) > 0.2 || o.blocked?.(p.x, p.z, 2)) continue;
      dummy.position.set(p.x, ground.height(p.x, p.z) - 0.01, p.z);
      dummy.rotation.set(0, rngFloat(rng) * Math.PI * 2, 0);
      dummy.scale.setScalar(rngRange(rng, scale[0], scale[1]));
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
  }
  mesh.count = placed;
  return mesh;
}

function scatterRocks(
  o: ScatterOptions,
  ground: Ground,
  rng: Rng,
  geometry: BufferGeometry,
  target: number,
): InstancedMesh {
  const mesh = instanced(geometry, PAINTED_FLAT, target, 'rocks');
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new Object3D();

  let placed = 0;
  for (let attempt = 0; attempt < target * 20 && placed < target; attempt++) {
    const p = randomPoint(rng, o.area);
    if (o.blocked?.(p.x, p.z, 5) || o.nearResource?.(p.x, p.z)) continue;
    // Slight tilt and some size range so clusters don't look stamped; capped
    // so decoration stays smaller than a stone deposit and isn't mistaken for one.
    const scale = rngRange(rng, 0.55, 1.05);
    dummy.position.set(p.x, ground.height(p.x, p.z) - 0.05 * scale, p.z);
    dummy.rotation.set(rngRange(rng, -0.12, 0.12), rngFloat(rng) * Math.PI * 2, rngRange(rng, -0.12, 0.12));
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  mesh.count = placed;
  return mesh;
}

const originalMatrices = new WeakMap<InstancedMesh, Float32Array>();

/** True if the cell at (x, z) or one next to it is covered (tufts there would poke onto the road), or a trench bank is. */
function nearCovered(world: World, x: number, z: number): boolean {
  const { nav, ground } = world;
  const k = cellIndex(nav, x, z);
  if (k < 0) return false;
  // The earth bank beside a trench (render/trenchesView.ts) covers the grass too.
  // (2.3 m past the rim: as far as the widest, soft bank reaches.)
  if (world.structures.length > 0 && trenchDistance(world, x, z) < TRENCH_RIM + 2.3) return true;
  const i = k % nav.size;
  const j = (k - i) / nav.size;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const ii = i + di;
      const jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nav.size || jj >= nav.size) continue;
      if ((ground.surface[jj * nav.size + ii] ?? 0) !== 0) return true;
    }
  }
  return false;
}
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const scratchMatrix = new Matrix4();

/**
 * Hides grass, flowers and rocks standing on covered ground (roads, worn
 * paths, trenches, fences) and shows them again when the ground goes back
 * to grass. Call when `world.ground.version` changes.
 */
export function hideOnSurfaces(group: Group, world: World, change?: GroundChange): void {
  // Only instances near the changed cells can flip (unless trenches moved:
  // their earth banks reach past the cells, so then everything is checked).
  const { origin, cellSize } = world.nav;
  const margin = 2 * cellSize;
  const limit = change && !change.dug && change.minI <= change.maxI;
  const x0 = limit ? origin + change.minI * cellSize - margin : -Infinity;
  const x1 = limit ? origin + (change.maxI + 1) * cellSize + margin : Infinity;
  const z0 = limit ? origin + change.minJ * cellSize - margin : -Infinity;
  const z1 = limit ? origin + (change.maxJ + 1) * cellSize + margin : Infinity;
  group.traverse((o) => {
    if (!(o instanceof InstancedMesh)) return;
    let original = originalMatrices.get(o);
    if (!original) {
      original = new Float32Array(o.instanceMatrix.array);
      originalMatrices.set(o, original);
    }
    let changed = false;
    for (let i = 0; i < o.count; i++) {
      const x = original[i * 16 + 12] ?? 0;
      const z = original[i * 16 + 14] ?? 0;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const covered = nearCovered(world, x, z);
      o.getMatrixAt(i, scratchMatrix);
      const hidden = scratchMatrix.elements[0] === 0 && scratchMatrix.elements[5] === 0;
      if (covered === hidden) continue;
      o.setMatrixAt(i, covered ? HIDDEN : scratchMatrix.fromArray(original, i * 16));
      changed = true;
    }
    if (changed) o.instanceMatrix.needsUpdate = true;
  });
}
