/**
 * Minimap (bottom-right): shaded terrain in the game's colors, resources,
 * buildings and units in team color, and the camera's view outline.
 * Left-click/drag moves the camera; right-click sends selected units there.
 * World x maps to the right, world z downward (north up).
 */
import { Color } from 'three';
import type { ActiveDesign } from '../design/design';
import { groundColor, type Relief } from '../render/terrainStyle';
import { smoothstep } from '../sim/core/math';
import type { Vec2 } from '../sim/core/vec2';
import { BUILDING_DEFS, RESOURCE_NODE_DEFS } from '../sim/config';
import { terrainHeight, waterDepthOver } from '../sim/terrain';
import type { EntityId, PlayerId } from '../sim/types';
import type { Alert } from './alerts';
import { getPlayer, type World } from '../sim/world';

const CSS_SIZE = 168;
/** Base terrain image resolution (pixels per side). */
const BASE_RES = 160;
const REFRESH_SECONDS = 0.1;

export interface MinimapEvents {
  /** Center the camera on a world position. */
  onNavigate: (pos: Vec2) => void;
  /** Right-click: order the selected units to this world position. */
  onCommand: (pos: Vec2) => void;
}

export interface MinimapFrame {
  world: World;
  selectedUnits: ReadonlySet<EntityId>;
  /** Camera footprint on the ground (4 corners, world x/z). */
  view: readonly Vec2[];
  /** Where you're under attack (pulsing red). */
  alerts: readonly Alert[];
  /** Game clock (s), for the pulse. */
  time: number;
  /** The local player: enemy units near an alert are drawn ringed in red. */
  localPlayer: PlayerId;
  /** Fog of war: unexplored land dark, explored land dimmed, enemies out of sight hidden. */
  fog?: MinimapFog;
}

/** What the minimap needs of the fog (render/fogOfWar.ts). */
export interface MinimapFog {
  readonly enabled: boolean;
  readonly size: number;
  readonly origin: number;
  seen(x: number, z: number): boolean;
  wasSeen(x: number, z: number): boolean;
  /** Per cell: 2 seen now, 1 explored, 0 never seen. */
  cells(): Uint8Array;
}

export class Minimap {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly scale: number;
  /** Half-size of the playable area the minimap shows (m). */
  private readonly half: number;
  private sinceDraw = Infinity;
  private dragging = false;

