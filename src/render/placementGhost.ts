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
const STRIP = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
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
  /** Unit-size strips, scaled and turned to preview each segment of a line. */
  private readonly lineRoot = new Group();
  private readonly strips: Mesh[] = [];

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
    this.lineRoot.visible = false;
    scene.add(this.lineRoot);
  }

  show(kind: BuildingKind, pos: Vec2, valid: boolean, store: ResourceType | null = null, turn = 0): void {
    if (kind !== this.kind || store !== this.store) this.rebuild(kind, store);
    const color = valid ? OK : BAD;
    this.modelMaterial.color.setHex(color);
    this.groundMaterial.color.setHex(color);
    this.root.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z), pos.z);
    this.root.rotation.y = (turn * Math.PI) / 2;
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
    this.lineRoot.visible = false;
  }

  /** Preview of a line through `points`, `width` across (one strip per segment). */
  showPolyline(points: readonly Vec2[], width: number, valid: boolean): void {
    this.root.visible = false;
    this.groundMaterial.color.setHex(valid ? OK : BAD);
    const segments = Math.max(0, points.length - 1);
    while (this.strips.length < segments) {
      const strip = new Mesh(STRIP, this.groundMaterial);
      strip.renderOrder = 5;
      strip.raycast = () => undefined;
      this.lineRoot.add(strip);
      this.strips.push(strip);
    }
    this.strips.forEach((strip, i) => {
      const a = points[i];
      const b = points[i + 1];
      strip.visible = i < segments && a !== undefined && b !== undefined;
      if (!strip.visible || !a || !b) return;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      strip.position.set(mx, terrainHeight(this.terrain, mx, mz) + 0.1, mz);
      strip.rotation.set(0, Math.atan2(dx, dz), 0);
      // A little longer than the segment so corners overlap instead of leaving notches.
      strip.scale.set(width, 1, len + width * 0.5);
    });
    this.lineRoot.visible = true;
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
