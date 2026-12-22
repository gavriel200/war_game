/**
 * Wind for plants (user: "grass and fields moving in the wind… small life"):
 * a vertex-shader sway added to a material, stronger toward the top of each
 * model (its local height), with slow gusts rolling across the land. Costs
 * a few instructions per vertex; one shared time uniform, advanced once a
 * frame by `advanceWind`. The World Life pick sets the strength.
 */
import type { Material } from 'three';

const time = { value: 0 };
const strength = { value: 1 };

/** Advances the wind clock (seconds; call once a frame). */
export function advanceWind(dt: number): void {
  time.value += dt;
}

/** How hard the wind blows: 0 = still air (the World Life pick). */
export function setWindStrength(s: number): void {
  strength.value = s;
}

/**
 * Patches `material` (a copy used only by plants) to sway in the wind.
 * `amp` scales the bend: displacement = amp × height² × strength, so grass
 * (short) wants a big amp and trees (tall) a small one.
 */
export function swayInWind<T extends Material>(material: T, amp: number): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uWindTime'] = time;
    shader.uniforms['uWindStrength'] = strength;
    shader.uniforms['uWindAmp'] = { value: amp };
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        'uniform float uWindTime;\nuniform float uWindStrength;\nuniform float uWindAmp;\nvoid main() {',
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 windBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #else
            vec3 windBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif
          float windH = max(position.y, 0.0);
          float windBend = windH * windH * uWindAmp * uWindStrength;
          float windPhase = windBase.x * 0.21 + windBase.z * 0.17;
          float windGust = 0.55 + 0.45 * sin(uWindTime * 0.55 + windBase.x * 0.035 + windBase.z * 0.02);
          transformed.x += (sin(uWindTime * 1.9 + windPhase) * 0.7 + sin(uWindTime * 3.4 + windPhase * 1.7) * 0.3) * windBend * windGust;
          transformed.z += cos(uWindTime * 1.6 + windPhase * 1.3) * windBend * 0.45 * windGust;
        }`,
      );
  };
  material.customProgramCacheKey = () => `wind-${amp}`;
  return material;
}
