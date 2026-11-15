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
  /**
   * Height gradient for the rock: `low` at the mountain's foot (5 m) to
   * `high` at `top` m. Replaces the flat `rock` color when set.
   */
  gradient?: { low: number; high: number; top: number };
  /**
   * Stylized color temperature: sunlit faces lean to `warm`, faces turned
   * away from the sun to `cool` (0–1 `strength`), instead of plain gray shade.
   */
  light?: { warm: number; cool: number; strength: number };
  /**
   * Rock built as its own low-poly mesh, like the stone deposit's cliff
   * (see `render/mountainRock.ts`): triangles about `facet` m across, broken
   * ledges every `ledge` m (`ledgeStrength` 0–1 how stepped), crag lumps up
   * to `crag` m, chipped corners up to `chips` m, per-face shade `jitter`,
   * `moss` (0–1) on flat ledges and snow on high flat tops. `outcrops` big
   * boulders break out of each mountain.
   */
  carve?: {
    facet: number;
    ledge: number;
    ledgeStrength: number;
    crag: number;
    chips: number;
    jitter: number;
    moss: number;
    outcrops: number;
  };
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

  // ---------------------------------------------------------------- round 3
  // Feedback on Alpine Crags: "the colors still don't look good, try again,
  // check online for examples". Stylized-terrain references share a few
  // rules this round follows: warm sunlit faces and cool blue-violet shadow
  // faces (not just darker gray), a height gradient (darker, warmer stone
  // low, paler near the top), green caps on flatter ledges, a limited muted
  // palette, snow only near the summit, and soft seams instead of dark
  // paving-like cracks.
  {
    id: 'crags-warm-light',
    name: 'Alpine Crags · Warm Light',
    description:
      'Your Alpine Crags with warm sunlit faces, cool blue shadows, a height gradient and soft seams.',
    round: 3,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    cliff: 0x85837f,
    snow: { color: 0xf6f8fb, level: 13 },
    facets: { size: 3.2, tilt: 0.18, jitter: 0.02, cracks: 0.14 },
    gradient: { low: 0x8a857c, high: 0xb8b6b0, top: 20 },
    light: { warm: 0xffd9a8, cool: 0x8796c8, strength: 0.45 },
  },
  {
    id: 'sunlit-granite',
    name: 'Sunlit Granite',
    description:
      'Warm beige-gray granite glowing in the sun, violet shadows, a small snow cap on the summit.',
    round: 3,
    rock: 0xa89c8c,
    rockDark: 0x857766,
    cliff: 0x7c6e60,
    snow: { color: 0xfbf8f2, level: 18 },
    facets: { size: 4.5, tilt: 0.18, jitter: 0.02, cracks: 0.1 },
    gradient: { low: 0x857462, high: 0xcbc2b2, top: 21 },
    light: { warm: 0xffd09a, cool: 0x7d86c0, strength: 0.5 },
  },
  {
    id: 'highland-crags',
    name: 'Highland Crags',
    description:
      'Gray-brown stone with green caps on the ledges, like the moor climbing the mountain. Snow dusting on top.',
    round: 3,
    rock: 0x8f897e,
    rockDark: 0x716b61,
    cliff: 0x6e685f,
    snow: { color: 0xf3f5f7, level: 19 },
    moss: { color: 0x5f8a3e, amount: 0.8 },
    facets: { size: 3.5, tilt: 0.18, jitter: 0.02, cracks: 0.16 },
    gradient: { low: 0x7a7368, high: 0xa9a499, top: 21 },
    light: { warm: 0xffe0b0, cool: 0x8a9ac0, strength: 0.4 },
  },
  {
    id: 'storybook-peaks',
    name: 'Storybook Peaks',
    description:
      'Painterly: sandy ochre stone fading to lavender-gray, soft blue shadows, a bright snow cap.',
    round: 3,
    rock: 0xb3a58e,
    rockDark: 0x958670,
    cliff: 0x8d8090,
    snow: { color: 0xffffff, level: 15 },
    facets: { size: 5, tilt: 0.18, jitter: 0.02, cracks: 0.08 },
    gradient: { low: 0xb59a76, high: 0xbab6cc, top: 20 },
    light: { warm: 0xffd8a0, cool: 0x8f8fd8, strength: 0.55 },
  },
  {
    id: 'slate-ridges',
    name: 'Slate Ridges',
    description: 'Cool blue-gray slate in faint layers with amber sunlit edges and snowfields on the flats.',
    round: 3,
    rock: 0x7d8490,
    rockDark: 0x626976,
    cliff: 0x555b66,
    snow: { color: 0xf4f7fb, level: 14 },
    strata: { color: 0x737a87, spacing: 2.2 },
    facets: { size: 2.6, tilt: 0.18, jitter: 0.02, cracks: 0.18 },
    gradient: { low: 0x5f6672, high: 0x9ea6b2, top: 20 },
    light: { warm: 0xffcf96, cool: 0x7480b8, strength: 0.5 },
  },

  // ---------------------------------------------------------------- round 4
  // Feedback on the Rock Shelf stone deposit: "make the mountains look
  // something like that, the cliff here is amazing". That backdrop is real
  // low-poly geometry: broken ledges, crag lumps and chipped corners,
  // flat-shaded triangles with their own shade, snow and moss on the flat
  // tops, boulders breaking out. Each mountain's rock is now built the same
  // way, as its own mesh on the terrain (render only; the sim's height field
  // is unchanged).
  {
    id: 'cliff-face',
    name: 'Cliff Face',
    description:
      'The stone deposit cliff as a whole mountain: broken ledges, chipped facets, snow and moss on the flat tops.',
    round: 4,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    cliff: 0x7c7c80,
    snow: { color: 0xf6f8fb, level: 13 },
    carve: {
      facet: 1,
      ledge: 2.6,
      ledgeStrength: 0.55,
      crag: 2.6,
      chips: 0.45,
      jitter: 0.13,
      moss: 0.6,
      outcrops: 7,
    },
  },
  {
    id: 'cliff-terraces',
    name: 'Cliff Terraces',
    description: 'Deeper, more regular ledges stepping up the mountain, with green moss on every shelf.',
    round: 4,
    rock: 0xa2a29d,
    rockDark: 0x858580,
    cliff: 0x7a7a7d,
    snow: { color: 0xf6f8fb, level: 15 },
    carve: {
      facet: 1,
      ledge: 2.4,
      ledgeStrength: 0.85,
      crag: 1.6,
      chips: 0.35,
      jitter: 0.11,
      moss: 0.9,
      outcrops: 5,
    },
  },
  {
    id: 'cliff-jagged',
    name: 'Cliff Jagged',
    description: 'Rougher and more broken: big crags and sharp chips, few ledges. The wildest silhouette.',
    round: 4,
    rock: 0xa0a09b,
    rockDark: 0x82827d,
    cliff: 0x76767a,
    snow: { color: 0xf6f8fb, level: 14 },
    carve: {
      facet: 1.3,
      ledge: 3,
      ledgeStrength: 0.3,
      crag: 4,
      chips: 0.9,
      jitter: 0.15,
      moss: 0.3,
      outcrops: 10,
    },
  },
  {
    id: 'cliff-face-warm',
    name: 'Cliff Face · Warm Stone',
    description: 'Cliff Face in warmer stone: brown-gray at the foot, paler toward the top.',
    round: 4,
    rock: 0xa4a4a0,
    rockDark: 0x878783,
    cliff: 0x85837f,
    snow: { color: 0xf6f8fb, level: 13 },
    gradient: { low: 0x8a7d6c, high: 0xc2bdb2, top: 20 },
    carve: {
      facet: 1,
      ledge: 2.6,
      ledgeStrength: 0.55,
      crag: 2.6,
      chips: 0.45,
      jitter: 0.13,
      moss: 0.6,
      outcrops: 7,
    },
  },
];
