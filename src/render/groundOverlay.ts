/**
 * Draws the ground layer (worn paths, roads) as one see-through texture on a
 * mesh that hugs the terrain: one texel per nav cell, one draw call for the
 * whole map. It repaints when the sim's `ground.version` (surfaces) or
 * `ground.wearVersion` (graded foot wear) changes.
 */
import {
  BufferAttribute,
  Color,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  PlaneGeometry,
  RGFormat,
  RGBAFormat,
  type Scene,
} from 'three';
import { SURFACES } from '../sim/config';
import type { GroundChange } from './groundChanges';
import { hash2Unit } from '../sim/core/noise';
import { cellCenter } from '../sim/nav/navGrid';
import { terrainHeight } from '../sim/terrain';
import type { World } from '../sim/world';
import type { RoadStyle } from './catalog/roads';
import { TRENCH_PATTERNS, type TrenchStyle } from './catalog/trenches';
import { applyGroundDetail, ROAD_DIRECTIONS } from './groundDetail';
import { applyGroundDip } from './terrainDip';
import { groundDip, terrainDipAt, TRENCH_DEPTH, trenchBank } from './groundDip';

/** Lift above the terrain so the overlay never flickers into it. */
const LIFT = 0.05;

/** Up to this many cells across, the overlay mesh is subdivided twice per cell. */
const MAX_FINE_CELLS = 200;

/**
 * Graded wear: it starts showing at `from` (trampled, dried grass) and is
 * bare packed earth at `packed`; `trodden` is the light end's tint.
 */
const WEAR_LOOK = { from: 6, packed: 420, trodden: 0x9a9150 } as const;

const NONE = SURFACES.indexOf('none');
const WORN = SURFACES.indexOf('worn');
const TRENCH = SURFACES.indexOf('trench');
const WOOD_ROAD = SURFACES.indexOf('woodRoad');
/** How far round a cell the road's run is measured (cells). */
const DIRECTION_REACH = 5;
/** The first paint: everything is new. */
const FULL_CHANGE: GroundChange = {
  dug: true,
  minI: 0,
  maxI: Number.MAX_SAFE_INTEGER,
  minJ: 0,
  maxJ: Number.MAX_SAFE_INTEGER,
};

/** Whether a trench is within two cells of `k` (its walls and the earth bank lie there). */
function besideTrench(surface: Uint8Array, k: number, size: number): boolean {
  const i = k % size;
  const j = (k - i) / size;
  for (let dj = -2; dj <= 2; dj++) {
    for (let di = -2; di <= 2; di++) {
      const x = i + di;
      const y = j + dj;
      if (x >= 0 && y >= 0 && x < size && y < size && surface[y * size + x] === TRENCH) return true;
    }
  }
  return false;
}

export class GroundOverlay {
  readonly mesh: Mesh;
  private readonly texture: DataTexture;
  private readonly data: Uint8Array;
  /** Surface code per cell, for the shader's pattern choice (see groundDetail.ts). */
  private readonly codes: DataTexture;
  private readonly codeData: Uint8Array;
  private version = -1;
  private wearVersion = -1;
  /** Bare cells drawn as part of a trench (see updateTrenchMask). */
  private readonly trenchMask: Uint8Array;
  private readonly colors: { r: number; g: number; b: number; a: number }[];
  private readonly trodden: { r: number; g: number; b: number };

