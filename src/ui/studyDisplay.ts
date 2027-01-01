/**
 * What is being studied, shown (playtest, 2026-12-30: "visible if there is something being
 * studied, what, when and how long"): the HTML for the strip of chips, the ledger, and the marks
 * over buildings, in the picked Topic Icon look. The lab draws them over a mock screen; the game
 * fills them from the World. Pure strings.
 */
import { topicIconSvg, type TopicIconVariant } from '../render/catalog/topicIcons';
import type { TechBranch, TechId } from '../sim/tech';

/** One thing going on: a topic studied, a building going up, or people in training. */
export interface StudyItem {
  /** What it is (default: a study). */
  readonly kind?: 'study' | 'build' | 'train';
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

/** A brass medallion with a glyph for building sites (a hammer) and training (a helmed head). */
function workIcon(kind: 'build' | 'train', progress: number): string {
  const glyph =
    kind === 'build'
      ? '<path d="M22 40l14-14 4 4-14 14zM34 20l10-4 6 6-4 10-6-6-4 2z" fill="#f4e8c8"/>'
      : '<path d="M32 16c-8 0-13 6-13 14v6h26v-6c0-8-5-14-13-14zM21 38h22l-3 10H24z" fill="#f4e8c8"/><rect x="30" y="12" width="4" height="8" fill="#f4e8c8"/>';
  const r = 30.5;
  const len = 2 * Math.PI * r;
  return `<svg class="topic-icon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="${kind === 'build' ? '#7a5a36' : '#5c4a6e'}" stroke="#d4b061" stroke-width="4"/>${glyph}<circle cx="32" cy="32" r="${r}" fill="none" stroke="#ffd76a" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="${(len * Math.max(0, Math.min(1, progress))).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`;
}

function icon(look: TopicIconVariant, item: StudyItem): string {
  if (item.kind === 'build' || item.kind === 'train') return workIcon(item.kind, item.progress);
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

/** A thin progress line (lab note, 2026-12-31: "maybe have also like a loading line"). */
function line(item: StudyItem): string {
  return `<i class="study-line"><b style="width:${Math.round(Math.max(0, Math.min(1, item.progress)) * 100)}%"></b></i>`;
}

/** The mark over a building studying `item`: its icon, a progress line and the time left. */
export function studyMarkHtml(look: TopicIconVariant, item: StudyItem, withLine = false): string {
  return `<div class="study-mark${item.secondsLeft === null ? ' paused' : ''}">${icon(look, item)}${withLine ? line(item) : ''}<span>${timeLeft(item)}</span></div>`;
}

const GROUPS: readonly { kind: 'study' | 'build' | 'train'; title: string }[] = [
  { kind: 'study', title: 'Studying' },
  { kind: 'build', title: 'Building' },
  { kind: 'train', title: 'Training' },
];

/** One row of the list of everything going on. */
function workRow(look: TopicIconVariant, it: StudyItem, i: number): string {
  const who =
    (it.kind ?? 'study') === 'study'
      ? it.learners === 0
        ? 'no learners'
        : `${it.learners} learner${it.learners === 1 ? '' : 's'}`
      : it.kind === 'build'
        ? `${it.learners} builder${it.learners === 1 ? '' : 's'}`
        : `${it.learners} in line`;
  return `<button class="study-row${it.secondsLeft === null ? ' paused' : ''}" data-study="${i}">${icon(look, it)}<span class="study-row-text"><b>${it.name}</b><small>${it.where} · ${who}</small>${line(it)}</span><em>${timeLeft(it)}</em></button>`;
}

/** Everything going on, grouped (studies, buildings going up, training), each row flies there. */
export function workListHtml(look: TopicIconVariant, items: readonly StudyItem[]): string {
  return GROUPS.map((g) => {
    const rows = items.map((it, i) => ((it.kind ?? 'study') === g.kind ? workRow(look, it, i) : '')).join('');
    return rows ? `<div class="work-group">${g.title}</div>${rows}` : '';
  }).join('');
}

/** The "At work" ledger on the left (lab note: "a place where you could see all the current…"). */
export function workLedgerHtml(look: TopicIconVariant, items: readonly StudyItem[]): string {
  return `<div class="study-ledger work-ledger frame"><div class="study-ledger-head">At work</div>${workListHtml(look, items)}</div>`;
}

/** A top-bar button with the count; open, the same list hangs under it. */
export function workButtonHtml(look: TopicIconVariant, items: readonly StudyItem[], open: boolean): string {
  const going = items.filter((i) => i.secondsLeft !== null).length;
  return `<div class="work-button"><button class="work-toggle${open ? ' on' : ''}">⚒ ${items.length} at work${going < items.length ? ` · ${items.length - going} paused` : ''}</button>${
    open ? `<div class="work-drop frame">${workListHtml(look, items)}</div>` : ''
  }</div>`;
}

/** A slim tray of chips above the bottom dock, one per thing going on. */
export function workTrayHtml(look: TopicIconVariant, items: readonly StudyItem[]): string {
  return `<div class="work-tray">${items
    .map(
      (it, i) =>
        `<button class="study-chip${it.secondsLeft === null ? ' paused' : ''}" data-study="${i}" title="${it.name} at the ${it.where}">${icon(look, it)}<span><b>${it.name}</b>${line(it)}<small>${timeLeft(it)}</small></span></button>`,
    )
    .join('')}</div>`;
}

/**
 * A marker at the screen's edge for work out of view: its icon, an arrow toward it and the time
 * left, at `x`, `y` (% of the screen) pointing `angle` (rad, 0 = right).
 */
export function workEdgeHtml(
  look: TopicIconVariant,
  it: StudyItem,
  x: number,
  y: number,
  angle: number,
): string {
  // The arrow just outside the icon, on the side toward the work.
  const dx = Math.cos(angle) * 25;
  // Below the icon is its time: an arrow pointing down goes under that.
  const dy = Math.sin(angle) * 25 + (Math.sin(angle) > 0.5 ? 16 : 0);
  return `<div class="work-edge${it.secondsLeft === null ? ' paused' : ''}" style="left:${x}%;top:${y}%">${icon(look, it)}<i class="work-arrow" style="left:calc(50% + ${dx.toFixed(1)}px);top:${(16 + dy).toFixed(1)}px;transform:translate(-50%, -50%) rotate(${angle}rad)"></i><span>${timeLeft(it)}</span></div>`;
}

/**
 * Something finished and waiting for the player (lab note, 2026-12-31: "a way to tell that
 * something is ready or trained and waiting a command, or a building finished, and also workers
 * now waiting a command").
 */
export interface ReadyItem {
  readonly kind: 'learnt' | 'trained' | 'built' | 'idle';
  readonly name: string;
  readonly where: string;
}

const READY_LABEL: Record<ReadyItem['kind'], string> = {
  learnt: 'Learnt',
  trained: 'Waiting for orders',
  built: 'Built',
  idle: 'Idle, waiting for work',
};
const READY_GLYPH: Record<ReadyItem['kind'], string> = {
  learnt: '✓',
  trained: '⚑',
  built: '⌂',
  idle: '…',
};

/** The Ready group at the top of the list: each row says what is done and flies there. */
export function readyGroupHtml(items: readonly ReadyItem[]): string {
  if (items.length === 0) return '';
  return `<div class="work-group ready-head">Ready</div>${items
    .map(
      (r, i) =>
        `<button class="study-row ready-row" data-ready="${i}"><span class="ready-glyph ready-${r.kind}">${READY_GLYPH[r.kind]}</span><span class="study-row-text"><b>${r.name}</b><small>${r.where} · ${READY_LABEL[r.kind]}</small></span><em>Go</em></button>`,
    )
    .join('')}`;
}

/** The top-bar button with work and ready counts; open, the Ready group then the work list. */
export function workButtonReadyHtml(
  look: TopicIconVariant,
  items: readonly StudyItem[],
  ready: readonly ReadyItem[],
  open: boolean,
): string {
  const glow = ready.length > 0 ? ' glow' : '';
  return `<div class="work-button"><button class="work-toggle${open ? ' on' : ''}${glow}">⚒ ${items.length} at work${
    ready.length ? ` · <b class="ready-count">${ready.length} ready</b>` : ''
  }</button>${open ? `<div class="work-drop frame">${readyGroupHtml(ready)}${workListHtml(look, items)}</div>` : ''}</div>`;
}

/** A short notice under the top bar as something finishes (it fades after a few seconds). */
export function readyToastHtml(r: ReadyItem): string {
  return `<div class="ready-toast"><span class="ready-glyph ready-${r.kind}">${READY_GLYPH[r.kind]}</span><span><b>${r.name}</b> ${READY_LABEL[r.kind].toLowerCase()} · ${r.where}</span></div>`;
}

/** The mark over a building once its work is done: a gold flag until the player looks. */
export function doneMarkHtml(r: ReadyItem): string {
  return `<div class="study-mark done-mark"><span class="ready-glyph ready-${r.kind} big">${READY_GLYPH[r.kind]}</span><span>${r.kind === 'trained' ? 'Waiting' : r.kind === 'idle' ? 'Idle' : 'Done'}</span></div>`;
}
