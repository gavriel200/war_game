/**
 * Trench options: a trench is a whole earthwork. The ground shader (see
 * render/groundDetail.ts) paints the dug walls and floor (bare earth, plank
 * or wattle revetments, dry-stone lining, a muddy ditch), and
 * render/trenchesView.ts raises the bank of dug-out earth beside it and
 * dresses it (posts, hurdles, coping stones, reeds, stakes, a palisade).
 */
import type { VariantMeta } from './types';

/** Wall and floor treatments the shader knows (index = `uTrenchPattern`). */
export const TRENCH_PATTERNS = ['earth', 'planks', 'wattle', 'stone', 'mud'] as const;
export type TrenchPattern = (typeof TRENCH_PATTERNS)[number];

export interface TrenchStyle extends VariantMeta {
  /** Floor color (or duckboards / gravel, by pattern). */
  readonly floor: number;
  /** Wall color (earth, boards, wicker or stone, by pattern). */
  readonly wall: number;
  readonly pattern: TrenchPattern;
  /** What stands along the rim and bank (see TRENCH_DRESSINGS). */
  readonly dressing: TrenchDressing;
  /** Height of the earth bank (1 = about a quarter meter). */
  readonly bank: number;
  /**
   * A soft bank (user: "trenches don't look so good, some parts green and
   * stuff"): finer and lumpier, its color running from dug earth on the
   * crest to `foot` (a grassy earth) where it meets the meadow, so it tucks
   * into the ground instead of standing like a slab.
   */
  readonly softBank?: { readonly foot: number };
}

/** Props along a trench (render/trenchesView.ts). */
export const TRENCH_DRESSINGS = ['earth', 'planks', 'wattle', 'stone', 'mud', 'stakes', 'palisade'] as const;
export type TrenchDressing = (typeof TRENCH_DRESSINGS)[number];

export const TRENCH_STYLES: readonly TrenchStyle[] = [
  {
    id: 'dug-earth',
    name: 'Dug Earth',
    description:
      'Freshly dug: a dark trodden floor, crumbly walls showing layers of soil, clods on the bank.',
    round: 1,
    floor: 0x4a3624,
    wall: 0x7a5a3a,
    pattern: 'earth',
    dressing: 'earth',
    bank: 1,
  },
  {
    id: 'plank-revetted',
    name: 'Plank-Revetted',
    description:
      'Walls held back by planks between posts, duckboards along the floor, capping boards on the rim.',
    round: 1,
    floor: 0x8a6a44,
    wall: 0x8f6a40,
    pattern: 'planks',
    dressing: 'planks',
    bank: 0.8,
  },
  {
    id: 'wattle-lined',
    name: 'Wattle-Lined',
    description: 'Woven hazel wattle against the walls, its stakes and top weave showing above the rim.',
    round: 1,
    floor: 0x53402b,
    wall: 0xa8875a,
    pattern: 'wattle',
    dressing: 'wattle',
    bank: 0.9,
  },
  {
    id: 'stone-lined',
    name: 'Stone-Lined',
    description: 'Dry-stone walls and a gravel floor, flat coping stones along the rim. Built to last.',
    round: 1,
    floor: 0x7a7266,
    wall: 0x9a9386,
    pattern: 'stone',
    dressing: 'stone',
    bank: 0.7,
  },
  {
    id: 'muddy-ditch',
    name: 'Muddy Ditch',
    description: 'A wet ditch: dark mud with shining puddles, raw earth walls with roots, reeds on the rim.',
    round: 1,
    floor: 0x3d3126,
    wall: 0x664b32,
    pattern: 'mud',
    dressing: 'mud',
    bank: 1.1,
  },
  {
    id: 'staked-earthwork',
    name: 'Staked Earthwork',
    description:
      'A deep earth ditch with a high, lumpy bank. Sharpened stakes come with the Staked Trenches research.',
    round: 2,
    floor: 0x46331f,
    wall: 0x7a5a3a,
    pattern: 'earth',
    dressing: 'earth',
    bank: 1.5,
  },
  {
    id: 'palisaded-ditch',
    name: 'Palisaded Ditch',
    description: 'Plank-lined ditch with a short palisade of pointed logs along its bank.',
    round: 2,
    floor: 0x8a6a44,
    wall: 0x8f6a40,
    pattern: 'planks',
    dressing: 'palisade',
    bank: 1.2,
  },
  // Round 3: the Staked Earthwork pick, reworked (no slab banks, no green on the earth).
  {
    id: 'grassed-earthwork',
    name: 'Grassed Earthwork',
    description:
      'Your Staked Earthwork with a soft, lumpy bank that greens over toward its foot and blends into the meadow; stakes with the research.',
    round: 3,
    floor: 0x46331f,
    wall: 0x7a5a3a,
    pattern: 'earth',
    dressing: 'earth',
    bank: 1.2,
    softBank: { foot: 0x5f7a3a },
  },
  {
    id: 'fresh-spoil',
    name: 'Fresh Spoil',
    description:
      'Just dug: a low, crumbly bank of brown spoil all the way down, soft-edged, no grass on it yet.',
    round: 3,
    floor: 0x4a3624,
    wall: 0x7a5a3a,
    pattern: 'earth',
    dressing: 'earth',
    bank: 0.9,
    softBank: { foot: 0x7a6040 },
  },
  {
    id: 'turfed-rampart',
    name: 'Turfed Rampart',
    description:
      'A higher bank faced with turf, green on top and sides, the dark ditch cut sharply below it.',
    round: 3,
    floor: 0x3e2e1c,
    wall: 0x6a4e32,
    pattern: 'earth',
    dressing: 'earth',
    bank: 1.6,
    softBank: { foot: 0x4f6e32 },
  },
  {
    id: 'wattle-soft',
    name: 'Wattle & Soft Bank',
    description:
      'Wattle-lined walls with a soft grassy bank behind the woven rim: tidy and natural together.',
    round: 3,
    floor: 0x53402b,
    wall: 0xa8875a,
    pattern: 'wattle',
    dressing: 'wattle',
    bank: 1,
    softBank: { foot: 0x5f7a3a },
  },
];
