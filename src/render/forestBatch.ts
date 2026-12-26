/**
 * Draws every standing, still tree as instances: one instanced mesh per tree
 * shape (species × variant), refilled each frame with the trees in view.
 * Hundreds of trees were hundreds of draw calls, twice over with shadows; now
 * they are a handful (user: "less need to calculate it all"). Trees being
 * chopped, falling, hovered or selected draw their own mesh (TreeView), so
 * their animation and outline still work. Nothing here reads the World.
 */
import { type BufferGeometry, Group, InstancedMesh, type Material, Matrix4 } from 'three';

const TMP = new Matrix4();

interface Batch {
  mesh: InstancedMesh;
  count: number;
}

const FIRST_CAPACITY = 64;

export class ForestBatch {
  readonly root = new Group();
  /** Per tree shape, per material (a tree out of sight draws with its greyed copy). */
  private readonly batches = new Map<BufferGeometry, Map<Material, Batch>>();

  constructor() {
    this.root.name = 'forest-batch';
  }

  /** Starts a frame: no tree drawn until added again. */
  begin(): void {
    for (const byMat of this.batches.values()) for (const b of byMat.values()) b.count = 0;
  }

  /** One tree this frame, drawn with `geometry`/`material` at `matrix` (world space). */
  add(geometry: BufferGeometry, material: Material, matrix: Matrix4): void {
    let batch = this.batches.get(geometry)?.get(material);
    if (!batch) batch = this.create(geometry, material, FIRST_CAPACITY);
    else if (batch.count >= batch.mesh.instanceMatrix.count)
      batch = this.create(geometry, material, batch.mesh.instanceMatrix.count * 2);
    batch.mesh.setMatrixAt(batch.count++, matrix);
  }

  /** Ends a frame: uploads what was added. */
  end(): void {
    for (const byMat of this.batches.values())
      for (const b of byMat.values()) {
        b.mesh.count = b.count;
        b.mesh.instanceMatrix.needsUpdate = true;
      }
  }

  private create(geometry: BufferGeometry, material: Material, capacity: number): Batch {
    const mesh = new InstancedMesh(geometry, material, capacity);
    // Only trees in view are added (WorldView tests each against the frustum).
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'trees';
    let byMat = this.batches.get(geometry);
    if (!byMat) {
      byMat = new Map();
      this.batches.set(geometry, byMat);
    }
    const old = byMat.get(material);
    const batch = { mesh, count: old?.count ?? 0 };
    if (old) {
      // Growing mid-frame: keep what was added so far.
      for (let i = 0; i < old.count; i++) {
        old.mesh.getMatrixAt(i, TMP);
        mesh.setMatrixAt(i, TMP);
      }
      this.root.remove(old.mesh);
      old.mesh.dispose();
    }
    this.root.add(mesh);
    byMat.set(material, batch);
    return batch;
  }

  dispose(): void {
    for (const byMat of this.batches.values()) for (const b of byMat.values()) b.mesh.dispose();
    this.batches.clear();
  }
}
