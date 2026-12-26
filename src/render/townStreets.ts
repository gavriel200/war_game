/**
 * The streets of a growing town (user, 2026-12-25: "start with roads around the buildings — like
 * in a crammed city start roads coming from the town and then from this road come more roads into
 * streets randomly — then on the streets crammed houses, random but starting more from the
 * center, near the base, crammed near each other, and people walking on the streets… streets
 * themselves evolve with better roads").
 *
 * Scenery only (render/townLife.ts draws it; nothing in the World knows about it): a few main
 * roads run out from the hall, side streets branch off them at random, and lanes off those; each
 * street has house plots packed along both sides, doors to the street. All randomness comes from
 * the world seed and the hall's place, so a town always lays out the same way.
 */
import { hash2Unit } from '../sim/core/noise';

export interface Street {
  readonly points: readonly { x: number; z: number }[];
  /** 0 a main road out of the centre, 1 a side street, 2 a lane. */
  readonly rank: 0 | 1 | 2;
}

export interface Plot {
  readonly key: string;
  readonly x: number;
  readonly z: number;
  /** Turned so the door (+z) faces the street. */
  readonly yaw: number;
  /** How far along its street from the centre (m): plots near the centre fill first. */
  readonly along: number;
  readonly rank: 0 | 1 | 2;
  /** Its street (index into the plan) and how far along that street it stands (m). */
  readonly street: number;
  readonly onStreet: number;
}

/** Street widths by rank (m). */
export const STREET_WIDTH = [1.7, 1.25, 0.9] as const;

const STEP = 2;

/**
 * Lays out the streets of a town round `center` out to `reach` m. `blocked` says where a street
 * may not go (buildings, walls, water, steep ground).
 */
export function planStreets(
  center: { x: number; z: number },
  seed: number,
  reach: number,
  blocked: (x: number, z: number) => boolean,
  opts: { branches?: number; wobble?: number } = {},
): Street[] {
  const busy = opts.branches ?? 0;
  const wobble = opts.wobble ?? 1;
  const streets: Street[] = [];
  const h = (a: number, b: number): number => hash2Unit(center.x * 0.37 + a, center.z * 0.53 + b, seed + 913);
  /** Too close to a street already laid (other than the one it branches off). */
  const crowded = (x: number, z: number, except: number): boolean =>
    streets.some((s, i) => i !== except && s.points.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 4.2 * 4.2));
  /** Walks a street out from (x, z) on `heading`, wobbling a little, until blocked, crowded or out of reach. */
  const walk = (
    x0: number,
    z0: number,
    heading: number,
    maxLen: number,
    rank: 0 | 1 | 2,
    parent: number,
    salt: number,
  ): Street | null => {
    const pts = [{ x: x0, z: z0 }];
    let x = x0;
    let z = z0;
    let a = heading;
    for (let s = 0; s < maxLen; s += STEP) {
      a += (h(salt, s) - 0.5) * (rank === 0 ? 0.16 : 0.22) * wobble;
      let nx = x + Math.sin(a) * STEP;
      let nz = z + Math.cos(a) * STEP;
      if (blocked(nx, nz)) {
        // Bend round what's in the way, or stop.
        let turned = false;
        for (const d of [0.5, -0.5, 0.9, -0.9]) {
          const tx = x + Math.sin(a + d) * STEP;
          const tz = z + Math.cos(a + d) * STEP;
          if (!blocked(tx, tz)) {
            a += d;
            nx = tx;
            nz = tz;
            turned = true;
            break;
          }
        }
        if (!turned) break;
      }
      if (Math.hypot(nx - center.x, nz - center.z) > reach) break;
      if (rank > 0 && s > 2 && crowded(nx, nz, parent)) break;
      x = nx;
      z = nz;
      pts.push({ x, z });
    }
    return pts.length >= 3 ? { points: pts, rank } : null;
  };
  // Main roads: three or four out of the centre, spread round it.
  const mains = 3 + (h(1, 2) < 0.5 ? 1 : 0) + Math.round(busy);
  const turn = h(3, 4) * Math.PI * 2;
  for (let i = 0; i < mains; i++) {
    const a = turn + (i / mains) * Math.PI * 2 + (h(i, 5) - 0.5) * 0.5;
    // Start clear of the hall: step out until free ground.
    // From right by the hall (user, 2026-12-26: "start much closer to the center"): out only as far
    // as the hall and its yard are in the way.
    let r = WEB_START;
    while (r < 12 && blocked(center.x + Math.sin(a) * r, center.z + Math.cos(a) * r)) r += 0.5;
    const s = walk(center.x + Math.sin(a) * r, center.z + Math.cos(a) * r, a, reach, 0, -1, i * 17);
    if (s) streets.push(s);
  }
  // Side streets off the main roads, then lanes off those, at random along them.
  for (const [rank, every, chance0, minLen, maxLen] of [
    [1, 6, 0.75, 6, 14],
    [2, 5, 0.4, 4, 8],
  ] as const) {
    const chance = Math.min(0.95, chance0 + busy * 0.35);
    const parents = streets.map((s, i) => ({ s, i })).filter(({ s }) => s.rank === rank - 1);
    for (const { s, i } of parents) {
      const pts = s.points;
      for (let k = 2; k < pts.length - 1; k += Math.round(every / STEP)) {
        if (h(i * 31 + k, rank) > chance) continue;
        const p = pts[k];
        const q = pts[k + 1];
        if (!p || !q) continue;
        const dir = Math.atan2(q.x - p.x, q.z - p.z);
        const side = h(k, i + rank * 7) < 0.5 ? 1 : -1;
        const a = dir + side * (Math.PI / 2 + (h(k + 3, i) - 0.5) * 0.4);
        const len = minLen + h(k + 5, i + 1) * (maxLen - minLen);
        const off = STREET_WIDTH[rank - 1] ?? 1;
        const b = walk(
          p.x + Math.sin(a) * off,
          p.z + Math.cos(a) * off,
          a,
          len,
          rank,
          i,
          i * 53 + k * 7 + rank,
        );
        if (b) streets.push(b);
      }
    }
  }
  return streets;
}

