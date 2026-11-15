/**
 * A craggy mountain-side backdrop for the stone deposit previews: a rock
 * slope with broken ledges, angled facets, per-face color variation in the
 * chosen mountain colors, moss on the flatter ledges and a few outcrops.
 * Stands in for the real mountain the "foot" deposits lean against in game.
 */
import { BufferAttribute, type BufferGeometry, Color, DodecahedronGeometry, PlaneGeometry } from 'three';
import type { MountainStyle } from '../render/catalog/mountains';
import { displace, mergeParts, painted } from '../render/models/geometryKit';
import { smoothstep } from '../sim/core/math';
import { fbm2, hash2Unit } from '../sim/core/noise';

const WIDTH = 10.5;
const DEPTH = 10;
const PEAK = 5.2;
const MOSS = new Color(0x6b8f45);

/** Slope height at local (x, back) where back = 0 at the foot and grows away from the viewer. */
function slopeHeight(x: number, back: number): number {
  // Rises steeply from the foot, flattening toward the top.
  const t = Math.min(1, Math.max(0, back / 7));
  let y = PEAK * (1 - (1 - t) * (1 - t)) * smoothstep(0, 0.35, t + 0.05);
  // Broken ledges: pull the height toward steps, each step's edge wobbling.
  const step = 1.1;
  const wobble = (fbm2(x * 0.5, back * 0.5, 41, 2) - 0.5) * 0.9;
  const k = (y + wobble) / step;
  const ledge = (Math.floor(k) + smoothstep(0.55, 0.85, k - Math.floor(k))) * step - wobble;
  y += (ledge - y) * 0.55 * smoothstep(0.4, 1.4, y);
  // Craggy surface: bigger lumps plus small chips.
  y += (fbm2(x * 0.35, back * 0.35, 42, 3) - 0.5) * 1.1 * smoothstep(0.1, 1, t);
  y += (hash2Unit(Math.round(x * 2), Math.round(back * 2), 43) - 0.5) * 0.18;
  // Taper the sides so the face reads as a spur of the mountain, not a block.
  const side = 1 - smoothstep(2.6, WIDTH / 2, Math.abs(x));
  return Math.max(-0.2, y * (0.25 + 0.75 * side) - 0.2 * (1 - side));
}

export function rockFaceGeometry(m: MountainStyle): BufferGeometry {
  const grid = new PlaneGeometry(WIDTH, DEPTH, 27, 26);
  grid.rotateX(-Math.PI / 2);
  const pos = grid.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const back = -pos.getZ(i) + DEPTH / 2;
    // Small sideways jitter so facets aren't a regular grid.
    const jx = (hash2Unit(i, 1, 44) - 0.5) * 0.18;
    const jz = (hash2Unit(i, 2, 44) - 0.5) * 0.18;
    pos.setXYZ(i, x + jx, slopeHeight(x, back), pos.getZ(i) + jz);
  }
  const face = grid.toNonIndexed();
  grid.dispose();
  face.deleteAttribute('uv');
  face.computeVertexNormals();

  // Paint per triangle: rock/dark mix by noise, cliff color on steep faces,
  // moss on flat ledges, and a per-face shade jitter like the boulders.
  const p = face.getAttribute('position');
  const n = face.getAttribute('normal');
  const colors = new Float32Array(p.count * 3);
  const rock = new Color(m.rock);
  const dark = new Color(m.rockDark);
  const cliff = new Color(m.cliff);
  const c = new Color();
  for (let tri = 0; tri < p.count / 3; tri++) {
    const i = tri * 3;
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const up = n.getY(i);
    c.lerpColors(rock, dark, fbm2(cx * 0.6, cz * 0.6 + cy, 45, 2));
    c.lerp(cliff, smoothstep(0.75, 0.45, up) * 0.8);
    if (m.strata) {
      const band = (cy / m.strata.spacing) % 1;
      if (band < 0.3) c.lerp(new Color(m.strata.color), 0.45);
    }
    const mossy = smoothstep(0.82, 0.95, up) * smoothstep(0.45, 0.6, fbm2(cx * 0.8, cz * 0.8, 46, 2));
    c.lerp(MOSS, mossy * 0.75);
    // Snow dusting on the highest flat tops for snowy styles.
    if (m.snow && cy > PEAK - 0.9) c.lerp(new Color(m.snow.color), smoothstep(0.8, 0.95, up) * 0.8);
    c.multiplyScalar(1 + (hash2Unit(tri, 7, 47) - 0.5) * 0.26);
    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = c.r;
      colors[(i + v) * 3 + 1] = c.g;
      colors[(i + v) * 3 + 2] = c.b;
    }
  }
  face.setAttribute('color', new BufferAttribute(colors, 3));

  // A few outcrops breaking through the face.
  const outcrops: [number, number, number][] = [
    [-2.6, 2.2, 0.75],
    [1.2, 3.6, 0.6],
    [2.6, 1.6, 0.5],
    [-0.6, 5.2, 0.85],
  ];
  const parts = [face];
  outcrops.forEach(([x, back, r], i) => {
    const y = slopeHeight(x, back);
    parts.push(
      displace(
        painted(new DodecahedronGeometry(r, 0), i % 2 ? m.rockDark : m.rock, {
          at: [x, y + r * 0.15, -back + DEPTH / 2],
          scale: [1.3, 0.75, 1],
          rot: [0.3 * i, i * 1.7, 0.2],
          jitter: 0.14,
          seed: 50 + i,
        }),
        r * 0.12,
        60 + i,
      ),
    );
  });
  return mergeParts(parts);
}

/** Where the face's foot is in local z (deposits sit just in front of it). */
export const ROCK_FACE_FOOT_Z = DEPTH / 2;
