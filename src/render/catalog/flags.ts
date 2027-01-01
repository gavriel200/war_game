/**
 * The base flag: the standard by the town hall's front that marks your base
 * (user: "base flag also doesn't look well"). The first option is the
 * standard the hall had (a stiff board with a crown); the others are cloth
 * that sways in the wind, with one bold emblem, tall enough to clear the
 * roof. Built in the hall's frame at the flag's spot; `setLevel` grows the
 * plinth with the hall, `animate` moves the cloth.
 */
import type { BufferAttribute } from 'three';
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Object3D,
} from 'three';
import { GOLD, IRON, Kit, LOGS, STONE, STONE_DARK, TIMBER_DARK } from './levelKit';
import { PATH_SYMBOL_NAMES, type PathSymbol, SYMBOL_PATHS } from './flagSymbolPaths';
import type { VariantMeta } from './types';

export interface FlagModel {
  readonly root: Group;
  setLevel(level: number): void;
  /** Sways the cloth (seconds). */
  animate(time: number): void;
  /** The cloth's arms laid flat (cloth banners in a browser), for menus. */
  readonly picture?: HTMLCanvasElement | null;
}

export interface FlagVariant extends VariantMeta {
  /**
   * `symbol` replaces a banner's own symbol (the player's arms); `style` sets its color, place and
   * size (playtest, 2026-12-30: "more configuration in flag: move symbol, color of symbol").
   */
  build(teamColor: number, symbol?: FlagSymbol, style?: ChargeStyle): FlagModel;
}

const PALE = 0xf1ece0;
/** How far in front of the pole's axis a gonfalon's bar sits: clear of the shaft (r 0.055 at the top). */
const BAR_FRONT = 0.09;

/** The pole's footing by hall level: stones at I–II, a plinth from III, a stepped one at V. */
function footing(level: number): Object3D {
  const k = new Kit();
  if (level >= 5) {
    k.box(0.62, 0.45, 0.62, STONE, 0, 0.22, 0);
    k.box(0.7, 0.08, 0.7, STONE_DARK, 0, 0.47, 0);
  } else if (level >= 3) k.box(0.55, 0.22, 0.55, STONE, 0, 0.11, 0);
  else for (let a = 0; a < 5; a++) k.stone(0.13, Math.cos(a * 1.26) * 0.22, 0.06, Math.sin(a * 1.26) * 0.22);
  return k.mesh();
}

/** Footings for all levels, switched by `setLevel`; returns the pole base height per level. */
function footings(root: Group): (level: number) => number {
  const all = [1, 2, 3, 4, 5].map((lv) => {
    const f = footing(lv);
    root.add(f);
    return f;
  });
  return (level: number): number => {
    all.forEach((f, i) => (f.visible = i + 1 === Math.min(5, Math.max(1, level))));
    return level >= 5 ? 0.5 : level >= 3 ? 0.22 : 0;
  };
}

/**
 * A cloth: a subdivided plane hanging from (0, 0) toward -x and down, `w`
 * wide and `h` tall. Its arms (field pattern, hem, symbol) and its cut shape
 * (tails, points) are painted into one texture, so everything on it bends
 * with the same surface (user: "make sure it doesn't clip, that it's part of
 * the flag itself and moves together"; the old emblems were separate flat
 * shapes a hair in front, and the cloth's finer wave poked through them).
 * Waves travel out from the pole; the free end moves most.
 */
class Cloth {
  readonly mesh: Mesh;
  private readonly base: Float32Array;

  constructor(
    w: number,
    h: number,
    material: MeshStandardMaterial,
    private readonly amp: number,
    /** Without a texture (tests have no canvas): the shape is cut by collapsing vertices. */
    shape: ((u: number, v: number) => boolean) | null,
    /** Hung from a bar in front of the pole: sways most at the foot and only billows forward (never back into the pole). */
    private readonly hanging = false,
  ) {
    const geo = new PlaneGeometry(w, h, 14, 10);
    geo.translate(-w / 2, -h / 2, 0);
    const pos = geo.getAttribute('position') as BufferAttribute;
    if (shape)
      for (let i = 0; i < pos.count; i++) {
        const u = -pos.getX(i) / w;
        const v = -pos.getY(i) / h;
        if (shape(u, v)) continue;
        let uu = u;
        while (uu > 0 && !shape(uu, v)) uu -= 1 / 14;
        pos.setX(i, -Math.max(0, uu) * w);
      }
    this.base = new Float32Array(pos.array as Float32Array);
    this.mesh = new Mesh(geo, material);
    this.mesh.castShadow = true;
  }

