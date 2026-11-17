/**
 * A burst of greenery when a felled tree hits the ground: leaves and twigs
 * break off the crown, fly up a little, tumble and fall, shrinking away.
 * Purely visual; the scatter comes from a seed (the tree's id), not chance.
 */
import { DodecahedronGeometry, Group, Mesh, MeshStandardMaterial, TetrahedronGeometry } from 'three';
import { hash2Unit } from '../../sim/core/noise';

const LEAF = new TetrahedronGeometry(0.14, 0);
const CLUMP = new DodecahedronGeometry(0.1, 0);
const LEAF_COLORS = [0x3f6e32, 0x4f8238, 0x5c8f3e, 0x2f5a2a] as const;
const TWIG = 0x5a3b24;
const GRAVITY = 3.2;
const LIFE = 1.8;

/** Shared materials (the burst is short-lived; no need to clone per tree). */
const materials = new Map<number, MeshStandardMaterial>();
function material(color: number): MeshStandardMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
    materials.set(color, m);
  }
  return m;
}

interface Bit {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

export class LeafBurst {
  readonly root = new Group();
  private readonly bits: Bit[] = [];
  private age = 0;

  /**
   * @param length how far along the lying tree (+z in its fall frame) the crown reaches (m)
   * @param seed per-tree seed for the scatter
   */
  constructor(length: number, seed: number, count = 34) {
    for (let i = 0; i < count; i++) {
      const r = (k: number): number => hash2Unit(seed, i * 7 + k, 91);
      const twig = r(0) < 0.2;
      const along = length * (0.35 + 0.65 * r(1));
      const mesh = new Mesh(twig ? CLUMP : LEAF, material(twig ? TWIG : (LEAF_COLORS[i % 4] ?? 0x4f8238)));
      mesh.position.set((r(2) - 0.5) * 0.9, 0.3 + r(3) * 0.6, along);
      this.root.add(mesh);
      mesh.rotation.set(r(4) * 6, r(5) * 6, 0);
      this.bits.push({
        mesh,
        vx: (r(6) - 0.5) * 2.4,
        vy: 1.2 + r(7) * 2.2,
        vz: (r(8) - 0.5) * 1.6,
        spin: (r(9) - 0.5) * 14,
      });
    }
  }

  /** Advances the burst; false once it's over (remove it then). */
  update(dt: number): boolean {
    this.age += dt;
    const fade = Math.max(0, 1 - this.age / LIFE);
    for (const b of this.bits) {
      b.vy -= GRAVITY * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      // Settle on the ground instead of falling through it.
      b.mesh.position.y = Math.max(0.03, b.mesh.position.y + b.vy * dt);
      if (b.mesh.position.y <= 0.03) {
        b.vx *= 0.8;
        b.vz *= 0.8;
        b.spin *= 0.8;
      }
      b.mesh.rotation.x += b.spin * dt;
      b.mesh.rotation.z += b.spin * 0.7 * dt;
      b.mesh.scale.setScalar(0.4 + 0.6 * fade);
    }
    return this.age < LIFE;
  }
}
