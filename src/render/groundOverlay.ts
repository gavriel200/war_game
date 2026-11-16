/**
 * Draws the ground layer (worn paths, roads) as one see-through texture on a
 * mesh that hugs the terrain: one texel per nav cell, one draw call for the
 * whole map. It redraws only when the sim's `ground.version` changes.
 */
import {
  Color,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  PlaneGeometry,
  RedFormat,
  RGBAFormat,
  type Scene,
} from 'three';
import { SURFACES } from '../sim/config';
import { hash2Unit } from '../sim/core/noise';
import { terrainHeight } from '../sim/terrain';
import type { World } from '../sim/world';
import type { RoadStyle } from './catalog/roads';
import { applyGroundDetail } from './groundDetail';
import { applyGroundDip } from './terrainDip';

/** Lift above the terrain so the overlay never flickers into it. */
const LIFT = 0.05;

export class GroundOverlay {
  readonly mesh: Mesh;
  private readonly texture: DataTexture;
  private readonly data: Uint8Array;
  /** Surface code per cell, for the shader's pattern choice (see groundDetail.ts). */
  private readonly codes: DataTexture;
  private readonly codeData: Uint8Array;
  private version = -1;
  private readonly colors: { r: number; g: number; b: number; a: number }[];

  constructor(
    scene: Scene,
    private readonly world: World,
    private readonly style: RoadStyle,
  ) {
    const { size, origin, cellSize } = world.nav;
    const extent = size * cellSize;
    const geometry = new PlaneGeometry(extent, extent, size, size);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(origin + extent / 2, 0, origin + extent / 2);
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++)
      pos.setY(i, terrainHeight(world.terrain, pos.getX(i), pos.getZ(i)) + LIFT);
    geometry.computeVertexNormals();

    this.data = new Uint8Array(size * size * 4);
    this.texture = new DataTexture(this.data, size, size, RGBAFormat);
    const filter = style.soft ? LinearFilter : NearestFilter;
    this.texture.magFilter = filter;
    this.texture.minFilter = filter;
    this.texture.flipY = true;
    this.codeData = new Uint8Array(size * size);
    this.codes = new DataTexture(this.codeData, size, size, RedFormat);
    this.codes.magFilter = NearestFilter;
    this.codes.minFilter = NearestFilter;
    this.codes.flipY = true;

    const color = new Color();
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
      { wobble: style.wobble ?? 0.6, edging: style.edging ?? 0, contrast: style.contrast ?? 1 },
      size,
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'ground-overlay';
    this.mesh.renderOrder = 1;
    this.mesh.receiveShadow = true;
    this.mesh.raycast = () => undefined;
    scene.add(this.mesh);
    this.update();
  }

  /** Redraws the texture if the ground changed since last time. */
  update(): void {
    const ground = this.world.ground;
    if (ground.version === this.version) return;
    this.version = ground.version;
    applyGroundDip(this.mesh, this.world);
    const n = ground.surface.length;
    const speckle = this.style.speckle;
    for (let k = 0; k < n; k++) {
      const c = this.colors[ground.surface[k] ?? 0] ?? { r: 0, g: 0, b: 0, a: 0 };
      // A hint of per-cell variation (the shader adds the real texture).
      const v = 1 + (hash2Unit(k, 17, 3) - 0.5) * 0.5 * speckle;
      const o = k * 4;
      this.data[o] = Math.min(255, c.r * v);
      this.data[o + 1] = Math.min(255, c.g * v);
      this.data[o + 2] = Math.min(255, c.b * v);
      this.data[o + 3] = c.a;
      this.codeData[k] = ground.surface[k] ?? 0;
    }
    this.texture.needsUpdate = true;
    this.codes.needsUpdate = true;
  }
}
