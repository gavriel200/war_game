/** Short-lived visual feedback in the world (command pings, missiles in flight, hit puffs). */
import {
  CylinderGeometry,
  DodecahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  type Scene,
  SphereGeometry,
} from 'three';
import type { Vec2 } from '../sim/core/vec2';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import { PALETTE } from './palette';

const PING_GEO = new RingGeometry(0.5, 0.65, 32).rotateX(-Math.PI / 2);
const PING_SECONDS = 0.55;
const STONE_GEO = new DodecahedronGeometry(0.06, 0);
const JAVELIN_GEO = new CylinderGeometry(0.015, 0.015, 1.0, 5).rotateX(Math.PI / 2);
const MISSILE_MATERIAL = new MeshLambertMaterial({ color: 0x8a7a62 });
const JAVELIN_MATERIAL = new MeshLambertMaterial({ color: 0x9a7a4a });
const PUFF_GEO = new SphereGeometry(0.18, 8, 6);
const PUFF_SECONDS = 0.45;

/** A sling stone or javelin flying along an arc from `from` to `to`. */
interface Missile {
  mesh: Mesh;
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  flight: number;
  age: number;
  arc: number;
  hit: boolean;
}

interface Puff {
  mesh: Mesh;
  material: MeshBasicMaterial;
  age: number;
}

interface Ping {
  mesh: Mesh;
  material: MeshBasicMaterial;
  scale: number;
  age: number;
}

export class Effects {
  private readonly pings: Ping[] = [];
  private readonly missiles: Missile[] = [];
  private readonly puffs: Puff[] = [];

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

  /** A thrown stone (`javelin`: a javelin) flying for `flight` s; a puff where it lands. */
  missile(from: Vec2, to: Vec2, flight: number, javelin: boolean, hit: boolean): void {
    const mesh = new Mesh(javelin ? JAVELIN_GEO : STONE_GEO, javelin ? JAVELIN_MATERIAL : MISSILE_MATERIAL);
    const y0 = terrainHeight(this.terrain, from.x, from.z) + 1.5;
    const y1 = terrainHeight(this.terrain, to.x, to.z) + (hit ? 1.0 : 0.05);
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    this.scene.add(mesh);
    this.missiles.push({
      mesh,
      from: { x: from.x, y: y0, z: from.z },
      to: { x: to.x, y: y1, z: to.z },
      flight: Math.max(0.1, flight),
      age: 0,
      arc: 0.12 * d,
      hit,
    });
  }

  /** A quick dust puff (a blow landing, a missile striking the ground). */
  puff(pos: Vec2, height = 0.9, color = 0xd9cdb0): void {
    const material = new MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const mesh = new Mesh(PUFF_GEO, material);
    mesh.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z) + height, pos.z);
    this.scene.add(mesh);
    this.puffs.push({ mesh, material, age: 0 });
  }

  update(dt: number): void {
    this.updateMissiles(dt);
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

  private updateMissiles(dt: number): void {
    let alive = 0;
    for (const m of this.missiles) {
      m.age += dt;
      const t = m.age / m.flight;
      if (t >= 1) {
        this.scene.remove(m.mesh);
        this.puff({ x: m.to.x, z: m.to.z }, m.hit ? 1.0 : 0.1, m.hit ? 0xc85a3a : 0xb8a888);
        continue;
      }
      const x = m.from.x + (m.to.x - m.from.x) * t;
      const z = m.from.z + (m.to.z - m.from.z) * t;
      const y = m.from.y + (m.to.y - m.from.y) * t + m.arc * 4 * t * (1 - t);
      // Point along the flight (javelins show it).
      m.mesh.lookAt(
        x + (m.to.x - m.from.x) * 0.01,
        y + (m.to.y - m.from.y) * 0.01 + m.arc * 4 * (1 - 2 * t) * 0.01,
        z + (m.to.z - m.from.z) * 0.01,
      );
      m.mesh.position.set(x, y, z);
      this.missiles[alive++] = m;
    }
    this.missiles.length = alive;
    let live = 0;
    for (const p of this.puffs) {
      p.age += dt;
      const t = p.age / PUFF_SECONDS;
      if (t >= 1) {
        this.scene.remove(p.mesh);
        p.material.dispose();
        continue;
      }
      p.mesh.scale.setScalar(0.6 + t * 1.4);
      p.material.opacity = 0.8 * (1 - t);
      this.puffs[live++] = p;
    }
    this.puffs.length = live;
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
