/** Short-lived visual feedback in the world (command pings). */
import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import { PALETTE } from './palette';

const PING_GEO = new RingGeometry(0.5, 0.65, 32).rotateX(-Math.PI / 2);
const PING_SECONDS = 0.55;

interface Ping {
  mesh: Mesh;
  material: MeshBasicMaterial;
  scale: number;
  age: number;
}

export class Effects {
  private readonly pings: Ping[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly terrain: TerrainSpec,
  ) {}

  /** Ring that pulses where a move order was given. */
  movePing(pos: Vec2): void {
    this.spawnPing(pos, PALETTE.movePing, 1);
  }

  /** Larger ring around a tree that workers were sent to. */
  gatherPing(pos: Vec2): void {
    this.spawnPing(pos, PALETTE.gatherPing, 1.6);
  }

  update(dt: number): void {
    let alive = 0;
    for (const ping of this.pings) {
      ping.age += dt;
      const t = ping.age / PING_SECONDS;
      if (t >= 1) {
        this.scene.remove(ping.mesh);
        ping.material.dispose();
        continue;
      }
      ping.mesh.scale.setScalar(ping.scale * (1.2 - 0.6 * t));
      ping.material.opacity = 1 - t;
      this.pings[alive++] = ping;
    }
    this.pings.length = alive;
  }

  private spawnPing(pos: Vec2, color: number, scale: number): void {
    const material = new MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const mesh = new Mesh(PING_GEO, material);
    mesh.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z) + 0.08, pos.z);
    mesh.renderOrder = 2;
    this.scene.add(mesh);
    this.pings.push({ mesh, material, scale, age: 0 });
  }
}
