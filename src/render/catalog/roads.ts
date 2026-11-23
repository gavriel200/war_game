/**
 * Ground looks: how worn paths, the three road types and trenches are painted onto
 * the terrain (the ground overlay, one texture over the map). Each style
 * gives a color per surface, how much the color varies from cell to cell,
 * and how soft the edges are. Dirt < plank < stone should read as better
 * and better roads at a glance.
 */
import type { Surface } from '../../sim/config';
import type { VariantMeta } from './types';

export interface SurfaceLook {
  color: number;
  /** 0–1 opacity over the grass. */
  alpha: number;
}

export interface RoadStyle extends VariantMeta {
  surfaces: Record<Exclude<Surface, 'none'>, SurfaceLook>;
  /** Per-cell brightness variation (0 = flat). */
  speckle: number;
  /** Smooth (linear) or crisp (blocky) cell edges. */
  soft: boolean;
  /** Outline meander in cells (default 0.6): roads wander instead of running ruler-straight. */
  wobble?: number;
  /** Kerb stones / edge boards along stone and plank roads (0–1, default 0). */
  edging?: number;
  /** Texture strength (default 1). */
  contrast?: number;
  /** Plank road boards' turn off the road's direction in radians (default 0: straight across the road). */
  plankAngle?: number;
  /** Boards run along the road (a boardwalk of long planks) instead of across it. */
  plankAlong?: boolean;
  /** 0–1: rough boards → tidy, evenly toned, hand-laid ones (default 0). */
  tidy?: number;
}

/** Dug earth at the bottom of a trench. */
const TRENCH = 0x4a3a28;