/**
 * A spider-web town (user, eighth lab batch: "more like a spider web coming out from towns and
 * cities with randomized streets… houses side to side, the door facing the street, and a street
 * behind so houses go back to back… lines, but sometimes at an angle from the line like real
 * streets"): main roads run straight out from the hall, turning now and then at an angle; ring
 * streets join neighbouring roads at set distances, as straight runs with a corner or two, so the
 * rows of houses between two rings stand back to back; short alleys here and there. A ring piece
 * stops where something's in the way, and some are left out, so no two towns are alike.
 */
/** How far from the centre (m) a web town's first streets and ring begin (was 5). */
const WEB_START = 3.4;

export function planWeb(
  center: { x: number; z: number },
  seed: number,
  reach: number,
  blocked: (x: number, z: number) => boolean,
  ring = RING,
): Street[] {
  const h = (a: number, b: number): number => hash2Unit(center.x * 0.41 + a, center.z * 0.29 + b, seed + 577);
  const step = Math.min(STEP, ring * 0.3);
  const streets: Street[] = [];
  const n = 5 + (h(1, 1) < 0.5 ? 1 : 0) + (h(2, 2) > 0.85 ? 1 : 0);
  const turn = h(3, 3) * Math.PI * 2;
  const headings: number[] = [];
  for (let i = 0; i < n; i++) {
    let a = turn + (i / n) * Math.PI * 2 + (h(i, 4) - 0.5) * 0.45;
    headings.push(a);
    // From right by the hall (user, 2026-12-26: "start much closer to the center"): out only as far
    // as the hall and its yard are in the way.
    let r = WEB_START;
    while (r < 12 && blocked(center.x + Math.sin(a) * r, center.z + Math.cos(a) * r)) r += 0.5;
    let x = center.x + Math.sin(a) * r;
    let z = center.z + Math.cos(a) * r;
    const pts = [{ x, z }];
    let straight = 0;
    for (let s = 0; s < reach; s += STEP) {
      // Straight runs, a corner now and then.
      if (++straight > 3 && h(i * 13 + s, 7) < 0.18) {
        a += (h(i, s + 9) < 0.5 ? -1 : 1) * (0.2 + h(s, i + 11) * 0.3);
        straight = 0;
      }
      let nx = x + Math.sin(a) * STEP;
      let nz = z + Math.cos(a) * STEP;
      if (blocked(nx, nz)) {
        // Round what's in the way (a corner), or stop.
        const d = [0.5, -0.5, 0.9, -0.9].find(
          (t) => !blocked(x + Math.sin(a + t) * STEP, z + Math.cos(a + t) * STEP),
        );
        if (d === undefined) break;
        a += d;
        nx = x + Math.sin(a) * STEP;
        nz = z + Math.cos(a) * STEP;
        straight = 0;
      }
      if (Math.hypot(nx - center.x, nz - center.z) > reach) break;
      x = nx;
      z = nz;
      pts.push({ x, z });
    }
    if (pts.length >= 3) streets.push({ points: pts, rank: 0 });
  }
  /** Where a radial's line crosses `d` m out (by its first heading, so a ring is there even if
   *  the road itself was stopped short by something in the way). */
  const at = (i: number, d: number): { x: number; z: number } => {
    const a = headings[i % n] ?? 0;
    return { x: center.x + Math.sin(a) * d, z: center.z + Math.cos(a) * d };
  };
  // Rings every RING m: a straight run between neighbouring roads, with a corner in the middle.
  for (let d = WEB_START + ring * 0.7; d < reach; d += ring) {
    for (let i = 0; i < n; i++) {
      if (h(i * 7 + d, 21) < 0.22) continue;
      const a = at(i, d);
      const b = at(i + 1, d);
      // The corner: out to the ring's own radius between the two roads (a web, not a polygon).
      const ma = Math.atan2(a.x + b.x - 2 * center.x, a.z + b.z - 2 * center.z);
      const mid = { x: center.x + Math.sin(ma) * d, z: center.z + Math.cos(ma) * d };
      const pts: { x: number; z: number }[] = [];
      for (const [p, q] of [
        [a, mid],
        [mid, b],
      ] as const) {
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const steps = Math.max(1, Math.round(len / step));
        for (let k = pts.length === 0 ? 0 : 1; k <= steps; k++)
          pts.push({ x: p.x + ((q.x - p.x) * k) / steps, z: p.z + ((q.z - p.z) * k) / steps });
      }
      // Broken where something's in the way: every clear run long enough is a street.
      let run: { x: number; z: number }[] = [];
      for (const p of [...pts, null]) {
        if (p && !blocked(p.x, p.z)) {
          run.push(p);
          continue;
        }
        if (run.length >= 3) streets.push({ points: run, rank: 1 });
        run = [];
      }
    }
  }
  // Alleys: short spurs off the rings, outward, between the house rows.
  const rings = streets.filter((st) => st.rank === 1);
  rings.forEach((st, j) => {
    const pts = st.points;
    for (let k = 3; k < pts.length - 2; k += 4) {
      if (h(j * 17 + k, 31) > 0.3) continue;
      const p = pts[k];
      if (!p) continue;
      const a = Math.atan2(p.x - center.x, p.z - center.z);
      const out: { x: number; z: number }[] = [p];
      for (let s = 1; s <= 2; s++) {
        const q = { x: p.x + Math.sin(a) * step * s, z: p.z + Math.cos(a) * step * s };
        if (blocked(q.x, q.z)) break;
        out.push(q);
      }
      if (out.length >= 3) streets.push({ points: out, rank: 2 });
    }
  });
  return streets;
}