  constructor(
    scene: Scene,
    private readonly world: World,
    private readonly style: RoadStyle,
    trench: TrenchStyle,
  ) {
    const { size, origin, cellSize } = world.nav;
    const extent = size * cellSize;
    // Two vertices per cell on small maps, so trench walls and floors have real shape.
    const segments = size <= MAX_FINE_CELLS ? size * 2 : size;
    const geometry = new PlaneGeometry(extent, extent, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(origin + extent / 2, 0, origin + extent / 2);
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++)
      pos.setY(i, terrainHeight(world.terrain, pos.getX(i), pos.getZ(i)) + LIFT);
    geometry.computeVertexNormals();

    this.data = new Uint8Array(size * size * 4);
    this.trenchMask = new Uint8Array(size * size);
    this.texture = new DataTexture(this.data, size, size, RGBAFormat);
    const filter = style.soft ? LinearFilter : NearestFilter;
    this.texture.magFilter = filter;
    this.texture.minFilter = filter;
    this.texture.flipY = true;
    // R: the surface code; G: the road's direction step (see roadDirection), so plank boards follow the road.
    this.codeData = new Uint8Array(size * size * 2);
    this.codes = new DataTexture(this.codeData, size, size, RGFormat);
    this.codes.unpackAlignment = 1;
    this.codes.magFilter = NearestFilter;
    this.codes.minFilter = NearestFilter;
    this.codes.flipY = true;

    const color = new Color();
    color.setHex(WEAR_LOOK.trodden);
    this.trodden = { r: color.r * 255, g: color.g * 255, b: color.b * 255 };
    this.colors = SURFACES.map((s) => {
      if (s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
      const look = style.surfaces[s];
      color.setHex(look.color);
      return { r: color.r * 255, g: color.g * 255, b: color.b * 255, a: look.alpha * 255 };
    });

    const material = new MeshLambertMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    applyGroundDetail(
      material,
      this.codes,
      {
        wobble: style.wobble ?? 0.6,
        edging: style.edging ?? 0,
        contrast: style.contrast ?? 1,
        plankAngle: style.plankAngle ?? 0,
        plankAlong: style.plankAlong ?? false,
        tidy: style.tidy ?? 0,
        trench: {
          floor: new Color(trench.floor),
          wall: new Color(trench.wall),
          pattern: TRENCH_PATTERNS.indexOf(trench.pattern),
        },
      },
      size,
    );
    // Per-vertex dig depth (0–1) and its downhill direction: smooth across
    // triangles, so trench walls, board rows and the rim follow the trench.
    geometry.setAttribute('aDip', new BufferAttribute(new Float32Array(pos.count), 1));
    geometry.setAttribute('aDipDir', new BufferAttribute(new Float32Array(pos.count * 2), 2));
    geometry.setAttribute('aBank', new BufferAttribute(new Float32Array(pos.count), 1));
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'ground-overlay';
    this.mesh.renderOrder = 1;
    this.mesh.receiveShadow = true;
    this.mesh.raycast = () => undefined;
    scene.add(this.mesh);
    this.update(FULL_CHANGE);
  }

  /** Fills aDip / aDipDir from the current trenches (only near them; zero elsewhere). */
  private updateDipAttributes(): void {
    const geo = this.mesh.geometry;
    const pos = geo.getAttribute('position');
    const dip = geo.getAttribute('aDip') as BufferAttribute;
    const dir = geo.getAttribute('aDipDir') as BufferAttribute;
    const bank = geo.getAttribute('aBank') as BufferAttribute;
    const e = 0.2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = groundDip(this.world, x, z);
      const near = d > 0 || groundDip(this.world, x + 0.5, z) > 0 || groundDip(this.world, x - 0.5, z) > 0;
      dip.setX(i, d / TRENCH_DEPTH);
      bank.setX(i, trenchBank(this.world, x, z));
      if (!near) {
        dir.setXY(i, 0, 0);
        continue;
      }
      dir.setXY(
        i,
        groundDip(this.world, x + e, z) - groundDip(this.world, x - e, z),
        groundDip(this.world, x, z + e) - groundDip(this.world, x, z - e),
      );
    }
    dip.needsUpdate = true;
    dir.needsUpdate = true;
    bank.needsUpdate = true;
  }

  /**
   * Bare cells that belong to a trench's earthwork (its sloping walls, the
   * bank, the ramps at its ends): painted as trench. Only recomputed when
   * the ground changes.
   */
  private updateTrenchMask(): void {
    const { surface } = this.world.ground;
    const { size } = this.world.nav;
    this.trenchMask.fill(0);
    for (let k = 0; k < surface.length; k++) {
      if (surface[k] !== NONE) continue;
      if (besideTrench(surface, k, size)) {
        this.trenchMask[k] = 1;
        continue;
      }
      // Further out only where trench segments reach (ramps): skip the far-away common case cheaply.
      if (this.world.structures.length === 0) continue;
      const c = cellCenter(this.world.nav, k);
      // Wherever the terrain below is sunk at all: the overlay must cover it.
      if (terrainDipAt(this.world, c.x, c.z) > 0.005) this.trenchMask[k] = 1;
    }
  }

