/**
 * Draws finished fences (`world.structures`): panels of the chosen fence
 * style repeated along each line, every panel set on the ground (and down
 * into trenches). One merged mesh per fence, built once when it appears.
 */
import type { WallStyle } from './catalog/defenses';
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
    private readonly walls: WallStyle,
  ) {
    this.root.name = 'fences';
    scene.add(this.root);
  }

  /**
   * Keeps one mesh per wall segment. A better wall laid over a lesser one
   * takes the old segments out of world.structures, so meshes are matched
   * to their structure, not counted.
   */
  update(world: World): void {
    const live = new Set<Structure>();
    for (const s of world.structures) {
      if (s.kind !== 'fence') continue;
      live.add(s);
      if (!this.meshes.has(s)) {
        const mesh = this.buildFence(world, s, this.built++);
        this.meshes.set(s, mesh);
        this.root.add(mesh);
      }
    }
    for (const [s, mesh] of this.meshes) {
      if (live.has(s)) continue;
      this.root.remove(mesh);
      mesh.geometry.dispose();
      this.meshes.delete(s);
    }
  }

  private readonly meshes = new Map<Structure, Mesh>();

  private buildFence(world: World, s: Structure, seed: number): Mesh {
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const length = Math.sqrt(dx * dx + dz * dz);
    const tier = s.tier ?? 1;
    const panelLength = tier > 1 ? this.walls.panel(tier) : this.style.panel;
    const panels = Math.max(1, Math.round(length / panelLength));
    const step = length / panels;
    const yaw = Math.atan2(dx, dz);
    const m = new Matrix4();
    const parts = [];
    for (let i = 0; i <= panels; i++) {
      const x = s.from.x + (dx / length) * step * i;
      const z = s.from.z + (dz / length) * step * i;
      const y = terrainHeight(world.terrain, x, z) - groundDip(world, x, z) - 0.03;
      // The last "panel" is just the closing post.
      const len = i < panels ? step : 0.001;
      const geo =
        tier > 1 ? this.walls.build(len, seed * 31 + i, tier) : this.style.build(len, seed * 31 + i);
      parts.push(geo.applyMatrix4(m.makeRotationY(yaw).setPosition(x, y, z)));
    }
    const mesh = new Mesh(mergeParts(parts), PAINTED_FLAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