  wave(time: number): void {
    const pos = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    const base = this.base;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] ?? 0;
      const y = base[i * 3 + 1] ?? 0;
      let z: number;
      if (this.hanging) {
        // Down from the bar, pushed forward by the breeze: 0 at the bar, never negative.
        const drop = Math.min(1, -y / 1.4);
        const sway = Math.sin(y * 2.6 + time * 2.4) * 0.6 + Math.sin(x * 4.1 - y * 1.9 + time * 3.7) * 0.4;
        z = (sway + 1) * 0.5 * this.amp * drop;
      } else {
        const reach = Math.min(1, -x / 1.2);
        z =
          Math.sin(x * 3.2 + time * 3.1) * this.amp * reach +
          Math.sin(x * 5.3 - y * 1.7 + time * 4.3) * this.amp * 0.35 * reach;
      }
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** The symbol a player can put on their banner ('own' = the banner's own). */
export type FlagSymbol =
  | 'own'
  | 'none'
  | 'crown'
  | 'star'
  | 'tower'
  | 'cross'
  | 'roundel'
  | 'sun'
  | 'moon'
  | 'pine'
  | 'axes'
  | 'hammer'
  | PathSymbol;

/** The symbols offered at a new game and on the hall's panel. */
export const FLAG_SYMBOLS: readonly { id: FlagSymbol; name: string }[] = [
  { id: 'own', name: "The banner's own" },
  { id: 'crown', name: 'Crown' },
  { id: 'star', name: 'Star' },
  { id: 'tower', name: 'Tower' },
  { id: 'cross', name: 'Cross' },
  { id: 'roundel', name: 'Roundel' },
  { id: 'sun', name: 'Sun' },
  { id: 'moon', name: 'Crescent' },
  { id: 'pine', name: 'Pine' },
  { id: 'axes', name: 'Crossed axes' },
  { id: 'hammer', name: 'Hammer' },
  ...PATH_SYMBOL_NAMES,
  { id: 'none', name: 'No symbol' },
];

/** Where the symbol sits on the cloth ('own' = where the banner puts it). */
export type SymbolPlace = 'own' | 'middle' | 'high' | 'low' | 'pole' | 'fly';

export const SYMBOL_PLACES: readonly { id: SymbolPlace; name: string }[] = [
  { id: 'own', name: "Banner's own" },
  { id: 'middle', name: 'Middle' },
  { id: 'high', name: 'High' },
  { id: 'low', name: 'Low' },
  { id: 'pole', name: 'By the pole' },
  { id: 'fly', name: 'Far end' },
];

/** The player's choices for the symbol: its tincture (undefined = gold, or dark on light cloth), place and size. */
export interface ChargeStyle {
  readonly tint?: number | undefined;
  readonly place?: SymbolPlace | undefined;
  /** 1 = the banner's own size. */
  readonly scale?: number | undefined;
  /** The field's pattern (a FLAG_PATTERNS id; undefined or 'own' = the banner's own). */
  readonly pattern?: string | undefined;
}

/**
 * The field's pattern, a choice of its own (lab note, 2026-12-31: "all of this should be options
 * the player can choose from: what is on it, the type and shape"): any pattern on any banner shape,
 * in cloth units (u from the pole, v down), pale on the team cloth.
 */
export const FLAG_PATTERNS: readonly {
  id: string;
  name: string;
  trim?: number;
  paint?: (p: Painter) => void;
}[] = [
  { id: 'plain', name: 'Plain' },
  { id: 'hemmed', name: 'Gold hem', trim: GOLD },
  { id: 'per-pale', name: 'Halved', paint: (p) => p.rect(0.5, 0, 1, 1, PALE) },
  { id: 'per-fess', name: 'Halved across', paint: (p) => p.rect(0, 0.5, 1, 1, PALE) },
  {
    id: 'quarters',
    name: 'Quartered',
    paint: (p) => {
      p.rect(0, 0, 0.5, 0.5, PALE);
      p.rect(0.5, 0.5, 1, 1, PALE);
    },
  },
  {
    id: 'cross',
    name: 'Cross',
    paint: (p) => {
      p.rect(0, 0.4, 1, 0.6, PALE);
      p.rect(0.42, 0, 0.58, 1, PALE);
    },
  },
  {
    id: 'nordic-cross',
    name: 'Northern cross',
    paint: (p) => {
      p.rect(0, 0.4, 1, 0.6, PALE);
      p.rect(0.28, 0, 0.4, 1, PALE);
    },
  },
  {
    id: 'saltire',
    name: 'Saltire',
    paint: (p) => {
      p.poly(
        [
          [0, 0],
          [0.12, 0],
          [1, 0.88],
          [1, 1],
          [0.88, 1],
          [0, 0.12],
        ],
        PALE,
      );
      p.poly(
        [
          [1, 0],
          [1, 0.12],
          [0.12, 1],
          [0, 1],
          [0, 0.88],
          [0.88, 0],
        ],
        PALE,
      );
    },
  },
  {
    id: 'bend',
    name: 'Bend',
    paint: (p) =>
      p.poly(
        [
          [0, 0],
          [0.2, 0],
          [1, 0.8],
          [1, 1],
          [0.8, 1],
          [0, 0.2],
        ],
        PALE,
      ),
  },
  {
    id: 'chevron',
    name: 'Chevron',
    trim: GOLD,
    paint: (p) =>
      p.poly(
        [
          [0, 1],
          [0.5, 0.42],
          [1, 1],
          [1, 0.78],
          [0.5, 0.2],
          [0, 0.78],
        ],
        PALE,
      ),
  },
  { id: 'fess', name: 'Band across', paint: (p) => p.rect(0, 0.38, 1, 0.62, PALE) },
  { id: 'pale', name: 'Band down', paint: (p) => p.rect(0.38, 0, 0.62, 1, PALE) },
  { id: 'chief', name: 'Top band', paint: (p) => p.rect(0, 0, 1, 0.28, PALE) },
  {
    id: 'bordure',
    name: 'Border',
    paint: (p) => {
      p.rect(0, 0, 1, 0.1, PALE);
      p.rect(0, 0.9, 1, 1, PALE);
      p.rect(0, 0, 0.1, 1, PALE);
      p.rect(0.9, 0, 1, 1, PALE);
    },
  },
  {
    id: 'stripes',
    name: 'Stripes',
    paint: (p) => {
      for (const v of [0.2, 0.6]) p.rect(0, v, 1, v + 0.2, PALE);
    },
  },
  {
    id: 'checky',
    name: 'Checks',
    paint: (p) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) if ((i + j) % 2) p.rect(i / 4, j / 4, (i + 1) / 4, (j + 1) / 4, PALE);
    },
  },
];

