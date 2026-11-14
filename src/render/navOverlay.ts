/**
 * Debug overlay of the navigation grid draped over the terrain:
 * red = impassable (cliffs, deep water, buildings), yellow = slow (wading,
 * steep ground). Built lazily the first time it's shown.
 */
import { DataTexture, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, RGBAFormat } from 'three';
import type { NavGrid } from '../sim/nav/navGrid';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';

export class NavOverlay {
  private mesh: Mesh | null = null;
  private texture: DataTexture | null = null;

  constructor(
    private readonly nav: NavGrid,
    private readonly terrain: TerrainSpec,
  ) {}

  /** Creates (first call) and returns the overlay mesh. */
  getMesh(): Mesh {
    if (this.mesh) return this.mesh;
    const { size, origin, cellSize } = this.nav;
    const extent = size * cellSize;
    const geometry = new PlaneGeometry(extent, extent, size, size);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(origin + extent / 2, 0, origin + extent / 2);
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++)
      pos.setY(i, terrainHeight(this.terrain, pos.getX(i), pos.getZ(i)) + 0.12);
    geometry.computeVertexNormals();

    this.texture = new DataTexture(new Uint8Array(size * size * 4), size, size, RGBAFormat);
    this.texture.magFilter = NearestFilter;
    this.texture.minFilter = NearestFilter;
    this.texture.flipY = true;
    this.refresh();

    const material = new MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false });
    this.mesh = new Mesh(geometry, material);
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    this.mesh.name = 'nav-overlay';
    return this.mesh;
  }

  /** Re-reads the grid (e.g. after a stone deposit is used up). */
  refresh(): void {
    if (!this.texture) return;
    const { size, terrainCost, blockers } = this.nav;
    const data = this.texture.image.data as Uint8Array;
    for (let k = 0; k < size * size; k++) {
      const blocked = (blockers[k] ?? 0) > 0 || (terrainCost[k] ?? 0) <= 0;
      const slow = !blocked && (terrainCost[k] ?? 1) > 1.05;
      const o = k * 4;
      data[o] = blocked ? 230 : 240;
      data[o + 1] = blocked ? 50 : 200;
      data[o + 2] = blocked ? 40 : 40;
      data[o + 3] = blocked ? 120 : slow ? 80 : 0;
    }
    this.texture.needsUpdate = true;
  }

  toggle(): void {
    const mesh = this.getMesh();
    mesh.visible = !mesh.visible;
    if (mesh.visible) this.refresh();
  }
}
