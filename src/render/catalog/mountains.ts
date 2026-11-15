/**
 * Mountain looks: how high and steep ground is colored (rock faces, cliffs,
 * optional snow caps and rock strata). Applied on top of the ground style.
 */
import type { VariantMeta } from './types';

export interface MountainStyle extends VariantMeta {
  rock: number;
  rockDark: number;
  /** Near-vertical faces. */
  cliff: number;
  /** Snow above `level` meters on surfaces flatter than ~55°. */
  snow?: { color: number; level: number };
  /** Horizontal rock bands every `spacing` meters. */
  strata?: { color: number; spacing: number };
  /** Moss/grass holding on flatter mountain ground. */
  moss?: { color: number; amount: number };
  /**
   * Big chiseled rock facets drawn in the shader (like the low-poly
   * boulders): `size` m per facet, `tilt` how strongly each facet turns to
   * the light, `jitter` per-facet shade, `cracks` dark lines between them.
   */
  facets?: { size: number; tilt: number; jitter: number; cracks: number };
}

export const MOUNTAIN_STYLES: readonly MountainStyle[] = [
  {
    id: 'granite-peaks',
    name: 'Granite Peaks',
    description: 'Gray granite with darker cliffs and snow on the high summits.',
    round: 1,
    rock: 0x8d8b85,
    rockDark: 0x6c6a65,
    cliff: 0x5d5b57,
    snow: { color: 0xf3f5f8, level: 17 },
  },
  {
    id: 'dark-slate',
    name: 'Dark Slate',
    description: 'Moody blue-gray slate, no snow. Dramatic and heavy.',
    round: 1,
    rock: 0x6b7280,
    rockDark: 0x50566a,
    cliff: 0x3f4352,
  },
  {
    id: 'sandstone-cliffs',
    name: 'Sandstone Cliffs',
    description: 'Warm ochre and red rock in horizontal layers, like canyon walls.',
    round: 1,
    rock: 0xc0905e,
    rockDark: 0x9c6c44,
    cliff: 0x8a5636,
    strata: { color: 0xa25c3a, spacing: 1.6 },
  },
  {
    id: 'mossy-crags',
    name: 'Mossy Crags',
    description: 'Gray crags with green moss clinging to every ledge. Fits the highland ground.',
    round: 1,
    rock: 0x838680,
    rockDark: 0x666962,
    cliff: 0x55574f,
    moss: { color: 0x5f8f40, amount: 0.65 },
  },
  {
    id: 'alpine-snow',
    name: 'Alpine Snow',
    description: 'Light stone and big snowfields starting low. Bright, wintry summits.',
    round: 1,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    // Lightened after feedback: steep faces were reading almost black.
    cliff: 0x7c7c80,
    snow: { color: 0xf6f8fb, level: 11 },
  },

  // ---------------------------------------------------------------- round 2
  // Feedback on Alpine Snow: "still a bit pixely, needs to be more like the
  // stone and rocks". The rock is now drawn as big chiseled facets (each
  // with its own angle and shade, dark cracks between) instead of small
  // per-triangle facets and noise. Three facet scales to compare.
  {
    id: 'alpine-crags',
    name: 'Alpine Crags',
    description: 'Alpine Snow carved into medium rock facets with fine cracks, like a giant boulder.',
    round: 2,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    cliff: 0x7c7c80,
    snow: { color: 0xf6f8fb, level: 11 },
    // User feedback: "the shadows are weird, should be from the light".
    // Random per-facet shade made cells go dark on the sunny side; now
    // almost no random shade and a gentler tilt (kept along the surface by
    // the shader), so light and dark follow the sun.
    facets: { size: 3.2, tilt: 0.4, jitter: 0.03, cracks: 0.35 },
  },
  {
    id: 'alpine-shards',
    name: 'Alpine Shards',
    description: 'Big bold rock planes with strong light and dark sides. The most low-poly.',
    round: 2,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    cliff: 0x7c7c80,
    snow: { color: 0xf6f8fb, level: 11 },
    facets: { size: 5.5, tilt: 0.75, jitter: 0.16, cracks: 0.45 },
  },
  {
    id: 'alpine-chiseled',
    name: 'Alpine Chiseled',
    description: 'Smaller, finer facets and subtle layering: closest to the quarry stone.',
    round: 2,
    rock: 0xa8a7a2,
    rockDark: 0x8a8984,
    cliff: 0x7f7f82,
    snow: { color: 0xf6f8fb, level: 11 },
    strata: { color: 0x96948e, spacing: 2.4 },
    facets: { size: 1.9, tilt: 0.45, jitter: 0.1, cracks: 0.28 },
  },
];