  /**
   * Redraws the texture if the ground (or its wear) changed since last time;
   * re-sinks the mesh and trench mask only when trenches changed (`change.dug`).
   */
  update(change: GroundChange | null): void {
    const ground = this.world.ground;
    const reshaped = ground.version !== this.version;
    if (!reshaped && ground.wearVersion === this.wearVersion) return;
    this.version = ground.version;
    this.wearVersion = ground.wearVersion;
    if (change?.dug) {
      applyGroundDip(this.mesh, this.world);
      this.updateDipAttributes();
      this.updateTrenchMask();
    }
    const n = ground.surface.length;
    const worn = this.colors[WORN] ?? { r: 0, g: 0, b: 0, a: 0 };
    const speckle = this.style.speckle;
    for (let k = 0; k < n; k++) {
      // Bare cells beside a trench hold its sloping walls: paint them as trench too.
      const surface = ground.surface[k] === NONE && this.trenchMask[k] ? TRENCH : (ground.surface[k] ?? 0);
      // A hint of per-cell variation (the shader adds the real texture).
      const v = 1 + (hash2Unit(k, 17, 3) - 0.5) * 0.5 * speckle;
      const o = k * 4;
      if (surface === NONE || surface === WORN) {
        this.paintWear(o, k, ground.wear[k] ?? 0, worn, v);
        continue;
      }
      const c = this.colors[surface] ?? { r: 0, g: 0, b: 0, a: 0 };
      this.data[o] = Math.min(255, c.r * v);
      this.data[o + 1] = Math.min(255, c.g * v);
      this.data[o + 2] = Math.min(255, c.b * v);
      // Trench pixels get their alpha from the dig (shader), so trench cells add none here:
      // filtered into the grass next to them it would draw a ragged fringe.
      this.data[o + 3] = surface === TRENCH ? 0 : c.a;
      this.codeData[k * 2] = surface;
      this.codeData[k * 2 + 1] = surface === WOOD_ROAD ? this.roadDirection(k) : 0;
    }
    this.texture.needsUpdate = true;
    this.codes.needsUpdate = true;
  }

  /**
   * Which way the road through cell `k` runs, as a step of half a turn
   * (0..ROAD_DIRECTIONS-1, 0 = along x): the main axis of the plank cells
   * around it (their spread's principal direction). Steps rather than a
   * smooth angle, so boards stay continuous along a straight stretch and
   * only break at bends, like plank roads laid in sections.
   */
  private roadDirection(k: number): number {
    const { surface } = this.world.ground;
    const size = this.world.nav.size;
    const i = k % size;
    const j = (k - i) / size;
    // Spread about the road cells' own centre (not this cell), so cells at the
    // road's edge find the same axis as those in the middle.
    let n = 0;
    let sx = 0;
    let sz = 0;
    let sxx = 0;
    let szz = 0;
    let sxz = 0;
    const reach2 = DIRECTION_REACH * DIRECTION_REACH;
    for (let dj = -DIRECTION_REACH; dj <= DIRECTION_REACH; dj++) {
      for (let di = -DIRECTION_REACH; di <= DIRECTION_REACH; di++) {
        const x = i + di;
        const y = j + dj;
        if (x < 0 || y < 0 || x >= size || y >= size || di * di + dj * dj > reach2) continue;
        if (surface[y * size + x] !== WOOD_ROAD) continue;
        n++;
        sx += di;
        sz += dj;
        sxx += di * di;
        szz += dj * dj;
        sxz += di * dj;
      }
    }
    if (n > 0) {
      sxx -= (sx * sx) / n;
      szz -= (sz * sz) / n;
      sxz -= (sx * sz) / n;
    }
    let angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
    if (angle < 0) angle += Math.PI;
    return Math.round((angle / Math.PI) * ROAD_DIRECTIONS) % ROAD_DIRECTIONS;
  }

  /**
   * Bare ground by how much it's walked: nothing, then trampled dry grass
   * (faint, yellowish), then a path, then packed earth (the style's worn
   * color, solid and a touch darker). The shader's noisy edge erosion keeps
   * the borders natural.
   */
  private paintWear(
    o: number,
    k: number,
    wear: number,
    worn: { r: number; g: number; b: number; a: number },
    v: number,
  ): void {
    if (wear < WEAR_LOOK.from) {
      this.data[o + 3] = 0;
      this.codeData[k * 2] = NONE;
      return;
    }
    const t = Math.sqrt(Math.min(1, (wear - WEAR_LOOK.from) / (WEAR_LOOK.packed - WEAR_LOOK.from)));
    const tint = Math.min(1, t * 1.4);
    const dark = 1 - 0.12 * t;
    this.data[o] = Math.min(255, (this.trodden.r + (worn.r - this.trodden.r) * tint) * dark * v);
    this.data[o + 1] = Math.min(255, (this.trodden.g + (worn.g - this.trodden.g) * tint) * dark * v);
    this.data[o + 2] = Math.min(255, (this.trodden.b + (worn.b - this.trodden.b) * tint) * dark * v);
    this.data[o + 3] = worn.a * (0.22 + 0.78 * t);
    this.codeData[k * 2] = WORN;
  }
}
