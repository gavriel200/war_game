/**
 * River water. A fine ribbon follows the river at the sim's water level; its
 * look is computed per pixel from a baked water-depth map (one texel every
 * ~0.3 m), so the shoreline is a smooth curve instead of mesh steps:
 * color fades from shallow to deep, a wobbling foam band hugs the shore,
 * subtle flowing light moves over the surface, and ripples animate.
 */
import type { BufferAttribute } from 'three';
import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RedFormat,
  Color,
  Vector2,
  ClampToEdgeWrapping,
} from 'three';
import { riverCenterZ, riverSurface, terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { WaterStyle } from './catalog/water';

const STEP_X = 0.5;
const ACROSS = 24;
/** Depth map resolution (m per texel). */
const TEXEL = 0.3;
/** Encoded depth range: -DRY .. MAX-DRY meters. */
const DRY = 0.6;
const RANGE = 3.6;

export interface WaterRange {
  minX: number;
  maxX: number;
}

export class WaterView {
  readonly mesh: Mesh;
  private readonly time = { value: 0 };

  /** `spec` must have a river (callers skip water on maps without one). */
  constructor(spec: TerrainSpec, style: WaterStyle, range?: WaterRange) {
    if (!spec.river) throw new Error('WaterView needs a map with a river');
    const minX = range?.minX ?? -spec.size / 2;
    const maxX = range?.maxX ?? spec.size / 2;
    const half = spec.river.halfWidth * 1.3;

    // ---- ribbon geometry along the river
    const columns = Math.ceil((maxX - minX) / STEP_X) + 1;
    const plane = new PlaneGeometry(1, 1, columns - 1, ACROSS);
    const pos = plane.getAttribute('position') as BufferAttribute;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let j = 0; j <= ACROSS; j++) {
      for (let i = 0; i < columns; i++) {
        const x = minX + i * STEP_X;
        const center = riverCenterZ(spec, x);
        const slope = riverCenterZ(spec, x + 0.5) - riverCenterZ(spec, x - 0.5);
        const z = center + (j / ACROSS - 0.5) * 2 * half * Math.sqrt(1 + slope * slope);
        pos.setXYZ(j * columns + i, x, riverSurface(spec, x) + 0.03, z);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
    plane.computeVertexNormals();
    plane.computeBoundingSphere();

    // ---- baked depth map over the ribbon's bounds
    const width = Math.ceil((maxX - minX) / TEXEL) + 1;
    const height = Math.ceil((maxZ - minZ) / TEXEL) + 1;
    const data = new Uint8Array(width * height);
    for (let ty = 0; ty < height; ty++) {
      const z = minZ + ty * TEXEL;
      for (let tx = 0; tx < width; tx++) {
        const x = minX + tx * TEXEL;
        const depth = riverSurface(spec, x) - terrainHeight(spec, x, z);
        data[ty * width + tx] = Math.round(Math.min(1, Math.max(0, (depth + DRY) / RANGE)) * 255);
      }
    }
    const depthMap = new DataTexture(data, width, height, RedFormat);
    depthMap.magFilter = LinearFilter;
    depthMap.minFilter = LinearFilter;
    depthMap.wrapS = ClampToEdgeWrapping;
    depthMap.wrapT = ClampToEdgeWrapping;
    depthMap.needsUpdate = true;

    // ---- material: standard lighting, per-pixel water look
    const material = new MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      roughness: 0.08,
      metalness: 0.1,
      side: DoubleSide,
    });
    const uniforms = {
      uTime: this.time,
      uDepth: { value: depthMap },
      uRegionMin: { value: new Vector2(minX, minZ) },
      uRegionSize: { value: new Vector2((width - 1) * TEXEL, (height - 1) * TEXEL) },
      uShallow: { value: new Color(style.shallow) },
      uDeep: { value: new Color(style.deep) },
      uDeepAt: { value: style.deepAt },
      uOpacity: { value: new Vector2(style.opacity[0], style.opacity[1]) },
      uFoam: { value: style.foam },
      uRipple: { value: style.ripple },
      uTexture: { value: style.texture ?? 0 },
      uCaustics: { value: style.caustics ?? 0 },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nuniform float uRipple;\nvarying vec3 vWaterPos;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           objectNormal += vec3(cos(position.x * 1.1 + uTime * 1.7) * 0.12 * uRipple, 0.0,
                                cos(position.z * 1.4 - uTime * 1.3) * 0.1 * uRipple);`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.y += (sin(position.x * 0.9 + uTime * 1.6) * 0.025
                           + sin(position.z * 1.3 - uTime * 1.1) * 0.02) * uRipple;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          // Mesh-local position (= map coordinates): stays correct when the
          // mesh is moved, e.g. in the Design Lab's centered previews.
          '#include <worldpos_vertex>\nvWaterPos = transformed;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWaterPos;
           uniform float uTime;
           uniform sampler2D uDepth;
           uniform vec2 uRegionMin;
           uniform vec2 uRegionSize;
           uniform vec3 uShallow;
           uniform vec3 uDeep;
           uniform float uDeepAt;
           uniform vec2 uOpacity;
           uniform float uFoam;
           uniform float uRipple;
           uniform float uTexture;
           uniform float uCaustics;
           float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
           float wNoise(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             vec2 u = f * f * (3.0 - 2.0 * f);
             return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
                        mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x), u.y);
           }
           // Ripples stretched across the flow (the river runs along x).
           float wRipples(vec2 p) {
             return wNoise(vec2(p.x * 1.3 - uTime * 0.9, p.y * 2.6)) * 0.6
                  + wNoise(vec2(p.x * 3.1 - uTime * 1.7, p.y * 4.6 + 3.0)) * 0.4;
           }
           // Thin bright lines where two drifting noise fields cross.
           float wCaustic(vec2 p) {
             float a = wNoise(p * 1.7 + vec2(uTime * 0.45, uTime * 0.3));
             float b = wNoise(p * 2.2 - vec2(uTime * 0.35, -uTime * 0.25) + 7.0);
             float v = clamp(1.0 - abs(a - b) * 5.0, 0.0, 1.0);
             return v * v * v;
           }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             vec2 uv = (vWaterPos.xz - uRegionMin) / uRegionSize;
             float depth = texture2D(uDepth, uv).r * ${RANGE.toFixed(2)} - ${DRY.toFixed(2)};
             float t = smoothstep(0.0, uDeepAt, depth);
             vec3 col = mix(uShallow, uDeep, t);
             // Soft flowing light on the surface.
             float flow = sin(vWaterPos.x * 0.8 + uTime * 1.3 + sin(vWaterPos.z * 1.2) * 1.4)
                        * sin(vWaterPos.z * 1.6 - uTime * 0.8 + vWaterPos.x * 0.35);
             col += vec3(0.045) * flow * uRipple * (1.0 - 0.5 * t);
             // Thin foam line at the waterline, edge wobbling over time
             // (narrow, so wide shallow fords stay clear rather than milky).
             float wob = sin(vWaterPos.x * 2.3 + uTime * 1.2) * 0.015 + sin(vWaterPos.z * 3.1 - uTime) * 0.015;
             float wet = smoothstep(-0.01, 0.025, depth);
             float foam = uFoam * (1.0 - smoothstep(0.015, 0.1, depth + wob)) * wet;
             // Surface texture: darker troughs and lighter crests flowing downstream,
             // plus long light streaks along the current.
             float rip = wRipples(vWaterPos.xz);
             col *= 1.0 + (rip - 0.5) * 0.32 * uTexture;
             float streak = smoothstep(0.66, 0.86, wNoise(vec2(vWaterPos.x * 0.45 - uTime * 1.1, vWaterPos.z * 5.5)));
             col += vec3(0.09) * streak * uTexture * (0.4 + 0.6 * t);
             // Caustics dance over the shallows (fade out with depth).
             float caustic = wCaustic(vWaterPos.xz) * uCaustics * (1.0 - t) * smoothstep(0.02, 0.15, depth);
             col += vec3(0.16, 0.19, 0.17) * caustic;
             col = mix(col, vec3(0.96, 0.98, 1.0), foam);
             float alpha = mix(uOpacity.x, uOpacity.y, t) * smoothstep(0.0, 0.06, depth);
             alpha = max(alpha, foam * 0.85);
             alpha = min(1.0, alpha + (caustic * 0.35 + streak * 0.15 * uTexture) * smoothstep(0.0, 0.06, depth));
             diffuseColor = vec4(col, alpha);
           }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           if (uTexture > 0.0) {
             // Per-pixel ripple normals for small moving glints of sunlight.
             vec2 p = vWaterPos.xz;
             float e = 0.08;
             float dx = wRipples(p + vec2(e, 0.0)) - wRipples(p - vec2(e, 0.0));
             float dz = wRipples(p + vec2(0.0, e)) - wRipples(p - vec2(0.0, e));
             vec3 bump = mat3(viewMatrix) * vec3(-dx, 0.0, -dz) * (1.6 * uTexture);
             normal = normalize(normal + bump);
           }`,
        );
    };

    this.mesh = new Mesh(plane, material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'water';
  }

  update(time: number): void {
    this.time.value = time;
  }
}
