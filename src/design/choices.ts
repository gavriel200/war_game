/**
 * The user's design choices (design/choices.json): which catalog variant is
 * picked per category, whether it's approved as final, and their notes.
 * Pure data + helpers; safe to use from both the game and the Design Lab.
 */
import type { CatalogCategory, VariantMeta } from '../render/catalog/types';

export interface CategoryChoice {
  /** Picked variant id, or null if none fits yet. */
  selected: string | null;
  /** The user marked this category as final. */
  approved: boolean;
  /** Overall notes for the category. */
  notes: string;
  /** Notes per variant id. */
  variantNotes: Record<string, string>;
}

export interface DesignChoices {
  version: 1;
  updatedAt?: string;
  categories: Partial<Record<CatalogCategory, CategoryChoice>>;
}

export function emptyChoice(): CategoryChoice {
  return { selected: null, approved: false, notes: '', variantNotes: {} };
}

/** Defensive parse: unknown/missing fields fall back to defaults. */
export function parseChoices(raw: unknown): DesignChoices {
  const result: DesignChoices = { version: 1, categories: {} };
  if (!isRecord(raw) || !isRecord(raw['categories'])) return result;
  if (typeof raw['updatedAt'] === 'string') result.updatedAt = raw['updatedAt'];

  for (const [key, value] of Object.entries(raw['categories'])) {
    if (!isRecord(value)) continue;
    const notes: Record<string, string> = {};
    if (isRecord(value['variantNotes'])) {
      for (const [id, note] of Object.entries(value['variantNotes'])) {
        if (typeof note === 'string') notes[id] = note;
      }
    }
    result.categories[key as CatalogCategory] = {
      selected: typeof value['selected'] === 'string' ? value['selected'] : null,
      approved: value['approved'] === true,
      notes: typeof value['notes'] === 'string' ? value['notes'] : '',
      variantNotes: notes,
    };
  }
  return result;
}

/** The chosen variant, or the first one when nothing (valid) is chosen. */
export function resolveVariant<T extends VariantMeta>(
  variants: readonly T[],
  id: string | null | undefined,
): T {
  const found = variants.find((v) => v.id === id) ?? variants[0];
  if (!found) throw new Error('resolveVariant: empty variant list');
  return found;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
