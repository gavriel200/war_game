import { describe, expect, it } from 'vitest';
import { TOWN_HALL_VARIANTS } from '../render/catalog/townHalls';
import { parseChoices, resolveVariant } from './choices';
import { designFromChoices } from './design';

describe('design choices', () => {
  it('parses a valid file', () => {
    const c = parseChoices({
      version: 1,
      categories: {
        townHall: {
          selected: 'stone-hall',
          approved: true,
          notes: 'nice',
          variantNotes: { 'stone-hall': 'more red' },
        },
      },
    });
    expect(c.categories.townHall).toEqual({
      selected: 'stone-hall',
      approved: true,
      notes: 'nice',
      variantNotes: { 'stone-hall': 'more red' },
    });
  });

  it('survives garbage', () => {
    expect(parseChoices(null).categories).toEqual({});
    expect(parseChoices({ categories: { worker: 'oops' } }).categories).toEqual({});
    const partial = parseChoices({
      categories: { worker: { selected: 5, variantNotes: { a: 1, b: 'ok' } } },
    });
    expect(partial.categories.worker).toEqual({
      selected: null,
      approved: false,
      notes: '',
      variantNotes: { b: 'ok' },
    });
  });

  it('falls back to the first variant for unknown or missing picks', () => {
    expect(resolveVariant(TOWN_HALL_VARIANTS, 'does-not-exist').id).toBe(TOWN_HALL_VARIANTS[0]!.id);
    expect(resolveVariant(TOWN_HALL_VARIANTS, null).id).toBe(TOWN_HALL_VARIANTS[0]!.id);
  });

  it('resolves a full design', () => {
    const d = designFromChoices(parseChoices({ categories: { trees: { selected: 'birch-grove' } } }));
    expect(d.trees.id).toBe('birch-grove');
    expect(d.townHall.id).toBe(TOWN_HALL_VARIANTS[0]!.id);
  });
});
