import { BufferAttribute, Color, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { riverDistance, riverSurface, terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';
import type { MountainStyle } from './catalog/mountains';
import { groundDetailTexture } from './groundTexture';
import { groundColor, type Relief } from './terrainStyle';

/** Vertices per meter along each axis. */
const RESOLUTION = 1.7;
/** How much of the flat (per-triangle) normal is mixed into the smooth one. */
const FACET = 0.25;

export interface TerrainPatch {
  centerX: number;
  centerZ: number;
  size: number;
}

/**
 * Builds a ground mesh from the sim height field with baked vertex colors
 * (slope- and crease-aware). The detail texture and snow are applied in the
 * shader: the texture is projected triplanar (from above on flat ground,
 * from the side on slopes, so cliffs and terrace banks never look
 * stretched) and snow is computed per pixel for a crisp snow line.
 * By default covers the whole map; pass `patch` for a smaller piece (Design Lab).
 */
export function createTerrainMesh(
  spec: TerrainSpec,
  styles: { ground: GroundStyle; mountains?: MountainStyle },
  patch?: TerrainPatch,
): Mesh {
  const style = styles.ground;
  const snow = styles.mountains?.snow;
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
  const relief: Relief = { slope: 0, hollow: 0, skipSnow: snow !== undefined };
  const brighten = style.texture ? 1 + style.texture.strength * 0.5 : 1;
  for (let iz = 0; iz <= segments; iz++) {
    for (let ix = 0; ix <= segments; ix++) {
      const i = iz * row + ix;
      const y = heights[i] ?? 0;
      const dx = (h(ix + 1, iz) - h(ix - 1, iz)) / (2 * cell);
      const dz = (h(ix, iz + 1) - h(ix, iz - 1)) / (2 * cell);
      relief.slope = Math.sqrt(dx * dx + dz * dz);
      // Average over ~1.2 m so creases read at terrace scale.
      const r = Math.max(2, Math.round(1.2 / cell));
      const around = (h(ix + r, iz) + h(ix - r, iz) + h(ix, iz + r) + h(ix, iz - r)) / 4;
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
    roughness: 0.95,
    metalness: 0,
  });
  applyTerrainShader(material, style, snow);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/**
 * Injects triplanar detail texture, rock strata on steep faces and per-pixel
 * snow into the standard material (keeps all of three.js' lighting/shadows).
 */
function applyTerrainShader(
  material: MeshStandardMaterial,
  style: GroundStyle,
  snow: MountainStyle['snow'],
): void {
  const texture = style.texture ?? { kind: 'speckle' as const, strength: 0.1, tileMeters: 7 };
  const detail = groundDetailTexture(texture.kind, texture.strength);
  const snowColor = new Color(snow?.color ?? 0xffffff);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uDetail'] = { value: detail };
    shader.uniforms['uScale'] = { value: 1 / texture.tileMeters };
    shader.uniforms['uStrength'] = { value: texture.strength };
    shader.uniforms['uSnowLevel'] = { value: snow?.level ?? 1e6 };
    shader.uniforms['uSnowColor'] = { value: snowColor };
    shader.uniforms['uFacet'] = { value: FACET };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTerrainPos;\nvarying vec3 vTerrainNormal;',
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vTerrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainPos;
         varying vec3 vTerrainNormal;
         uniform float uFacet;
         uniform sampler2D uDetail;
         uniform float uScale;
         uniform float uStrength;
         uniform float uSnowLevel;
         uniform vec3 uSnowColor;
         float triplanar(vec3 p, vec3 w, float scale) {
           return texture2D(uDetail, p.zy * scale).r * w.x
                + texture2D(uDetail, p.xz * scale).r * w.y
                + texture2D(uDetail, p.xy * scale).r * w.z;
         }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           // Smooth normal: per-triangle normals made steep faces read as
           // stretched pixels and gave the snow line a zig-zag edge.
           vec3 n = normalize(vTerrainNormal);
           vec3 w = pow(abs(n), vec3(4.0));
           w /= (w.x + w.y + w.z);
           float fine = triplanar(vTerrainPos, w, uScale);
           // A large, faint second layer hides the texture's repetition.
           float broad = triplanar(vTerrainPos, w, uScale * 0.21) + uStrength * 0.5;
           float detail = fine * mix(1.0, broad, 0.35);
           // Rock strata on steep faces: horizontal bands that follow the cliff.
           float steep = smoothstep(0.45, 0.8, 1.0 - n.y);
           float strata = texture2D(uDetail, vec2((vTerrainPos.x + vTerrainPos.z) * uScale * 1.7, vTerrainPos.y * uScale * 0.45)).r;
           detail *= mix(1.0, 0.82 + 0.3 * strata, steep * 0.75);
           diffuseColor.rgb *= detail;
           // Snow: per pixel, so the snow line is crisp and follows the faces.
           float slope = sqrt(max(0.0, 1.0 - n.y * n.y)) / max(n.y, 0.05);
           float edge = (fine - (1.0 - uStrength * 0.5)) * 6.0;
           float snowAmt = smoothstep(uSnowLevel, uSnowLevel + 2.0, vTerrainPos.y + edge)
                         * (1.0 - smoothstep(1.0, 1.45, slope));
           diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor * (0.92 + 0.08 * fine), snowAmt);
         }`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         {
           // A touch of the face normal keeps the stylized low-poly character.
           vec3 faceN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
           if (dot(faceN, normal) < 0.0) faceN = -faceN;
           normal = normalize(mix(normal, faceN, uFacet));
         }`,
      );
  };
}
