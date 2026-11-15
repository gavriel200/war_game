/** Water looks for rivers: color by depth, clarity, shore foam and shimmer. */
import type { VariantMeta } from './types';

export interface WaterStyle extends VariantMeta {
  /** Color where the water is shallow (fords, edges). */
  shallow: number;
  /** Color in the deep channel. */
  deep: number;
  /** Depth (m) at which the deep color is reached. */
  deepAt: number;
  /** Opacity in shallow / deep water. */
  opacity: readonly [number, number];
  /** Light foam band at the shoreline (0 = none). */
  foam: number;
  /** Strength of the moving surface ripples (0 = still). */
  ripple: number;
  /** Flowing surface texture: ripple noise, light streaks and glints (0–1, default 0). */
  texture?: number;
  /** Bright caustic web over the shallows (0–1, default 0). */
  caustics?: number;
}

export const WATER_STYLES: readonly WaterStyle[] = [
  {
    id: 'clear-blue',
    name: 'Clear Blue',
    description: 'Clean blue water you can see the riverbed through at the edges.',
    round: 1,
    // User feedback: "need more texture, also a fog sort of look". The pale
    // shallows at half opacity veiled the riverbed like mist: shallows are
    // now clearer and a little deeper in tone, and the surface gets flowing
    // ripple texture, light streaks, glints and caustics.
    shallow: 0x4fb2cf,
    deep: 0x1f5f9a,
    deepAt: 2,
    opacity: [0.2, 0.9],
    foam: 0.3,
    ripple: 1,
    texture: 1,
    caustics: 1,
  },
  {
    id: 'deep-teal',
    name: 'Deep Teal',
    description: 'Rich green-blue, darker and calmer. Natural northern river.',
    round: 1,
    shallow: 0x5fb3a6,
    deep: 0x17535a,
    deepAt: 1.8,
    opacity: [0.6, 0.94],
    foam: 0.2,
    ripple: 0.7,
  },
  {
    id: 'glacier-milk',
    name: 'Glacier Milk',
    description: 'Milky turquoise meltwater from the mountains. Bright and unusual.',
    round: 1,
    shallow: 0x9fe0dc,
    deep: 0x3aa3b0,
    deepAt: 2.2,
    opacity: [0.75, 0.95],
    foam: 0.3,
    ripple: 0.8,
  },
  {
    id: 'murky-green',
    name: 'Murky Green',
    description: 'Muddy olive water, slow and lowland. Realistic and moody.',
    round: 1,
    shallow: 0x8f9c62,
    deep: 0x3d4a2c,
    deepAt: 1.5,
    opacity: [0.8, 0.97],
    foam: 0.1,
    ripple: 0.45,
  },
  {
    id: 'storybook-blue',
    name: 'Storybook Blue',
    description: 'Saturated cartoon blue with bright white foam at the banks.',
    round: 1,
    shallow: 0x58b8f0,
    deep: 0x2d6ad8,
    deepAt: 1.6,
    opacity: [0.7, 0.95],
    foam: 0.75,
    ripple: 1.2,
  },
];
