import { BufferAttribute, Color, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { riverDistance, riverSurface, terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';
import type { MountainStyle } from './catalog/mountains';
import { groundDetailTexture } from './groundTexture';
import { groundColor, type Relief } from './terrainStyle';

/** Vertices per meter along each axis. */
const RESOLUTION = 1.35;

export interface TerrainPatch {
  centerX: number;
  centerZ: number;
  size: number;
}

/**
 * Builds a ground mesh from the sim height field with baked vertex colors
 * (slope- and crease-aware) and an optional fine detail texture.
 * By default covers the whole map; pass `patch` for a smaller piece (Design Lab).
 */
export function createTerrainMesh(
  spec: TerrainSpec,
  styles: { ground: GroundStyle; mountains?: MountainStyle },
  patch?: TerrainPatch,
): Mesh {
  const style = styles.ground;
  const size = patch?.size ?? spec.size;
  const cx = patch?.centerX ?? 0;
  const cz = patch?.centerZ ?? 0;
  const segments = Math.round(size * RESOLUTION);
  const cell = size / segments;
  const geometry = new PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(cx, 0, cz);

  // Heights first (row-major grid), so slope and hollows come from neighbors.
  const positions = geometry.getAttribute('position');
  const row = segments + 1;
  const heights = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    heights[i] = terrainHeight(spec, positions.getX(i), positions.getZ(i));
    positions.setY(i, heights[i] ?? 0);
  }
  const h = (ix: number, iz: number): number =>
    heights[Math.min(segments, Math.max(0, iz)) * row + Math.min(segments, Math.max(0, ix))] ?? 0;

  const colors = new Float32Array(positions.count * 3);
  const color = new Color();
  const relief: Relief = { slope: 0, hollow: 0 };
  const brighten = style.texture ? 1 + style.texture.strength * 0.5 : 1;
  for (let iz = 0; iz <= segments; iz++) {
    for (let ix = 0; ix <= segments; ix++) {
      const i = iz * row + ix;
      const y = heights[i] ?? 0;
      const dx = (h(ix + 1, iz) - h(ix - 1, iz)) / (2 * cell);
      const dz = (h(ix, iz + 1) - h(ix, iz - 1)) / (2 * cell);
      relief.slope = Math.sqrt(dx * dx + dz * dz);
      // Average over a 2-cell radius so creases read at terrace scale.
      const around = (h(ix + 2, iz) + h(ix - 2, iz) + h(ix, iz + 2) + h(ix, iz - 2)) / 4;
      relief.hollow = around - y;
      const px = positions.getX(i);
      const pz = positions.getZ(i);
      relief.waterDepth =
        riverDistance(spec, px, pz) < spec.river.halfWidth * 1.2
          ? Math.max(0, riverSurface(spec, px) - y)
          : 0;
      groundColor(spec, style, px, pz, y, color, relief, styles.mountains);
      colors[i * 3] = color.r * brighten;
      colors[i * 3 + 1] = color.g * brighten;
      colors[i * 3 + 2] = color.b * brighten;
    }
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    metalness: 0,
  });
  if (style.texture) {
    const map = groundDetailTexture(style.texture.kind, style.texture.strength).clone();
    map.repeat.set(size / style.texture.tileMeters, size / style.texture.tileMeters);
    map.needsUpdate = true;
    material.map = map;
  }
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