export const ROAD_STYLES: readonly RoadStyle[] = [
  {
    id: 'earthy',
    name: 'Earthy',
    description: 'Warm brown dirt, honey planks, pale gray cobbles. Soft edges that blend into the grass.',
    round: 1,
    speckle: 0.12,
    soft: true,
    surfaces: {
      worn: { color: 0x8a7350, alpha: 0.6 },
      dirtRoad: { color: 0x7a5a38, alpha: 0.9 },
      woodRoad: { color: 0xb8864e, alpha: 1 },
      stoneRoad: { color: 0xa8a49a, alpha: 1 },
      trench: { color: TRENCH, alpha: 0.95 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'muted',
    name: 'Muted',
    description: 'Darker, desaturated tones that sit quietly in the landscape.',
    round: 1,
    speckle: 0.08,
    soft: true,
    surfaces: {
      worn: { color: 0x6e6450, alpha: 0.55 },
      dirtRoad: { color: 0x5e4c36, alpha: 0.85 },
      woodRoad: { color: 0x8a6a46, alpha: 1 },
      stoneRoad: { color: 0x8c8a84, alpha: 1 },
      trench: { color: TRENCH, alpha: 0.95 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'bold',
    name: 'Bold',
    description: 'High-contrast, easy to read from far: orange dirt, golden planks, near-white stone.',
    round: 1,
    speckle: 0.15,
    soft: true,
    surfaces: {
      worn: { color: 0xa07a48, alpha: 0.65 },
      dirtRoad: { color: 0x9a6232, alpha: 0.95 },
      woodRoad: { color: 0xd4a050, alpha: 1 },
      stoneRoad: { color: 0xd2cfc6, alpha: 1 },
      trench: { color: TRENCH, alpha: 0.95 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'pixel-crisp',
    name: 'Crisp Tiles',
    description: 'Same warm colors with hard, tile-like edges: every half-meter cell shows.',
    round: 1,
    speckle: 0.18,
    soft: false,
    surfaces: {
      worn: { color: 0x8a7350, alpha: 0.55 },
      dirtRoad: { color: 0x7a5a38, alpha: 0.9 },
      woodRoad: { color: 0xb8864e, alpha: 1 },
      stoneRoad: { color: 0xa8a49a, alpha: 1 },
      trench: { color: TRENCH, alpha: 0.95 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  // ---------------------------------------------------------------- round 2
  // From your note: more detail, not straight lines, more texture, more visible.
  {
    id: 'village-lanes',
    name: 'Village Lanes',
    description: 'Wandering edges, kerb stones and edge boards, rich texture. Warm and lively.',
    round: 2,
    speckle: 0.1,
    soft: true,
    wobble: 1.6,
    edging: 0.9,
    contrast: 1.25,
    surfaces: {
      worn: { color: 0x8f744c, alpha: 0.7 },
      dirtRoad: { color: 0x7e5a34, alpha: 1 },
      woodRoad: { color: 0xc08a4c, alpha: 1 },
      stoneRoad: { color: 0xb2ada2, alpha: 1 },
      trench: { color: TRENCH, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'country-tracks',
    name: 'Country Tracks',
    description: 'Strongly meandering, rough edges, earthy contrast: roads that grew rather than were laid.',
    round: 2,
    speckle: 0.12,
    soft: true,
    wobble: 2.4,
    edging: 0.5,
    contrast: 1.35,
    surfaces: {
      worn: { color: 0x8a6c44, alpha: 0.75 },
      dirtRoad: { color: 0x6e4c2c, alpha: 1 },
      woodRoad: { color: 0xa87442, alpha: 1 },
      stoneRoad: { color: 0x9e998e, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'bright-paved',
    name: 'Bright & Paved',
    description:
      'High visibility: pale cobbles with dark kerbs, tidy golden planks laid on the diagonal, gentle meander.',
    round: 2,
    speckle: 0.08,
    soft: true,
    wobble: 1.0,
    edging: 1,
    contrast: 1.3,
    plankAngle: Math.PI / 4,
    tidy: 1,
    surfaces: {
      worn: { color: 0xa2814f, alpha: 0.7 },
      dirtRoad: { color: 0x9a6633, alpha: 1 },
      woodRoad: { color: 0xd8a458, alpha: 1 },
      stoneRoad: { color: 0xd6d1c6, alpha: 1 },
      trench: { color: TRENCH, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  // Round 3 (user: "ground road looks too messy"): the Country Tracks colors,
  // tamed. Far less meander, a steady width, and worn ground clearly lighter
  // and fainter than a real road, so footpaths stop reading as roads.
  {
    id: 'tidy-tracks',
    name: 'Tidy Tracks',
    description:
      'Your Country Tracks colors with calm edges: roads keep their width, footpaths are pale and faint, kerbs on stone.',
    round: 3,
    speckle: 0.08,
    soft: true,
    wobble: 0.45,
    edging: 0.8,
    contrast: 1.1,
    tidy: 0.7,
    surfaces: {
      worn: { color: 0xa08a62, alpha: 0.42 },
      dirtRoad: { color: 0x6a4828, alpha: 1 },
      woodRoad: { color: 0xa87442, alpha: 1 },
      stoneRoad: { color: 0xa6a196, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'packed-lanes',
    name: 'Packed Lanes',
    description:
      'Laid, not grown: nearly straight edges with a dark border, packed brown lanes, even planks, neat cobbles.',
    round: 3,
    speckle: 0.06,
    soft: true,
    wobble: 0.25,
    edging: 1,
    contrast: 1,
    tidy: 1,
    surfaces: {
      worn: { color: 0x9a8660, alpha: 0.35 },
      dirtRoad: { color: 0x75522e, alpha: 1 },
      woodRoad: { color: 0xb5834a, alpha: 1 },
      stoneRoad: { color: 0xb2ada2, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'gravel-and-cobble',
    name: 'Gravel & Cobble',
    description:
      'Dirt roads as light gravel (they stand out from worn grass), golden planks, dark cobbles with pale kerbs.',
    round: 3,
    speckle: 0.14,
    soft: true,
    wobble: 0.5,
    edging: 0.9,
    contrast: 1.2,
    tidy: 0.6,
    surfaces: {
      worn: { color: 0x8c7650, alpha: 0.38 },
      dirtRoad: { color: 0xa89574, alpha: 1 },
      woodRoad: { color: 0xc4904e, alpha: 1 },
      stoneRoad: { color: 0x7e7a72, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'faint-paths',
    name: 'Faint Paths',
    description:
      'Footpaths barely show (only real roads read as roads); roads with a gentle meander and soft, clean edges.',
    round: 3,
    speckle: 0.1,
    soft: true,
    wobble: 0.7,
    edging: 0.6,
    contrast: 1.15,
    tidy: 0.5,
    surfaces: {
      worn: { color: 0x8a7a56, alpha: 0.25 },
      dirtRoad: { color: 0x6e4c2c, alpha: 1 },
      woodRoad: { color: 0xa87442, alpha: 1 },
      stoneRoad: { color: 0x9e998e, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  // Round 4 (your note on Gravel & Cobble: "the planks should go with the
  // direction of the road"): boards now follow each road's own direction in
  // every style. These two refine Gravel & Cobble's planks: laid straight
  // across like a corduroy road, or as long boardwalk planks along it.
  {
    id: 'gravel-laid-planks',
    name: 'Gravel & Laid Planks',
    description:
      'Gravel & Cobble with tidy boards laid straight across the road, an edge board each side, even golden tones.',
    round: 4,
    speckle: 0.12,
    soft: true,
    wobble: 0.4,
    edging: 1,
    contrast: 1.15,
    tidy: 1,
    surfaces: {
      worn: { color: 0x8c7650, alpha: 0.36 },
      dirtRoad: { color: 0xa89574, alpha: 1 },
      woodRoad: { color: 0xc89452, alpha: 1 },
      stoneRoad: { color: 0x7e7a72, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
  {
    id: 'gravel-boardwalk',
    name: 'Gravel & Boardwalk',
    description:
      'Gravel & Cobble with long planks running along the road like a boardwalk, staggered joints, warm darker wood.',
    round: 4,
    speckle: 0.12,
    soft: true,
    wobble: 0.4,
    edging: 0.9,
    contrast: 1.15,
    tidy: 0.85,
    plankAlong: true,
    surfaces: {
      worn: { color: 0x8c7650, alpha: 0.36 },
      dirtRoad: { color: 0xa89574, alpha: 1 },
      woodRoad: { color: 0xb07c42, alpha: 1 },
      stoneRoad: { color: 0x7e7a72, alpha: 1 },
      trench: { color: 0x3e3020, alpha: 1 },
      fence: { color: 0x000000, alpha: 0 },
      palisade: { color: 0x000000, alpha: 0 },
      wallWalk: { color: 0x000000, alpha: 0 },
      stoneFootWall: { color: 0x000000, alpha: 0 },
      stoneWall: { color: 0x000000, alpha: 0 },
    },
  },
];
