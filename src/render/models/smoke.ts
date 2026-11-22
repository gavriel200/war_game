/**
 * Chimney smoke: a few soft puffs that rise, drift, swell and thin out, on a
 * loop. Self-animating (each puff moves itself just before it's drawn), so a
 * building model gets living smoke without the game or the lab wiring an
 * update call to it. Visual only; the time comes from the page clock.
 */
import { Group, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three';

const PUFFS = 5;
/** Seconds a puff takes to rise from the chimney top and vanish. */
const LIFE = 3.2;
const RISE = 1.6;

const geometry = new IcosahedronGeometry(1, 1);
const materials = new Map<number, MeshStandardMaterial>();

function smokeMaterial(color: number): MeshStandardMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.25,
      roughness: 1,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      flatShading: true,
    });
    materials.set(color, m);
  }
  return m;
}

/**
 * Smoke rising from (x, y, z) (the chimney's top). `size` scales the puffs;
 * `seed` desyncs neighbouring chimneys.
 */
export function chimneySmoke(x: number, y: number, z: number, color: number, size = 1, seed = 0): Group {
  const root = new Group();
  root.position.set(x, y, z);
  const material = smokeMaterial(color);
  for (let i = 0; i < PUFFS; i++) {
    const puff = new Mesh(geometry, material);
    puff.castShadow = false;
    puff.receiveShadow = false;
    const offset = (i / PUFFS) * LIFE + seed * 0.77;
    const sway = 0.6 + ((i * 37 + seed * 11) % 7) * 0.08;
    puff.onBeforeRender = () => {
      const t = ((performance.now() / 1000 + offset) % LIFE) / LIFE;
      // Rises slowing down, drifts downwind, swells, then shrinks away as it thins.
      const up = RISE * (1 - (1 - t) * (1 - t)) * size;
      puff.position.set(t * 0.55 * size + Math.sin(t * 6 + offset) * 0.06 * sway, up, -t * 0.2 * size);
      const s = (0.1 + t * 0.22) * size * Math.min(1, (1 - t) * 3.2) * Math.min(1, t * 8 + 0.3);
      puff.scale.setScalar(Math.max(0.001, s));
      puff.rotation.set(t * 2 + offset, t * 1.3, 0);
      puff.updateMatrixWorld();
    };
    // Something visible for the very first frame (and for tests that never render).
    puff.position.set(0, (i / PUFFS) * RISE * size, 0);
    puff.scale.setScalar(0.12 * size);
    root.add(puff);
  }
  return root;
}
