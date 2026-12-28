/** Short-lived visual feedback in the world (command pings, missiles in flight, hit puffs). */
import type { AttackMarkerModel, AttackMarkerVariant } from './catalog/attackMarkers';
import {
  BoxGeometry,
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
const PREVIEW_MATERIAL = new MeshBasicMaterial({
  color: PALETTE.movePing,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});
// Big enough to follow in flight from the game camera (user: "show me the projectile fly").
const STONE_GEO = new DodecahedronGeometry(0.085, 0);
const JAVELIN_GEO = new CylinderGeometry(0.02, 0.02, 1.1, 5).rotateX(Math.PI / 2);
const JAVELIN_TIP = new CylinderGeometry(0, 0.03, 0.14, 5).rotateX(Math.PI / 2).translate(0, 0, 0.62);
const MISSILE_MATERIAL = new MeshLambertMaterial({ color: 0x9a8a72 });
const JAVELIN_MATERIAL = new MeshLambertMaterial({ color: 0x9a7a4a });
const TIP_MATERIAL = new MeshLambertMaterial({ color: 0x4a4440 });

/** A sling stone or a javelin (with its point), pointing along +z. Shared geometry and materials. */
export function createMissileMesh(javelin: boolean): Mesh {
  const mesh = new Mesh(javelin ? JAVELIN_GEO : STONE_GEO, javelin ? JAVELIN_MATERIAL : MISSILE_MATERIAL);
  if (javelin) mesh.add(new Mesh(JAVELIN_TIP, TIP_MATERIAL));
  mesh.castShadow = true;
  return mesh;
}

/**
 * Places a missile `t` (0–1) of the way along its arc from `from` to `to`,
 * `arc` m high at the middle, pointing along its flight.
 */
export function placeMissile(
  mesh: Mesh,
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  arc: number,
  t: number,
): void {
  const x = from.x + (to.x - from.x) * t;
  const z = from.z + (to.z - from.z) * t;
  const y = from.y + (to.y - from.y) * t + arc * 4 * t * (1 - t);
  mesh.position.set(x, y, z);
  mesh.lookAt(
    x + (to.x - from.x) * 0.01,
    y + (to.y - from.y) * 0.01 + arc * 4 * (1 - 2 * t) * 0.01,
    z + (to.z - from.z) * 0.01,
  );
  // A sling stone tumbles.
  if (mesh.children.length === 0) mesh.rotateX(t * 20);
}
const PUFF_GEO = new SphereGeometry(0.18, 8, 6);
const PUFF_SECONDS = 0.45;
/** Most puffs alive at once (dust clouds stop adding past this). */
const MAX_PUFFS = 160;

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
  /** Seconds it lasts, how big it swells (x the puff sphere) and how far it drifts up (m). */
  life: number;
  size: number;
  rise: number;
}

/** A spark of a celebration burst: flies out, falls, fades. */
interface Spark {
  mesh: Mesh;
  material: MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
}

/** A burst waiting to go off (celebrations fire a few, one after another). */
interface PendingBurst {
  x: number;
  y: number;
  z: number;
  colors: readonly number[];
  at: number;
}

const SPARK_GEO = new BoxGeometry(0.16, 0.16, 0.16);
const MAX_SPARKS = 260;

/** How long an attack-area mark stays on the ground. */
const ATTACK_MARKER_SECONDS = 3.5;

interface Ping {
  mesh: Mesh;
  material: MeshBasicMaterial;
  scale: number;
  age: number;
}

