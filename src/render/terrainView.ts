import { BufferAttribute, Color, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { riverDistance, riverSurface, terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';
import type { MountainStyle } from './catalog/mountains';
import { groundDetailTexture } from './groundTexture';
import { bareAmount, groundColor, mountainAmount, type Relief } from './terrainStyle';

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
  // Per-vertex masks for the shader: bare ground (grit texture) and mountain rock (facets).
  const bare = new Float32Array(positions.count);
  const rock = new Float32Array(positions.count);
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
      const depth =
        riverDistance(spec, px, pz) < spec.river.halfWidth * 1.2
          ? Math.max(0, riverSurface(spec, px) - y)
          : 0;
      relief.waterDepth = depth;
      groundColor(spec, style, px, pz, y, color, relief, styles.mountains);
      colors[i * 3] = color.r * brighten;
      colors[i * 3 + 1] = color.g * brighten;
      colors[i * 3 + 2] = color.b * brighten;
      bare[i] = bareAmount(spec, style, px, pz, y, relief.slope, depth);
      rock[i] = styles.mountains ? mountainAmount(y, relief.slope) : 0;
    }
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('aBare', new BufferAttribute(bare, 1));
  geometry.setAttribute('aRock', new BufferAttribute(rock, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  applyTerrainShader(material, style, styles.mountains);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/** GLSL helpers: triplanar sampling and 3D Voronoi cells (rock facets). */
const SHADER_HELPERS = /* glsl */ `
  vec2 triplanar2(vec3 p, vec3 w, float scale) {
    return texture2D(uDetail, p.zy * scale).rg * w.x
         + texture2D(uDetail, p.xz * scale).rg * w.y
         + texture2D(uDetail, p.xy * scale).rg * w.z;
  }
  vec3 facetHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  // The nearest cell's random vector (xyz) and the distance to the cell
  // border (w, 0 on the border).
  vec4 facetCell(vec3 p) {
    vec3 i = floor(p);
    vec3 f = p - i;
    float d1 = 8.0;
    float d2 = 8.0;
    vec3 id = vec3(0.0);
    for (int z = -1; z <= 1; z++)
    for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec3 o = vec3(float(x), float(y), float(z));
      vec3 h = facetHash(i + o);
      vec3 r = o + h * 0.85 - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = h; }
      else if (d < d2) { d2 = d; }
    }
    return vec4(id, sqrt(d2) - sqrt(d1));
  }`;

/**
 * Injects triplanar detail texture, grit on bare ground, chiseled rock facets
 * on mountains, rock strata on steep faces and per-pixel snow into the
 * standard material (keeps all of three.js' lighting/shadows).
 */
function applyTerrainShader(
  material: MeshStandardMaterial,
  style: GroundStyle,
  mountains: MountainStyle | undefined,
): void {
  const texture = style.texture ?? { kind: 'speckle' as const, strength: 0.1, tileMeters: 7 };
  const detail = groundDetailTexture(texture.kind, texture.strength);
  const snow = mountains?.snow;
  const facets = mountains?.facets;
  const snowColor = new Color(snow?.color ?? 0xffffff);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uDetail'] = { value: detail };
    shader.uniforms['uScale'] = { value: 1 / texture.tileMeters };
    shader.uniforms['uStrength'] = { value: texture.strength };
    shader.uniforms['uGrit'] = { value: texture.grit ?? 0 };
    shader.uniforms['uSnowLevel'] = { value: snow?.level ?? 1e6 };
    shader.uniforms['uSnowColor'] = { value: snowColor };
    shader.uniforms['uFacet'] = { value: FACET };
    shader.uniforms['uFacetSize'] = { value: facets?.size ?? 1 };
    shader.uniforms['uFacetTilt'] = { value: facets?.tilt ?? 0 };
    shader.uniforms['uFacetJitter'] = { value: facets?.jitter ?? 0 };
    shader.uniforms['uFacetCrack'] = { value: facets?.cracks ?? 0 };
    shader.uniforms['uFacetOn'] = { value: facets ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aBare;
         attribute float aRock;
         varying vec3 vTerrainPos;
         varying vec3 vTerrainNormal;
         varying float vBare;
         varying float vRock;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         // Mesh space, not world space: the texture, facets and snow must stay
         // glued to the surface when the mesh moves (the lab's turntable spins
         // it; in game the terrain's transform is the identity anyway).
         vTerrainPos = transformed;
         vTerrainNormal = normalize(objectNormal);
         vBare = aBare;
         vRock = aRock;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainPos;
         varying vec3 vTerrainNormal;
         varying float vBare;
         varying float vRock;
         uniform float uFacet;
         uniform sampler2D uDetail;
         uniform float uScale;
         uniform float uStrength;
         uniform float uGrit;
         uniform float uSnowLevel;
         uniform vec3 uSnowColor;
         uniform float uFacetSize;
         uniform float uFacetTilt;
         uniform float uFacetJitter;
         uniform float uFacetCrack;
         uniform float uFacetOn;
         // Not declared for fragment shaders by default; three.js sets it per object.
         uniform mat4 modelMatrix;
         // Set in the color pass, used again in the normal pass.
         vec3 gFacetTilt = vec3(0.0);
         float gFacetAmount = 0.0;
         ${SHADER_HELPERS}`,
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
           float fine = triplanar2(vTerrainPos, w, uScale).r;
           // A large, faint second layer hides the texture's repetition.
           float broad = triplanar2(vTerrainPos, w, uScale * 0.21).r + uStrength * 0.5;
           float detail = fine * mix(1.0, broad, 0.35);
           // Pebbly grit on bare ground (dirt, banks, rock, riverbed).
           float gritTex = triplanar2(vTerrainPos, w, uScale * 1.6).g;
           float grit = 1.0 - uGrit * (1.0 - gritTex) + uGrit * 0.35;
           detail = mix(detail, detail * grit, smoothstep(0.2, 0.8, vBare));
           // Rock strata on steep faces: horizontal bands that follow the cliff.
           float steep = smoothstep(0.45, 0.8, 1.0 - n.y);
           float strata = texture2D(uDetail, vec2((vTerrainPos.x + vTerrainPos.z) * uScale * 1.7, vTerrainPos.y * uScale * 0.45)).r;
           detail *= mix(1.0, 0.82 + 0.3 * strata, steep * 0.75);
           // Snow: per pixel, so the snow line is crisp and follows the faces.
           float slope = sqrt(max(0.0, 1.0 - n.y * n.y)) / max(n.y, 0.05);
           float edge = (fine - (1.0 - uStrength * 0.5)) * 6.0;
           float snowAmt = smoothstep(uSnowLevel, uSnowLevel + 2.0, vTerrainPos.y + edge)
                         * (1.0 - smoothstep(1.0, 1.45, slope));
           // Mountain rock as big chiseled facets (like the boulders): each
           // cell gets its own tilt and shade, with dark cracks between them.
           if (uFacetOn > 0.5 && vRock > 0.01) {
             vec4 cell = facetCell(vTerrainPos / uFacetSize);
             gFacetAmount = smoothstep(0.15, 0.6, vRock) * (1.0 - snowAmt * 0.8);
             gFacetTilt = (cell.xyz - 0.5) * 2.0;
             float shade = 1.0 + (cell.x - 0.5) * 2.0 * uFacetJitter;
             float crack = 1.0 - uFacetCrack * (1.0 - smoothstep(0.0, 0.07, cell.w));
             // Calmer fine texture on rock: the facets carry the detail.
             float rockDetail = mix(1.0, detail, 0.45) * shade * crack;
             detail = mix(detail, rockDetail, gFacetAmount);
           }
           diffuseColor.rgb *= detail;
           diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor * (0.92 + 0.08 * fine), snowAmt);
         }`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         {
           // A touch of the face normal keeps the stylized low-poly character
           // (except on faceted rock, where the small triangles read as pixels).
           vec3 faceN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
           if (dot(faceN, normal) < 0.0) faceN = -faceN;
           normal = normalize(mix(normal, faceN, uFacet * (1.0 - gFacetAmount)));
           if (gFacetAmount > 0.0) {
             vec3 tiltView = mat3(viewMatrix) * mat3(modelMatrix) * gFacetTilt;
             normal = normalize(normal + tiltView * uFacetTilt * gFacetAmount);
           }
         }`,
      );
  };
}
