/**
 * Paints the strategic map (ui/strategicMap.ts) in a picked style
 * (catalog/mapStyles.ts): land, roads, forests, deposits, walls, buildings,
 * units, fog, fights and the camera's view, through a MapTransform. The land
 * and the roads are cached images (roads redrawn when the ground changes);
 * everything that moves is drawn each frame, a few thousand canvas calls.
 */
import { Color } from 'three';
import type { ActiveDesign } from '../design/design';
import type { MapStyle } from '../render/catalog/mapStyles';
import { groundColor, type Relief } from '../render/terrainStyle';
import { smoothstep } from '../sim/core/math';
import type { Vec2 } from '../sim/core/vec2';
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, SURFACES } from '../sim/config';
import { terrainHeight, waterDepthOver } from '../sim/terrain';
import type { Building, BuildingKind, EntityId, PlayerId } from '../sim/types';
import { getPlayer, type World } from '../sim/world';
import type { Alert } from './alerts';
import { buildingName } from './describe';
import { type MapTransform, worldToScreen } from './mapTransform';
import type { MinimapFog } from './minimap';

/** Land image resolution (pixels per side). */
const LAND_RES = 512;
/** Height step between contour lines (m). */
const CONTOUR_STEP = 1.6;
/** Names show from this zoom (px per meter). */
const LABEL_SCALE = 7;

export interface MapScene {
  world: World;
  localPlayer: PlayerId;
  selected: ReadonlySet<EntityId>;
  hover: { kind: 'unit' | 'building' | 'node'; id: EntityId } | null;
  /** The 3D camera's footprint (4 corners), when there is one to show. */
  view: readonly Vec2[];
  alerts: readonly Alert[];
  /** Game clock (s), for pulses. */
  time: number;
  fog?: MinimapFog | undefined;
}

export class MapPainter {
  private readonly land: HTMLCanvasElement;
  private readonly roads: HTMLCanvasElement;
  private roadsVersion = -1;
  private fogCanvas: HTMLCanvasElement | null = null;
  private readonly half: number;

  constructor(
    world: World,
    design: ActiveDesign,
    readonly style: MapStyle,
  ) {
    this.half = world.terrain.playableHalfSize;
    this.land = paintLand(world, design, style);
    this.roads = document.createElement('canvas');
    this.roads.width = world.nav.size;
    this.roads.height = world.nav.size;
  }

