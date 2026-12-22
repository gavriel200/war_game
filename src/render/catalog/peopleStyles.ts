/**
 * People Style (user's reference art: stylized soldiers and peasants with
 * big readable heads and hands; "each type of people needs to be distinct
 * easily"): one pick proportions every person in the game. Applied when
 * rigs are built (models/peopleShape.ts), so it costs nothing per frame.
 */
import type { PeopleShape } from '../models/peopleShape';
import type { VariantMeta } from './types';

export interface PeopleStyle extends VariantMeta {
  readonly shape: PeopleShape;
}

export const PEOPLE_STYLES: readonly PeopleStyle[] = [
  {
    id: 'true-to-life',
    name: 'True to Life',
    description: 'The proportions people have now: a real adult build, small next to the buildings.',
    round: 1,
    shape: { head: 1, hands: 1, scale: 1 },
  },
  {
    id: 'storybook',
    name: 'Storybook',
    description:
      'A bigger head and hands and a little taller overall: faces, hats, helmets and tools read at play zoom, still grown-up. Closest to the stylized peasants and soldiers in your pictures.',
    round: 1,
    shape: { head: 1.3, hands: 1.35, scale: 1.15 },
  },
  {
    id: 'heroic',
    name: 'Heroic',
    description:
      'Larger than life: everyone a third bigger next to the buildings, with big hands and tools, like classic RTS units that stand out in a crowd.',
    round: 1,
    shape: { head: 1.2, hands: 1.45, scale: 1.3 },
  },
  {
    id: 'toy-soldier',
    name: 'Toy Soldier',
    description:
      'Big round heads and chunky hands on a compact body: cute and very readable, the most indie of the four.',
    round: 1,
    shape: { head: 1.5, hands: 1.3, scale: 1.2 },
  },
];
