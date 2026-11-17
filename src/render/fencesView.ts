/**
 * Draws finished fences (`world.structures`): panels of the chosen fence
 * style repeated along each line, every panel set on the ground (and down
 * into trenches). One merged mesh per fence, built once when it appears.
 */
import { Group, Matrix4, Mesh, type Scene } from 'three';
import type { Structure } from '../sim/types';
import { terrainHeight } from '../sim/terrain';
import type { World } from '../sim/world';
import type { FenceStyle } from './catalog/fences';
import { groundDip } from './groundDip';
import { mergeParts, PAINTED_FLAT } from './models/geometryKit';

export class FencesView {
  private readonly root = new Group();
  private built = 0;

  constructor(
    scene: Scene,
    private readonly style: FenceStyle,
  ) {
    this.root.name = 'fences';
    scene.add(this.root);
  }

  /** Builds meshes for fences finished since the last call. */
  update(world: World): void {
    for (; this.built < world.structures.length; this.built++) {
      const s = world.structures[this.built];
      if (s?.kind === 'fence') this.root.add(this.buildFence(world, s, this.built));
    }
  }

  private buildFence(world: World, s: Structure, seed: number): Mesh {
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const length = Math.sqrt(dx * dx + dz * dz);
    const panels = Math.max(1, Math.round(length / this.style.panel));
    const step = length / panels;
    const yaw = Math.atan2(dx, dz);
    const m = new Matrix4();
    const parts = [];
    for (let i = 0; i <= panels; i++) {
      const x = s.from.x + (dx / length) * step * i;
      const z = s.from.z + (dz / length) * step * i;
      const y = terrainHeight(world.terrain, x, z) - groundDip(world, x, z) - 0.03;
      // The last "panel" is just the closing post.
      const geo = this.style.build(i < panels ? step : 0.001, seed * 31 + i);
      parts.push(geo.applyMatrix4(m.makeRotationY(yaw).setPosition(x, y, z)));
    }
    const mesh = new Mesh(mergeParts(parts), PAINTED_FLAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
