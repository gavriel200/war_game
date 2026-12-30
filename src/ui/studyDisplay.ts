/**
 * What is being studied, shown (playtest, 2026-12-30: "visible if there is something being
 * studied, what, when and how long"): the HTML for the strip of chips, the ledger, and the marks
 * over buildings, in the picked Topic Icon look. The lab draws them over a mock screen; the game
 * fills them from the World. Pure strings.
 */
import { topicIconSvg, type TopicIconVariant } from '../render/catalog/topicIcons';
import type { TechBranch, TechId } from '../sim/tech';

/** One topic being studied. */
export interface StudyItem {
  readonly tech: TechId;
  readonly branch: TechBranch;
  readonly name: string;
  /** The building's name. */
  readonly where: string;
  /** 0–1. */
  readonly progress: number;
  /** Seconds left at the current pace, or null while no one studies it (paused). */
  readonly secondsLeft: number | null;
  readonly learners: number;
}

/** "1:05", "12 s", "paused". */
export function timeLeft(item: StudyItem): string {
  if (item.secondsLeft === null) return 'paused';
  const s = Math.max(0, Math.ceil(item.secondsLeft));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function icon(look: TopicIconVariant, item: StudyItem): string {
  return topicIconSvg(
    look,
    item.tech,
    item.branch,
    item.secondsLeft === null ? 'paused' : 'studying',
    item.progress,
  );
}

/** The chips under the top bar. */
export function studyStripHtml(look: TopicIconVariant, items: readonly StudyItem[]): string {
  return `<div class="study-strip">${items
    .map(
      (it, i) =>
        `<button class="study-chip${it.secondsLeft === null ? ' paused' : ''}" data-study="${i}" title="${it.name} at the ${it.where}: ${Math.round(it.progress * 100)}%">${icon(look, it)}<span><b>${it.name}</b><small>${timeLeft(it)}</small></span></button>`,
    )
    .join('')}</div>`;
}

/** The "Now studying" list. */
export function studyLedgerHtml(look: TopicIconVariant, items: readonly StudyItem[]): string {
  const rows = items
    .map(
      (it, i) =>
        `<button class="study-row${it.secondsLeft === null ? ' paused' : ''}" data-study="${i}">${icon(look, it)}<span class="study-row-text"><b>${it.name}</b><small>${it.where} · ${it.learners === 0 ? 'no learners' : `${it.learners} learner${it.learners === 1 ? '' : 's'}`}</small></span><em>${timeLeft(it)}</em></button>`,
    )
    .join('');
  return `<div class="study-ledger frame"><div class="study-ledger-head">Now studying</div>${rows}</div>`;
}

/** The mark over a building studying `item`. */
export function studyMarkHtml(look: TopicIconVariant, item: StudyItem): string {
  return `<div class="study-mark${item.secondsLeft === null ? ' paused' : ''}">${icon(look, item)}<span>${timeLeft(item)}</span></div>`;
}