const PLACE_AT: Record<Exclude<SymbolPlace, 'own'>, readonly [number, number]> = {
  middle: [0.5, 0.5],
  high: [0.5, 0.3],
  low: [0.5, 0.7],
  pole: [0.28, 0.3],
  fly: [0.72, 0.5],
};

/** `arms` with the player's symbol and style; `vSpan` = the share of the cloth's height the field fills. */
function charged(arms: Arms, symbol: FlagSymbol, style: ChargeStyle | undefined, vSpan = 1): Arms {
  const place = style?.place ?? 'own';
  const at = place === 'own' ? arms.at : ([PLACE_AT[place][0], PLACE_AT[place][1] * vSpan] as const);
  const pattern =
    style?.pattern === undefined || style.pattern === 'own'
      ? undefined
      : FLAG_PATTERNS.find((f) => f.id === style.pattern);
  const field: Partial<Arms> = pattern
    ? {
        ...(pattern.paint ? { pattern: pattern.paint } : {}),
        ...(pattern.trim === undefined ? {} : { trim: pattern.trim }),
      }
    : {};
  const base: Arms = { ...arms };
  if (pattern) {
    delete base.pattern;
    delete base.trim;
  }
  return {
    ...base,
    ...field,
    ...(symbol === 'own' ? {} : { symbol }),
    at,
    size: arms.size * (style?.scale ?? 1),
    ...(style?.tint === undefined ? {} : { tint: style.tint }),
  };
}

const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
/** The dark tincture that replaces gold and pale on light cloth (saffron, linen). */
const SABLE = 0x3b2a1c;

/** Light cloth: gold and pale charges would vanish on it. */
function isLight(team: number): boolean {
  const r = (team >> 16) & 255;
  const g = (team >> 8) & 255;
  const b = team & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5;
}

/** The symbol's tincture on a team cloth: gold, or dark on light cloth. */
export function symbolColor(team: number): number {
  return isLight(team) ? SABLE : GOLD;
}
/** Texture pixels per metre of cloth. */
const PX = 180;

/** What a cloth banner shows: its field, hem and symbol, in cloth units (u from the pole, v down, 0..1). */
interface Arms {
  /** Field pattern over the team cloth (pale quarters, a chevron…), drawn with `paint`. */
  pattern?: (p: Painter) => void;
  /** Hem along the top edge. */
  trim?: number;
  symbol: Exclude<FlagSymbol, 'own'>;
  /** Symbol centre (u, v) and size (fraction of the cloth's shorter side). */
  at: readonly [number, number];
  size: number;
  /** The symbol's tincture (the player's pick); else gold, or dark on light cloth. */
  tint?: number;
}

/** Draws on a cloth's texture in cloth units: u from the pole (0) to the free end (1), v from the top. */
class Painter {
  constructor(
    readonly g: CanvasRenderingContext2D,
    readonly W: number,
    readonly H: number,
    /** Light cloth: pale and gold charges are painted dark instead. */
    private readonly light: boolean,
  ) {}
  private tint(c: number): number {
    return this.light && (c === PALE || c === GOLD) ? SABLE : c;
  }
  /** Canvas x of u: the texture's left edge is the cloth's free end. */
  x(u: number): number {
    return (1 - u) * this.W;
  }
  y(v: number): number {
    return v * this.H;
  }
  rect(u0: number, v0: number, u1: number, v1: number, color: number): void {
    this.g.fillStyle = css(this.tint(color));
    const x0 = this.x(u0);
    const x1 = this.x(u1);
    this.g.fillRect(Math.min(x0, x1), this.y(v0), Math.abs(x1 - x0), this.y(v1) - this.y(v0));
  }
  poly(points: readonly (readonly [number, number])[], color: number): void {
    const g = this.g;
    g.fillStyle = css(this.tint(color));
    g.beginPath();
    points.forEach(([u, v], i) =>
      i === 0 ? g.moveTo(this.x(u), this.y(v)) : g.lineTo(this.x(u), this.y(v)),
    );
    g.closePath();
    g.fill();
  }
}

