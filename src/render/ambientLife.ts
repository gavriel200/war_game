/**
 * Ambient life around the camera (catalog/worldLife.ts): bird flocks wheeling
 * overhead, butterflies flitting near the ground and motes drifting in the
 * light. Each lives at its own place in the world and is drawn within a box
 * around the view (wrapping to the far side, out of sight), so the cost is
 * fixed however big the world is: one instanced mesh per kind, updated on
 * the CPU each frame (a few hundred matrices at most). Visual only: driven
 * by its own clock and seeded hash, never the World.
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { WorldLife } from './catalog/worldLife';

/** Ground height under (x, z), for keeping butterflies above the grass. */
export type HeightAt = (x: number, z: number) => number;

const BIRDS_PER_FLOCK = 7;
const BUTTERFLY_COLORS = [0xfff6d6, 0xffd85a, 0xf2a0c0, 0xb9a6ff, 0xffffff, 0xf0a040];
/** Half-size (m) of the box around the view that butterflies and motes live in. */
const RANGE = 40;
/** Half-size (m) of the box the flocks live in: wide, so their wrap happens out of sight. */
const SKY_RANGE = 110;

/**
 * Where a thing that lives at world coordinate `v` shows: itself while it is
 * within `half` of the view's `center`, else wrapped to the far side (out of
 * sight). Things stay put in the world as the camera moves (user: "the birds
 * in the sky seem to move with the camera").
 */
function wrapNear(v: number, center: number, half: number): number {
  const span = half * 2;
  return center + ((((v - center + half) % span) + span) % span) - half;
}

const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const tmpP = new Vector3();
const tmpS = new Vector3();
const UP = new Vector3(0, 1, 0);
const tmpC = new Color();

/** A deterministic 0..1 hash (visual randomness from ids, as the rules ask). */
function hash(i: number, salt: number): number {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Two wing triangles meeting at the body line (x across, z forward); flaps by scaling y. */
function wingsGeometry(span: number, chord: number): BufferGeometry {
  const g = new BufferGeometry();
  const h = span / 2;
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        0,
        0,
        chord * 0.5,
        -h,
        0.25 * span,
        -chord * 0.2,
        0,
        0,
        -chord * 0.5,
        0,
        0,
        chord * 0.5,
        0,
        0,
        -chord * 0.5,
        h,
        0.25 * span,
        -chord * 0.2,
      ],
      3,
    ),
  );
  g.computeVertexNormals();
  return g;
}

export class AmbientLife {
  readonly root = new Group();
  private readonly birds: InstancedMesh | null;
  private readonly butterflies: InstancedMesh | null;
  private readonly motes: InstancedMesh | null;
  private time = 0;