  paint(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    const st = this.style;
    ctx.save();
    ctx.fillStyle = css(st.paper, st.terrain === 'table' ? 1 : 0.85);
    // The canvas runs on under the HUD's bottom panel, below the view (t.height): paper there too.
    ctx.fillRect(0, 0, t.width, ctx.canvas.height);
    const a = worldToScreen(t, { x: -this.half, z: -this.half });
    const span = this.half * 2 * t.scale;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.land, a.x, a.y, span, span);
    this.paintRoads(s.world);
    ctx.drawImage(this.roads, a.x, a.y, span, span);
    if (st.grid) this.paintGrid(ctx, t);
    this.paintNodes(ctx, t, s);
    this.paintStructures(ctx, t, s);
    this.paintBuildings(ctx, t, s);
    this.paintUnits(ctx, t, s);
    if (s.fog?.enabled) this.paintFog(ctx, t, s.fog);
    this.paintAlerts(ctx, t, s);
    this.paintView(ctx, t, s.view);
    // Map edge.
    ctx.strokeStyle = css(st.ink, 0.7);
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x, a.y, span, span);
    if (st.vignette > 0) {
      const g = ctx.createRadialGradient(
        t.width / 2,
        t.height / 2,
        Math.min(t.width, t.height) * 0.35,
        t.width / 2,
        t.height / 2,
        Math.max(t.width, t.height) * 0.75,
      );
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(20,12,4,${st.vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, t.width, t.height);
    }
    ctx.restore();
  }

  /** Roads and worn paths from the ground grid, redrawn when it changes. */
  private paintRoads(world: World): void {
    if (world.ground.version === this.roadsVersion) return;
    this.roadsVersion = world.ground.version;
    const n = world.nav.size;
    const rctx = this.roads.getContext('2d');
    if (!rctx) return;
    const img = rctx.createImageData(n, n);
    const road = screenColor(this.style.road);
    const ink = screenColor(this.style.ink);
    for (let k = 0; k < n * n; k++) {
      const surface = SURFACES[world.ground.surface[k] ?? 0] ?? 'none';
      if (surface === 'none' || surface === 'worn') continue;
      const c = surface === 'trench' ? ink : road;
      const o = k * 4;
      img.data[o] = c.r * 255;
      img.data[o + 1] = c.g * 255;
      img.data[o + 2] = c.b * 255;
      img.data[o + 3] = surface === 'trench' ? 120 : surface === 'dirtRoad' ? 170 : 220;
    }
    rctx.putImageData(img, 0, 0);
  }

  private paintGrid(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    ctx.strokeStyle = css(this.style.ink, 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = -this.half; v <= this.half; v += 20) {
      const p = worldToScreen(t, { x: v, z: -this.half });
      const q = worldToScreen(t, { x: v, z: this.half });
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      const r = worldToScreen(t, { x: -this.half, z: v });
      const u = worldToScreen(t, { x: this.half, z: v });
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(u.x, u.y);
    }
    ctx.stroke();
  }

  private paintNodes(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    const st = this.style;
    const tree = Math.max(1.6, Math.min(5, t.scale * 0.55));
    for (const node of s.world.nodes.values()) {
      if (s.fog?.enabled && !s.fog.wasSeen(node.pos.x, node.pos.z)) continue;
      const p = worldToScreen(t, node.pos);
      if (p.x < -10 || p.y < -10 || p.x > t.width + 10 || p.y > t.height + 10) continue;
      if (node.kind === 'tree') {
        if (node.felled) {
          ctx.fillStyle = css(0x6b4a2f, 0.8);
          ctx.fillRect(p.x - tree * 0.5, p.y - tree * 0.2, tree, tree * 0.4);
        } else if (st.forest === 'trees') treeGlyph(ctx, p.x, p.y, tree * 1.2, st.forestColor, st.ink);
        else if (st.forest === 'canopy') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, tree * 1.1, 0, Math.PI * 2);
          ctx.fillStyle = css(st.forestColor, 0.75);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, tree * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = css(st.forestColor, 0.95);
          ctx.fill();
        }
      } else if (RESOURCE_NODE_DEFS[node.kind].loose) {
        ctx.fillStyle =
          node.kind === 'goldPile' ? '#e8b82e' : node.kind === 'woodPile' ? '#8a6038' : '#b5b0a6';
        ctx.fillRect(p.x - tree * 0.5, p.y - tree * 0.5, tree, tree);
      } else {
        const r = Math.max(3, Math.min(9, t.scale * 1.1));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - r);
        ctx.lineTo(p.x + r, p.y + r * 0.7);
        ctx.lineTo(p.x - r, p.y + r * 0.7);
        ctx.closePath();
        ctx.fillStyle = node.kind === 'goldDeposit' ? '#e8b82e' : '#cfcac0';
        ctx.fill();
        ctx.strokeStyle = css(st.ink, 0.8);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  /** Walls as thick lines in their builder's color, trenches as dashed ink. */
  private paintStructures(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    ctx.lineCap = 'round';
    for (const st of s.world.structures) {
      if (s.fog?.enabled && !s.fog.wasSeen(st.from.x, st.from.z)) continue;
      const a = worldToScreen(t, st.from);
      const b = worldToScreen(t, st.to);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      if (st.kind === 'fence') {
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(2, Math.min(6, t.scale * 0.5 * (1 + (st.tier ?? 1) * 0.15)));
        ctx.strokeStyle = css(this.style.ink, 0.9);
        ctx.stroke();
        ctx.lineWidth *= 0.45;
        ctx.strokeStyle = hex(getPlayer(s.world, st.owner).color);
        ctx.stroke();
      } else {
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = Math.max(1.5, t.scale * 0.35);
        ctx.strokeStyle = css(this.style.ink, 0.6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  private paintBuildings(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    const st = this.style;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const b of s.world.buildings.values()) {
      if (b.line) continue;
      if (b.owner !== s.localPlayer && s.fog?.enabled && !s.fog.wasSeen(b.pos.x, b.pos.z)) continue;
      const p = worldToScreen(t, b.pos);
      const r = Math.max(6, Math.min(24, BUILDING_DEFS[b.kind].radius * t.scale * 0.85));
      if (p.x < -r || p.y < -r || p.x > t.width + r || p.y > t.height + r) continue;
      const team = getPlayer(s.world, b.owner).color;
      ctx.globalAlpha = b.complete ? 1 : 0.5;
      if (st.building === 'block') {
        ctx.fillStyle = hex(team);
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.strokeStyle = '#fff6dc';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - r, p.y - r, r * 2, r * 2);
        glyph(ctx, b.kind, p.x, p.y, r * 0.7, '#fff6dc', null);
      } else if (st.building === 'token') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#a07a50';
        ctx.fill();
        ctx.lineWidth = Math.max(2, r * 0.22);
        ctx.strokeStyle = hex(team);
        ctx.stroke();
        glyph(ctx, b.kind, p.x, p.y, r * 0.62, css(0x3a2a1c), null);
      } else {
        glyph(ctx, b.kind, p.x, p.y, r, hex(team), css(st.ink));
      }
      ctx.globalAlpha = 1;
      const hovered = s.hover?.kind === 'building' && s.hover.id === b.id;
      if (hovered) ring(ctx, p.x, p.y, r + 4, '#ffe9a8', 2);
      if (st.labels && t.scale >= LABEL_SCALE) label(ctx, st, nameOf(b), p.x, p.y + r + 3);
    }
  }

  private paintUnits(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    const st = this.style;
    const r = Math.max(2.5, Math.min(7, t.scale * 0.4));
    for (const u of s.world.units.values()) {
      const mine = u.owner === s.localPlayer;
      if (!mine && s.fog?.enabled && !s.fog.seen(u.pos.x, u.pos.z)) continue;
      const p = worldToScreen(t, u.pos);
      if (p.x < -r || p.y < -r || p.x > t.width + r || p.y > t.height + r) continue;
      const color = u.kind === 'horse' ? 0x7a5233 : getPlayer(s.world, u.owner).color;
      if (st.unit === 'pip') {
        // A little arrowhead pointing where it walks.
        const dx = u.pos.x - u.prevPos.x;
        const dz = u.pos.z - u.prevPos.z;
        const len = Math.hypot(dx, dz);
        const ang = len > 1e-4 ? Math.atan2(dz, dx) : -Math.PI / 2;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0);
        ctx.lineTo(-r, r);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r, -r);
        ctx.closePath();
        ctx.fillStyle = hex(color, 1.15);
        ctx.fill();
        ctx.strokeStyle = css(st.ink, 0.9);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        if (st.unit === 'token') {
          ctx.fillStyle = '#c9a676';
          ctx.fill();
          ctx.lineWidth = Math.max(1.5, r * 0.45);
          ctx.strokeStyle = hex(color, 1.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = hex(color, 1.2);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(0,0,0,0.55)';
          ctx.stroke();
        }
      }
      if (!mine && u.kind !== 'horse') ring(ctx, p.x, p.y, r + 2, 'rgba(235,60,40,0.95)', 1.5);
      if (s.selected.has(u.id)) ring(ctx, p.x, p.y, r + 2.5, '#ffffff', 2);
      else if (s.hover?.kind === 'unit' && s.hover.id === u.id) ring(ctx, p.x, p.y, r + 2.5, '#ffe9a8', 2);
    }
  }

  private paintFog(ctx: CanvasRenderingContext2D, t: MapTransform, fog: MinimapFog): void {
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
    const veil = screenColor(this.style.terrain === 'parchment' ? 0x6a5a40 : 0x0a0c12);
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k] ?? 0;
      img.data[k * 4] = veil.r * 255;
      img.data[k * 4 + 1] = veil.g * 255;
      img.data[k * 4 + 2] = veil.b * 255;
      img.data[k * 4 + 3] = c === 2 ? 0 : c === 1 ? 90 : 225;
    }
    fctx.putImageData(img, 0, 0);
    const a = worldToScreen(t, { x: fog.origin, z: fog.origin });
    const span = -fog.origin * 2 * t.scale;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fogCanvas, a.x, a.y, span, span);
  }

  private paintAlerts(ctx: CanvasRenderingContext2D, t: MapTransform, s: MapScene): void {
    for (const al of s.alerts) {
      const p = worldToScreen(t, al.pos);
      const phase = (s.time * 1.2 + al.id * 0.37) % 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 + phase * 28, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(235, 60, 40, ${(1 - phase) * 0.9})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = al.kind === 'attack' ? 'rgba(235, 60, 40, 0.9)' : 'rgba(255, 120, 40, 0.95)';
      ctx.fill();
    }
  }

  private paintView(ctx: CanvasRenderingContext2D, t: MapTransform, view: readonly Vec2[]): void {
    if (view.length !== 4) return;
    ctx.beginPath();
    view.forEach((v, i) => {
      const p = worldToScreen(t, v);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = css(this.style.terrain === 'parchment' ? this.style.ink : 0xfff6dc, 0.85);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function nameOf(b: Building): string {
  return buildingName(b.kind);
}

/** The land image for a style (once per map). */
export function paintLand(world: World, design: ActiveDesign, style: MapStyle): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = LAND_RES;
  canvas.height = LAND_RES;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const image = ctx.createImageData(LAND_RES, LAND_RES);
  const spec = world.terrain;
  const half = spec.playableHalfSize;
  const step = (half * 2) / LAND_RES;
  const heights = new Float32Array(LAND_RES * LAND_RES);
  const depths = new Float32Array(LAND_RES * LAND_RES);
  for (let py = 0; py < LAND_RES; py++)
    for (let px = 0; px < LAND_RES; px++) {
      const x = -half + (px + 0.5) * step;
      const z = -half + (py + 0.5) * step;
      const h = terrainHeight(spec, x, z);
      heights[py * LAND_RES + px] = h;
      depths[py * LAND_RES + px] = waterDepthOver(spec, x, z, h);
    }
  const color = new Color();
  const paper = screenColor(style.paper);
  const waterC = screenColor(style.water);
  const ink = screenColor(style.ink);
  const shallow = new Color(design.water.shallow);
  const deep = new Color(design.water.deep);
  const relief: Relief = { slope: 0, hollow: 0, waterDepth: 0 };
  const bands = style.bands.map((b) => screenColor(b));
  const at = (px: number, py: number): number =>
    heights[Math.min(LAND_RES - 1, py) * LAND_RES + Math.min(LAND_RES - 1, px)] ?? 0;
  for (let py = 0; py < LAND_RES; py++)
    for (let px = 0; px < LAND_RES; px++) {
      const k = py * LAND_RES + px;
      const h = heights[k] ?? 0;
      const hx = at(px + 1, py);
      const hz = at(px, py + 1);
      const depth = depths[k] ?? 0;
      const slope = Math.hypot(hx - h, hz - h) / step;
      const shade = Math.min(1.3, Math.max(0.6, 1 + (h - hx + (h - hz)) * 0.35));
      if (style.terrain === 'painted' || style.terrain === 'table') {
        relief.slope = slope;
        relief.waterDepth = depth;
        const x = -half + (px + 0.5) * step;
        const z = -half + (py + 0.5) * step;
        groundColor(spec, design.ground, x, z, h, color, relief, design.mountains);
        // groundColor is linear: to screen colors.
        color.setRGB(color.r ** (1 / 2.2), color.g ** (1 / 2.2), color.b ** (1 / 2.2));
        if (depth > 0) {
          const w = new Color().lerpColors(shallow, deep, smoothstep(0, design.water.deepAt, depth));
          w.setRGB(w.r ** (1 / 2.2), w.g ** (1 / 2.2), w.b ** (1 / 2.2));
          color.lerp(w, 0.85);
        }
        color.multiplyScalar(shade);
        if (style.terrain === 'table') {
          const grey = (color.r + color.g + color.b) / 3;
          color.lerp(new Color(grey, grey, grey), 0.35).multiplyScalar(0.72);
        }
      } else {
        // Paper or flat bands by height, water as a wash.
        const band = slope > 0.9 ? 2 : h > 2.2 ? 1 : 0;
        color.copy(style.terrain === 'parchment' ? paper : (bands[band] ?? paper));
        if (style.terrain === 'parchment') {
          color.lerp(bands[band] ?? paper, 0.6).multiplyScalar(0.85 + shade * 0.15);
          // Speckle of old paper.
          const n = ((px * 73856093) ^ (py * 19349663)) & 255;
          color.multiplyScalar(0.96 + (n / 255) * 0.06);
        }
        if (depth > 0) color.lerp(waterC, Math.min(1, 0.55 + depth * 0.4));
        // Contour lines where the height crosses a step.
        const lvl = Math.floor(h / CONTOUR_STEP);
        if (depth <= 0 && (Math.floor(hx / CONTOUR_STEP) !== lvl || Math.floor(hz / CONTOUR_STEP) !== lvl))
          color.lerp(ink, style.terrain === 'parchment' ? 0.4 : 0.25);
        // The shoreline inked.
        const dx = depths[py * LAND_RES + Math.min(LAND_RES - 1, px + 1)] ?? 0;
        const dz = depths[Math.min(LAND_RES - 1, py + 1) * LAND_RES + px] ?? 0;
        if (depth > 0 !== dx > 0 || depth > 0 !== dz > 0) color.lerp(ink, 0.6);
      }
      const o = k * 4;
      image.data[o] = Math.round(Math.min(1, Math.max(0, color.r)) * 255);
      image.data[o + 1] = Math.round(Math.min(1, Math.max(0, color.g)) * 255);
      image.data[o + 2] = Math.round(Math.min(1, Math.max(0, color.b)) * 255);
      image.data[o + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A small inked tree: a round crown on a stem. */
function treeGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: number,
  ink: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.2);
  ctx.lineTo(x, y + r);
  ctx.strokeStyle = css(ink, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r * 0.6, 0, Math.PI * 2);
  ctx.fillStyle = css(fill, 0.85);
  ctx.fill();
  ctx.stroke();
}

function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  width: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, st: MapStyle, text: string, x: number, y: number): void {
  ctx.font = `600 11px ${st.font}`;
  ctx.lineWidth = 3;
  ctx.strokeStyle =
    st.terrain === 'parchment' || st.terrain === 'flat' ? 'rgba(245,238,220,0.85)' : 'rgba(0,0,0,0.6)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = st.terrain === 'parchment' || st.terrain === 'flat' ? css(st.ink) : '#f6ecd4';
  ctx.fillText(text, x, y);
}

/**
 * A building's sign in a box of half-size `r` at (x, y): filled in `fill`,
 * outlined in `ink` (null: no outline, e.g. white on a team block).
 */
export function glyph(
  ctx: CanvasRenderingContext2D,
  kind: BuildingKind,
  x: number,
  y: number,
  r: number,
  fill: string,
  ink: string | null,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineWidth = 0.14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'townHall':
      // A hall with a pitched roof and a flag on top.
      ctx.moveTo(-0.85, 0.75);
      ctx.lineTo(-0.85, -0.05);
      ctx.lineTo(0, -0.6);
      ctx.lineTo(0.85, -0.05);
      ctx.lineTo(0.85, 0.75);
      ctx.closePath();
      ctx.moveTo(0, -0.6);
      ctx.lineTo(0, -1);
      ctx.lineTo(0.45, -0.88);
      ctx.lineTo(0, -0.76);
      break;
    case 'storehouse':
    case 'warehouse':
      // A crate.
      ctx.rect(-0.7, -0.6, 1.4, 1.2);
      break;
    case 'watchtower':
      ctx.moveTo(-0.35, 0.85);
      ctx.lineTo(-0.25, -0.5);
      ctx.lineTo(-0.5, -0.5);
      ctx.lineTo(0, -1);
      ctx.lineTo(0.5, -0.5);
      ctx.lineTo(0.25, -0.5);
      ctx.lineTo(0.35, 0.85);
      ctx.closePath();
      break;
    case 'gate':
      ctx.moveTo(-0.8, 0.8);
      ctx.lineTo(-0.8, -0.3);
      ctx.quadraticCurveTo(0, -1.1, 0.8, -0.3);
      ctx.lineTo(0.8, 0.8);
      ctx.lineTo(0.35, 0.8);
      ctx.lineTo(0.35, -0.1);
      ctx.quadraticCurveTo(0, -0.45, -0.35, -0.1);
      ctx.lineTo(-0.35, 0.8);
      ctx.closePath();
      break;
    case 'forester':
      // A fir.
      ctx.moveTo(0, -1);
      ctx.lineTo(0.7, 0.45);
      ctx.lineTo(0.15, 0.45);
      ctx.lineTo(0.15, 0.9);
      ctx.lineTo(-0.15, 0.9);
      ctx.lineTo(-0.15, 0.45);
      ctx.lineTo(-0.7, 0.45);
      ctx.closePath();
      break;
    case 'ranch':
      // A horseshoe.
      ctx.arc(0, -0.05, 0.75, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(0.55, 0.85);
      ctx.lineTo(0.3, 0.85);
      ctx.arc(0, -0.05, 0.45, Math.PI * 2.1, Math.PI * 0.9, true);
      ctx.lineTo(-0.55, 0.85);
      ctx.closePath();
      break;
    case 'scriptorium':
    case 'guildHall':
      // An open book.
      ctx.moveTo(0, -0.5);
      ctx.quadraticCurveTo(-0.5, -0.8, -0.95, -0.55);
      ctx.lineTo(-0.95, 0.65);
      ctx.quadraticCurveTo(-0.5, 0.4, 0, 0.7);
      ctx.quadraticCurveTo(0.5, 0.4, 0.95, 0.65);
      ctx.lineTo(0.95, -0.55);
      ctx.quadraticCurveTo(0.5, -0.8, 0, -0.5);
      ctx.closePath();
      break;
    case 'throwingRange':
      // A target.
      ctx.arc(0, 0, 0.85, 0, Math.PI * 2);
      break;
    default:
      // Workshops, yards and halls: a shield.
      ctx.moveTo(-0.75, -0.8);
      ctx.lineTo(0.75, -0.8);
      ctx.lineTo(0.75, 0.05);
      ctx.quadraticCurveTo(0.6, 0.7, 0, 0.95);
      ctx.quadraticCurveTo(-0.6, 0.7, -0.75, 0.05);
      ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  if (ink) {
    ctx.strokeStyle = ink;
    ctx.stroke();
  }
  // Inner marks that tell the shields and crates apart.
  ctx.beginPath();
  ctx.strokeStyle = ink ?? 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.12;
  if (kind === 'storehouse' || kind === 'warehouse') {
    ctx.moveTo(-0.7, -0.6);
    ctx.lineTo(0.7, 0.6);
    ctx.moveTo(0.7, -0.6);
    ctx.lineTo(-0.7, 0.6);
  } else if (kind === 'throwingRange') {
    ctx.arc(0, 0, 0.45, 0, Math.PI * 2);
  } else if (kind === 'miningWorkshop') {
    ctx.moveTo(-0.45, 0.45);
    ctx.lineTo(0.35, -0.35);
    ctx.moveTo(0.05, -0.55);
    ctx.quadraticCurveTo(0.45, -0.5, 0.55, -0.1);
  } else if (kind === 'trainingYard') {
    ctx.moveTo(-0.4, -0.45);
    ctx.lineTo(0.4, 0.45);
    ctx.moveTo(0.4, -0.45);
    ctx.lineTo(-0.4, 0.45);
  } else if (kind === 'builderYard') {
    ctx.moveTo(-0.35, 0.45);
    ctx.lineTo(0.2, -0.1);
    ctx.moveTo(0, -0.35);
    ctx.lineTo(0.45, 0.1);
  }
  ctx.stroke();
  ctx.restore();
}

function css(color: number, alpha = 1): string {
  return `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha})`;
}

/** A color whose components are the hex's screen (sRGB) values, unconverted: for writing pixels. */
function screenColor(hexColor: number): Color {
  return new Color(((hexColor >> 16) & 255) / 255, ((hexColor >> 8) & 255) / 255, (hexColor & 255) / 255);
}

function hex(color: number, brighten = 1): string {
  return `#${new Color(color).multiplyScalar(brighten).getHexString()}`;
}