/**
 * Paints a symbol centred at (cx, cy) px, `r` px from centre to edge, in
 * `color` (cut-outs such as the tower's door in `field`). Mirrored banners
 * show it the same from both sides, so the shapes are symmetric.
 */
export function paintSymbol(
  g: CanvasRenderingContext2D,
  symbol: Exclude<FlagSymbol, 'own'>,
  cx: number,
  cy: number,
  r: number,
  color: number,
  field: number,
): void {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = css(color);
  if (symbol in SYMBOL_PATHS) {
    // A drawn charge: its 512 grid fitted to the symbol's box, centred.
    const k = (2 * r) / 512;
    g.scale(k, k);
    g.translate(-256, -256);
    g.fill(new Path2D(SYMBOL_PATHS[symbol as PathSymbol]));
    g.restore();
    return;
  }
  const poly = (pts: readonly (readonly [number, number])[]): void => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * r, y * r) : g.lineTo(x * r, y * r)));
    g.closePath();
    g.fill();
  };
  const disc = (x: number, y: number, rr: number): void => {
    g.beginPath();
    g.arc(x * r, y * r, rr * r, 0, Math.PI * 2);
    g.fill();
  };
  switch (symbol) {
    case 'none':
      break;
    case 'crown':
      poly([
        [-0.9, 0.55],
        [0.9, 0.55],
        [0.9, -0.45],
        [0.5, 0.05],
        [0, -0.75],
        [-0.5, 0.05],
        [-0.9, -0.45],
      ]);
      g.fillRect(-0.9 * r, 0.62 * r, 1.8 * r, 0.22 * r);
      disc(-0.9, -0.55, 0.13);
      disc(0, -0.86, 0.15);
      disc(0.9, -0.55, 0.13);
      break;
    case 'star': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const k = i % 2 === 0 ? 1 : 0.42;
        pts.push([Math.cos(a) * k, Math.sin(a) * k + 0.08]);
      }
      poly(pts);
      break;
    }
    case 'tower':
      g.fillRect(-0.55 * r, -0.45 * r, 1.1 * r, 1.35 * r);
      for (const x of [-0.55, -0.11, 0.33]) g.fillRect(x * r, -0.8 * r, 0.22 * r, 0.4 * r);
      g.fillRect(-0.7 * r, 0.75 * r, 1.4 * r, 0.18 * r);
      g.fillStyle = css(field);
      g.beginPath();
      g.moveTo(-0.2 * r, 0.75 * r);
      g.lineTo(-0.2 * r, 0.35 * r);
      g.arc(0, 0.35 * r, 0.2 * r, Math.PI, 0);
      g.lineTo(0.2 * r, 0.75 * r);
      g.fill();
      g.fillRect(-0.06 * r, -0.2 * r, 0.12 * r, 0.25 * r);
      break;
    case 'cross':
      // A cross pattée: arms flaring out to the edge.
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        poly([
          [-0.14, 0],
          [0.14, 0],
          [0.4, -0.95],
          [-0.4, -0.95],
        ]);
      }
      disc(0, 0, 0.2);
      break;
    case 'roundel':
      disc(0, 0, 0.8);
      g.fillStyle = css(field);
      disc(0, 0, 0.55);
      g.fillStyle = css(color);
      disc(0, 0, 0.4);
      break;
    case 'sun':
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        poly([
          [-0.13, -0.5],
          [0.13, -0.5],
          [0, -0.98],
        ]);
      }
      disc(0, 0, 0.52);
      break;
    case 'moon':
      disc(0, 0, 0.82);
      g.fillStyle = css(field);
      disc(0, -0.32, 0.66);
      break;
    case 'pine':
      poly([
        [0, -0.95],
        [0.45, -0.35],
        [-0.45, -0.35],
      ]);
      poly([
        [0, -0.6],
        [0.65, 0.15],
        [-0.65, 0.15],
      ]);
      poly([
        [0, -0.2],
        [0.85, 0.65],
        [-0.85, 0.65],
      ]);
      g.fillRect(-0.12 * r, 0.6 * r, 0.24 * r, 0.35 * r);
      break;
    case 'axes':
      for (const s of [1, -1]) {
        g.save();
        g.rotate(s * 0.72);
        g.fillRect(-0.07 * r, -0.95 * r, 0.14 * r, 1.9 * r);
        // The head near the top, blade outward on each side so the pair is symmetric.
        poly([
          [0.05, -0.9],
          [s * 0.55, -1.0],
          [s * 0.62, -0.45],
          [0.05, -0.58],
        ]);
        g.restore();
      }
      break;
    case 'hammer':
      g.fillRect(-0.09 * r, -0.4 * r, 0.18 * r, 1.35 * r);
      g.fillRect(-0.75 * r, -0.85 * r, 1.5 * r, 0.5 * r);
      g.fillRect(-0.85 * r, -0.78 * r, 0.12 * r, 0.36 * r);
      g.fillRect(0.73 * r, -0.78 * r, 0.12 * r, 0.36 * r);
      break;
  }
  g.restore();
}

