/** Registry of all catalog categories, in the order the Design Lab shows them. */
import { FLORA_STYLES } from './flora';
import { GROUND_STYLES } from './grounds';
import { MOUNTAIN_STYLES } from './mountains';
import { ROCK_STYLES } from './rocks';
import { WATER_STYLES } from './water';
import { STONE_DEPOSIT_STYLES } from './stoneDeposits';
import { TOWN_HALL_VARIANTS } from './townHalls';
import { TREE_STYLES } from './trees';
import type { CatalogCategory, VariantMeta } from './types';
import { WORKER_VARIANTS } from './workers';

export interface CategoryInfo {
  readonly id: CatalogCategory;
  readonly label: string;
  readonly description: string;
  readonly variants: readonly VariantMeta[];
}

export const CATALOG: readonly CategoryInfo[] = [
  {
    id: 'townHall',
    label: 'Town Hall',
    description: 'Your first base building (level 1). Workers bring resources here.',
    variants: TOWN_HALL_VARIANTS,
  },
  {
    id: 'worker',
    label: 'Workers',
    description: 'The villagers who gather resources. Try the animation buttons.',
    variants: WORKER_VARIANTS,
  },
  {
    id: 'trees',
    label: 'Trees',
    description: 'Forest style. Each style mixes a few species.',
    variants: TREE_STYLES,
  },
  {
    id: 'stone',
    label: 'Stone Deposits',
    description: 'Stone resource nodes (quarrying comes later). Must read as "resource" at a glance.',
    variants: STONE_DEPOSIT_STYLES,
  },
  {
    id: 'ground',
    label: 'Ground',
    description: 'Terrain colors: grass, dirt and rock.',
    variants: GROUND_STYLES,
  },
  {
    id: 'mountains',
    label: 'Mountains',
    description: 'How mountain rock, cliffs and peaks look (snow, strata, moss).',
    variants: MOUNTAIN_STYLES,
  },
  {
    id: 'water',
    label: 'Water',
    description: 'River water: color by depth, shore foam and ripples. Fords are the light shallow parts.',
    variants: WATER_STYLES,
  },
  {
    id: 'rocks',
    label: 'Rocks',
    description: 'Stones scattered across the landscape.',
    variants: ROCK_STYLES,
  },
  {
    id: 'flora',
    label: 'Grass & Flowers',
    description: 'Grass tufts, flowers and small plants on the ground.',
    variants: FLORA_STYLES,
  },
];

export function categoryInfo(id: CatalogCategory): CategoryInfo {
  const info = CATALOG.find((c) => c.id === id);
  if (!info) throw new Error(`Unknown catalog category: ${id}`);
  return info;
}
