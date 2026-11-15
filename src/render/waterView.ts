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

  constructor(spec: TerrainSpec, style: WaterStyle, range?: WaterRange) {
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
           uniform float uRipple;`,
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
             col = mix(col, vec3(0.96, 0.98, 1.0), foam);
             float alpha = mix(uOpacity.x, uOpacity.y, t) * smoothstep(0.0, 0.06, depth);
             alpha = max(alpha, foam * 0.85);
             diffuseColor = vec4(col, alpha);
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
