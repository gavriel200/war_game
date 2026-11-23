/**
 * The scout's hawk (user: "an upgrade with hawk ... the hawk will fly
 * around the scout"): circles over a scout who released it (sim/hawks.ts).
 * Each look is a small low-poly bird of prey facing +z, wings spread along
 * x on pivots at the shoulders so `animateHawk` can glide and flap them.
 * Seen from below and far away, so the shapes are bold and the colors
 * contrast between back, belly and wing tips.
 */
import { BoxGeometry, ConeGeometry, Group, SphereGeometry } from 'three';
import { part, pivot } from '../models/modelKit';
import type { VariantMeta } from './types';

export interface HawkModel {
  root: Group;
  /** Left and right wing pivots (rotate about z to flap). */
  wings: [Group, Group];
  /** Seconds per wingbeat when flapping. */
  beat: number;
}

export interface HawkVariant extends VariantMeta {
  build(): HawkModel;
}

interface HawkLook {
  back: number;
  belly: number;
  tips: number;
  head: number;
  beak: number;
  /** Wing span (m) and tail shape. */
  span: number;
  tail: 'fan' | 'fork' | 'long';
  beat: number;
  /** Dark bars across the wings and tail. */
  bars?: number;
  /** A team-colored jess (leg strap) so a hawk reads as yours. */
  jess?: boolean;
}

const BODY = new SphereGeometry(1, 8, 6);
const HEAD = new SphereGeometry(1, 7, 5);
const BEAK = new ConeGeometry(1, 1, 5);
const SLAB = new BoxGeometry(1, 1, 1);

function bird(look: HawkLook, team = 0x3b6fd0): HawkModel {
  const root = new Group();
  const s = look.span / 1.2;
  part(BODY, look.back, 0, 0, 0, root, { scale: [0.09 * s, 0.08 * s, 0.22 * s] });
  part(BODY, look.belly, 0, -0.025 * s, 0.02 * s, root, { scale: [0.075 * s, 0.06 * s, 0.17 * s] });
  part(HEAD, look.head, 0, 0.03 * s, 0.2 * s, root, { scale: [0.06 * s, 0.06 * s, 0.07 * s] });
  part(BEAK, look.beak, 0, 0.02 * s, 0.28 * s, root, {
    scale: [0.02 * s, 0.05 * s, 0.02 * s],
    rotation: [Math.PI / 2, 0, 0],
  });
  // Tail behind the body.
  const tail = pivot(root, 0, 0, -0.2 * s);
  if (look.tail === 'fork') {
    for (const side of [-1, 1])
      part(SLAB, look.back, side * 0.035 * s, 0, -0.1 * s, tail, {
        scale: [0.05 * s, 0.012, 0.22 * s],
        rotation: [0, side * 0.25, 0],
      });
  } else {
    const long = look.tail === 'long' ? 1.35 : 1;
    part(SLAB, look.back, 0, 0, -0.08 * s * long, tail, { scale: [0.12 * s, 0.012, 0.17 * s * long] });
    if (look.bars !== undefined)
      for (let i = 1; i <= 2; i++)
        part(SLAB, look.bars, 0, 0.004, -0.06 * i * s * long, tail, { scale: [0.122 * s, 0.012, 0.02 * s] });
  }
  part(SLAB, look.tips, 0, 0.002, -0.17 * s * (look.tail === 'long' ? 1.35 : 1), tail, {
    scale: [0.1 * s, 0.012, 0.03 * s],
  });
  // Wings: an inner arm and an outer hand with darker primaries, swept back a little.
  const wings: Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = pivot(root, side * 0.06 * s, 0.02 * s, 0.03 * s);
    const half = look.span / 2;
    part(SLAB, look.back, side * half * 0.28, 0, 0, shoulder, {
      scale: [half * 0.56, 0.015, 0.16 * s],
    });
    part(SLAB, look.belly, side * half * 0.28, -0.01, 0.01, shoulder, {
      scale: [half * 0.5, 0.01, 0.12 * s],
    });
    part(SLAB, look.back, side * half * 0.72, 0, -0.03 * s, shoulder, {
      scale: [half * 0.4, 0.014, 0.13 * s],
      rotation: [0, side * 0.22, 0],
    });
    part(SLAB, look.tips, side * half * 0.95, 0, -0.06 * s, shoulder, {
      scale: [half * 0.16, 0.013, 0.11 * s],
      rotation: [0, side * 0.35, 0],
    });
    if (look.bars !== undefined)
      part(SLAB, look.bars, side * half * 0.5, 0.008, -0.02 * s, shoulder, {
        scale: [half * 0.08, 0.012, 0.14 * s],
      });
    wings.push(shoulder);
  }
  if (look.jess) {
    for (const side of [-1, 1])
      part(SLAB, team, side * 0.025 * s, -0.07 * s, -0.08 * s, root, { scale: [0.012, 0.06 * s, 0.012] });
  }
  root.traverse((o) => {
    o.castShadow = false;
  });
  const [l, r] = wings;
  return { root, wings: [l ?? new Group(), r ?? new Group()], beat: look.beat };
}

