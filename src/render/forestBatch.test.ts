import { BoxGeometry, Matrix4, MeshBasicMaterial, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { ForestBatch } from './forestBatch';

describe('ForestBatch', () => {
  it('draws all trees of one shape as one instanced mesh, growing as needed', () => {
    const batch = new ForestBatch();
    const pine = new BoxGeometry();
    const oak = new BoxGeometry();
    const m = new MeshBasicMaterial();
    batch.begin();
    for (let i = 0; i < 100; i++) batch.add(pine, m, new Matrix4().makeTranslation(i, 0, 0));
    batch.add(oak, m, new Matrix4());
    batch.end();
    const meshes = batch.root.children as InstancedMesh[];
    expect(meshes).toHaveLength(2);
    const pines = meshes.find((x) => x.geometry === pine);
    expect(pines?.count).toBe(100);
    // Growing kept the trees added before it.
    const at = new Matrix4();
    pines?.getMatrixAt(10, at);
    expect(at.elements[12]).toBe(10);
  });

  it('draws nothing of a frame until trees are added again', () => {
    const batch = new ForestBatch();
    const pine = new BoxGeometry();
    batch.begin();
    batch.add(pine, new MeshBasicMaterial(), new Matrix4());
    batch.end();
    batch.begin();
    batch.end();
    expect((batch.root.children[0] as InstancedMesh).count).toBe(0);
  });
});
