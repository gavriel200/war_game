/**
 * Trenches as a whole earthwork, not just a dip in the ground: along every
 * finished trench (`world.structures` of kind 'trench') a lumpy bank of
 * dug-out earth rises beside both rims, and the chosen TrenchStyle dresses
 * it: plank revetment posts, wattle hurdles, stone coping, reeds,
 * sharpened stakes or a short palisade. The dig itself (walls, floor) is
 * drawn by the ground overlay (groundDetail.ts / groundDip.ts).
 *
 * One merged mesh per trench segment, built once when it appears.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  type Scene,
} from 'three';
import { hash2Unit } from '../sim/core/noise';
import { terrainHeight } from '../sim/terrain';
import type { Structure } from '../sim/types';
import { hasTech } from '../sim/tech';
import type { World } from '../sim/world';
import type { TrenchStyle } from './catalog/trenches';
import { groundDip, TRENCH_HALF_WIDTH, TRENCH_RIM, trenchDistance } from './groundDip';
import { mergeParts, PAINTED_FLAT, painted } from './models/geometryKit';

const BOX = new BoxGeometry(1, 1, 1);
const POST = new CylinderGeometry(0.5, 0.5, 1, 6);
const TIP = new ConeGeometry(0.5, 1, 6);
const CLOD = new DodecahedronGeometry(1, 0);

const EARTH = 0x6a4c30;
const TIMBER = 0x6b4a2f;
const TIMBER_DARK = 0x4f3622;
const WICKER = 0xa8875a;
const REED = [0x7d8a3c, 0x93944a, 0x6b7a34] as const;

/**
 * Bank profile across, from the rim outward: [distance past the rim (m),
 * height share]. Its foot runs out wide and tucks under the grass, covering
 * where the coarser terrain mesh is sunk around the trench.
 */
const PROFILE: readonly [number, number][] = [
  [-0.02, 0],
  [0.18, 0.55],
  [0.42, 1],
  [0.7, 0.7],
  [1.0, 0.32],
  [1.35, 0.08],
  [1.7, -0.35],
];

/** The soft bank's profile: more points, a rounder crest and a long, low foot. */
const SOFT_PROFILE: readonly [number, number][] = [
  [-0.02, 0],
  [0.1, 0.35],
  [0.24, 0.72],
  [0.4, 0.95],
  [0.56, 1],
  [0.74, 0.86],
  [0.94, 0.6],
  [1.16, 0.34],
  [1.42, 0.14],
  [1.72, 0.03],
  [2.0, -0.35],
];

/** A segment's frame: start, unit direction along it, unit right side, length. */
interface Frame {
  ox: number;
  oz: number;
  ax: number;
  az: number;
  rx: number;
  rz: number;
  length: number;
  yaw: number;
}

/** Whether a trench segment carries sharpened stakes (by default: its owner researched Staked Trenches). */
export type StakesRule = (world: World, s: Structure, index: number) => boolean;

const byResearch: StakesRule = (world, s) => hasTech(world, s.owner, 'stakedTrenches');

export class TrenchesView {
  readonly root = new Group();
  /** Per structure index: the built mesh and whether it has stakes. */
  private readonly built = new Map<number, { mesh: Mesh; stakes: boolean }>();

  constructor(
    scene: Scene,
    private readonly style: TrenchStyle,
    private readonly stakesRule: StakesRule = byResearch,
  ) {
    this.root.name = 'trenches';
    scene.add(this.root);
  }

  /** Builds the earthwork for new trenches, and rebuilds any whose stakes changed (research). */
  update(world: World): void {
    world.structures.forEach((s, i) => {
      if (s.kind !== 'trench') return;
      const stakes = this.stakesRule(world, s, i);
      const have = this.built.get(i);
      if (have?.stakes === stakes) return;
      if (have) {
        this.root.remove(have.mesh);
        have.mesh.geometry.dispose();
      }
      const mesh = this.buildSegment(world, s, i, stakes);
      this.root.add(mesh);
      this.built.set(i, { mesh, stakes });
    });
  }