/** The cloth's arms painted flat, its shape cut into the alpha; null without a canvas (headless tests). */
function paintCloth(
  w: number,
  h: number,
  team: number,
  arms: Arms,
  shape: (u: number, v: number) => boolean,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const W = Math.min(512, Math.round(w * PX));
  const H = Math.min(512, Math.round(h * PX));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const p = new Painter(g, W, H, isLight(team));
  g.fillStyle = css(team);
  g.fillRect(0, 0, W, H);
  arms.pattern?.(p);
  // A thin darker edge and a few weave lines: reads as cloth, not a board.
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 3; y < H; y += 6) g.fillRect(0, y, W, 1);
  if (arms.trim !== undefined) p.rect(0, 0, 1, 0.05, arms.trim);
  const r = (Math.min(W, H) * arms.size) / 2;
  paintSymbol(g, arms.symbol, p.x(arms.at[0]), p.y(arms.at[1]), r, arms.tint ?? symbolColor(team), team);
  // Cut the shape into the alpha.
  const img = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!shape(1 - (x + 0.5) / W, (y + 0.5) / H)) img.data[(y * W + x) * 4 + 3] = 0;
    }
  g.putImageData(img, 0, 0);
  return canvas;
}

/**
 * The cloth's material: its painted arms as a texture whose alpha cuts the
 * shape. Without a canvas (headless tests), null: a plain team cloth.
 */
function clothMaterial(canvas: HTMLCanvasElement | null): MeshStandardMaterial | null {
  if (!canvas) return null;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({
    map,
    roughness: 0.85,
    side: DoubleSide,
    flatShading: true,
    alphaTest: 0.5,
  });
}

/** A pole with a finial, `h` tall from its base, its cloth hanging from the top. */
function pole(h: number, finial: number): Group {
  const g = new Group();
  const shaft = new Mesh(
    new CylinderGeometry(0.055, 0.07, h, 7),
    new MeshStandardMaterial({ color: TIMBER_DARK }),
  );
  shaft.position.y = h / 2;
  shaft.castShadow = true;
  const tip = new Mesh(new CylinderGeometry(0, 0.08, 0.32, 6), new MeshStandardMaterial({ color: finial }));
  tip.position.y = h + 0.16;
  g.add(shaft, tip);
  return g;
}

/** A cloth flag on a pole; the plinth grows with the hall. */
function clothFlag(
  team: number,
  symbol: FlagSymbol,
  style: ChargeStyle | undefined,
  o: {
    height: number;
    w: number;
    h: number;
    amp: number;
    shape?: (u: number, v: number) => boolean;
    arms: Arms;
    /** A cross bar the cloth hangs from (gonfalon), instead of flying from the pole's side. */
    bar?: boolean;
  },
): FlagModel {
  const root = new Group();
  const baseAt = footings(root);
  const mast = new Group();
  root.add(mast);
  mast.add(pole(o.height, GOLD));
  const shape = o.shape ?? ((): boolean => true);
  const arms = charged(o.arms, symbol, style);
  const picture = paintCloth(o.w, o.h, team, arms, shape);
  const painted = clothMaterial(picture);
  const material =
    painted ??
    new MeshStandardMaterial({ color: team, roughness: 0.85, side: DoubleSide, flatShading: true });
  const cloth = new Cloth(o.w, o.h, material, o.amp, painted ? null : shape, o.bar);
  const holder = new Group();
  // A gonfalon hangs from its bar just in front of the pole (it used to hang
  // through the pole's middle, and the wave pushed the cloth through it).
  holder.position.set(o.bar ? o.w / 2 : -0.06, o.height - 0.12, o.bar ? BAR_FRONT : 0);
  holder.add(cloth.mesh);
  if (o.bar) {
    const bar = new Mesh(
      new CylinderGeometry(0.03, 0.03, o.w + 0.24, 5),
      new MeshStandardMaterial({ color: TIMBER_DARK }),
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, o.height - 0.1, BAR_FRONT);
    mast.add(bar);
  }
  mast.add(holder);
  return {
    root,
    picture,
    setLevel(level) {
      mast.position.y = baseAt(level);
    },
    animate(time) {
      cloth.wave(time);
    },
  };
}

