/**
 * Procedural texture for the ground overlay (roads, worn paths, trenches),
 * computed in the fragment shader from the world position, so it never
 * tiles visibly and needs no image files:
 * - worn path / dirt road: grain at two scales plus scattered pebbles;
 * - plank road: boards with dark seams, a tone per board, wood grain;
 * - stone road: cobbles (jittered cells) with dark grout and a tone each;
 * - trench: walls (told from the floor by their slope) and floor each get a
 *   color and a pattern from the chosen TrenchStyle.
 * Edges are eroded with noise so roads end organically, not in cell steps.
 * Which pattern a pixel gets comes from a per-cell code texture (the
 * SURFACES index), sampled without filtering.
 */
import type { Color, DataTexture, MeshLambertMaterial } from 'three';
import { SURFACES } from '../sim/config';

/** Road directions are kept in this many steps over half a turn (GroundOverlay writes them, the shader turns the boards by them). */
export const ROAD_DIRECTIONS = 16;

const CODE = (s: (typeof SURFACES)[number]): string => SURFACES.indexOf(s).toFixed(1);

const FRAGMENT_HELPERS = /* glsl */ `
  uniform sampler2D uCodes;
  uniform float uWobble;
  uniform float uEdging;
  uniform float uContrast;
  uniform float uTexel;
  uniform float uPlankAngle;
  uniform float uPlankAlong;
  uniform float uTidy;
  uniform vec3 uTrenchFloor;
  uniform vec3 uTrenchWall;
  uniform float uTrenchPattern;
  varying vec3 vGroundPos;
  varying float vDip;
  varying vec2 vDipDir;
  varying float vBank;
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
  {
    vec2 wp = vGroundPos.xz;
    // Meander: look the cell up a little off to the side, so outlines wander.
    vec2 wob = (vec2(gNoise(wp * 0.55), gNoise(wp * 0.55 + 7.3)) - 0.5) * 2.0 * uWobble * uTexel;
    vec2 uvw = vMapUv + wob;
    diffuseColor *= texture2D(map, uvw);
    vec2 codeTex = texture2D(uCodes, uvw).rg;
    float code = floor(codeTex.r * 255.0 + 0.5);
    // The road's direction here (steps of half a turn, see GroundOverlay.roadDirection).
    float roadAngle = floor(codeTex.g * 255.0 + 0.5) * 3.14159265 / ${ROAD_DIRECTIONS.toFixed(1)};
    float rawAlpha = diffuseColor.a;
    // Meters per screen pixel here: patterns finer than a few pixels fade out
    // and lines widen, so nothing shimmers or shifts as the camera turns.
    float px = length(fwidth(wp));
    float fine = 1.0 - smoothstep(0.012, 0.045, px);
    float grain = gNoise(wp * 6.0) * 0.6 + mix(0.5, gNoise(wp * 23.0), fine) * 0.4;
    float detail = 1.0;
    float trenchAlpha = -1.0;
    if (code == ${CODE('woodRoad')}) {
      // Boards 0.33 m wide, of uneven lengths, laid across the road (or along it,
      // uPlankAlong), turned a further uPlankAngle. pp.x runs across the boards.
      // Tidy boards: hand-laid seams (a slight wander, never ruler-straight), even tones, fine grain.
      float a = roadAngle + uPlankAngle + uPlankAlong * 1.5707963;
      vec2 u = vec2(cos(a), sin(a));
      vec2 pp = vec2(dot(wp, u), dot(wp, vec2(-u.y, u.x)));
      pp.x += (gNoise(pp * vec2(0.6, 0.9)) - 0.5) * 0.12 * uTidy;
      float board = floor(pp.x * 3.0);
      float fx = fract(pp.x * 3.0);
      float run = pp.y * 0.7 + gHash(vec2(board, 1.0)) * 4.0;
      float fz = fract(run);
      float sw = max(0.07, px * 4.5);
      float rw = max(0.02, px * 1.1);
      float seam = smoothstep(0.0, sw, fx) * smoothstep(1.0, 1.0 - sw, fx) * smoothstep(0.0, rw, fz);
      seam = mix(1.0, seam, 1.0 - smoothstep(0.03, 0.09, px));
      float tone = mix(0.82 + 0.3 * gHash(vec2(board, floor(run))), 0.93 + 0.12 * gHash(vec2(board, floor(run))), uTidy);
      float woodGrain = 1.0 - mix(0.1, 0.06, uTidy) * mix(0.5, gNoise(vec2(pp.x * 60.0, pp.y * 2.5)), 1.0 - smoothstep(0.004, 0.015, px));
      detail = mix(mix(0.42, 0.6, uTidy), 1.0, seam) * tone * woodGrain;
    } else if (code == ${CODE('stoneRoad')}) {
      vec3 c = gCobble(wp * 3.2);
      float ew = max(0.1, px * 3.2 * 1.6);
      float edge = mix(1.0, smoothstep(0.02, 0.02 + ew, c.y - c.x), 1.0 - smoothstep(0.04, 0.12, px) * 0.7);
      float dome = 1.0 - 0.25 * c.x;
      detail = mix(0.45, (0.85 + 0.3 * c.z) * dome, edge) * (0.94 + 0.1 * grain);
    } else if (code == ${CODE('trench')} || vDip > 0.03) {
      // (Any dug ground is trench, whatever its cell says: no square patches where ramps run out.)
      // Walls vs floor from the dig depth (0 at the rim, 1 on the floor); patterns
      // run along the wall (across the dig direction) and in courses by depth.
      float wall = 1.0 - smoothstep(0.8, 0.95, vDip);
      vec2 dd = length(vDipDir) > 1e-5 ? normalize(vDipDir) : vec2(1.0, 0.0);
      float along = dot(wp, vec2(-dd.y, dd.x));
      float hy = vDip * 0.75;
      // Inside: solid. Outside the rim: a bank of turned earth fading into the grass.
      float bankEdge = smoothstep(0.08, 0.32, vBank + (gNoise(wp * 3.0) - 0.5) * 0.3);
      trenchAlpha = max(smoothstep(0.0, 0.04, vDip), bankEdge * step(0.001, vBank));
      float floorD = 0.75 + 0.35 * grain;
      float wallD = 0.8 + 0.3 * grain;
      if (uTrenchPattern < 0.5) {
        // Earth: soil layers in the walls, clods on the floor.
        wallD = (0.82 + 0.16 * sin(hy * 38.0 + gNoise(wp * 2.0) * 4.0)) * (0.85 + 0.3 * gNoise(vec2(along * 9.0, hy * 20.0)));
        vec2 cell = floor(wp * 6.0);
        floorD *= 1.0 - 0.25 * step(0.78, gHash(cell)) * smoothstep(0.35, 0.1, length(fract(wp * 6.0) - 0.5));
      } else if (uTrenchPattern < 1.5) {
        // Planks: stacked boards with seams, a post every 1.2 m; duckboard slats on the floor.
        float row = fract(hy * 7.0);
        float post = smoothstep(0.06, 0.0, abs(fract(along / 1.2) - 0.5) - 0.44);
        wallD = mix(0.5, 0.88 + 0.22 * gHash(vec2(floor(hy * 7.0), floor(along * 0.8))), smoothstep(0.0, 0.08, row) * smoothstep(1.0, 0.92, row));
        wallD = mix(wallD, 0.55, post) * (0.92 + 0.08 * gNoise(vec2(along * 40.0, hy * 3.0)));
        float slat = fract((wp.x + wp.y) * 3.2);
        floorD = mix(0.35, 0.95 + 0.1 * gHash(vec2(floor((wp.x + wp.y) * 3.2), 2.0)), smoothstep(0.0, 0.12, slat) * smoothstep(1.0, 0.82, slat));
      } else if (uTrenchPattern < 2.5) {
        // Wattle: rods woven over and under upright stakes.
        float rowI = floor(hy * 14.0);
        float rod = fract(hy * 14.0);
        float weave = 0.5 + 0.5 * sin(along * 9.0 + mod(rowI, 2.0) * 3.14159);
        float stake = smoothstep(0.08, 0.0, abs(fract(along * 9.0 / 6.28318) - 0.5) - 0.42);
        wallD = (0.55 + 0.45 * sin(rod * 3.14159)) * (0.75 + 0.3 * weave);
        wallD = mix(wallD, 0.5, stake * 0.6);
        floorD = 0.7 + 0.4 * grain;
      } else if (uTrenchPattern < 3.5) {
        // Stone: flat stones in courses, gravel on the floor.
        vec3 c = gCobble(vec2(along * 2.6, hy * 6.0));
        wallD = mix(0.45, (0.82 + 0.3 * c.z) * (1.0 - 0.2 * c.x), smoothstep(0.03, 0.12, c.y - c.x));
        floorD = 0.78 + 0.32 * gHash(floor(wp * 16.0)) * (0.7 + 0.3 * grain);
      } else {
        // Mud: wet dark floor with shining puddles; walls with root streaks.
        float puddle = smoothstep(0.58, 0.66, gNoise(wp * 1.4 + 3.0));
        floorD = mix(0.7 + 0.25 * grain, 1.55 + 0.25 * gNoise(wp * 12.0), puddle);
        float roots = smoothstep(0.93, 1.0, gNoise(vec2(along * 3.0, hy * 1.5)) + 0.25 * gNoise(vec2(along * 25.0, hy * 25.0)));
        wallD = (0.8 + 0.3 * gNoise(vec2(along * 7.0, hy * 16.0))) * (1.0 - 0.35 * roots);
      }
      // Wall courses finer than a couple of pixels blur to their average
      // instead of stair-stepping (they ran ~10 rows down a 1 m wall).
      float rowsPerPx = max(fwidth(hy) * 14.0, fwidth(along) * 1.5);
      wallD = mix(0.8, wallD, 1.0 - smoothstep(0.18, 0.45, rowsPerPx));
      floorD = mix(0.85, floorD, fine);
      diffuseColor.rgb = mix(uTrenchFloor, uTrenchWall, wall);
      detail = mix(floorD, wallD, wall);
      // The bank (rim and just outside): loose dug earth with clods.
      float onBank = 1.0 - smoothstep(0.0, 0.08, vDip);
      vec3 spoil = mix(uTrenchWall, vec3(0.32, 0.22, 0.13), 0.55);
      diffuseColor.rgb = mix(diffuseColor.rgb, spoil, onBank);
      // Round clods (not square cells), fading out when too small to see.
      vec2 clodCell = floor(wp * 7.0);
      float clod = step(0.78, gHash(clodCell)) * smoothstep(0.32, 0.12, length(fract(wp * 7.0) - 0.5)) * fine;
      detail = mix(detail, (0.78 + 0.4 * grain) * (1.0 - 0.2 * clod), onBank);
    } else {
      // Dirt and worn paths (also the soft fringe around any surface).
      detail = 0.8 + 0.35 * grain;
      vec2 cell = floor(wp * 5.0);
      vec2 f = fract(wp * 5.0) - vec2(gHash(cell + 1.3), gHash(cell + 7.1)) * 0.6 - 0.2;
      if (gHash(cell) > 0.72) detail *= 1.0 + 0.35 * smoothstep(0.11, 0.05, length(f));
    }
    // Kerb / edge band just inside the outline (stone and plank roads).
    float band = smoothstep(0.42, 0.55, rawAlpha) * (1.0 - smoothstep(0.62, 0.8, rawAlpha));
    if (code == ${CODE('stoneRoad')}) detail = mix(detail, 0.62 + 0.25 * gHash(floor(wp * 4.0)), band * uEdging);
    if (code == ${CODE('woodRoad')}) detail = mix(detail, 0.55, band * uEdging);
    detail = mix(1.0, detail, uContrast);
    // Roads get a defined outline: a dark line right at the edge (with edging).
    bool road = code == ${CODE('dirtRoad')} || code == ${CODE('woodRoad')} || code == ${CODE('stoneRoad')};
    float outline = smoothstep(0.3, 0.42, rawAlpha) * (1.0 - smoothstep(0.48, 0.62, rawAlpha));
    if (road) detail *= 1.0 - 0.5 * outline * uEdging;
    diffuseColor.rgb *= detail;
    // Organic edges: wear the filtered alpha away with noise (less on roads with edging: crisper).
    float erode = gNoise(wp * 2.6) * 0.65 + mix(0.5, gNoise(wp * 9.0), 1.0 - smoothstep(0.03, 0.1, px)) * 0.35;
    float ragged = road ? mix(0.55, 0.22, uEdging) : 0.55;
    float lo = road ? mix(0.28, 0.34, uEdging) : 0.28;
    float hi = road ? mix(0.72, 0.46, uEdging) : 0.72;
    diffuseColor.a = smoothstep(lo, hi, diffuseColor.a + (erode - 0.5) * ragged) * step(0.01, diffuseColor.a);
    // Trenches end where the digging does: a clean rim along the dug contour.
    if (trenchAlpha >= 0.0) diffuseColor.a = trenchAlpha;
  }
`;

