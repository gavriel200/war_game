/**
 * Fallen tree options: what a felled tree looks like while its wood is
 * carried off. Every option first plays the same fall (the chosen tree
 * model tips over and lands), then shows the wood that's left in its own way.
 * Built per tree by `buildFallen` (render/views/fallenTree.ts).
 */
import type { VariantMeta } from './types';

export type FallenMode = 'whole' | 'trimmed' | 'sections' | 'stacked';

export interface FallenTreeStyle extends VariantMeta {
  readonly mode: FallenMode;
  /** How long the fall takes (s). */
  readonly fallSeconds: number;
}

export const FALLEN_TREE_STYLES: readonly FallenTreeStyle[] = [
  {
    id: 'whole-tree',
    name: 'Whole Tree',
    description: 'The tree lies where it fell, crown and all, and shrinks as its wood is taken.',
    round: 1,
    mode: 'whole',
    fallSeconds: 1.3,
  },
  {
    id: 'trimmed-log',
    name: 'Trimmed Log',
    description: 'Branches cut off into a brush heap; a bare log that gets shorter load by load.',
    round: 1,
    mode: 'trimmed',
    fallSeconds: 1.3,
  },
  {
    id: 'sawn-rounds',
    name: 'Sawn Rounds',
    description: 'The trunk sawn into rounds lying in a row; one goes with every load.',
    round: 1,
    mode: 'sections',
    fallSeconds: 1.1,
  },
  {
    id: 'stacked-logs',
    name: 'Stacked Logs',
    description: 'Cut up and stacked neatly by the stump, the stack going down as it is carried away.',
    round: 1,
    mode: 'stacked',
    fallSeconds: 1.1,
  },
];