/** Spider-web rings: far enough apart for two rows of houses back to back between them (m). */
const RING = 7;

/**
 * House plots packed along both sides of every street, `spacing` m apart and `back` m from the
 * street's middle, doors to the street; `along` counts from the town centre (side streets add
 * their parent's distance) so the centre fills first.
 */
export function streetPlots(
  streets: readonly Street[],
  center: { x: number; z: number },
  spacing: number,
  back: number,
  widthScale = 1,
): Plot[] {
  const plots: Plot[] = [];
  streets.forEach((s, si) => {
    const pts = s.points;
    const first = pts[0];
    const start = first ? Math.hypot(first.x - center.x, first.z - center.z) : 0;
    let dist = 0;
    let next = spacing * 0.5;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (!a || !b) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / len;
      const dz = (b.z - a.z) / len;
      while (next <= dist + len) {
        const t = next - dist;
        const x = a.x + dx * t;
        const z = a.z + dz * t;
        for (const side of [1, -1]) {
          const nx = -dz * side;
          const nz = dx * side;
          const off = back + ((STREET_WIDTH[s.rank] ?? 1) * widthScale) / 2;
          plots.push({
            key: `st${si}:${Math.round(next * 10)}:${side}`,
            x: x + nx * off,
            z: z + nz * off,
            // Door (+z) toward the street: facing back along the normal.
            yaw: Math.atan2(-nx, -nz),
            along: start + next,
            rank: s.rank,
            street: si,
            onStreet: next,
          });
        }
        next += spacing;
      }
      dist += len;
    }
  });
  return plots;
}

/** Squared distance from (x, z) to the nearest street's middle line. */
export function streetDistSq(streets: readonly Street[], x: number, z: number): number {
  let best = Infinity;
  for (const s of streets) {
    const pts = s.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (!a || !b) continue;
      const vx = b.x - a.x;
      const vz = b.z - a.z;
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / l2));
      const px = a.x + vx * t - x;
      const pz = a.z + vz * t - z;
      best = Math.min(best, px * px + pz * pz);
    }
  }
  return best;
}