export const HAWK_VARIANTS: readonly HawkVariant[] = [
  {
    id: 'peregrine',
    name: 'Peregrine',
    description: 'Slate-grey back, pale barred belly, dark hood and wing tips: a fast, pointed falcon.',
    round: 1,
    build: () =>
      bird({
        back: 0x5a6470,
        belly: 0xe2dccb,
        tips: 0x2a2e34,
        head: 0x2e3238,
        beak: 0xd9b23a,
        span: 1.1,
        tail: 'fan',
        beat: 0.3,
        bars: 0x3a4048,
      }),
  },
  {
    id: 'red-kite',
    name: 'Red Kite',
    description:
      'Rusty red body and a deep forked tail, pale head, black-tipped wings: easy to spot circling.',
    round: 1,
    build: () =>
      bird({
        back: 0xa8522a,
        belly: 0xc77a44,
        tips: 0x231c18,
        head: 0xd8cdb6,
        beak: 0xe0b040,
        span: 1.4,
        tail: 'fork',
        beat: 0.42,
      }),
  },
  {
    id: 'goshawk',
    name: 'Goshawk',
    description: 'Grey-brown with a long barred tail and broad wings, a pale belly, a team leg strap.',
    round: 1,
    build: () =>
      bird({
        back: 0x6e6658,
        belly: 0xd8d2c2,
        tips: 0x3a342c,
        head: 0x4a443a,
        beak: 0xc9a33a,
        span: 1.25,
        tail: 'long',
        beat: 0.34,
        bars: 0x3e3830,
        jess: true,
      }),
  },
  {
    id: 'golden-eagle',
    name: 'Golden Eagle',
    description: 'Big and dark brown with a golden nape and pale wing patches: the grandest, slow wingbeats.',
    round: 1,
    build: () =>
      bird({
        back: 0x4a3222,
        belly: 0x5e4230,
        tips: 0x1e1610,
        head: 0xc69a4a,
        beak: 0xd8b84a,
        span: 1.7,
        tail: 'fan',
        beat: 0.55,
        bars: 0xd8c8a0,
      }),
  },
];

/**
 * Poses a hawk in flight: mostly gliding with wings slightly raised, now
 * and then a few beats (from `time`, offset by `seed` so hawks differ).
 */
export function animateHawk(m: HawkModel, time: number, seed: number): void {
  const cycle = (time + seed * 1.7) % 6;
  const flapping = cycle < 1.6;
  const lift = flapping ? Math.sin(((time + seed) / m.beat) * Math.PI * 2) * 0.55 : 0.12;
  const [l, r] = m.wings;
  l.rotation.z = -lift;
  r.rotation.z = lift;
}