export class Effects {
  private readonly pings: Ping[] = [];
  /** The drawn formation's spots (reused rings, shown while right-dragging). */
  private readonly previewRings: Mesh[] = [];
  private readonly missiles: Missile[] = [];
  private readonly puffs: Puff[] = [];
  private readonly sparks: Spark[] = [];
  private readonly bursts: PendingBurst[] = [];
  private clock = 0;
  /** The attack-area mark (one at a time, built once per look and reused). */
  private marker: { variant: AttackMarkerVariant; model: AttackMarkerModel; age: number } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly terrain: TerrainSpec,
  ) {}

  /** Rings on the ground where each soldier of a drawn formation will stand (null: none). */
  formationPreview(points: readonly Vec2[] | null): void {
    const n = points?.length ?? 0;
    while (this.previewRings.length < n) {
      const ring = new Mesh(PING_GEO, PREVIEW_MATERIAL);
      ring.scale.setScalar(0.55);
      ring.renderOrder = 2;
      this.scene.add(ring);
      this.previewRings.push(ring);
    }
    this.previewRings.forEach((ring, i) => {
      const p = points?.[i];
      ring.visible = p !== undefined;
      if (p) ring.position.set(p.x, terrainHeight(this.terrain, p.x, p.z) + 0.06, p.z);
    });
  }

  /** The picked mark where soldiers were sent to attack an area (catalog/attackMarkers.ts). */
  attackMarker(pos: Vec2, variant: AttackMarkerVariant, teamColor: number): void {
    if (this.marker?.variant !== variant) {
      if (this.marker) this.scene.remove(this.marker.model.root);
      this.marker = { variant, model: variant.build(teamColor), age: 0 };
      this.scene.add(this.marker.model.root);
    }
    this.marker.age = 0;
    this.marker.model.root.visible = true;
    this.marker.model.root.position.set(pos.x, terrainHeight(this.terrain, pos.x, pos.z), pos.z);
    this.marker.model.setAge(0);
  }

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
    const mesh = createMissileMesh(javelin);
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
    this.puffs.push({ mesh, material, age: 0, life: PUFF_SECONDS, size: 1, rise: 0 });
  }

  /**
   * A cloud of dust rolling up off the ground (user, ninth lab batch: "add particle effects like
   * clouds of dust… also in general on building"): `n` soft puffs spread over `r` m that swell,
   * drift up and fade over a second and a half. Kept to a budget so a busy town stays cheap.
   */
  dustCloud(pos: Vec2, r = 1, n = 5, color = 0xcdb994): void {
    for (let i = 0; i < n && this.puffs.length < MAX_PUFFS; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const x = pos.x + Math.cos(a) * d;
      const z = pos.z + Math.sin(a) * d;
      const shade = 0.88 + Math.random() * 0.18;
      const material = new MeshBasicMaterial({ color, transparent: true, depthWrite: false });
      material.color.multiplyScalar(shade);
      const mesh = new Mesh(PUFF_GEO, material);
      mesh.position.set(x, terrainHeight(this.terrain, x, z) + 0.15 + Math.random() * 0.3, z);
      this.scene.add(mesh);
      this.puffs.push({
        mesh,
        material,
        age: -Math.random() * 0.35,
        life: 1.3 + Math.random() * 0.6,
        size: 2.6 + Math.random() * 1.6,
        rise: 0.5 + Math.random() * 0.5,
      });
    }
  }

  /**
   * A celebration over a building (user, 2026-12-26: when the founded town hall is done "should have
   * like some particles, like really started"): three bursts of sparks in the team colour, gold and
   * white, one after another high over it, and a ring of dust rolling out at its foot.
   */
  celebrate(pos: Vec2, height: number, team: number): void {
    const y = terrainHeight(this.terrain, pos.x, pos.z) + height;
    const colors = [team, 0xffd36b, 0xffffff, 0xffb347];
    for (let i = 0; i < 3; i++)
      this.bursts.push({
        x: pos.x + (i - 1) * 2.2,
        y: y + (i === 1 ? 1.5 : 0),
        z: pos.z + (i === 1 ? -1 : 0.8),
        colors,
        at: this.clock + i * 0.45,
      });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.dustCloud({ x: pos.x + Math.cos(a) * 4.5, z: pos.z + Math.sin(a) * 4.5 }, 1.2, 2, 0xd8c8a0);
    }
    this.spawnPing(pos, 0xffd36b, 5);
  }

  private burst(b: PendingBurst): void {
    for (let i = 0; i < 70 && this.sparks.length < MAX_SPARKS; i++) {
      // Even out over a sphere, a little more upward.
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const speed = 4 + Math.random() * 3;
      const material = new MeshBasicMaterial({
        color: b.colors[i % b.colors.length] ?? 0xffffff,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new Mesh(SPARK_GEO, material);
      mesh.position.set(b.x, b.y, b.z);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        material,
        vx: r * Math.cos(a) * speed,
        vy: u * speed + 2,
        vz: r * Math.sin(a) * speed,
        age: 0,
        life: 1.4 + Math.random() * 0.8,
      });
    }
  }

  private updateSparks(dt: number): void {
    this.clock += dt;
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (b && b.at <= this.clock) {
        this.burst(b);
        this.bursts.splice(i, 1);
      }
    }
    let alive = 0;
    for (const s of this.sparks) {
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.material.dispose();
        continue;
      }
      s.vy -= 6 * dt;
      const drag = 1 - 1.2 * dt;
      s.vx *= drag;
      s.vz *= drag;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 6;
      s.mesh.rotation.y += dt * 4;
      s.material.opacity = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      this.sparks[alive++] = s;
    }
    this.sparks.length = alive;
  }

  update(dt: number): void {
    if (this.marker?.model.root.visible) {
      this.marker.age += dt;
      const t = this.marker.age / ATTACK_MARKER_SECONDS;
      if (t >= 1) this.marker.model.root.visible = false;
      else this.marker.model.setAge(t);
    }
    this.updateMissiles(dt);
    this.updateSparks(dt);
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
      placeMissile(m.mesh, m.from, m.to, m.arc, t);
      this.missiles[alive++] = m;
    }
    this.missiles.length = alive;
    let live = 0;
    for (const p of this.puffs) {
      p.age += dt;
      const t = Math.max(0, p.age / p.life);
      if (t >= 1) {
        this.scene.remove(p.mesh);
        p.material.dispose();
        continue;
      }
      if (p.size === 1) {
        p.mesh.scale.setScalar(0.6 + t * 1.4);
        p.material.opacity = 0.8 * (1 - t);
      } else {
        // Dust: swells fast then slowly, drifts up, thins out.
        const grow = 1 - (1 - t) * (1 - t);
        p.mesh.scale.setScalar(p.size * (0.35 + 0.65 * grow));
        p.mesh.position.y += (p.rise * dt) / p.life;
        p.material.opacity = p.age < 0 ? 0 : 0.55 * (1 - t) * Math.min(1, t * 6);
      }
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
