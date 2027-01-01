import { BackSide, BufferAttribute, Color, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { NAV } from '../sim/config';
import { smoothstep } from '../sim/core/math';
import { terrainHeight, type TerrainSpec, waterDepthOver } from '../sim/terrain';
import type { GroundStyle } from './catalog/grounds';
import type { MountainStyle } from './catalog/mountains';
import { groundDetailTexture } from './groundTexture';
import { createMountainRock, type RockCut } from './mountainRock';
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
  /** Holes in the carved mountain rock where things are cut into it (Mountain Face quarries). */
  cuts: readonly RockCut[] = [],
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
  // Ground units can't walk on (only computed when the style shows it).
  const blocked = new Float32Array(positions.count);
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
      const depth = waterDepthOver(spec, px, pz, y);
      relief.waterDepth = depth;
      groundColor(spec, style, px, pz, y, color, relief, styles.mountains);
      colors[i * 3] = color.r * brighten;
      colors[i * 3 + 1] = color.g * brighten;
      colors[i * 3 + 2] = color.b * brighten;
      bare[i] = bareAmount(spec, style, px, pz, y, relief.slope, depth);
      rock[i] = styles.mountains ? mountainAmount(y, relief.slope) : 0;
      blocked[i] = style.walkable ? blockedAmount(spec, px, pz) : 0;
    }
  }
  // Inside a cut, the rock's ground sinks out of sight under what is cut into it (the grassy foot
  // stays: the Mountain Face draws only its stone).
  if (cuts.length > 0)
    for (let i = 0; i < positions.count; i++) {
      const sink = cutSink(cuts, positions.getX(i), positions.getZ(i));
      if (sink > 0) positions.setY(i, (heights[i] ?? 0) - sink * Math.min(1, (rock[i] ?? 0) / 0.3));
    }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('aBare', new BufferAttribute(bare, 1));
  geometry.setAttribute('aRock', new BufferAttribute(rock, 1));
  geometry.setAttribute('aBlocked', new BufferAttribute(blocked, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  // Mountains cast real shadows from the sun. Only faces turned away from
  // the sun go into the shadow map, so sunlit slopes can't shadow themselves
  // (no acne); those back faces are dark from the lighting anyway.
  material.shadowSide = BackSide;
  applyTerrainShader(material, style, styles.mountains);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'terrain';
  // Carved mountain styles add their low-poly rock on top (a child, so ground
  // picking, which only hits the terrain itself, is unaffected).
  if (styles.mountains) {
    const half = size / 2;
    const area = patch ? { minX: cx - half, maxX: cx + half, minZ: cz - half, maxZ: cz + half } : undefined;
    const rock = createMountainRock(spec, styles.mountains, area, cuts);
    if (rock) mesh.add(rock);
  }
  return mesh;
}

/**
 * 0–1: how far a point's slope is past walkable, measured like the nav grid
 * (heights NAV.slopeStep either side), so the drawn border matches where units stop.
 */
function blockedAmount(spec: TerrainSpec, x: number, z: number): number {
  const d = NAV.slopeStep;
  const dx = (terrainHeight(spec, x + d, z) - terrainHeight(spec, x - d, z)) / (2 * d);
  const dz = (terrainHeight(spec, x, z + d) - terrainHeight(spec, x, z - d)) / (2 * d);
  const slope = Math.sqrt(dx * dx + dz * dz);
  // A wide ramp centered on the limit: the 0.5 contour (the drawn rim) stays
  // on the limit, and interpolating across mesh triangles stays smooth (a
  // narrow ramp drew the rim as a sawtooth).
  return smoothstep(NAV.maxSlope - 0.25, NAV.maxSlope + 0.25, slope);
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
  }
  // Fine texture calmed toward 1 (by keep), times the facet's shade and crack line.
  float facetDetail(float detail, vec4 cell, float keep, float jitter, float cracks) {
    float shade = 1.0 + (cell.x - 0.5) * 2.0 * jitter;
    float crack = 1.0 - cracks * (1.0 - smoothstep(0.0, 0.07, cell.w));
    return mix(1.0, detail, keep) * shade * crack;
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
  const lightTint = mountains?.light;
  const groundFacets = style.facets;
  const walk = style.walkable;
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
    shader.uniforms['uWarm'] = { value: new Color(lightTint?.warm ?? 0xffffff) };
    shader.uniforms['uCool'] = { value: new Color(lightTint?.cool ?? 0xffffff) };
    shader.uniforms['uLightTint'] = { value: lightTint?.strength ?? 0 };
    shader.uniforms['uGFacetSize'] = { value: groundFacets?.size ?? 1 };
    shader.uniforms['uGFacetTilt'] = { value: groundFacets?.tilt ?? 0 };
    shader.uniforms['uGFacetJitter'] = { value: groundFacets?.jitter ?? 0 };
    shader.uniforms['uGFacetCrack'] = { value: groundFacets?.cracks ?? 0 };
    shader.uniforms['uGFacetOn'] = { value: groundFacets ? 1 : 0 };
    shader.uniforms['uBlockRim'] = { value: walk?.rim ?? 0 };
    shader.uniforms['uBlockTint'] = { value: new Color(walk?.tint ?? 0x000000) };
    shader.uniforms['uBlockTintAmount'] = { value: walk?.tint !== undefined ? (walk.amount ?? 0.5) : 0 };
    shader.uniforms['uBlockRock'] = { value: walk?.rockFacets ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aBare;
         attribute float aRock;
         attribute float aBlocked;
         varying float vBlocked;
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
         vRock = aRock;
         vBlocked = aBlocked;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainPos;
         varying vec3 vTerrainNormal;
         varying float vBare;
         varying float vRock;
         varying float vBlocked;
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
         uniform vec3 uWarm;
         uniform vec3 uCool;
         uniform float uLightTint;
         uniform float uGFacetSize;
         uniform float uGFacetTilt;
         uniform float uGFacetJitter;
         uniform float uGFacetCrack;
         uniform float uGFacetOn;
         uniform float uBlockRim;
         uniform vec3 uBlockTint;
         uniform float uBlockTintAmount;
         uniform float uBlockRock;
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
           // Chiseled facets: big cells, each turned slightly toward or away
           // from the sun, with dark cracks between. Mountain rock (and
           // unwalkable ground, if the ground style says so) uses the
           // mountain's facets; the rest of the ground the ground style's.
           // Fine texture is calmed on facets: the facets carry the detail.
           float blocked = smoothstep(0.4, 0.6, vBlocked);
           float rockW = uFacetOn * smoothstep(0.15, 0.6, max(vRock, blocked * uBlockRock));
           float unsnowed = 1.0 - snowAmt * 0.8;
           if (rockW > 0.01) {
             vec4 cell = facetCell(vTerrainPos / uFacetSize);
             float w = rockW * unsnowed;
             detail = mix(detail, facetDetail(detail, cell, 0.45, uFacetJitter, uFacetCrack), w);
             gFacetTilt += (cell.xyz - 0.5) * 2.0 * uFacetTilt * w;
             gFacetAmount = max(gFacetAmount, w);
           }
           if (uGFacetOn > 0.5 && rockW < 0.99) {
             vec4 cell = facetCell(vTerrainPos / uGFacetSize);
             float w = (1.0 - rockW) * unsnowed;
             detail = mix(detail, facetDetail(detail, cell, 0.7, uGFacetJitter, uGFacetCrack), w);
             gFacetTilt += (cell.xyz - 0.5) * 2.0 * uGFacetTilt * w;
             gFacetAmount = max(gFacetAmount, w);
           }
           // Ground units can't walk on: optional tint, and a crisp dark rim
           // (constant on-screen width) where walkable ground ends.
           diffuseColor.rgb = mix(diffuseColor.rgb, uBlockTint, blocked * uBlockTintAmount);
           diffuseColor.rgb *= detail;
           if (uBlockRim > 0.0) {
             float rim = 1.0 - smoothstep(0.0, fwidth(vBlocked) * 2.2 + 1e-4, abs(vBlocked - 0.5));
             diffuseColor.rgb *= 1.0 - uBlockRim * rim;
           }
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
             // Tilt only along the surface: each facet turns a little toward
             // or away from the sun, so light and shade follow the light
             // instead of random cells going dark.
             vec3 n0 = normalize(vTerrainNormal);
             vec3 tilt = gFacetTilt - n0 * dot(gFacetTilt, n0);
             normal = normalize(normal + mat3(viewMatrix) * mat3(modelMatrix) * tilt);
           }
         }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         #if NUM_DIR_LIGHTS > 0
         // Mountain color temperature: faces toward the sun lean warm, faces
         // turned away lean cool blue-violet (stylized, not just darker gray).
         if (uLightTint > 0.0 && vRock > 0.01) {
           float lit = smoothstep(-0.15, 0.55, dot(normal, directionalLights[0].direction));
           // Hue shifts, not darkening: the lighting already shades the far
           // side, and a raw blue-gray multiplier is ~3x darker in linear space.
           const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
           // Normalizing exaggerates saturation, so only part of the shift is kept.
           vec3 warm = mix(vec3(1.0), uWarm / max(dot(uWarm, LUMA), 0.01), 0.7);
           vec3 cool = mix(vec3(1.0), uCool / max(dot(uCool, LUMA), 0.01), 0.45) * 0.92;
           vec3 tint = mix(cool, warm, lit);
           diffuseColor.rgb *= mix(vec3(1.0), tint, uLightTint * smoothstep(0.15, 0.6, vRock));
         }
         #endif`,
      );
  };
}

/**
 * How far the drawn ground sinks inside a cut (m): out of sight under what is cut into the mountain
 * there (the Mountain Face draws that ground itself), easing back to nothing at the cut's edges.
 * Colors and slopes still come from the true heights; walking is unchanged.
 */
function cutSink(cuts: readonly RockCut[], x: number, z: number): number {
  let sink = 0;
  for (const cut of cuts) {
    const dx = x - cut.x;
    const dz = z - cut.z;
    const c = Math.cos(cut.yaw);
    const s = Math.sin(cut.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const edge = Math.min(cut.halfW - Math.abs(lx), lz - cut.back, cut.front - lz);
    if (edge > 0) sink = Math.max(sink, 2.5 * Math.min(1, edge / 0.8));
  }
  return sink;
}
