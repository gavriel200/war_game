/**
 * Fog of war, seen from one player: which land their units and buildings
 * see right now, and which they have ever seen. Render-side (the sim stays
 * the truth for everyone; an AI will get its own perception), refreshed a
 * few times a second on a 2 m grid, and drawn as a veil over the terrain
 * (`FogVeil`). `seen`/`explored` answer for views and the minimap.
 */
import {
  DataTexture,
  LinearFilter,
  type Mesh,
  Mesh as ThreeMesh,
  RGBAFormat,
  ShaderMaterial,
  Color,
} from 'three';
import { BUILDING_DEFS } from '../sim/config';
import { sharesSight } from '../sim/relations';
import type { PlayerId } from '../sim/types';
import { isInside, type World } from '../sim/world';
import type { FogStyle } from './catalog/fog';
import { unitSight } from '../sim/hawks';

/** Fog grid cell (m). */
export const FOG_CELL = 2;
/** How far a building sees (m); a watchtower sees further. */
const BUILDING_SIGHT = 10;
const TOWER_SIGHT = 20;
const REFRESH_SECONDS = 0.25;

export class FogOfWar {
  readonly size: number;
  readonly origin: number;
  /** 1 where seen now. */
  private readonly visible: Uint8Array;
  /** 1 where ever seen. */
  private readonly explored: Uint8Array;
  /** RGBA texture: R = seen now, G = explored. */
  readonly texture: DataTexture;
  private readonly data: Uint8Array;
  private since = Infinity;
  /** False: everything is seen (dev toggle). */
  enabled = true;

  constructor(
    halfSize: number,
    readonly player: PlayerId,
  ) {
    this.size = Math.ceil((halfSize * 2) / FOG_CELL);
    this.origin = -halfSize;
    const n = this.size * this.size;
    this.visible = new Uint8Array(n);
    this.explored = new Uint8Array(n);
    this.data = new Uint8Array(n * 4);
    this.texture = new DataTexture(this.data, this.size, this.size, RGBAFormat);
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearFilter;
    this.texture.needsUpdate = true;
  }

  /** Re-stamps sight from the player's units and buildings (a few times a second). */
  update(world: World, dt: number, force = false): void {
    this.since += dt;
    if (!force && this.since < REFRESH_SECONDS) return;
    this.since = 0;
    this.visible.fill(0);
    for (const u of world.units.values()) {
      if (!sharesSight(world, u.owner, this.player) || isInside(u)) continue;
      this.stamp(u.pos.x, u.pos.z, unitSight(u) + 2);
    }
    for (const b of world.buildings.values()) {
      if (!sharesSight(world, b.owner, this.player) || b.line) continue;
      const sight = b.kind === 'watchtower' && b.complete ? TOWER_SIGHT : BUILDING_SIGHT;
      this.stamp(b.pos.x, b.pos.z, sight + BUILDING_DEFS[b.kind].radius);
    }
    const d = this.data;
    for (let k = 0; k < this.visible.length; k++) {
      d[k * 4] = this.visible[k] ? 255 : 0;
      d[k * 4 + 1] = this.explored[k] ? 255 : 0;
    }
    this.texture.needsUpdate = true;
  }

  /**
   * Marks a disc as seen now (`now`) or only explored, and refreshes the
   * texture: for previews that show the fog without a world.
   */
  reveal(x: number, z: number, r: number, now: boolean): void {
    const keep = now ? null : new Uint8Array(this.visible);
    this.stamp(x, z, r);
    if (keep) this.visible.set(keep);
    for (let k = 0; k < this.visible.length; k++) {
      this.data[k * 4] = this.visible[k] ? 255 : 0;
      this.data[k * 4 + 1] = this.explored[k] ? 255 : 0;
    }
    this.texture.needsUpdate = true;
  }

  private codes: Uint8Array | null = null;

  /** Per cell: 2 seen now, 1 explored, 0 never seen (a shared array, refreshed on call). */
  cells(): Uint8Array {
    this.codes ??= new Uint8Array(this.visible.length);
    for (let k = 0; k < this.visible.length; k++)
      this.codes[k] = this.visible[k] ? 2 : this.explored[k] ? 1 : 0;
    return this.codes;
  }

  /** Whether the player sees (x, z) right now. */
  seen(x: number, z: number): boolean {
    if (!this.enabled) return true;
    const k = this.cell(x, z);
    return k >= 0 && this.visible[k] === 1;
  }

  /** The land ever seen, as a copy (for a saved game). */
  exploredCells(): Uint8Array {
    return this.explored.slice();
  }

