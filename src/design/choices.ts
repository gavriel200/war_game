/**
 * The user's design choices (design/choices.json): which catalog variant is
 * picked per category, its review status, the current notes, and the
 * history of feedback that has already been handled.
 *
 * Iteration loop: the user leaves notes → Claude implements them → the
 * notes are archived into `history` with a summary (see `archiveFeedback`),
 * the boxes are cleared and the category is marked 'review'. So current
 * notes are always *new* requests. Pure data + helpers, safe everywhere.
 */
import type { CatalogCategory, VariantMeta } from '../render/catalog/types';

/**
 * - open:   being worked on (default)
 * - review: Claude changed it based on feedback; the user should look again
 * - final:  the user approved it
 * - closed: done and put away (hidden from the default lab view)
 */
export type ChoiceStatus = 'open' | 'review' | 'final' | 'closed';

export interface FeedbackEntry {
  /** ISO time the feedback was handled. */
  at: string;
  /** What was picked when the feedback was given. */
  selected: string | null;
  notes: string;
  variantNotes: Record<string, string>;
  /** What Claude changed in response. */
  resolution: string;
}

export interface CategoryChoice {
  /** Picked variant id, or null if none fits yet. */
  selected: string | null;
  status: ChoiceStatus;
  /** Current (not yet handled) overall notes. */
  notes: string;
  /** Current (not yet handled) notes per variant id (or per item key on a picks page). */
  variantNotes: Record<string, string>;
  /**
   * A picks page's choice per item (lab note, 2026-12-31: "a whole page where you show all the
   * options for each thing and I choose for each"): item key → option id, e.g. `topic:sharpAxes`
   * → `wax-seal`, or `symbol:moon` → `no` (not offered to players).
   */
  itemPicks?: Record<string, string>;
  /** Shown while status is 'review': what changed. */
  changeSummary?: string;
  /** Handled feedback, oldest first. */
  history: FeedbackEntry[];
  /** ISO time of the user's or Claude's last change. */
  updatedAt?: string;
}

export interface DesignChoices {
  version: 1;
  updatedAt?: string;
  categories: Partial<Record<CatalogCategory, CategoryChoice>>;
}

const STATUSES: readonly ChoiceStatus[] = ['open', 'review', 'final', 'closed'];

export function emptyChoice(): CategoryChoice {
  return { selected: null, status: 'open', notes: '', variantNotes: {}, history: [] };
}

/** True if the category has notes that haven't been handled yet. */
export function hasPendingNotes(c: CategoryChoice | undefined): boolean {
  if (!c) return false;
  return c.notes.trim() !== '' || Object.values(c.variantNotes).some((n) => n.trim() !== '');
}

/**
 * Archives the current notes as handled feedback (with what was done about
 * them), clears the note boxes and marks the category for review — or keeps
 * its status, e.g. when archiving feedback the user already approved.
 */
export function archiveFeedback(
  c: CategoryChoice,
  resolution: string,
  now: string,
  keepStatus = false,
): void {
  c.history.push({
    at: now,
    selected: c.selected,
    notes: c.notes,
    variantNotes: { ...c.variantNotes },
    resolution,
  });
  c.notes = '';
  c.variantNotes = {};
  c.updatedAt = now;
  if (!keepStatus) {
    c.status = 'review';
    c.changeSummary = resolution;
  }
}

/** Defensive parse: unknown/missing fields fall back to defaults. */
export function parseChoices(raw: unknown): DesignChoices {
  const result: DesignChoices = { version: 1, categories: {} };
  if (!isRecord(raw) || !isRecord(raw['categories'])) return result;
  if (typeof raw['updatedAt'] === 'string') result.updatedAt = raw['updatedAt'];

  for (const [key, value] of Object.entries(raw['categories'])) {
    if (!isRecord(value)) continue;
    const status =
      STATUSES.find((s) => s === value['status']) ?? (value['approved'] === true ? 'final' : 'open');
    const choice: CategoryChoice = {
      selected: typeof value['selected'] === 'string' ? value['selected'] : null,
      status,
      notes: typeof value['notes'] === 'string' ? value['notes'] : '',
      variantNotes: stringRecord(value['variantNotes']),
      history: Array.isArray(value['history']) ? value['history'].flatMap(parseEntry) : [],
    };
    if (typeof value['changeSummary'] === 'string') choice.changeSummary = value['changeSummary'];
    if (typeof value['updatedAt'] === 'string') choice.updatedAt = value['updatedAt'];
    if (isRecord(value['itemPicks'])) choice.itemPicks = stringRecord(value['itemPicks']);
    result.categories[key as CatalogCategory] = choice;
  }
  return result;
}

function parseEntry(raw: unknown): FeedbackEntry[] {
  if (!isRecord(raw)) return [];
  return [
    {
      at: typeof raw['at'] === 'string' ? raw['at'] : '',
      selected: typeof raw['selected'] === 'string' ? raw['selected'] : null,
      notes: typeof raw['notes'] === 'string' ? raw['notes'] : '',
      variantNotes: stringRecord(raw['variantNotes']),
      resolution: typeof raw['resolution'] === 'string' ? raw['resolution'] : '',
    },
  ];
}

function stringRecord(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (isRecord(raw)) {
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'string') out[k] = v;
  }
  return out;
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
