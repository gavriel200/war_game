/**
 * World Life (user: "missing some more details and small life to it, with
 * some animations of the world and particle effects where relevant"; on the
 * ground: "bushes or something moving with wind, grass too"): how alive the
 * land feels. Wind sways grass, bushes and trees (render/wind.ts); birds
 * wheel overhead, butterflies flit near the ground and motes drift in the
 * light around the camera (render/ambientLife.ts). All cosmetic, nothing
 * reads or changes the World.
 */
import type { VariantMeta } from './types';

export interface WorldLife extends VariantMeta {
  /** Wind strength for plants (0 = still air). */
  readonly wind: number;
  /** Bird flocks circling within sight. */
  readonly flocks: number;
  /** Butterflies near the ground around the view. */
  readonly butterflies: number;
  /** Drifting motes (pollen, seed fluff) in the light. */
  readonly motes: number;
}

export const WORLD_LIFE: readonly WorldLife[] = [
  {
    id: 'still',
    name: 'Still',
    description: 'As before: no wind, nothing in the air. The calmest and cheapest.',
    round: 1,
    wind: 0,
    flocks: 0,
    butterflies: 0,
    motes: 0,
  },
  {
    id: 'gentle-breeze',
    name: 'Gentle Breeze',
    description:
      'Grass, bushes and treetops sway softly in slow gusts; a flock of birds now and then, a few butterflies over the grass.',
    round: 1,
    wind: 0.7,
    flocks: 1,
    butterflies: 24,
    motes: 0,
  },
  {
    id: 'lively-meadow',
    name: 'Lively Meadow',
    description:
      'A warm windy day: everything green moves, two flocks wheel overhead, butterflies everywhere near the ground and pollen drifting in the sun.',
    round: 1,
    wind: 1,
    flocks: 2,
    butterflies: 60,
    motes: 140,
  },
  {
    id: 'blustery',
    name: 'Blustery',
    description:
      'Strong gusts bend the grass and toss the treetops, flocks ride the wind, seed fluff streams past; dramatic, a bit busy.',
    round: 1,
    wind: 1.6,
    flocks: 3,
    butterflies: 20,
    motes: 260,
  },
];
