/**
 * Fog of war looks (user: "add fog of war and visibility for units"): how
 * land you can't see right now, and land you have never seen, are veiled.
 * The veil lies over the terrain; enemy units outside sight are hidden and
 * unexplored land shows nothing but the ground.
 */
import type { VariantMeta } from './types';

export interface FogStyle extends VariantMeta {
  /** Veil color. */
  color: number;
  /** Opacity over explored land out of sight. */
  explored: number;
  /** The veil's color over explored land (default: `color`): a grey washes the color out. */
  exploredColor?: number;
  /** Opacity over land never seen. */
  unexplored: number;
  /** Soft edge width, in fog cells (2 m each). */
  softness: number;
  /** Drifting cloud texture in the veil (0 = flat). */
  drift: number;
}

export const FOG_STYLES: readonly FogStyle[] = [
  {
    id: 'dark-veil',
    name: 'Dark Veil',
    description: 'Classic RTS: the unknown is near black, explored land dimmed to a dusky grey.',
    round: 1,
    color: 0x0c0d12,
    // A grey wash over land out of sight (user, 2026-12-26: "out of view needs to be even more
    // greyed out"; was black at 0.5).
    explored: 0.7,
    exploredColor: 0x4a4c52,
    unexplored: 0.94,
    softness: 1.5,
    drift: 0,
  },
  {
    id: 'grey-mist',
    name: 'Grey Mist',
    description:
      'A cool, drifting mist: unknown land lies under thick fog, explored land under a light haze.',
    round: 1,
    color: 0x9aa4ae,
    explored: 0.38,
    unexplored: 0.9,
    softness: 2.5,
    drift: 0.8,
  },
  {
    id: 'parchment',
    name: 'Parchment',
    description:
      "Unknown land is blank map parchment; explored land fades to a sepia wash. A cartographer's look.",
    round: 1,
    color: 0xd8c49a,
    explored: 0.42,
    unexplored: 0.96,
    softness: 2,
    drift: 0.25,
  },
  {
    id: 'night-shadow',
    name: 'Night Shadow',
    description: 'Deep blue shadow, gentler on explored land so towns you have seen stay readable.',
    round: 1,
    color: 0x101a33,
    explored: 0.32,
    unexplored: 0.88,
    softness: 2,
    drift: 0.4,
  },
  // Round 2 (user's reference art: bright, sunny, "less web… more a real RTS"):
  // the Dark Veil's black blobs were the gloomiest thing on screen. These keep
  // the unknown hidden but read as weather over a sunny world, not a hole.
  {
    id: 'sunlit-haze',
    name: 'Sunlit Haze',
    description:
      'A warm, pale haze: unknown land under thick sunlit cloud, land seen before only lightly washed, with a wide soft edge. The world stays bright.',
    round: 2,
    color: 0xe8e0cc,
    explored: 0.28,
    unexplored: 0.9,
    softness: 3,
    drift: 0.6,
  },
  {
    id: 'cloud-sea',
    name: 'Cloud Sea',
    description:
      'Unknown land lies under drifting white-blue cloud, like looking down from above the weather; land seen before is barely veiled, so your towns stay clear.',
    round: 2,
    color: 0xdfe9f2,
    explored: 0.22,
    unexplored: 0.95,
    softness: 3.5,
    drift: 1,
  },
];
