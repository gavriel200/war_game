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
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  type BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Object3D,
} from 'three';
import { GOLD, IRON, Kit, LOGS, STONE, STONE_DARK, TIMBER_DARK } from './levelKit';
import type { VariantMeta } from './types';

export interface FlagModel {
  readonly root: Group;
  setLevel(level: number): void;
  /** Sways the cloth (seconds). */
  animate(time: number): void;
}

export interface FlagVariant extends VariantMeta {
  build(teamColor: number): FlagModel;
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
 * A cloth: a subdivided plane hanging from (0, 0) toward -x and down,
 * `w` wide and `h` tall, with a shape cut by `inside(u, v)` (u across from
 * the pole 0→1, v down 0→1). Waves travel out from the pole; the free end
 * moves most.
 */
class Cloth {
  readonly mesh: Mesh;
  private readonly base: Float32Array;

  constructor(
    w: number,
    h: number,
    color: number,
    private readonly amp: number,
    shape: (u: number, v: number) => boolean = () => true,
    /** Hung from a bar in front of the pole: sways most at the foot and only billows forward (never back into the pole). */
    private readonly hanging = false,
  ) {
    const geo = new PlaneGeometry(w, h, 14, 8);
    geo.translate(-w / 2, -h / 2, 0);
    // Cut the shape (tails, points) by collapsing vertices outside it onto the pole edge row.
    const pos = geo.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = -pos.getX(i) / w;
      const v = -pos.getY(i) / h;
      if (!shape(u, v)) {
        // Pull it back toward the nearest kept u on this row.
        let uu = u;
        while (uu > 0 && !shape(uu, v)) uu -= 1 / 14;
        pos.setX(i, -Math.max(0, uu) * w);
      }
    }
    this.base = new Float32Array(pos.array as Float32Array);
    this.mesh = new Mesh(
      geo,
      new MeshStandardMaterial({ color, roughness: 0.85, side: DoubleSide, flatShading: true }),
    );
    this.mesh.castShadow = true;
  }

  /** Moves the cloth (and any emblem geometries laid on it) with the same wave. */
  wave(time: number, extra: readonly BufferGeometry[] = []): void {
    for (const g of [this.mesh.geometry, ...extra]) {
      const pos = g.getAttribute('position') as BufferAttribute;
      const base = (g.userData['base'] as Float32Array | undefined) ?? this.base;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3] ?? 0;
        const y = base[i * 3 + 1] ?? 0;
        if (this.hanging) {
          // Down from the bar, pushed forward by the breeze: 0 at the bar, never negative.
          const drop = Math.min(1, -y / 1.4);
          const sway = Math.sin(y * 2.6 + time * 2.4) * 0.6 + Math.sin(x * 4.1 - y * 1.9 + time * 3.7) * 0.4;
          pos.setZ(i, (base[i * 3 + 2] ?? 0) + (sway + 1) * 0.5 * this.amp * drop);
          continue;
        }
        const reach = Math.min(1, -x / 1.2);
        const z =
          Math.sin(x * 3.2 + time * 3.1) * this.amp * reach +
          Math.sin(x * 5.3 - y * 1.7 + time * 4.3) * this.amp * 0.35 * reach;
        pos.setZ(i, (base[i * 3 + 2] ?? 0) + z);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
    }
  }
}

