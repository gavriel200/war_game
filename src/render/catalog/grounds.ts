/** Ground color styles: terrain vertex colors and grass tuft tints. */
import type { GroundTextureKind } from '../groundTexture';
import type { VariantMeta } from './types';

export interface GroundStyle extends VariantMeta {
  grassDark: number;
  grassMid: number;
  grassLight: number;
  grassDry: number;
  dirt: number;
  dirtDark: number;
  rock: number;
  rockDark: number;
  /** Noise threshold for bare dirt patches; higher = fewer patches. */
  patchThreshold: number;
  /** Frequency of the large grass color variation. */
  toneScale: number;
  /** How strongly dry grass mixes in (0–1). */
  dryAmount: number;
  /** Tints applied to grass tufts (picked randomly per tuft). */
  tuftShades: readonly number[];

  // ---- Round 2 detail (optional; round 1 styles leave these off)
  /** Exposed earth on steep slopes and terrace banks. */
  bank?: {
    color: number;
    dark: number;
    strength: number;
    /** Narrow, noise-broken edge instead of a long soft fade. */
    crisp?: boolean;
  };
  /** Tint by altitude: hollows lean to `low`, hilltops to `high`. */
  altitude?: { low: number; high: number; strength: number };
  /** How much hollows and creases darken (0–1). */
  ao?: number;
  /** Secondary color patches (heather, clover, sun-bleached grass…). */
  patches?: {
    color: number;
    amount: number;
    scale: number;
    /** Short, ragged edge instead of a long soft blend. */
    crisp?: boolean;
  };
  /** Fine surface texture multiplied over the ground. */
  texture?: {
    kind: GroundTextureKind;
    strength: number;
    tileMeters: number;
    /** Pebbly grit texture on bare ground (dirt, banks, rock), 0–1. */
    grit?: number;
  };
  /** Per-vertex brightness grain (default 0.08 = ±4%). */
  speckle?: number;

  // ---- Round 3 (optional)
  /**
   * Chiseled facets over all ground, like the mountains' rock (see
   * `MountainStyle.facets`): `size` m per facet, `tilt` how far each facet
   * turns toward or away from the sun, `jitter` per-facet shade, `cracks`
   * dark lines between facets.
   */
  facets?: { size: number; tilt: number; jitter: number; cracks: number };
  /**
   * Shows where units can't walk (slopes steeper than `NAV.maxSlope`):
   * `rim` darkens a crisp line along the border, `tint`/`amount` color the
   * blocked ground, `rockFacets` draws it with the mountain's rock facets.
   */
  walkable?: { rim: number; tint?: number; amount?: number; rockFacets?: boolean };
}

const HIGHLAND_MOOR: GroundStyle = {
  id: 'highland-moor',
  name: 'Highland Moor',
  description: 'Cool deep greens with purple heather patches and gray rock on the slopes.',
  round: 2,
  grassDark: 0x3f7639,
  grassMid: 0x52893f,
  grassLight: 0x6c9e4c,
  grassDry: 0x8e9a58,
  dirt: 0x7d6750,
  dirtDark: 0x5c4b3a,
  rock: 0x86877f,
  rockDark: 0x63645e,
  patchThreshold: 0.73,
  toneScale: 0.032,
  dryAmount: 0.35,
  tuftShades: [0x52893f, 0x3f7639, 0x6c9e4c],
  // User feedback: "there is like a fog". Heather blended half-way into the
  // grass over a long fade made pale mauve-gray haze, and the pale banks
  // added to it. Heather is now a solid, crisp-edged patch and the banks
  // darker stony peat with a broken edge, so both read as ground.
  bank: { color: 0x6c6252, dark: 0x4a4237, strength: 0.95, crisp: true },
  altitude: { low: 0x376b34, high: 0x7f9a5a, strength: 0.4 },
  ao: 0.45,
  patches: { color: 0x7a3672, amount: 0.85, scale: 0.11, crisp: true },
  // User feedback: "even more texture to the ground and its parts". Tufted
  // grass texture plus pebbly grit on bare ground (dirt, banks, rock).
  texture: { kind: 'tufted', strength: 0.4, tileMeters: 4.5, grit: 0.45 },
  speckle: 0.2,
};

