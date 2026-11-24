import { BoxGeometry, Group, Mesh, type Object3D, SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { flatMaterial } from '../models/modelKit';
import { AutoBatch, mergedGeometryCount } from './autoBatch';
import { refreshMatrices, setMatricesFrozen } from './freeze';

const BOX = new BoxGeometry(1, 1, 1); // 36 corners once un-indexed

function box(parent: Object3D, x: number, color = 0x886644): Mesh {
  const m = new Mesh(new BoxGeometry(1, 1, 1), flatMaterial(color));
  m.position.x = x;
  parent.add(m);
  return m;
}

/** Meshes three.js would draw under `root` (merged or not). */
function drawn(root: Object3D): Mesh[] {
  const out: Mesh[] = [];
  root.traverseVisible((o) => {
    if (o instanceof Mesh) out.push(o);
  });
  return out;
}

function corners(meshes: readonly Mesh[]): number {
  return meshes.reduce((n, m) => n + (m.geometry.attributes['position']?.count ?? 0), 0);
}

function run(batch: AutoBatch, updates: number): void {
  for (let i = 0; i < updates; i++) batch.update();
}

describe('AutoBatch', () => {
  it('merges still meshes of every color into one draw', () => {
    const root = new Group();
    for (let i = 0; i < 10; i++) box(root, i, i % 2 ? 0xff0000 : 0x00ff00);
    const batch = new AutoBatch(root);
    run(batch, 6);
    const meshes = drawn(root);
    expect(meshes).toHaveLength(1);
    expect(corners(meshes)).toBe(10 * BOX.index!.count);
    expect(meshes[0]?.geometry.attributes['color']).toBeDefined();
  });

  it('leaves hidden meshes out and re-merges when one shows', () => {
    const root = new Group();
    box(root, 0);
    const hidden = box(root, 2);
    hidden.visible = false;
    const batch = new AutoBatch(root);
    run(batch, 6);
    expect(corners(drawn(root))).toBe(36);
    hidden.visible = true;
    run(batch, 1);
    expect(corners(drawn(root))).toBe(72);
  });

  it('makes a node that keeps moving its own scope', () => {
    const root = new Group();
    box(root, 0);
    const arm = new Group();
    root.add(arm);
    box(arm, 1);
    box(arm, 2);
    const batch = new AutoBatch(root);
    for (let i = 0; i < 10; i++) {
      arm.rotation.z = i * 0.1;
      batch.update();
    }
    // One merged mesh under the root, one under the swinging arm (which follows it).
    const meshes = drawn(root);
    expect(meshes).toHaveLength(2);
    expect(meshes.some((m) => m.parent === arm)).toBe(true);
    expect(batch.hasMovingParts).toBe(true);
  });

  it('starts over when a child is added, and puts everything back on dispose', () => {
    const root = new Group();
    const a = box(root, 0);
    const b = box(root, 1);
    const batch = new AutoBatch(root);
    run(batch, 6);
    expect(a.parent).toBeNull();
    const added = box(root, 5);
    run(batch, 1);
    // Undone at once: the originals are back while it watches again.
    expect(a.parent).toBe(root);
    run(batch, 6);
    expect(corners(drawn(root))).toBe(3 * 36);
    expect(added.parent).toBeNull();
    batch.dispose();
    expect(root.children).toEqual(expect.arrayContaining([a, b, added]));
    expect(root.children).toHaveLength(3);
  });

  it('keeps self-animating meshes (smoke) as they are', () => {
    const root = new Group();
    box(root, 0);
    const puff = box(root, 1);
    puff.onBeforeRender = () => undefined;
    const batch = new AutoBatch(root);
    run(batch, 6);
    expect(puff.parent).toBe(root);
    expect(drawn(root)).toHaveLength(2);
  });

  it('shares one merged geometry between identical models', () => {
    const before = mergedGeometryCount();
    const make = (): AutoBatch => {
      const root = new Group();
      box(root, 0, 0x123456);
      box(root, 3, 0x123456);
      const batch = new AutoBatch(root);
      run(batch, 6);
      return batch;
    };
    const one = make();
    const two = make();
    expect(mergedGeometryCount()).toBe(before + 1);
    one.dispose();
    two.dispose();
    expect(mergedGeometryCount()).toBe(before);
  });

  it('turns mirrored parts right side out', () => {
    const root = new Group();
    const m = box(root, 0);
    m.scale.x = -1;
    const batch = new AutoBatch(root);
    run(batch, 6);
    const merged = drawn(root)[0];
    const p = merged?.geometry.attributes['position'];
    const n = merged?.geometry.attributes['normal'];
    if (!p || !n) throw new Error('no merged mesh');
    // First triangle's winding agrees with its normal.
    const ax = p.getX(1) - p.getX(0),
      ay = p.getY(1) - p.getY(0),
      az = p.getZ(1) - p.getZ(0);
    const bx = p.getX(2) - p.getX(0),
      by = p.getY(2) - p.getY(0),
      bz = p.getZ(2) - p.getZ(0);
    const cross = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx] as const;
    const dot = cross[0] * n.getX(0) + cross[1] * n.getY(0) + cross[2] * n.getZ(0);
    expect(dot).toBeGreaterThan(0);
  });
});

describe('AutoBatch skin mode', () => {
  function figure(): { root: Group; body: Group; arm: Group } {
    const root = new Group();
    const body = new Group();
    const arm = new Group();
    root.add(body);
    body.add(arm);
    box(body, 0);
    box(body, 0.5, 0x223344);
    box(arm, 1);
    return { root, body, arm };
  }

  it('draws a whole figure as one skinned mesh, each part following its joint', () => {
    const { root, body, arm } = figure();
    const batch = new AutoBatch(root, { scopes: [body, arm], skin: body });
    run(batch, 6);
    const meshes = drawn(root);
    expect(meshes).toHaveLength(1);
    const skinned = meshes[0];
    expect(skinned).toBeInstanceOf(SkinnedMesh);
    expect(corners(meshes)).toBe(3 * 36);
    const bones = new Set<number>();
    const index = skinned?.geometry.attributes['skinIndex'];
    for (let k = 0; k < (index?.count ?? 0); k++) bones.add(index?.getX(k) ?? -1);
    expect(bones.size).toBe(2);
    batch.dispose();
  });

  it('leaves out the parts of a hidden joint', () => {
    const { root, body, arm } = figure();
    const batch = new AutoBatch(root, { scopes: [body, arm], skin: body });
    run(batch, 6);
    arm.visible = false;
    run(batch, 1);
    expect(corners(drawn(root))).toBe(2 * 36);
    batch.dispose();
  });
});

describe('setMatricesFrozen', () => {
  it('stops three.js updating a subtree until thawed', () => {
    const root = new Group();
    const child = box(root, 1);
    setMatricesFrozen(root, true);
    child.position.x = 5;
    root.updateMatrixWorld();
    expect(child.matrixWorld.elements[12]).toBe(1);
    refreshMatrices(root);
    expect(child.matrixWorld.elements[12]).toBe(5);
    child.position.x = 7;
    setMatricesFrozen(root, false);
    root.updateMatrixWorld();
    expect(child.matrixWorld.elements[12]).toBe(7);
  });
});
