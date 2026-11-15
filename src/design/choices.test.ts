import { describe, expect, it } from 'vitest';
import { TOWN_HALL_VARIANTS } from '../render/catalog/townHalls';
import { archiveFeedback, emptyChoice, hasPendingNotes, parseChoices, resolveVariant } from './choices';
import { designFromChoices } from './design';

describe('design choices', () => {
  it('reads the old format (approved flag) as status', () => {
    const c = parseChoices({
      version: 1,
      categories: {
        townHall: {
          selected: 'stone-hall',
          approved: true,
          notes: 'nice',
          variantNotes: { 'stone-hall': 'more red' },
        },
        trees: { selected: 'tall-firs', approved: false },
      },
    });
    expect(c.categories.townHall).toEqual({
      selected: 'stone-hall',
      status: 'final',
      notes: 'nice',
      variantNotes: { 'stone-hall': 'more red' },
      history: [],
    });
    expect(c.categories.trees?.status).toBe('open');
  });

  it('round-trips status, summary and history', () => {
    const raw = {
      categories: {
        water: {
          selected: 'clear-blue',
          status: 'review',
          notes: '',
          variantNotes: {},
          changeSummary: 'smoother shore',
          history: [
            {
              at: 't',
              selected: 'clear-blue',
              notes: 'pixely',
              variantNotes: {},
              resolution: 'smoother shore',
            },
          ],
        },
      },
    };
    expect(parseChoices(JSON.parse(JSON.stringify(parseChoices(raw))))).toEqual(parseChoices(raw));
    expect(parseChoices(raw).categories.water?.history[0]?.notes).toBe('pixely');
  });

  it('survives garbage', () => {
    expect(parseChoices(null).categories).toEqual({});
    expect(parseChoices({ categories: { worker: 'oops' } }).categories).toEqual({});
    const partial = parseChoices({
      categories: { worker: { selected: 5, status: 'weird', variantNotes: { a: 1, b: 'ok' }, history: [7] } },
    });
    expect(partial.categories.worker).toEqual({
      selected: null,
      status: 'open',
      notes: '',
      variantNotes: { b: 'ok' },
      history: [],
    });
  });

  it('archives handled feedback and clears the notes', () => {
    const c = { ...emptyChoice(), selected: 'alpine-snow', status: 'final' as const, notes: 'too pixely' };
    c.variantNotes = { 'alpine-snow': 'stretching' };
    expect(hasPendingNotes(c)).toBe(true);
    archiveFeedback(c, 'Smooth shading on mountains', '2026-11-15T00:00:00Z');
    expect(hasPendingNotes(c)).toBe(false);
    expect(c.status).toBe('review');
    expect(c.changeSummary).toBe('Smooth shading on mountains');
    expect(c.history).toEqual([
      {
        at: '2026-11-15T00:00:00Z',
        selected: 'alpine-snow',
        notes: 'too pixely',
        variantNotes: { 'alpine-snow': 'stretching' },
        resolution: 'Smooth shading on mountains',
      },
    ]);
  });

  it('can archive without changing an approved status', () => {
    const c = { ...emptyChoice(), status: 'final' as const, notes: 'remove flag' };
    archiveFeedback(c, 'Flag removed', 'now', true);
    expect(c.status).toBe('final');
    expect(c.changeSummary).toBeUndefined();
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