  /** Back to a saved game's explored land (ignored if the grid size differs). */
  restoreExplored(cells: Uint8Array): void {
    if (cells.length === this.explored.length) this.explored.set(cells);
  }

  /** Whether the player has ever seen (x, z). */
  wasSeen(x: number, z: number): boolean {
    if (!this.enabled) return true;
    const k = this.cell(x, z);
    return k >= 0 && this.explored[k] === 1;
  }

  private cell(x: number, z: number): number {
    const i = Math.floor((x - this.origin) / FOG_CELL);
    const j = Math.floor((z - this.origin) / FOG_CELL);
    if (i < 0 || j < 0 || i >= this.size || j >= this.size) return -1;
    return j * this.size + i;
  }

  private stamp(x: number, z: number, r: number): void {
    const ci = (x - this.origin) / FOG_CELL;
    const cj = (z - this.origin) / FOG_CELL;
    const rc = r / FOG_CELL;
    const i0 = Math.max(0, Math.floor(ci - rc));
    const i1 = Math.min(this.size - 1, Math.ceil(ci + rc));
    const j0 = Math.max(0, Math.floor(cj - rc));
    const j1 = Math.min(this.size - 1, Math.ceil(cj + rc));
    const r2 = rc * rc;
    for (let j = j0; j <= j1; j++) {
      const dz = j + 0.5 - cj;
      for (let i = i0; i <= i1; i++) {
        const dx = i + 0.5 - ci;
        if (dx * dx + dz * dz > r2) continue;
        const k = j * this.size + i;
        this.visible[k] = 1;
        this.explored[k] = 1;
      }
    }
  }
}

/**
 * The veil: a copy of the terrain mesh drawn just above it, its opacity from
 * the fog texture (seen = clear, explored = `style.explored`, never seen =
 * `style.unexplored`), with soft edges and an optional drifting texture.
 */
export function createFogVeil(terrain: Mesh, fog: FogOfWar, style: FogStyle): ThreeMesh {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      fogMap: { value: fog.texture },
      origin: { value: fog.origin },
      extent: { value: fog.size * FOG_CELL },
      color: { value: new Color(style.color) },
      exploredColor: { value: new Color(style.exploredColor ?? style.color) },
      exploredAlpha: { value: style.explored },
      unexploredAlpha: { value: style.unexplored },
      softness: { value: style.softness / fog.size },
      drift: { value: style.drift },
      time: { value: 0 },
      enabled: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorld;
      void main() {
        // Terrain vertices are in world x/z already (the lab moves its turntable, so use them, not
        // modelMatrix). Lifted 1.3 m so grass and small rocks stay under the veil.
        vWorld = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, 1.3, 0.0), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D fogMap;
      uniform float origin, extent, exploredAlpha, unexploredAlpha, softness, drift, time, enabled;
      uniform vec3 color, exploredColor;
      varying vec2 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        if (enabled < 0.5) discard;
        vec2 uv = (vWorld - origin) / extent;
        // A small blur: the average of five taps, for soft edges.
        vec2 s = vec2(softness);
        vec2 f = texture2D(fogMap, uv).rg * 0.4
          + texture2D(fogMap, uv + vec2(s.x, 0.0)).rg * 0.15 + texture2D(fogMap, uv - vec2(s.x, 0.0)).rg * 0.15
          + texture2D(fogMap, uv + vec2(0.0, s.y)).rg * 0.15 + texture2D(fogMap, uv - vec2(0.0, s.y)).rg * 0.15;
        float known = smoothstep(0.1, 0.9, f.g);
        float a = mix(unexploredAlpha, exploredAlpha, known);
        a *= 1.0 - smoothstep(0.15, 0.85, f.r);
        if (drift > 0.0) {
          float n = noise(vWorld * 0.06 + vec2(time * 0.02, time * 0.013)) * 0.6 + noise(vWorld * 0.17 - time * 0.03) * 0.4;
          a *= mix(1.0, 0.75 + n * 0.5, drift);
        }
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(color, exploredColor, known), clamp(a, 0.0, 1.0));
      }`,
  });
  const veil = new ThreeMesh(terrain.geometry, material);
  veil.renderOrder = 5;
  veil.frustumCulled = false;
  return veil;
}

/** Advances the veil's drift and shows or hides it with the dev toggle. */
export function updateFogVeil(veil: ThreeMesh, fog: FogOfWar, time: number): void {
  const m = veil.material as ShaderMaterial;
  const uniforms = m.uniforms as Record<string, { value: number }>;
  if (uniforms['time']) uniforms['time'].value = time;
  if (uniforms['enabled']) uniforms['enabled'].value = fog.enabled ? 1 : 0;
}