  private buildSegment(world: World, s: Structure, seed: number, stakes: boolean): Mesh {
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const length = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
    const f: Frame = {
      ox: s.from.x,
      oz: s.from.z,
      ax: dx / length,
      az: dz / length,
      rx: dz / length,
      rz: -dx / length,
      length,
      yaw: Math.atan2(dx, dz),
    };
    const parts: BufferGeometry[] = [];
    // Dug-out soil, whatever lines the walls: earth tinted a little toward the style.
    const earth = new Color(EARTH).lerp(new Color(this.style.wall), 0.25).getHex();
    for (const side of [-1, 1]) parts.push(this.bank(world, f, side, earth, seed));
    this.dress(world, f, seed, parts);
    if (stakes) this.stakes(world, f, seed, parts);
    const mesh = new Mesh(mergeParts(parts), PAINTED_FLAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** The spoil bank on one side: a lumpy ridge following the ground, sunk where another trench runs. */
  private bank(world: World, f: Frame, side: number, color: number, seed: number): BufferGeometry {
    const soft = this.style.softBank;
    const profile = soft ? SOFT_PROFILE : PROFILE;
    const height = 0.34 * this.style.bank;
    const steps = Math.max(2, Math.ceil(f.length / (soft ? 0.18 : 0.3)));
    const rows: number[][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * f.length;
      const lump = 0.75 + 0.5 * hash2Unit(seed * 7 + i, side + 3, 41);
      // Tapered at the ends, where the next segment's bank takes over.
      const taper = Math.min(1, (Math.min(t, f.length - t) + 0.4) / 0.8);
      const row: number[] = [];
      for (let j = 0; j < profile.length; j++) {
        const [d, share] = profile[j] ?? [0, 0];
        const off = side * (TRENCH_RIM + d);
        const x = f.ox + f.ax * t + f.rx * off;
        const z = f.oz + f.az * t + f.rz * off;
        const inside = trenchDistance(world, x, z) < TRENCH_RIM - 0.03;
        // Soft banks are lumpy across as well as along (clods, not a ruled ridge).
        const across = soft ? 0.85 + 0.3 * hash2Unit(seed * 13 + i, j + side * 31, 59) : 1;
        const h = inside ? -0.12 : height * share * lump * across * taper;
        row.push(x, terrainHeight(world.terrain, x, z) - groundDip(world, x, z) + h + 0.015, z);
      }
      rows.push(row);
    }
    const pos: number[] = [];
    const n = profile.length;
    const v = (row: number[], j: number): number[] => row.slice(j * 3, j * 3 + 3);
    for (let i = 0; i < steps; i++) {
      const a = rows[i] ?? [];
      const b = rows[i + 1] ?? [];
      for (let j = 0; j < n - 1; j++) {
        const quad = [v(a, j), v(b, j), v(b, j + 1), v(a, j + 1)];
        // Wind so faces point up on either side.
        const [p0, p1, p2, p3] = side > 0 ? quad : [quad[0], quad[3], quad[2], quad[1]];
        pos.push(...(p0 ?? []), ...(p1 ?? []), ...(p2 ?? []), ...(p0 ?? []), ...(p2 ?? []), ...(p3 ?? []));
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const out = painted(geo, color, { jitter: soft ? 0.06 : 0.1, seed });
    if (soft) shadeToFoot(out, color, soft.foot, steps, n);
    return out;
  }

  /**
   * A part in the segment's frame: `across` m to the right of the line, `along`
   * m from its start, `up` m above the ground there; tilted `tiltAcross`
   * (outward is positive on the right side) and `tiltAlong` radians.
   */
  private part(
    world: World,
    f: Frame,
    geo: BufferGeometry,
    color: number,
    o: {
      across: number;
      along: number;
      up: number;
      size: [number, number, number];
      tiltAcross?: number;
      tiltAlong?: number;
      spin?: number;
    },
  ): BufferGeometry {
    const x = f.ox + f.ax * o.along + f.rx * o.across;
    const z = f.oz + f.az * o.along + f.rz * o.across;
    const g = geo.clone();
    g.scale(...o.size);
    if (o.spin) g.rotateY(o.spin);
    g.rotateZ(-(o.tiltAcross ?? 0));
    g.rotateX(o.tiltAlong ?? 0);
    g.rotateY(f.yaw);
    g.translate(x, terrainHeight(world.terrain, x, z) - groundDip(world, x, z) + o.up, z);
    return painted(g, color, { jitter: 0.08 });
  }

  /** Sharpened stakes on the outer (right) bank, leaning out toward an attacker. */
  private stakes(world: World, f: Frame, seed: number, parts: BufferGeometry[]): void {
    const n = Math.max(1, Math.floor(f.length / 0.55));
    const across = TRENCH_RIM + 0.52;
    for (let i = 0; i <= n; i++) {
      const along = (i / n) * f.length;
      const lean = 0.65 + hash2Unit(seed * 13 + i, 14, 77) * 0.15;
      parts.push(
        this.part(world, f, POST, TIMBER, {
          across,
          along,
          up: 0.25,
          size: [0.07, 0.8, 0.07],
          tiltAcross: lean,
        }),
        this.part(world, f, TIP, 0xc9a874, {
          across: across + Math.sin(lean) * 0.47,
          along,
          up: 0.25 + Math.cos(lean) * 0.47,
          size: [0.07, 0.14, 0.07],
          tiltAcross: lean,
        }),
      );
    }
  }

  /** The style's props along the segment. */
  private dress(world: World, f: Frame, seed: number, parts: BufferGeometry[]): void {
    const rnd = (i: number, k: number): number => hash2Unit(seed * 13 + i, k, 77);
    const rim = TRENCH_HALF_WIDTH + 0.04;
    const bankTop = TRENCH_RIM + 0.42;
    const each = (spacing: number, fn: (along: number, i: number) => void): void => {
      const n = Math.max(1, Math.floor(f.length / spacing));
      for (let i = 0; i <= n; i++) fn((i / n) * f.length, i);
    };
    switch (this.style.dressing) {
      case 'earth':
        each(0.7, (along, i) => {
          const side = rnd(i, 1) > 0.5 ? 1 : -1;
          const r = 0.06 + rnd(i, 2) * 0.07;
          parts.push(
            this.part(world, f, CLOD, this.style.wall, {
              across: side * (bankTop + (rnd(i, 3) - 0.5) * 0.5),
              along,
              up: 0.2 * this.style.bank,
              size: [r, r * 0.7, r],
              spin: rnd(i, 4) * 6,
            }),
          );
        });
        break;
      case 'planks':
        // Revetment posts on both rims, a capping board along each.
        each(1.2, (along) => {
          for (const side of [-1, 1])
            parts.push(
              this.part(world, f, BOX, TIMBER_DARK, {
                across: side * rim,
                along,
                up: -0.3,
                size: [0.1, 1.0, 0.1],
              }),
            );
        });
        for (const side of [-1, 1])
          parts.push(
            this.part(world, f, BOX, TIMBER, {
              across: side * (rim + 0.06),
              along: f.length / 2,
              up: 0.06,
              size: [0.16, 0.06, f.length],
            }),
          );
        break;
      case 'wattle':
        // Hurdle tops: stakes poking above the rim with a woven rail.
        each(0.45, (along, i) => {
          for (const side of [-1, 1])
            parts.push(
              this.part(world, f, POST, TIMBER_DARK, {
                across: side * rim,
                along,
                up: 0.0,
                size: [0.05, 0.42 + rnd(i, side + 5) * 0.08, 0.05],
              }),
            );
        });
        for (const side of [-1, 1])
          for (const [k, up] of [
            [0, 0.08],
            [1, 0.15],
          ] as const)
            parts.push(
              this.part(world, f, BOX, WICKER, {
                across: side * (rim + (k ? 0.02 : -0.02)),
                along: f.length / 2,
                up,
                size: [0.05, 0.06, f.length],
              }),
            );
        break;
      case 'stone':
        // Flat coping stones along both rims.
        each(0.42, (along, i) => {
          for (const side of [-1, 1]) {
            const shade = 0.82 + rnd(i, side + 7) * 0.3;
            parts.push(
              this.part(world, f, BOX, new Color(this.style.wall).multiplyScalar(shade).getHex(), {
                across: side * (rim + 0.12),
                along: along + (rnd(i, 8) - 0.5) * 0.1,
                up: 0.04,
                size: [0.34, 0.1, 0.36 + rnd(i, 9) * 0.1],
                spin: (rnd(i, 10) - 0.5) * 0.4,
              }),
            );
          }
        });
        break;
      case 'mud':
        // Reed tufts along the wet rims.
        each(0.55, (along, i) => {
          if (rnd(i, 11) < 0.35) return;
          const side = rnd(i, 12) > 0.5 ? 1 : -1;
          for (let k = 0; k < 3; k++)
            parts.push(
              this.part(world, f, TIP, REED[k % 3] ?? REED[0], {
                across: side * (rim + 0.08 + k * 0.06),
                along: along + (k - 1) * 0.07,
                up: 0.15,
                size: [0.04, 0.38 + rnd(i, 13 + k) * 0.2, 0.04],
                tiltAcross: side * (k - 1) * 0.25,
              }),
            );
        });
        break;
      case 'stakes':
        this.stakes(world, f, seed, parts);
        break;
      case 'palisade':
        // A short palisade of pointed logs on the right bank.
        each(0.2, (along, i) => {
          const h = 0.95 + rnd(i, 15) * 0.15;
          parts.push(
            this.part(world, f, POST, i % 2 ? TIMBER : TIMBER_DARK, {
              across: bankTop + 0.15,
              along,
              up: h / 2 - 0.1,
              size: [0.1, h, 0.1],
            }),
            this.part(world, f, TIP, 0xc9a874, {
              across: bankTop + 0.15,
              along,
              up: h - 0.05,
              size: [0.1, 0.16, 0.1],
            }),
          );
        });
        parts.push(
          this.part(world, f, BOX, TIMBER_DARK, {
            across: bankTop + 0.08,
            along: f.length / 2,
            up: 0.6,
            size: [0.05, 0.08, f.length],
          }),
        );
        break;
    }
  }
}

/**
 * Recolors a soft bank from dug earth (`crest`, near the trench) to `foot`
 * (grassy earth) across its profile, per vertex, so it fades into the
 * meadow. The bank's triangles come in rows: per step, per profile band, two
 * triangles (six vertices) whose band index tells how far out they lie.
 */
function shadeToFoot(geo: BufferGeometry, crest: number, foot: number, steps: number, n: number): void {
  const colors = geo.getAttribute('color');
  if (!colors) return;
  const a = new Color(crest);
  const b = new Color(foot);
  const c = new Color();
  const bands = n - 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < bands; j++) {
      // Earth on the inner half, greening over the outer bands.
      const t = Math.min(1, Math.max(0, (j / Math.max(1, bands - 1) - 0.35) / 0.55));
      const k = t * t * (3 - 2 * t);
      for (let v = 0; v < 6; v++) {
        const idx = (i * bands + j) * 6 + v;
        if (idx >= colors.count) continue;
        const shade = colors.getX(idx) / Math.max(1e-3, a.r);
        c.copy(a)
          .lerp(b, k)
          .multiplyScalar(Math.min(1.2, Math.max(0.8, shade)));
        colors.setXYZ(idx, c.r, c.g, c.b);
      }
    }
  }
  colors.needsUpdate = true;
}