/** The banner laid flat as an image (data URL), for the New game page. */
export function bannerPicture(
  flag: FlagVariant,
  team: number,
  symbol: FlagSymbol,
  style?: ChargeStyle,
): string {
  const model = flag.build(team, symbol, style);
  const url = model.picture?.toDataURL() ?? '';
  model.root.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      const m = o.material as MeshStandardMaterial;
      m.map?.dispose();
      m.dispose();
    }
  });
  return url;
}

/** A symbol on a square of team cloth (data URL), for the symbol buttons; '' for no symbol. */
export function symbolPicture(symbol: Exclude<FlagSymbol, 'own'>, team: number, tint?: number): string {
  if (symbol === 'none' || typeof document === 'undefined') return '';
  const size = 60;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.fillStyle = css(team);
  g.fillRect(0, 0, size, size);
  paintSymbol(g, symbol, size / 2, size / 2, size * 0.4, tint ?? symbolColor(team), team);
  return canvas.toDataURL();
}

/** A banner with the player's symbol and its style (the hall builds it with this). */
export function withSymbol(flag: FlagVariant, symbol: FlagSymbol, style?: ChargeStyle): FlagVariant {
  return { ...flag, build: (team) => flag.build(team, symbol, style) };
}

export const FLAG_VARIANTS: readonly FlagVariant[] = [
  {
    id: 'classic-standard',
    name: 'Classic Standard',
    description:
      'The standard the hall had: a stiff team board with a pale border, a swallow tail and a gold crown.',
    round: 1,
    build: (team, symbol = 'own', style) => {
      const root = new Group();
      // The board is painted (border, field, crown or the player's symbol, swallow tail), so the
      // New game page has its picture and the player's symbol shows on it (playtest, 2026-12-30:
      // "the standard flag is not showing"). Without a canvas (tests) it stays plain blocks.
      const arms = charged(STANDARD_ARMS, symbol, style, STANDARD_BOARD / STANDARD_H);
      const picture = paintCloth(STANDARD_W, STANDARD_H, team, arms, standardShape);
      const painted = clothMaterial(picture);
      const kits = [1, 2, 3, 4, 5].map((lv) => {
        const k = new Kit();
        classicStandard(k, team, lv, painted === null);
        const m = k.mesh();
        root.add(m);
        return m;
      });
      const board = painted ? new Mesh(new PlaneGeometry(STANDARD_W, STANDARD_H), painted) : null;
      if (board) {
        board.castShadow = true;
        board.position.set(STANDARD_X, standardTop(1) - STANDARD_H / 2, 0);
        root.add(board);
      }
      return {
        root,
        picture,
        setLevel: (level) => {
          const lv = Math.min(5, Math.max(1, level));
          kits.forEach((m, i) => (m.visible = i + 1 === lv));
          board?.position.set(STANDARD_X, standardTop(lv) - STANDARD_H / 2, 0);
        },
        animate: () => undefined,
      };
    },
  },
  {
    id: 'waving-banner',
    name: 'Waving Banner',
    description:
      'A tall pole with a team cloth flying from its side, rippling in the wind; one bold gold star, a pale hem.',
    round: 4,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.6,
        h: 1.0,
        amp: 0.12,
        arms: { trim: PALE, symbol: 'star', at: [0.47, 0.5], size: 0.62 },
      }),
  },
  {
    id: 'swallowtail-pennon',
    name: 'Swallowtail Pennon',
    description:
      'A long tapering team pennon with a deep swallow tail, streaming high above the roof; a gold disc near the pole.',
    round: 4,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.8,
        w: 2.4,
        h: 0.8,
        amp: 0.16,
        // Tapers toward the end, cut into two tails.
        shape: (u, v) => {
          const half = 0.5 - u * 0.22;
          if (Math.abs(v - 0.5) > half) return false;
          return !(u > 0.72 && Math.abs(v - 0.5) < (u - 0.72) * 0.9);
        },
        arms: { symbol: 'roundel', at: [0.18, 0.5], size: 0.6 },
      }),
  },
  {
    id: 'tower-gonfalon',
    name: 'Tower Gonfalon',
    description:
      "A banner hung from a cross bar, ending in three tails, with a gold tower: the town's arms, swaying gently.",
    round: 4,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.0,
        w: 1.2,
        h: 1.7,
        amp: 0.07,
        bar: true,
        // Three tails along the bottom.
        shape: (u, v) => v < 0.8 || Math.abs(((u * 3) % 1) - 0.5) < (1 - v) * 2.4,
        arms: { trim: GOLD, symbol: 'tower', at: [0.5, 0.42], size: 0.66 },
      }),
  },
  {
    id: 'quartered-banner',
    name: 'Quartered Banner',
    description:
      'A square banner quartered in team and pale cloth, a gold star in the middle; bold and readable from afar.',
    round: 4,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.3,
        h: 1.3,
        amp: 0.1,
        arms: {
          pattern: (p) => {
            p.rect(0, 0, 0.5, 0.5, PALE);
            p.rect(0.5, 0.5, 1, 1, PALE);
          },
          symbol: 'star',
          at: [0.5, 0.5],
          size: 0.36,
        },
      }),
  },
  // Round 5 (user: "make several options and the player can choose"): more
  // arms to pick from; in the game your own hall's panel switches between
  // all of these (the lab pick is the default).
  {
    id: 'chevron-banner',
    name: 'Chevron Banner',
    description: 'A team banner with a broad pale chevron and a gold roundel above it: simple, strong arms.',
    round: 5,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.4,
        h: 1.2,
        amp: 0.1,
        arms: {
          trim: GOLD,
          pattern: (p) =>
            p.poly(
              [
                [0, 1],
                [0.5, 0.42],
                [1, 1],
                [1, 0.78],
                [0.5, 0.2],
                [0, 0.78],
              ],
              PALE,
            ),
          symbol: 'roundel',
          at: [0.5, 0.33],
          size: 0.3,
        },
      }),
  },
  {
    id: 'cross-banner',
    name: 'Cross Banner',
    description:
      'A team cloth with a pale cross running edge to edge: reads at any distance, flies long and wide.',
    round: 5,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.4,
        w: 1.8,
        h: 1.1,
        amp: 0.13,
        arms: {
          pattern: (p) => {
            p.rect(0, 0.4, 1, 0.6, PALE);
            p.rect(0.3, 0, 0.42, 1, PALE);
          },
          symbol: 'none',
          at: [0.68, 0.5],
          size: 0.45,
        },
      }),
  },
  {
    id: 'crowned-gonfalon',
    name: 'Crowned Gonfalon',
    description:
      'A long gonfalon from a cross bar with a gold crown and a pointed foot, a pale hem along the top. Its crown is painted on the cloth and waves with it.',
    round: 5,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.0,
        w: 1.1,
        h: 1.8,
        amp: 0.07,
        bar: true,
        // One point at the bottom.
        shape: (u, v) => v < 0.75 || Math.abs(u - 0.5) < (1 - v) * 2,
        arms: { trim: PALE, symbol: 'crown', at: [0.5, 0.36], size: 0.7 },
      }),
  },
  // Round 6 (playtest, 2026-12-30: "needs more flag options"): six more arms, each a different
  // heraldic division or cut, so two players' banners never read alike.
  {
    id: 'bend-banner',
    name: 'Bend Banner',
    description: 'A pale band runs corner to corner across the team cloth, a gold star in the upper corner.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.5,
        h: 1.2,
        amp: 0.11,
        arms: {
          trim: GOLD,
          pattern: (p) =>
            p.poly(
              [
                [0, 0],
                [0.24, 0],
                [1, 0.76],
                [1, 1],
                [0.76, 1],
                [0, 0.24],
              ],
              PALE,
            ),
          symbol: 'star',
          at: [0.74, 0.3],
          size: 0.34,
        },
      }),
  },
  {
    id: 'per-pale-banner',
    name: 'Halved Banner',
    description:
      'Halved down the middle, team by the pole and pale at the far end, a gold sun on the team half.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.5,
        h: 1.15,
        amp: 0.11,
        arms: {
          pattern: (p) => p.rect(0.5, 0, 1, 1, PALE),
          symbol: 'sun',
          at: [0.26, 0.5],
          size: 0.5,
        },
      }),
  },
  {
    id: 'saltire-banner',
    name: 'Saltire Banner',
    description: 'A pale X from corner to corner, a gold roundel where the arms cross.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.3,
        w: 1.5,
        h: 1.15,
        amp: 0.12,
        arms: {
          pattern: (p) => {
            p.poly(
              [
                [0, 0],
                [0.13, 0],
                [1, 0.87],
                [1, 1],
                [0.87, 1],
                [0, 0.13],
              ],
              PALE,
            );
            p.poly(
              [
                [1, 0],
                [1, 0.13],
                [0.13, 1],
                [0, 1],
                [0, 0.87],
                [0.87, 0],
              ],
              PALE,
            );
          },
          symbol: 'roundel',
          at: [0.5, 0.5],
          size: 0.3,
        },
      }),
  },
  {
    id: 'bordered-banner',
    name: 'Bordered Banner',
    description: 'A broad pale border all round the team cloth, a big gold tower in the middle.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.2,
        w: 1.3,
        h: 1.4,
        amp: 0.1,
        arms: {
          pattern: (p) => {
            p.rect(0, 0, 1, 0.1, PALE);
            p.rect(0, 0.9, 1, 1, PALE);
            p.rect(0, 0, 0.1, 1, PALE);
            p.rect(0.9, 0, 1, 1, PALE);
          },
          symbol: 'tower',
          at: [0.5, 0.5],
          size: 0.56,
        },
      }),
  },
  {
    id: 'war-streamer',
    name: 'War Streamer',
    description:
      'A long narrow streamer tapering to a point, a pale cross by the pole: it streams far in the wind.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.6,
        w: 2.6,
        h: 0.8,
        amp: 0.2,
        shape: (u, v) => Math.abs(v - 0.5) < 0.5 - u * 0.44,
        arms: {
          pattern: (p) => {
            p.rect(0, 0.4, 0.34, 0.6, PALE);
            p.rect(0.12, 0, 0.2, 1, PALE);
          },
          symbol: 'none',
          at: [0.55, 0.5],
          size: 0.55,
        },
      }),
  },
  {
    id: 'fess-gonfalon',
    name: 'Banded Gonfalon',
    description:
      'A gonfalon from a cross bar, a broad pale band across its middle, a gold moon above and two tails below.',
    round: 6,
    build: (team, symbol = 'own', style) =>
      clothFlag(team, symbol, style, {
        height: 7.0,
        w: 1.2,
        h: 1.7,
        amp: 0.07,
        bar: true,
        shape: (u, v) => v < 0.82 || Math.abs(((u * 2) % 1) - 0.5) < (1 - v) * 2.8,
        arms: {
          trim: GOLD,
          pattern: (p) => p.rect(0, 0.5, 1, 0.64, PALE),
          symbol: 'moon',
          at: [0.5, 0.27],
          size: 0.5,
        },
      }),
  },
];