/** Adds the procedural ground detail to the overlay's material. */
export interface GroundDetailLook {
  /** Outline meander, in cells (0 = straight edges). */
  wobble: number;
  /** Strength of the kerb / edge-board band (0–1). */
  edging: number;
  /** How strongly the texture shows (1 = as designed). */
  contrast: number;
  /** Plank turn off the road's own direction (radians; 0 = boards straight across the road). */
  plankAngle: number;
  /** Boards run along the road instead of across it. */
  plankAlong: boolean;
  /** 0–1: rough boards → tidy hand-laid ones. */
  tidy: number;
  /** Trench floor and wall colors and pattern (TRENCH_PATTERNS index). */
  trench: { floor: Color; wall: Color; pattern: number };
}

export function applyGroundDetail(
  material: MeshLambertMaterial,
  codes: DataTexture,
  look: GroundDetailLook,
  cells: number,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uCodes'] = { value: codes };
    shader.uniforms['uWobble'] = { value: look.wobble };
    shader.uniforms['uEdging'] = { value: look.edging };
    shader.uniforms['uContrast'] = { value: look.contrast };
    shader.uniforms['uTexel'] = { value: 1 / cells };
    shader.uniforms['uPlankAngle'] = { value: look.plankAngle };
    shader.uniforms['uPlankAlong'] = { value: look.plankAlong ? 1 : 0 };
    shader.uniforms['uTidy'] = { value: look.tidy };
    shader.uniforms['uTrenchFloor'] = { value: look.trench.floor };
    shader.uniforms['uTrenchWall'] = { value: look.trench.wall };
    shader.uniforms['uTrenchPattern'] = { value: look.trench.pattern };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vGroundPos;\nattribute float aDip;\nattribute vec2 aDipDir;\nattribute float aBank;\nvarying float vDip;\nvarying vec2 vDipDir;\nvarying float vBank;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGroundPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvDip = aDip;\nvDipDir = aDipDir;\nvBank = aBank;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HELPERS}`)
      .replace('#include <map_fragment>', FRAGMENT_DETAIL);
  };
}
