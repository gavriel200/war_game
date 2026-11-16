/**
 * Procedural texture for the ground overlay (roads, worn paths, trenches),
 * computed in the fragment shader from the world position, so it never
 * tiles visibly and needs no image files:
 * - worn path / dirt road: grain at two scales plus scattered pebbles;
 * - plank road: boards with dark seams, a tone per board, wood grain;
 * - stone road: cobbles (jittered cells) with dark grout and a tone each;
 * - trench: churned dark earth.
 * Edges are eroded with noise so roads end organically, not in cell steps.
 * Which pattern a pixel gets comes from a per-cell code texture (the
 * SURFACES index), sampled without filtering.
 */
import type { DataTexture, MeshLambertMaterial } from 'three';
import { SURFACES } from '../sim/config';

const CODE = (s: (typeof SURFACES)[number]): string => SURFACES.indexOf(s).toFixed(1);

const FRAGMENT_HELPERS = /* glsl */ `
  uniform sampler2D uCodes;
  varying vec3 vGroundPos;
  float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Cobbles: distance to nearest and second-nearest jittered cell center, and the nearest cell's id.
  vec3 gCobble(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    float id = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = vec2(gHash(i + g), gHash(i + g + 17.3)) * 0.75 + 0.125;
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; id = gHash(i + g + 3.1); }
        else if (d < d2) { d2 = d; }
      }
    }
    return vec3(d1, d2, id);
  }
`;

const FRAGMENT_DETAIL = /* glsl */ `
  #include <map_fragment>
  {
    float code = floor(texture2D(uCodes, vMapUv).r * 255.0 + 0.5);
    vec2 wp = vGroundPos.xz;
    float grain = gNoise(wp * 6.0) * 0.6 + gNoise(wp * 23.0) * 0.4;
    float detail = 1.0;
    if (code == ${CODE('woodRoad')}) {
      // Boards across x, 0.33 m wide, of uneven lengths.
      float board = floor(wp.x * 3.0);
      float fx = fract(wp.x * 3.0);
      float run = wp.y * 0.7 + gHash(vec2(board, 1.0)) * 4.0;
      float fz = fract(run);
      float seam = smoothstep(0.0, 0.07, fx) * smoothstep(1.0, 0.93, fx) * smoothstep(0.0, 0.02, fz);
      float tone = 0.82 + 0.3 * gHash(vec2(board, floor(run)));
      float woodGrain = 0.9 + 0.1 * gNoise(vec2(wp.x * 60.0, wp.y * 2.5));
      detail = mix(0.42, 1.0, seam) * tone * woodGrain;
    } else if (code == ${CODE('stoneRoad')}) {
      vec3 c = gCobble(wp * 3.2);
      float edge = smoothstep(0.02, 0.12, c.y - c.x);
      float dome = 1.0 - 0.25 * c.x;
      detail = mix(0.45, (0.85 + 0.3 * c.z) * dome, edge) * (0.94 + 0.1 * grain);
    } else if (code == ${CODE('trench')}) {
      detail = 0.65 + 0.45 * grain;
    } else {
      // Dirt and worn paths (also the soft fringe around any surface).
      detail = 0.8 + 0.35 * grain;
      vec2 cell = floor(wp * 5.0);
      vec2 f = fract(wp * 5.0) - vec2(gHash(cell + 1.3), gHash(cell + 7.1)) * 0.6 - 0.2;
      if (gHash(cell) > 0.72) detail *= 1.0 + 0.35 * smoothstep(0.11, 0.05, length(f));
    }
    diffuseColor.rgb *= detail;
    // Organic edges: wear the filtered alpha away with noise.
    float erode = gNoise(wp * 2.6) * 0.65 + gNoise(wp * 9.0) * 0.35;
    diffuseColor.a = smoothstep(0.28, 0.72, diffuseColor.a + (erode - 0.5) * 0.55) * step(0.01, diffuseColor.a);
  }
`;

/** Adds the procedural ground detail to the overlay's material. */
export function applyGroundDetail(material: MeshLambertMaterial, codes: DataTexture): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uCodes'] = { value: codes };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGroundPos = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HELPERS}`)
      .replace('#include <map_fragment>', FRAGMENT_DETAIL);
  };
}