  constructor(
    private readonly life: WorldLife,
    private readonly heightAt: HeightAt,
    /** Shrinks how far out things roam (the lab's small preview); 1 in the game. */
    private readonly reach = 1,
  ) {
    this.root.name = 'ambient-life';
    const birdCount = life.flocks * BIRDS_PER_FLOCK;
    this.birds = birdCount
      ? this.add(
          new InstancedMesh(
            wingsGeometry(0.9, 0.35),
            // Unlit: the flap scales the wings through zero, which turns the faces over; a lit
            // material then flashes dark and light as they beat (user: "birds flipping colors").
            new MeshBasicMaterial({ color: 0x3a3532, side: DoubleSide }),
            birdCount,
          ),
        )
      : null;
    this.butterflies = life.butterflies
      ? this.add(
          new InstancedMesh(
            wingsGeometry(0.16, 0.1),
            new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
            life.butterflies,
          ),
        )
      : null;
    if (this.butterflies)
      for (let i = 0; i < life.butterflies; i++)
        this.butterflies.setColorAt(
          i,
          tmpC.setHex(BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length] ?? 0xffffff),
        );
    this.motes = life.motes
      ? this.add(
          new InstancedMesh(
            wingsGeometry(0.05, 0.05),
            new MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.75, side: DoubleSide }),
            life.motes,
          ),
        )
      : null;
  }

  private add(mesh: InstancedMesh): InstancedMesh {
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }

  /** Moves everything for this frame around `focus` (the camera's look-at point). */
  update(dt: number, focus: Vector3): void {
    this.time += dt;
    const t = this.time;
    if (this.birds) this.updateBirds(t, focus);
    if (this.butterflies) this.updateButterflies(t, focus);
    if (this.motes) this.updateMotes(t, focus);
  }

  private updateBirds(t: number, focus: Vector3): void {
    const mesh = this.birds as InstancedMesh;
    for (let f = 0; f < this.life.flocks; f++) {
      // Each flock circles its own spot in the world, slowly drifting; shown near the view.
      const radius = (18 + hash(f, 1) * 16) * this.reach;
      const speed = (0.12 + hash(f, 2) * 0.08) * (hash(f, 3) > 0.5 ? 1 : -1);
      const a = t * speed + hash(f, 4) * 6.28;
      const sky = SKY_RANGE * this.reach;
      const homeX = (hash(f, 14) - 0.5) * sky * 1.2 + Math.sin(t * 0.03 + f) * 12 * this.reach;
      const homeZ = (hash(f, 15) - 0.5) * sky * 1.2 + Math.cos(t * 0.025 + f * 2) * 12 * this.reach;
      const cx = wrapNear(homeX, focus.x, sky);
      const cz = wrapNear(homeZ, focus.z, sky);
      const height = focus.y + (16 + hash(f, 5) * 8) * this.reach;
      // Facing the way they fly round the circle: its tangent (−sin a, cos a), turned back when
      // the flock circles the other way (user, 2026-12-26: "check the birds' angle when they fly").
      const heading = speed > 0 ? -a : Math.PI - a;
      for (let b = 0; b < BIRDS_PER_FLOCK; b++) {
        const i = f * BIRDS_PER_FLOCK + b;
        // A loose V behind the leader.
        const row = Math.ceil(b / 2);
        const side = b === 0 ? 0 : b % 2 ? -1 : 1;
        const back = row * 1.4;
        const off = side * row * 1.2;
        const fx = Math.sin(heading);
        const fz = Math.cos(heading);
        tmpP.set(
          cx + Math.cos(a) * radius - fx * back + fz * off,
          height + Math.sin(t * 0.7 + i) * 0.6,
          cz + Math.sin(a) * radius - fz * back - fx * off,
        );
        tmpQ.setFromAxisAngle(UP, heading);
        const flap = Math.sin(t * 9 + i * 1.7);
        tmpS.set(1, flap * 1.2, 1);
        mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private updateButterflies(t: number, focus: Vector3): void {
    const mesh = this.butterflies as InstancedMesh;
    for (let i = 0; i < this.life.butterflies; i++) {
      // Each wanders a lissajous path in its own patch of the view box.
      const half = RANGE * this.reach;
      const homeX = (hash(i, 6) - 0.5) * half * 2;
      const homeZ = (hash(i, 7) - 0.5) * half * 2;
      const x = wrapNear(homeX, focus.x, half) + Math.sin(t * (0.5 + hash(i, 8) * 0.4) + i) * 2.2;
      const z = wrapNear(homeZ, focus.z, half) + Math.cos(t * (0.4 + hash(i, 9) * 0.4) + i * 2) * 2.2;
      const y = this.heightAt(x, z) + 0.45 + Math.abs(Math.sin(t * 1.3 + i)) * 0.7;
      tmpP.set(x, y, z);
      tmpQ.setFromAxisAngle(UP, t * 0.8 + i);
      const flap = Math.sin(t * 16 + i * 2.3);
      tmpS.set(1, flap * 2.2, 1);
      mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private updateMotes(t: number, focus: Vector3): void {
    const mesh = this.motes as InstancedMesh;
    const n = this.life.motes;
    const drift = this.life.wind * 1.4 + 0.3;
    for (let i = 0; i < n; i++) {
      // Drifting downwind through the view box and wrapping round.
      const half = RANGE * this.reach;
      const x = wrapNear((hash(i, 10) - 0.5) * half * 2 + t * drift, focus.x, half);
      const z = wrapNear((hash(i, 11) - 0.5) * half * 2, focus.z, half) + Math.sin(t * 0.7 + i) * 1.5;
      const y = this.heightAt(x, z) + 0.6 + hash(i, 12) * 4 + Math.sin(t * 1.1 + i * 3) * 0.4;
      tmpP.set(x, y, z);
      tmpQ.setFromAxisAngle(UP, t * 2 + i);
      tmpS.setScalar(0.6 + hash(i, 13) * 0.8);
      mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.birds, this.butterflies, this.motes]) {
      if (!mesh) continue;
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
      mesh.dispose();
    }
  }
}