export const GROUND_STYLES: readonly GroundStyle[] = [
  {
    id: 'lush-meadow',
    name: 'Lush Meadow',
    description: 'Fresh, saturated greens with small dirt patches. Bright and friendly.',
    round: 1,
    grassDark: 0x5c963c,
    grassMid: 0x76b04a,
    grassLight: 0x93c75c,
    grassDry: 0xa9b95c,
    dirt: 0xa07c52,
    dirtDark: 0x806246,
    rock: 0x8e8b82,
    rockDark: 0x6f6d66,
    patchThreshold: 0.73,
    toneScale: 0.025,
    dryAmount: 0.6,
    tuftShades: [0x76b04a, 0x5c963c, 0x93c75c],
  },
  {
    id: 'golden-summer',
    name: 'Golden Summer',
    description: 'Warm yellow-greens and sun-dried grass. Late-summer feel.',
    round: 1,
    grassDark: 0x7f9a3c,
    grassMid: 0x9db24a,
    grassLight: 0xbcc35c,
    grassDry: 0xd6c477,
    dirt: 0xb48d5a,
    dirtDark: 0x94714a,
    rock: 0x9c958a,
    rockDark: 0x7d776d,
    patchThreshold: 0.71,
    toneScale: 0.03,
    dryAmount: 0.9,
    tuftShades: [0xa8b84e, 0x8fa646, 0xc9c46a],
  },
  {
    id: 'spring-pastel',
    name: 'Spring Pastel',
    description: 'Soft, light greens with gentle contrast. Calm storybook look.',
    round: 1,
    grassDark: 0x7fbf5c,
    grassMid: 0x96d06c,
    grassLight: 0xaedf82,
    grassDry: 0xc8e294,
    dirt: 0xbb9c78,
    dirtDark: 0x9f8263,
    rock: 0xa3a39c,
    rockDark: 0x86867f,
    patchThreshold: 0.76,
    toneScale: 0.02,
    dryAmount: 0.4,
    tuftShades: [0x9ad470, 0x86c862, 0xb2e086],
  },
  {
    id: 'highland-green',
    name: 'Highland Green',
    description: 'Deep, cool greens with darker earth and more rock. Moody and rich.',
    round: 1,
    grassDark: 0x3d7438,
    grassMid: 0x4f8a42,
    grassLight: 0x67a04e,
    grassDry: 0x8a9a55,
    dirt: 0x7d6750,
    dirtDark: 0x5f4f3e,
    rock: 0x84857f,
    rockDark: 0x64655f,
    patchThreshold: 0.72,
    toneScale: 0.03,
    dryAmount: 0.35,
    tuftShades: [0x4f8a42, 0x3d7438, 0x67a04e],
  },
  {
    id: 'painterly-patchwork',
    name: 'Painterly Patchwork',
    description: 'Bold variation between grass shades, like a painted countryside.',
    round: 1,
    grassDark: 0x568f37,
    grassMid: 0x84bd4d,
    grassLight: 0xa9d25e,
    grassDry: 0xcdc264,
    dirt: 0xa77f50,
    dirtDark: 0x85643f,
    rock: 0x938f85,
    rockDark: 0x737067,
    patchThreshold: 0.72,
    toneScale: 0.05,
    dryAmount: 1,
    tuftShades: [0x84bd4d, 0x568f37, 0xa9d25e, 0xb8c45c],
  },
  {
    id: 'autumn-fields',
    name: 'Autumn Fields',
    description: 'Olive and ochre tones of early autumn. Warm and earthy.',
    round: 1,
    grassDark: 0x6f7f34,
    grassMid: 0x8f9a40,
    grassLight: 0xaeb050,
    grassDry: 0xc9a04e,
    dirt: 0x9e6f46,
    dirtDark: 0x7d5638,
    rock: 0x938b80,
    rockDark: 0x736b61,
    patchThreshold: 0.71,
    toneScale: 0.03,
    dryAmount: 0.8,
    tuftShades: [0x8f9a40, 0x6f7f34, 0xb3a44c],
  },

  // ---------------------------------------------------------------- round 2
  // Every round 2 style shows terrain levels (earthy banks on slopes, darker
  // hollows, altitude tint) and adds a fine surface texture.
  {
    id: 'meadow-terraces',
    name: 'Meadow Terraces',
    description: 'Lush greens with earthy banks where the ground steps up. Fine speckled texture.',
    round: 2,
    grassDark: 0x5a9a3a,
    grassMid: 0x74b048,
    grassLight: 0x90c55a,
    grassDry: 0xa8bb5c,
    dirt: 0xa07c52,
    dirtDark: 0x7f6146,
    rock: 0x8e8b82,
    rockDark: 0x6f6d66,
    patchThreshold: 0.74,
    toneScale: 0.028,
    dryAmount: 0.5,
    tuftShades: [0x74b048, 0x5a9a3a, 0x90c55a],
    bank: { color: 0x9a7650, dark: 0x6e5238, strength: 0.9 },
    altitude: { low: 0x4f8f38, high: 0xa6c464, strength: 0.35 },
    ao: 0.35,
    patches: { color: 0x8fbf4e, amount: 0.35, scale: 0.08 },
    texture: { kind: 'speckle', strength: 0.18, tileMeters: 7 },
  },
  {
    id: 'sunlit-valley',
    name: 'Sunlit Valley',
    description: 'Deep green hollows rising to golden hilltops. Painterly brush-stroke texture.',
    round: 2,
    grassDark: 0x5f973c,
    grassMid: 0x84b24c,
    grassLight: 0xa8c25c,
    grassDry: 0xd2bf6c,
    dirt: 0xb08a5a,
    dirtDark: 0x8c6c48,
    rock: 0x9c958a,
    rockDark: 0x7b756c,
    patchThreshold: 0.74,
    toneScale: 0.03,
    dryAmount: 0.7,
    tuftShades: [0x84b24c, 0x6a9e40, 0xb4bf5c],
    bank: { color: 0xb08656, dark: 0x82603e, strength: 0.85 },
    altitude: { low: 0x4b8a36, high: 0xd4c06a, strength: 0.55 },
    ao: 0.3,
    patches: { color: 0xc2c25e, amount: 0.3, scale: 0.06 },
    texture: { kind: 'strokes', strength: 0.2, tileMeters: 9 },
  },
  HIGHLAND_MOOR,
  {
    id: 'storybook-hills',
    name: 'Storybook Hills',
    description: 'Bright, soft greens with clean sandy banks and gentle color patches.',
    round: 2,
    grassDark: 0x6cb04c,
    grassMid: 0x86c45c,
    grassLight: 0xa2d46e,
    grassDry: 0xc4dc82,
    dirt: 0xc8a46e,
    dirtDark: 0xa88654,
    rock: 0xa7a59c,
    rockDark: 0x88867e,
    patchThreshold: 0.76,
    toneScale: 0.022,
    dryAmount: 0.45,
    tuftShades: [0x86c45c, 0x6cb04c, 0xa2d46e],
    bank: { color: 0xd2b07a, dark: 0xb08c5c, strength: 0.8 },
    altitude: { low: 0x5aa046, high: 0xb6dc7a, strength: 0.35 },
    ao: 0.22,
    patches: { color: 0xb0d870, amount: 0.4, scale: 0.05 },
    texture: { kind: 'strokes', strength: 0.12, tileMeters: 10 },
  },
  {
    id: 'rich-earth',
    name: 'Rich Earth',
    description: 'Saturated greens over warm red-brown earth banks, with deeper shading in hollows.',
    round: 2,
    grassDark: 0x4f8f34,
    grassMid: 0x6aa63e,
    grassLight: 0x86bc4e,
    grassDry: 0xa6b45a,
    dirt: 0x9a6a46,
    dirtDark: 0x744e34,
    rock: 0x8d867c,
    rockDark: 0x6a645c,
    patchThreshold: 0.73,
    toneScale: 0.03,
    dryAmount: 0.45,
    tuftShades: [0x6aa63e, 0x4f8f34, 0x86bc4e],
    bank: { color: 0x9a5e3c, dark: 0x6c3e28, strength: 0.95 },
    altitude: { low: 0x427e2e, high: 0x98b858, strength: 0.4 },
    ao: 0.5,
    patches: { color: 0x7eaa40, amount: 0.3, scale: 0.09 },
    texture: { kind: 'speckle', strength: 0.24, tileMeters: 6 },
  },

  // ---------------------------------------------------------------- round 3
  // Feedback on the faceted Alpine Crags: "update the whole terrain to have
  // more blocks like that, nice and clean, and make the walkable terrain more
  // visible". Highland Moor with chiseled facets over all ground; the last
  // three also mark ground units can't walk on (steeper than NAV.maxSlope).
  {
    ...HIGHLAND_MOOR,
    id: 'moor-chiseled',
    name: 'Moor · Chiseled',
    description: 'Highland Moor cut into big, calm facets with faint seams. Subtle and clean.',
    round: 3,
    facets: { size: 4.5, tilt: 0.16, jitter: 0.03, cracks: 0.16 },
  },
  {
    ...HIGHLAND_MOOR,
    id: 'moor-flagstones',
    name: 'Moor · Flagstones',
    description: 'Smaller facets with clear seams, like the ground is laid in big stone-and-turf blocks.',
    round: 3,
    facets: { size: 2.4, tilt: 0.2, jitter: 0.05, cracks: 0.3 },
  },
  {
    ...HIGHLAND_MOOR,
    id: 'moor-clean-blocks',
    name: 'Moor · Clean Blocks',
    description:
      'Large bold facets that catch the sun, calmer grass texture. The most low-poly, cleanest look.',
    round: 3,
    texture: { kind: 'tufted', strength: 0.24, tileMeters: 4.5, grit: 0.3 },
    speckle: 0.1,
    facets: { size: 6, tilt: 0.3, jitter: 0.03, cracks: 0.22 },
    walkable: { rim: 0.35, rockFacets: true },
  },
  {
    ...HIGHLAND_MOOR,
    id: 'moor-walk-rim',
    name: 'Moor · Walkable Rim',
    description:
      'Chiseled ground with a crisp dark line wherever walkable ground ends; blocked slopes are rock.',
    round: 3,
    facets: { size: 3.5, tilt: 0.18, jitter: 0.04, cracks: 0.22 },
    walkable: { rim: 0.7, rockFacets: true },
  },
  {
    ...HIGHLAND_MOOR,
    id: 'moor-bold-cliffs',
    name: 'Moor · Bold Cliffs',
    description: 'Bright, calm walkable ground; every slope too steep to walk turns dark chiseled rock.',
    round: 3,
    facets: { size: 4, tilt: 0.16, jitter: 0.03, cracks: 0.18 },
    walkable: { rim: 0.3, tint: 0x55574f, amount: 0.65, rockFacets: true },
  },

  // ---------------------------------------------------------------- round 4
  // From the user's reference art ("neat, nice, indie, fun, nice colors… a
  // real RTS"): their village pictures have clean bright grass with soft,
  // large tone changes, warm sandy bare ground and no grey haze. The Moor's
  // heather and speckle read as blotches at play zoom; these keep it calm.
  {
    id: 'storybook-meadow',
    name: 'Storybook Meadow',
    description:
      'Clean bright grass with soft, broad tone changes and warm sandy bare ground, no heather or grey speckle: the calm, sunny ground of a hand-painted village.',
    round: 4,
    grassDark: 0x5e9e3e,
    grassMid: 0x7cb84a,
    grassLight: 0x9acb5a,
    grassDry: 0xbcc466,
    dirt: 0xc4a274,
    dirtDark: 0xa2805a,
    rock: 0x9e9a90,
    rockDark: 0x7c7870,
    patchThreshold: 0.8,
    toneScale: 0.022,
    dryAmount: 0.3,
    tuftShades: [0x7cb84a, 0x68a63e, 0x92c656],
    bank: { color: 0xb08a5e, dark: 0x86684a, strength: 0.85, crisp: true },
    altitude: { low: 0x5a9a3c, high: 0xa8c862, strength: 0.3 },
    ao: 0.3,
    patches: { color: 0x9cc858, amount: 0.25, scale: 0.05 },
    texture: { kind: 'strokes', strength: 0.12, tileMeters: 8, grit: 0.25 },
    speckle: 0.06,
    // No dark rim at the walkable edge (user: "there is some line around the mountain").
    walkable: { rim: 0, rockFacets: true },
  },
  {
    id: 'sunny-pasture',
    name: 'Sunny Pasture',
    description:
      'A touch deeper and richer than Storybook Meadow: lush green with sunlit yellow-green rises and pale sandy dirt, for the classic RTS look (lots of grass, clear paths).',
    round: 4,
    grassDark: 0x4f8f34,
    grassMid: 0x6aa83e,
    grassLight: 0x8cbf4c,
    grassDry: 0xc2c060,
    dirt: 0xcdb084,
    dirtDark: 0xa88c62,
    rock: 0xa29d92,
    rockDark: 0x7e7a72,
    patchThreshold: 0.78,
    toneScale: 0.026,
    dryAmount: 0.45,
    tuftShades: [0x6aa83e, 0x5a9a36, 0x86bc4c],
    bank: { color: 0xb4926a, dark: 0x8a6e50, strength: 0.85, crisp: true },
    altitude: { low: 0x4a8a32, high: 0xb6c45e, strength: 0.4 },
    ao: 0.35,
    patches: { color: 0xa6c254, amount: 0.3, scale: 0.06 },
    texture: { kind: 'tufted', strength: 0.14, tileMeters: 6, grit: 0.25 },
    speckle: 0.06,
    // No dark rim at the walkable edge (user: "there is some line around the mountain").
    walkable: { rim: 0, rockFacets: true },
  },
];
