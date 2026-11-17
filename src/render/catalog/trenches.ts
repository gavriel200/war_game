/**
 * Trench options: how a dug trench is painted. The ground shader (see
 * render/groundDetail.ts) tells the trench's walls from its floor by their
 * slope and gives each its own color and pattern: bare earth, plank or
 * wattle revetments, dry-stone lining, or a muddy ditch with puddles.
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
}

export const TRENCH_STYLES: readonly TrenchStyle[] = [
  {
    id: 'dug-earth',
    name: 'Dug Earth',
    description: 'Freshly dug: a dark trodden floor and crumbly walls showing layers of soil.',
    round: 1,
    floor: 0x4a3624,
    wall: 0x7a5a3a,
    pattern: 'earth',
  },
  {
    id: 'plank-revetted',
    name: 'Plank-Revetted',
    description: 'Walls held back by stacked planks between posts, duckboards along the floor.',
    round: 1,
    floor: 0x8a6a44,
    wall: 0x8f6a40,
    pattern: 'planks',
  },
  {
    id: 'wattle-lined',
    name: 'Wattle-Lined',
    description: 'Woven hazel wattle against the walls, a trampled earth floor. Very medieval.',
    round: 1,
    floor: 0x53402b,
    wall: 0xa8875a,
    pattern: 'wattle',
  },
  {
    id: 'stone-lined',
    name: 'Stone-Lined',
    description: 'Dry-stone walls of flat stones and a gravel floor. Built to last.',
    round: 1,
    floor: 0x7a7266,
    wall: 0x9a9386,
    pattern: 'stone',
  },
  {
    id: 'muddy-ditch',
    name: 'Muddy Ditch',
    description: 'A wet ditch: dark mud with shining puddles, raw earth walls with roots.',
    round: 1,
    floor: 0x3d3126,
    wall: 0x664b32,
    pattern: 'mud',
  },
];