/** An emblem shape lying on the cloth (a hair in front), remembered for the wave. */
function emblem(geo: BufferGeometry, color: number, x: number, y: number, z = 0.012): Mesh {
  geo.translate(x, y, z);
  geo.userData['base'] = new Float32Array(geo.getAttribute('position').array as Float32Array);
  const m = new Mesh(
    geo,
    new MeshStandardMaterial({ color, roughness: 0.6, side: DoubleSide, flatShading: true }),
  );
  return m;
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

/** A cloth flag on a pole with emblems; the plinth grows with the hall. */
function clothFlag(
  team: number,
  o: {
    height: number;
    w: number;
    h: number;
    amp: number;
    shape?: (u: number, v: number) => boolean;
    emblems: (team: number) => Mesh[];
    /** A cross bar the cloth hangs from (gonfalon), instead of flying from the pole's side. */
    bar?: boolean;
    trim?: number;
  },
): FlagModel {
  const root = new Group();
  const baseAt = footings(root);
  const mast = new Group();
  root.add(mast);
  mast.add(pole(o.height, GOLD));
  const cloth = new Cloth(o.w, o.h, team, o.amp, o.shape, o.bar);
  const holder = new Group();
  // A gonfalon hangs from its bar just in front of the pole (it used to hang
  // through the pole's middle, and the wave pushed the cloth through it).
  holder.position.set(o.bar ? o.w / 2 : -0.06, o.height - 0.12, o.bar ? BAR_FRONT : 0);
  holder.add(cloth.mesh);
  const marks = o.emblems(team);
  holder.add(...marks);
  if (o.trim !== undefined) {
    const band = new Mesh(
      new PlaneGeometry(o.w, 0.07),
      new MeshStandardMaterial({ color: o.trim, side: DoubleSide }),
    );
    band.position.set(-o.w / 2, -0.035, 0.006);
    holder.add(band);
  }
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
  const markGeos = marks.map((m) => m.geometry);
  return {
    root,
    setLevel(level) {
      mast.position.y = baseAt(level);
    },
    animate(time) {
      cloth.wave(time, markGeos);
    },
  };
}

/** A five-point star (for emblems), as a flat shape in the cloth's plane. */
function star(r: number): BufferGeometry {
  const g = new CircleGeometry(r, 10);
  const pos = g.getAttribute('position') as BufferAttribute;
  for (let i = 1; i < pos.count; i++) {
    const k = i % 2 === 0 ? 0.45 : 1;
    pos.setXY(i, pos.getX(i) * k, pos.getY(i) * k);
  }
  return g;
}

/** A tower (emblem): body, battlements and a door, flat. */
function towerEmblem(color: number, x: number, y: number): Mesh[] {
  const body = emblem(new PlaneGeometry(0.34, 0.42), color, x, y);
  const merlons = [-0.12, 0, 0.12].map((dx) => emblem(new PlaneGeometry(0.08, 0.1), color, x + dx, y + 0.26));
  return [body, ...merlons];
}

/** A crown (emblem): a band with three points, flat. */
function crownEmblem(color: number, x: number, y: number): Mesh[] {
  const band = emblem(new PlaneGeometry(0.44, 0.12), color, x, y);
  const points = [-0.16, 0, 0.16].map((dx, i) => {
    const g = new CircleGeometry(i === 1 ? 0.14 : 0.11, 3);
    g.rotateZ(Math.PI / 2);
    return emblem(g, color, x + dx, y + (i === 1 ? 0.13 : 0.11));
  });
  return [band, ...points];
}

export const FLAG_VARIANTS: readonly FlagVariant[] = [
  {
    id: 'classic-standard',
    name: 'Classic Standard',
    description:
      'The standard the hall had: a stiff team board with a pale border, a swallow tail and a gold crown.',
    round: 1,
    build: (team) => {
      const root = new Group();
      const kits = [1, 2, 3, 4, 5].map((lv) => {
        const k = new Kit();
        classicStandard(k, team, lv);
        const m = k.mesh();
        root.add(m);
        return m;
      });
      return {
        root,
        setLevel: (level) => kits.forEach((m, i) => (m.visible = i + 1 === Math.min(5, Math.max(1, level)))),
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
    build: (team) =>
      clothFlag(team, {
        height: 7.2,
        w: 1.6,
        h: 1.0,
        amp: 0.12,
        trim: PALE,
        emblems: () => [emblem(star(0.3), GOLD, -0.75, -0.5)],
      }),
  },
  {
    id: 'swallowtail-pennon',
    name: 'Swallowtail Pennon',
    description:
      'A long tapering team pennon with a deep swallow tail, streaming high above the roof; a gold disc near the pole.',
    round: 4,
    build: (team) =>
      clothFlag(team, {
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
        emblems: () => [emblem(new CircleGeometry(0.2, 12), GOLD, -0.42, -0.4)],
      }),
  },
  {
    id: 'tower-gonfalon',
    name: 'Tower Gonfalon',
    description:
      "A banner hung from a cross bar, ending in three tails, with a gold tower: the town's arms, swaying gently.",
    round: 4,
    build: (team) =>
      clothFlag(team, {
        height: 7.0,
        w: 1.2,
        h: 1.7,
        amp: 0.07,
        bar: true,
        trim: GOLD,
        // Three tails along the bottom.
        shape: (u, v) => v < 0.8 || Math.abs(((u * 3) % 1) - 0.5) < (1 - v) * 2.4,
        emblems: () => towerEmblem(GOLD, -0.6, -0.75),
      }),
  },
  {
    id: 'quartered-banner',
    name: 'Quartered Banner',
    description:
      'A square banner quartered in team and pale cloth, a small gold star in the middle; bold and readable from afar.',
    round: 4,
    build: (team) =>
      clothFlag(team, {
        height: 7.2,
        w: 1.3,
        h: 1.3,
        amp: 0.1,
        emblems: () => [
          emblem(new PlaneGeometry(0.65, 0.65), PALE, -0.325, -0.325),
          emblem(new PlaneGeometry(0.65, 0.65), PALE, -0.975, -0.975),
          emblem(star(0.18), GOLD, -0.65, -0.65, 0.02),
        ],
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
    build: (team) =>
      clothFlag(team, {
        height: 7.2,
        w: 1.4,
        h: 1.2,
        amp: 0.1,
        trim: GOLD,
        emblems: () => {
          const chevron = (dx: number): Mesh => {
            const g = new PlaneGeometry(0.85, 0.2);
            // Arms rise to an apex in the middle: a ^ (the fly end is toward -x).
            g.rotateZ(dx < 0 ? 0.62 : -0.62);
            return emblem(g, PALE, -0.7 + dx, -0.75);
          };
          return [chevron(-0.3), chevron(0.3), emblem(new CircleGeometry(0.15, 12), GOLD, -0.7, -0.32)];
        },
      }),
  },
  {
    id: 'cross-banner',
    name: 'Cross Banner',
    description:
      'A team cloth with a pale cross running edge to edge: reads at any distance, flies long and wide.',
    round: 5,
    build: (team) =>
      clothFlag(team, {
        height: 7.4,
        w: 1.8,
        h: 1.1,
        amp: 0.13,
        emblems: () => [
          emblem(new PlaneGeometry(1.8, 0.22), PALE, -0.9, -0.55),
          emblem(new PlaneGeometry(0.22, 1.1), PALE, -0.65, -0.55, 0.014),
        ],
      }),
  },
  {
    id: 'crowned-gonfalon',
    name: 'Crowned Gonfalon',
    description:
      'A long gonfalon from a cross bar with a gold crown and a pointed foot, a pale hem along the top.',
    round: 5,
    build: (team) =>
      clothFlag(team, {
        height: 7.0,
        w: 1.1,
        h: 1.8,
        amp: 0.07,
        bar: true,
        trim: PALE,
        // One point at the bottom.
        shape: (u, v) => v < 0.75 || Math.abs(u - 0.5) < (1 - v) * 2,
        emblems: () => crownEmblem(GOLD, -0.55, -0.7),
      }),
  },
];

/**
 * The old base standard (manor halls, before the flag became its own pick),
 * at the pole's foot: plinth, pole, a board banner with a crown, a finial.
 */
function classicStandard(k: Kit, team: number, level: number): void {
  const h = 4.6 + Math.min(level, 5) * 0.25;
  const stone = level >= 3;
  if (level >= 5) {
    k.box(0.62, 0.45, 0.62, STONE, 0, 0.22, 0);
    k.box(0.7, 0.08, 0.7, STONE_DARK, 0, 0.47, 0);
  } else if (stone) k.box(0.55, 0.22, 0.55, STONE, 0, 0.11, 0);
  else for (let a = 0; a < 5; a++) k.stone(0.13, Math.cos(a * 1.26) * 0.22, 0.06, Math.sin(a * 1.26) * 0.22);
  const base = level >= 5 ? 0.5 : stone ? 0.22 : 0;
  k.cyl(0.06, h, level >= 3 ? TIMBER_DARK : LOGS[1], 0, base + h / 2, 0, undefined, 6);
  const top = base + h - 0.25;
  const bw = 1.0;
  const bh = 1.5;
  const bx = -bw / 2 - 0.05;
  k.cyl(0.025, bw + 0.2, TIMBER_DARK, bx, top, 0, [0, 0, Math.PI / 2], 5);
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
  const cy = top - bh * 0.48;
  for (const face of [1, -1]) {
    const fz = face * 0.035;
    k.box(0.56, 0.14, 0.02, GOLD, bx, cy - 0.12, fz);
    for (let i = 0; i < 5; i++) {
      const px = bx - 0.24 + i * 0.12;
      const tall = i % 2 === 0 ? 0.3 : 0.2;
      k.add(
        new CylinderGeometry(0, 0.06, tall, 3),
        GOLD,
        [px, cy - 0.05 + tall / 2, fz],
        [Math.PI / 2, 0, 0],
      );
    }
  }
  k.cone(0.07, 0.3, level >= 5 ? GOLD : IRON, 0, base + h + 0.15, 0, 6);
}