/** The Classic Standard's board: its size, where it hangs (left of the pole), and its arms. */
const STANDARD_W = 1.0;
const STANDARD_BOARD = 1.5;
const STANDARD_H = 1.9;
const STANDARD_X = -STANDARD_W / 2 - 0.05;
const STANDARD_ARMS: Arms = {
  trim: PALE,
  pattern: (p) => {
    p.rect(0, 0, 0.06, STANDARD_BOARD / STANDARD_H, PALE);
    p.rect(0.94, 0, 1, STANDARD_BOARD / STANDARD_H, PALE);
  },
  symbol: 'crown',
  at: [0.5, 0.42],
  size: 0.62,
};

/** The board with a two-pointed swallow tail below it (u across, v down). */
function standardShape(u: number, v: number): boolean {
  const body = STANDARD_BOARD / STANDARD_H;
  if (v <= body) return true;
  const t = (v - body) / (1 - body);
  const c = u < 0.5 ? 0.25 : 0.75;
  return Math.abs(u - c) < 0.25 * (1 - t);
}

/** Height of the board's top edge at a hall level. */
function standardTop(level: number): number {
  const base = level >= 5 ? 0.5 : level >= 3 ? 0.22 : 0;
  return base + 4.6 + Math.min(level, 5) * 0.25 - 0.25;
}

