/**
 * River water surface: a ribbon that follows the river centerline at the
 * sim's water level. Each vertex is colored and faded by the real water depth
 * below it (clear and light at fords and edges, dark in the channel), with a
 * foam band at the shore and gentle animated ripples.
 */
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial } from 'three';
import { smoothstep } from '../sim/core/math';
import { riverCenterZ, riverSurface, terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { WaterStyle } from './catalog/water';

const STEP_X = 0.75;
const ACROSS = 14;
const FOAM = new Color(0xf4f8fa);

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
    const columns = Math.ceil((maxX - minX) / STEP_X) + 1;
    const half = spec.river.halfWidth * 1.25;

    const positions = new Float32Array(columns * (ACROSS + 1) * 3);
    const colors = new Float32Array(columns * (ACROSS + 1) * 4);
    const shallow = new Color(style.shallow);
    const deep = new Color(style.deep);
    const c = new Color();
    let v = 0;
    for (let i = 0; i < columns; i++) {
      const x = minX + i * STEP_X;
      const center = riverCenterZ(spec, x);
      const slope = riverCenterZ(spec, x + 0.5) - riverCenterZ(spec, x - 0.5);
      const stretch = Math.sqrt(1 + slope * slope);
      const surface = riverSurface(spec, x);
      for (let j = 0; j <= ACROSS; j++) {
        const z = center + (j / ACROSS - 0.5) * 2 * half * stretch;
        const depth = surface - terrainHeight(spec, x, z);
        positions.set([x, surface + 0.03, z], v * 3);
        c.lerpColors(shallow, deep, smoothstep(0, style.deepAt, depth));
        const foam = style.foam * (1 - smoothstep(0.02, 0.18, depth)) * (depth > -0.05 ? 1 : 0);
        c.lerp(FOAM, foam);
        const alpha =
          depth <= 0
            ? 0
            : style.opacity[0] + (style.opacity[1] - style.opacity[0]) * smoothstep(0, style.deepAt, depth);
        colors.set([c.r, c.g, c.b, Math.max(alpha, foam * 0.9)], v * 4);
        v++;
      }
    }

    const index: number[] = [];
    for (let i = 0; i < columns - 1; i++) {
      for (let j = 0; j < ACROSS; j++) {
        const a = i * (ACROSS + 1) + j;
        const b = a + ACROSS + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 4));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const material = new MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      roughness: 0.12,
      metalness: 0.05,
    });
    const ripple = style.ripple;
    material.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = this.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           objectNormal += vec3(
             cos(position.x * 1.1 + uTime * 1.7) * ${(0.12 * ripple).toFixed(3)},
             0.0,
             cos(position.z * 1.4 - uTime * 1.3) * ${(0.1 * ripple).toFixed(3)});`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.y += (sin(position.x * 0.9 + uTime * 1.6) * 0.025
                           + sin(position.z * 1.3 - uTime * 1.1) * 0.02) * ${ripple.toFixed(3)};`,
        );
    };

    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'water';
  }

  update(time: number): void {
    this.time.value = time;
  }
}
