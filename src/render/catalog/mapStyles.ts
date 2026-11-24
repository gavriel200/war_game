/**
 * Strategic map looks (user: "allow a full zoomout for topdown view with
 * simple 2d showing the map"): how the flat map you get by zooming all the
 * way out is painted (ui/mapPainter.ts). Plain data: the painter reads it.
 */
import type { VariantMeta } from './types';

export interface MapStyle extends VariantMeta {
  /**
   * How the land is painted: the game's colors with hill shading ('painted'),
   * sepia paper with ink contours ('parchment'), flat height bands with
   * contour lines ('flat'), or the game's colors dimmed on a dark table ('table').
   */
  readonly terrain: 'painted' | 'parchment' | 'flat' | 'table';
  /** Paper / table / band base color. */
  readonly paper: number;
  /** Lines, outlines and labels. */
  readonly ink: number;
  /** Water (flat styles and the parchment wash). */
  readonly water: number;
  /** Flat height bands: low grass, high ground, rock. */
  readonly bands: readonly [number, number, number];
  readonly road: number;
  /** Trees as dark dots, small tree glyphs, or soft canopy blobs. */
  readonly forest: 'dots' | 'trees' | 'canopy';
  readonly forestColor: number;
  /** Buildings as line icons, team-colored blocks with an icon, or round tokens. */
  readonly building: 'icon' | 'block' | 'token';
  /** Units as dots, little pips with a facing, or tokens with a rim. */
  readonly unit: 'dot' | 'pip' | 'token';
  /** A faint grid every 20 m. */
  readonly grid: boolean;
  /** Darkened corners (0: none). */
  readonly vignette: number;
  /** Building names once zoomed in. */
  readonly labels: boolean;
  /** CSS font family for labels. */
  readonly font: string;
}

export const MAP_STYLES: readonly MapStyle[] = [
  {
    id: 'parchment-ink',
    name: 'Parchment & Ink',
    description:
      'An old campaign map: sepia paper, ink contour lines, little inked trees, buildings drawn as ink signs, water in a blue wash, darker corners.',
    round: 1,
    terrain: 'parchment',
    paper: 0xe9dcbc,
    ink: 0x4a3622,
    water: 0x7f9fb0,
    bands: [0xe2d3ae, 0xd6c49a, 0xbfae8c],
    road: 0xa5845a,
    forest: 'trees',
    forestColor: 0x4f5a34,
    building: 'icon',
    unit: 'pip',
    grid: false,
    vignette: 0.55,
    labels: true,
    font: 'Georgia, "Times New Roman", serif',
  },
  {
    id: 'painted-relief',
    name: 'Painted Relief',
    description:
      "The land in the game's own colors with hill shading (like the minimap, sharper), canopy shading for forests, team-colored blocks with a sign for buildings.",
    round: 1,
    terrain: 'painted',
    paper: 0x5b7a3c,
    ink: 0x2a2418,
    water: 0x3f78a0,
    bands: [0x6c8f45, 0x8a8a5a, 0x8c8478],
    road: 0xb39a6e,
    forest: 'canopy',
    forestColor: 0x24452a,
    building: 'block',
    unit: 'dot',
    grid: false,
    vignette: 0.15,
    labels: true,
    font: 'Georgia, serif',
  },
  {
    id: 'war-table',
    name: 'War Table',
    description:
      "A commander's table: the land dimmed under lamplight with a faint grid, buildings and units as round wooden tokens rimmed in team color.",
    round: 1,
    terrain: 'table',
    paper: 0x3a2a1c,
    ink: 0xf0e2c0,
    water: 0x35586e,
    bands: [0x5f6e44, 0x6e6a4e, 0x6a645a],
    road: 0x9c845e,
    forest: 'canopy',
    forestColor: 0x26341f,
    building: 'token',
    unit: 'token',
    grid: true,
    vignette: 0.4,
    labels: true,
    font: 'Georgia, serif',
  },
  {
    id: 'clean-plan',
    name: 'Clean Plan',
    description:
      'Crisp and modern for reading a battle: flat height bands with contour lines, plain water, dots for trees, solid team icons and units, a light grid.',
    round: 1,
    terrain: 'flat',
    paper: 0xdfe6d2,
    ink: 0x2c3238,
    water: 0x8fb8d6,
    bands: [0xcfdcb8, 0xbcc79f, 0xb3ada3],
    road: 0xc9b48a,
    forest: 'dots',
    forestColor: 0x5f8a52,
    building: 'icon',
    unit: 'dot',
    grid: true,
    vignette: 0,
    labels: true,
    font: 'system-ui, "Segoe UI", sans-serif',
  },
];