  constructor(
    container: HTMLElement,
    world: World,
    design: ActiveDesign,
    private readonly events: MinimapEvents,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'minimap';
    this.canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CSS_SIZE * dpr;
    this.canvas.height = CSS_SIZE * dpr;
    this.canvas.style.width = `${CSS_SIZE}px`;
    this.canvas.style.height = `${CSS_SIZE}px`;
    this.root.appendChild(this.canvas);
    container.appendChild(this.root);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.half = world.terrain.playableHalfSize;
    this.scale = this.canvas.width / (this.half * 2);
    this.base = renderTerrain(world, design);

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0) {
        this.dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        this.events.onNavigate(this.toWorld(e));
      } else if (e.button === 2) {
        this.events.onCommand(this.toWorld(e));
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) this.events.onNavigate(this.toWorld(e));
    });
    this.canvas.addEventListener('pointerup', () => (this.dragging = false));
  }

  update(dt: number, f: MinimapFrame): void {
    this.sinceDraw += dt;
    if (this.sinceDraw < REFRESH_SECONDS) return;
    this.sinceDraw = 0;
    this.draw(f);
  }

  private draw(f: MinimapFrame): void {
    const { ctx } = this;
    const size = this.canvas.width;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base, 0, 0, size, size);

    // Resources.
    for (const node of f.world.nodes.values()) {
      const p = this.toMap(node.pos);
      if (node.kind === 'tree') {
        ctx.fillStyle = node.felled ? '#6b4a2f' : '#1d4a2a';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else if (RESOURCE_NODE_DEFS[node.kind].loose) {
        ctx.fillStyle =
          node.kind === 'goldPile' ? '#f2c23a' : node.kind === 'woodPile' ? '#8a6038' : '#bdb8ae';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else {
        ctx.fillStyle = node.kind === 'goldDeposit' ? '#f2c23a' : '#d8d4cc';
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
        ctx.strokeStyle = '#5a5650';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - 2.5, p.y - 2.5, 5, 5);
      }
    }

    // Buildings.
    for (const b of f.world.buildings.values()) {
      if (b.line) continue; // road sites: too thin to matter here
      const p = this.toMap(b.pos);
      // Square scaled to the building; construction sites are see-through.
      const half = Math.max(3, BUILDING_DEFS[b.kind].radius * this.scale * 0.8);
      ctx.globalAlpha = b.complete ? 1 : 0.45;
      ctx.fillStyle = hex(getPlayer(f.world, b.owner).color);
      ctx.fillRect(p.x - half, p.y - half, half * 2, half * 2);
      ctx.strokeStyle = '#fff6dc';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - half, p.y - half, half * 2, half * 2);
      ctx.globalAlpha = 1;
    }

    // Units (selected ones get a white ring); enemies only where you see them.
    for (const u of f.world.units.values()) {
      if (f.fog && u.owner !== f.localPlayer && !f.fog.seen(u.pos.x, u.pos.z)) continue;
      const p = this.toMap(u.pos);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = hex(getPlayer(f.world, u.owner).color, 1.25);
      ctx.fill();
      ctx.lineWidth = f.selectedUnits.has(u.id) ? 2 : 1;
      ctx.strokeStyle = f.selectedUnits.has(u.id) ? '#ffffff' : 'rgba(0,0,0,0.6)';
      ctx.stroke();
    }

    if (f.fog?.enabled) this.drawFog(f.fog);

    // Alerts: a red ring pulsing outward from each fight, with a solid core.
    for (const a of f.alerts) {
      const p = this.toMap(a.pos);
      const phase = (f.time * 1.2 + a.id * 0.37) % 1;
      const big = a.kind === 'attack' ? 1 : 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (6 + phase * 16) * big * (this.canvas.width / 336), 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(235, 60, 40, ${(1 - phase) * 0.9})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5 * big, 0, Math.PI * 2);
      ctx.fillStyle = a.kind === 'attack' ? 'rgba(235, 60, 40, 0.85)' : 'rgba(255, 120, 40, 0.95)';
      ctx.fill();
    }
    // Enemy units get a red ring so a raid band stands out from your own people.
    for (const u of f.world.units.values()) {
      if (u.owner === f.localPlayer || u.kind === 'horse') continue;
      if (f.fog && !f.fog.seen(u.pos.x, u.pos.z)) continue;
      const p = this.toMap(u.pos);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(235, 60, 40, 0.95)';
      ctx.stroke();
    }

    // Camera view outline.
    if (f.view.length === 4) {
      ctx.beginPath();
      f.view.forEach((v, i) => {
        const p = this.toMap(v);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.9)';
      ctx.stroke();
    }
  }

  private fogCanvas: HTMLCanvasElement | null = null;

  /** Darkens never-seen land and dims land out of sight (drawn over the map, under alerts). */
  private drawFog(fog: MinimapFog): void {
    const n = fog.size;
    if (!this.fogCanvas || this.fogCanvas.width !== n) {
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = n;
      this.fogCanvas.height = n;
    }
    const fctx = this.fogCanvas.getContext('2d');
    if (!fctx) return;
    const img = fctx.createImageData(n, n);
    const cells = fog.cells();
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k] ?? 0;
      img.data[k * 4 + 3] = c === 2 ? 0 : c === 1 ? 110 : 235;
      img.data[k * 4] = 10;
      img.data[k * 4 + 1] = 12;
      img.data[k * 4 + 2] = 18;
    }
    fctx.putImageData(img, 0, 0);
    // The fog grid spans [origin, origin + size*cell]; the map spans [-half, half].
    const cell = (-fog.origin * 2) / n;
    const a = this.toMap({ x: fog.origin, z: fog.origin });
    const span = n * cell * this.scale;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.drawImage(this.fogCanvas, a.x, a.y, span, span);
  }

  private toMap(p: Vec2): { x: number; y: number } {
    const h = this.half;
    return { x: (p.x + h) * this.scale, y: (p.z + h) * this.scale };
  }

  private toWorld(e: PointerEvent): Vec2 {
    const r = this.canvas.getBoundingClientRect();
    const h = this.half;
    return {
      x: ((e.clientX - r.left) / r.width) * 2 * h - h,
      z: ((e.clientY - r.top) / r.height) * 2 * h - h,
    };
  }
}

/** Shaded terrain image using the game's ground, mountain and water colors. */
function renderTerrain(world: World, design: ActiveDesign): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BASE_RES;
  canvas.height = BASE_RES;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const image = ctx.createImageData(BASE_RES, BASE_RES);
  const spec = world.terrain;
  const half = spec.playableHalfSize;
  const step = (half * 2) / BASE_RES;
  const color = new Color();
  const water = new Color();
  const shallow = new Color(design.water.shallow);
  const deep = new Color(design.water.deep);
  const relief: Relief = { slope: 0, hollow: 0, waterDepth: 0 };

  for (let py = 0; py < BASE_RES; py++) {
    for (let px = 0; px < BASE_RES; px++) {
      const x = -half + (px + 0.5) * step;
      const z = -half + (py + 0.5) * step;
      const h = terrainHeight(spec, x, z);
      const hx = terrainHeight(spec, x + step, z);
      const hz = terrainHeight(spec, x, z + step);
      relief.slope = Math.hypot(hx - h, hz - h) / step;
      const depth = waterDepthOver(spec, x, z, h);
      relief.waterDepth = depth;
      groundColor(spec, design.ground, x, z, h, color, relief, design.mountains);
      if (depth > 0) {
        water.lerpColors(shallow, deep, smoothstep(0, design.water.deepAt, depth));
        color.lerp(water, 0.85);
      }
      // Hill shading: light from the north-west.
      const shade = 1 + (h - hx + (h - hz)) * 0.35;
      color.multiplyScalar(Math.min(1.3, Math.max(0.6, shade)));
      const o = (py * BASE_RES + px) * 4;
      image.data[o] = Math.round(Math.min(1, color.r) ** (1 / 2.2) * 255);
      image.data[o + 1] = Math.round(Math.min(1, color.g) ** (1 / 2.2) * 255);
      image.data[o + 2] = Math.round(Math.min(1, color.b) ** (1 / 2.2) * 255);
      image.data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function hex(color: number, brighten = 1): string {
  const c = new Color(color).multiplyScalar(brighten);
  return `#${c.getHexString()}`;
}
