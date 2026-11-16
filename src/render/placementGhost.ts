/**
 * The building preview while placing: a see-through copy of the model that
 * follows the cursor, with its footprint marked on the ground, tinted green
 * where it can be built and red where it can't.
 */
import { Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, type Scene } from 'three';
import { BUILDING_DEFS } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { BuildingKind } from '../sim/types';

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

  constructor(
    scene: Scene,
    private readonly terrain: TerrainSpec,
    /** Builds the model for a building kind in the current design. */
    private readonly buildModel: (kind: BuildingKind) => Object3D,
  ) {
    this.root.name = 'placement-ghost';
    this.root.visible = false;
    this.root.renderOrder = 5;
    scene.add(this.root);
  }

  show(kind: BuildingKind, pos: Vec2, valid: boolean): void {
    if (kind !== this.kind) this.rebuild(kind);
    const color = valid ? OK : BAD;
    this.modelMaterial.color.setHex(color);
    this.groundMaterial.color.setHex(color);
    this.root.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z), pos.z);
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  private rebuild(kind: BuildingKind): void {
    this.root.clear();
    this.kind = kind;
    const model = this.buildModel(kind);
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
