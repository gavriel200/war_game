/**
 * Developer overlay of the navigation grid draped over the terrain (N key or
 * `?nav=1`), to check walkability problems: every 1 m nav cell is colored by
 * why units can or can't cross it (see NAV_LEGEND), and walkable cells get a
 * faint checkerboard so the grid itself is visible. Built lazily the first
 * time it's shown.
 */
import { DataTexture, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, RGBAFormat } from 'three';
import { NAV } from '../sim/config';
import { cellCenter, type NavGrid } from '../sim/nav/navGrid';
import { terrainHeight, type TerrainSpec, waterDepth } from '../sim/terrain';

/** Why a nav cell is (not) walkable. */
export type NavCellKind = 'open' | 'slow' | 'wade' | 'cliff' | 'water' | 'blocked';

/** Overlay colors and labels, in legend order. */
export const NAV_LEGEND: readonly { kind: NavCellKind; label: string; color: string }[] = [
  { kind: 'slow', label: 'Slow: steep ground (yellow → orange = slower)', color: '#f0c828' },
  { kind: 'wade', label: 'Slow: wading a ford (½ speed)', color: '#38c8f0' },
  { kind: 'cliff', label: 'Blocked: too steep (cliff, mountain)', color: '#e6322a' },
  { kind: 'water', label: 'Blocked: deep water', color: '#2a46d2' },
  { kind: 'blocked', label: 'Blocked: building or resource', color: '#b43cdc' },
];

/**
 * Classifies a cell from its terrain cost, blocker count and water depth.
 * Pure, so it's unit-tested against the nav rules.
 */
export function classifyNavCell(cost: number, blockers: number, depth: number): NavCellKind {
  if (blockers > 0) return 'blocked';
  if (cost <= 0) return depth > 0 ? 'water' : 'cliff';
  if (depth > 0 && cost >= NAV.shallowWaterCost) return 'wade';
  if (cost > 1.02) return 'slow';
  return 'open';
}

const RGB: Record<NavCellKind, readonly [number, number, number]> = {
  open: [255, 255, 255],
  slow: [240, 200, 40],
  wade: [56, 200, 240],
  cliff: [230, 50, 42],
  water: [42, 70, 210],
  blocked: [180, 60, 220],
};

export class NavOverlay {
  private mesh: Mesh | null = null;
  private texture: DataTexture | null = null;

  constructor(
    private readonly nav: NavGrid,
    private readonly terrain: TerrainSpec,
  ) {}

  get visible(): boolean {
    return this.mesh?.visible ?? false;
  }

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

  /** Re-reads the grid (e.g. after a building is placed or a deposit is used up). */
  refresh(): void {
    if (!this.texture) return;
    const { size, terrainCost, blockers } = this.nav;
    const data = this.texture.image.data as Uint8Array;
    for (let k = 0; k < size * size; k++) {
      const cost = terrainCost[k] ?? 0;
      const c = cellCenter(this.nav, k);
      const kind = classifyNavCell(cost, blockers[k] ?? 0, waterDepth(this.terrain, c.x, c.z));
      const [r, g, b] = RGB[kind];
      const o = k * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      if (kind === 'open') {
        // Faint checkerboard: shows the 1 m cells units path over.
        const i = k % size;
        const j = (k - i) / size;
        data[o + 3] = (i + j) % 2 === 0 ? 11 : 0;
      } else if (kind === 'slow') {
        // Yellow at the first slowdown, orange at the steepest walkable.
        const t = Math.min(1, (cost - 1) / (NAV.steepCost - 1));
        data[o + 1] = Math.round(200 - 110 * t);
        data[o + 3] = Math.round(70 + 70 * t);
      } else {
        data[o + 3] = kind === 'wade' ? 110 : 140;
      }
    }
    this.texture.needsUpdate = true;
  }

  /** Shows or hides the overlay; returns whether it's now visible. */
  toggle(): boolean {
    const mesh = this.getMesh();
    mesh.visible = !mesh.visible;
    if (mesh.visible) this.refresh();
    return mesh.visible;
  }
}
