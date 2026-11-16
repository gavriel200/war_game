/**
 * The building preview while placing: a see-through copy of the model that
 * follows the cursor, with its footprint marked on the ground, tinted green
 * where it can be built and red where it can't.
 */
import { Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, type Scene } from 'three';
import { BUILDING_DEFS } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { BuildingKind, ResourceType } from '../sim/types';

const OK = 0x7ddc5a;
const BAD = 0xe8563a;

export class PlacementGhost {
  private readonly root = new Group();
  private readonly modelMaterial = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  private readonly groundMaterial = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  private kind: BuildingKind | null = null;
  private store: ResourceType | null = null;
  /** A unit-size strip, scaled and turned to preview a line. */
  private readonly line: Mesh;

  constructor(
    scene: Scene,
    private readonly terrain: TerrainSpec,
    /** Builds the model for a building kind in the current design. */
    private readonly buildModel: (kind: BuildingKind, store: ResourceType | null) => Object3D,
  ) {
    this.root.name = 'placement-ghost';
    this.root.visible = false;
    this.root.renderOrder = 5;
    scene.add(this.root);
    this.line = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.groundMaterial);
    this.line.visible = false;
    this.line.renderOrder = 5;
    this.line.raycast = () => undefined;
    scene.add(this.line);
  }

  show(kind: BuildingKind, pos: Vec2, valid: boolean, store: ResourceType | null = null): void {
    if (kind !== this.kind || store !== this.store) this.rebuild(kind, store);
    const color = valid ? OK : BAD;
    this.modelMaterial.color.setHex(color);
    this.groundMaterial.color.setHex(color);
    this.root.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z), pos.z);
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
    this.line.visible = false;
  }

  /** Preview of a line (a road) from `from` to `to`, `width` across. */
  showLine(from: Vec2, to: Vec2, width: number, valid: boolean): void {
    this.root.visible = false;
    const color = valid ? OK : BAD;
    this.groundMaterial.color.setHex(color);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
    const mx = (from.x + to.x) / 2;
    const mz = (from.z + to.z) / 2;
    this.line.position.set(mx, terrainHeight(this.terrain, mx, mz) + 0.1, mz);
    this.line.rotation.set(0, Math.atan2(dx, dz), 0);
    this.line.scale.set(width, 1, len);
    this.line.visible = true;
  }

  private rebuild(kind: BuildingKind, store: ResourceType | null): void {
    this.root.clear();
    this.kind = kind;
    this.store = store;
    const model = this.buildModel(kind, store);
    model.traverse((o) => {
      if (o instanceof Mesh) {
        o.material = this.modelMaterial;
        o.castShadow = false;
        o.raycast = () => undefined;
      }
    });
    this.root.add(model);
    for (const part of BUILDING_DEFS[kind].footprint) {
      const plane =
        part.shape === 'rect'
          ? new PlaneGeometry(part.maxX - part.minX, part.maxZ - part.minZ)
          : new PlaneGeometry(part.r * 2, part.r * 2);
      const mesh = new Mesh(plane.rotateX(-Math.PI / 2), this.groundMaterial);
      const cx = part.shape === 'rect' ? (part.minX + part.maxX) / 2 : part.x;
      const cz = part.shape === 'rect' ? (part.minZ + part.maxZ) / 2 : part.z;
      mesh.position.set(cx, 0.08, cz);
      mesh.raycast = () => undefined;
      this.root.add(mesh);
    }
  }
}