/**
 * The old base standard (manor halls, before the flag became its own pick): plinth, pole, the
 * board's bar and a finial; the board itself is painted (or plain blocks when `blocks`).
 */
function classicStandard(k: Kit, team: number, level: number, blocks: boolean): void {
  const h = 4.6 + Math.min(level, 5) * 0.25;
  const stone = level >= 3;
  if (level >= 5) {
    k.box(0.62, 0.45, 0.62, STONE, 0, 0.22, 0);
    k.box(0.7, 0.08, 0.7, STONE_DARK, 0, 0.47, 0);
  } else if (stone) k.box(0.55, 0.22, 0.55, STONE, 0, 0.11, 0);
  else for (let a = 0; a < 5; a++) k.stone(0.13, Math.cos(a * 1.26) * 0.22, 0.06, Math.sin(a * 1.26) * 0.22);
  const base = level >= 5 ? 0.5 : stone ? 0.22 : 0;
  k.cyl(0.06, h, level >= 3 ? TIMBER_DARK : LOGS[1], 0, base + h / 2, 0, undefined, 6);
  const top = standardTop(level);
  const bw = STANDARD_W;
  const bh = STANDARD_BOARD;
  const bx = STANDARD_X;
  k.cyl(0.025, bw + 0.2, TIMBER_DARK, bx, top, 0, [0, 0, Math.PI / 2], 5);
  k.cone(0.07, 0.3, level >= 5 ? GOLD : IRON, 0, base + h + 0.15, 0, 6);
  if (!blocks) return;
  k.box(bw, bh, 0.03, team, bx, top - bh / 2, 0);
  k.box(bw + 0.04, 0.06, 0.04, PALE, bx, top - 0.06, 0);
  for (const s of [-1, 1]) k.box(0.05, bh, 0.04, PALE, bx + (s * bw) / 2, top - bh / 2, 0);
  for (const s of [-1, 1])
    k.add(
      new CylinderGeometry(0, bw / 4, 0.4, 3),
      team,
      [bx + (s * bw) / 4, top - bh - 0.18, 0],
      [0, 0, Math.PI],
    );
}
