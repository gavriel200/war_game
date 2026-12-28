/**
 * The Help panel (F1 or ?): five tabs (user, 2026-12-28: "a help tab with questions and notes and
 * learned stuff based on progression"):
 * - **What next:** the suggestions for the town right now (ui/guide.ts), each with Show me.
 * - **Guide:** what the player has reached, explained; the rest locked with how to reach them.
 *   New entries are marked until seen, and the ? button carries a dot meanwhile.
 * - **Questions:** common questions, with what is going on in the player's town.
 * - **Notes:** the player's own notes, kept in this browser.
 * - **Controls:** every key and click.
 */
import type { Goal, GoalFocus } from './goals';
import type { GuideEntry, GuideQuestion } from './guide';
import { glyph } from './glyphs';

export type HelpTab = 'next' | 'guide' | 'questions' | 'notes' | 'controls';

export interface HelpModel {
  next: readonly Goal[];
  entries: readonly GuideEntry[];
  questions: readonly GuideQuestion[];
}

const TABS: readonly { id: HelpTab; label: string }[] = [
  { id: 'next', label: 'What next' },
  { id: 'guide', label: 'Guide' },
  { id: 'questions', label: 'Questions' },
  { id: 'notes', label: 'Notes' },
  { id: 'controls', label: 'Controls' },
];

const NOTES_KEY = 'war-game.notes';
const SEEN_KEY = 'war-game.guideSeen';

export const CONTROLS_HTML = `
  <dl>
    <dt>Left click · drag</dt><dd>Select · box-select</dd>
    <dt>Double-click</dt><dd>Select all of that kind on screen</dd>
    <dt>Right click</dt><dd>Gather, build, train at a workshop, or move</dd>
    <dt><kbd>B</kbd> Build</dt><dd>A palette at the side: click a card or press its number (<kbd>1</kbd>–<kbd>9</kbd>), keep placing it; <kbd>Q</kbd> / <kbd>E</kbd> turn it (hold); right-click / <kbd>Esc</kbd> back to the palette</dd>
    <dt>Roads · fences</dt><dd>Click each corner, right-click or <kbd>Enter</kbd> to lay the whole line · a better road over an old one costs half</dd>
    <dt>Trees</dt><dd>Felled first, then carried off · woodcutters leave seed trees and young trees standing</dd>
    <dt>Demolish</dt><dd>In a building's panel: half its cost comes back</dd>
    <dt><kbd>M</kbd> Move</dt><dd>Move the selected building: click its new spot · builders bring a quarter of its cost and rebuild it there; it keeps its level and stock</dd>
    <dt><kbd>T</kbd> Research</dt><dd>Start a topic, then send learners in (right-click the building with workers, or + Learner): nobody goes by themselves; more learners go faster</dd>
    <dt>Upgrades</dt><dd>Order it in the building's panel, then send builders: they bring the materials and build it · researched levels can be built straight away (Build menu)</dd>
    <dt><kbd>G</kbd> Route</dt><dd>Fastest (roads) or direct (straight line) for move orders</dd>
    <dt><kbd>WASD</kbd> · edges</dt><dd>Pan the camera</dd>
    <dt>Wheel · middle drag</dt><dd>Zoom · rotate and tilt (also <kbd>Q</kbd><kbd>E</kbd><kbd>R</kbd><kbd>F</kbd>)</dd>
    <dt><kbd>Tab</kbd> · zoom all the way out</dt><dd>Strategic map: the whole land flat from above, the fastest view. Select, box-select and give orders as usual · zoom in past its closest to go back to 3D there (or <kbd>Tab</kbd>)</dd>
    <dt><kbd>H</kbd> · <kbd>Backspace</kbd></dt><dd>Back to the town hall · jump to the latest attack (red on the minimap, arrows at the screen edge)</dd>
    <dt>Hold <kbd>Ctrl</kbd></dt><dd>Show your buildings and what each is doing, idle units, blueprints without builders, resource areas, and every thrower's reach</dd>
    <dt>Soldiers</dt><dd>Right-click an enemy to fight · they start on Hold Ground (do nothing until ordered, even when hit) · right-click their hall to drill</dd>
    <dt><kbd>Z</kbd></dt><dd>Soldiers: attack an area (then click the ground), or Attack in the panel</dd>
    <dt><kbd>O</kbd></dt><dd>Soldiers: next stance (Hold Ground, Defensive, Aggressive, as learned)</dd>
    <dt><kbd>Ctrl</kbd>+<kbd>1</kbd>–<kbd>9</kbd></dt><dd>Save the selection as a group (<kbd>Alt</kbd> works too) · <kbd>1</kbd>–<kbd>9</kbd> select it, twice to go there</dd>
    <dt><kbd>.</kbd> Idle</dt><dd>Select the next idle villager and look at it</dd>
    <dt><kbd>X</kbd> · <kbd>Esc</kbd></dt><dd>Stop · one step back: leave placing / close a menu / deselect, then the game menu</dd>
    <dt><kbd>F10</kbd> · ☰</dt><dd>Game menu: pause, save and load games, settings, controls, new game</dd>
    <dt><kbd>F6</kbd></dt><dd>Quick save (the game also autosaves every 3 minutes)</dd>
    <dt><kbd>K</kbd> · <kbd>J</kbd></dt><dd>Soldiers: guard a spot · patrol (click points, right-click to finish); see them in Rules</dd>
    <dt>Right-click a wall-walk</dt><dd>With soldiers selected: they go up and stand guard on it</dd>
    <dt><kbd>V</kbd></dt><dd>Soldiers: their next formation (after a War Tent); right-drag the ground to draw the front</dd>
    <dt><kbd>C</kbd></dt><dd>War horn: call soldiers to arms; again to send them back to their posts</dd>
    <dt><kbd>L</kbd></dt><dd>Scouts (after Falconry): release the hawk to see much further for a while</dd>
    <dt><kbd>Space</kbd> · <kbd>+</kbd><kbd>−</kbd></dt><dd>Pause · game speed ×½ to ×16</dd>
    <dt><kbd>\`</kbd> · <kbd>N</kbd></dt><dd>Debug readout · walkability map</dd>
  </dl>`;

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSeen(): Set<string> {
  try {
    const raw = store()?.getItem(SEEN_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export class HelpPanel {
  readonly root: HTMLElement;
  private tab: HelpTab = 'next';
  private model: HelpModel = { next: [], entries: [], questions: [] };
  private readonly seen = readSeen();
  private lastHtml = '';
  /** The search box's words (user, 2026-12-28: "a search box"), lower case. */
  private query = '';
  private readonly tabsEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly searchEl: HTMLInputElement;
  /** Called when a guide entry is learned for the first time in this browser (not on the first look). */
  private known: Set<string> | null = null;

  constructor(
    private readonly onShow: (focus: GoalFocus) => void,
    /** The ? button: gets a dot while the Guide has entries not yet seen. */
    private readonly badge: (on: boolean) => void,
    /** A new entry was learned (for a short notice). */
    private readonly onLearned: (title: string) => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'hud-help frame hidden';
    // Drawn once: the search box keeps its focus and words while the tabs and body redraw.
    this.root.innerHTML = `<div class="panel-title"><h3>Help</h3><span class="muted">F1 to close</span><button class="help-close" data-help-close>${glyph('✕')}</button></div>
      <div class="help-tabs"></div><input class="help-search" type="search" placeholder="Search the guide and questions" data-help-search><div class="help-body"></div>`;
    this.tabsEl = this.root.querySelector<HTMLElement>('.help-tabs') ?? this.root;
    this.bodyEl = this.root.querySelector<HTMLElement>('.help-body') ?? this.root;
    this.searchEl =
      this.root.querySelector<HTMLInputElement>('[data-help-search]') ?? document.createElement('input');
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.searchEl) {
        this.query = this.searchEl.value.trim().toLowerCase();
        // Searching looks through the Guide and Questions together.
        if (this.query && this.tab !== 'guide' && this.tab !== 'questions') this.tab = 'guide';
        this.render();
        return;
      }
      if (t instanceof HTMLTextAreaElement && t.dataset['notes'] !== undefined) {
        try {
          store()?.setItem(NOTES_KEY, t.value);
        } catch {
          // Notes stay on screen; they just aren't kept.
        }
      }
    });
    // Typing notes must not reach the game's keys.
    this.root.addEventListener('keydown', (e) => {
      if (
        (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) &&
        e.key !== 'Escape' &&
        e.key !== 'F1'
      )
        e.stopPropagation();
    });
  }

  get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  toggle(tab?: HelpTab): void {
    const open = !this.isOpen || (tab !== undefined && tab !== this.tab);
    // Entries looked at in the Guide stop being "new" once the player moves on from it.
    if (this.isOpen && this.tab === 'guide' && (!open || tab !== 'guide')) this.markSeen();
    if (tab) this.tab = tab;
    this.root.classList.toggle('hidden', !open);
    if (open) this.render();
  }

  update(model: HelpModel): void {
    this.model = model;
    const learned = model.entries.filter((e) => e.learned).map((e) => e.id);
    if (this.known === null) {
      // First look at this game: what is learned already isn't news (but stays "new" until seen).
      this.known = new Set(learned);
    } else {
      for (const id of learned) {
        if (this.known.has(id)) continue;
        this.known.add(id);
        const entry = model.entries.find((e) => e.id === id);
        if (entry && !this.seen.has(id)) this.onLearned(entry.title);
      }
    }
    this.badge(learned.some((id) => !this.seen.has(id)));
    if (this.isOpen) this.render();
  }

  private markSeen(): void {
    let changed = false;
    for (const e of this.model.entries)
      if (e.learned && !this.seen.has(e.id)) {
        this.seen.add(e.id);
        changed = true;
      }
    if (!changed) return;
    try {
      store()?.setItem(SEEN_KEY, JSON.stringify([...this.seen]));
    } catch {
      // Seen marks are a convenience.
    }
  }

  private render(): void {
    const tabs = TABS.map((t) => {
      const fresh = t.id === 'guide' && this.model.entries.some((e) => e.learned && !this.seen.has(e.id));
      return `<button class="help-tab ${t.id === this.tab ? 'on' : ''}" data-help-tab="${t.id}">${t.label}${fresh ? '<i class="help-dot"></i>' : ''}</button>`;
    }).join('');
    const body = this.query
      ? this.searchHtml()
      : this.tab === 'next'
        ? this.nextHtml()
        : this.tab === 'guide'
          ? this.guideHtml()
          : this.tab === 'questions'
            ? this.questionsHtml()
            : this.tab === 'notes'
              ? `<p class="muted">Your own notes: plans, reminders, what you learned. Kept in this browser, for all your games.</p><textarea class="help-notes" data-notes rows="12" placeholder="e.g. Stone is north of the river · train 4 clubmen before minute 35"></textarea>`
              : CONTROLS_HTML;
    const html = tabs + body;
    if (html === this.lastHtml) return;
    // Keep the notes as typed: they are filled after drawing, never part of the compared HTML.
    const typing = this.root.querySelector('[data-notes]') === document.activeElement;
    if (typing && this.tab === 'notes') return;
    this.lastHtml = html;
    this.tabsEl.innerHTML = tabs;
    this.bodyEl.innerHTML = body;
    const notes = this.root.querySelector<HTMLTextAreaElement>('[data-notes]');
    if (notes) notes.value = store()?.getItem(NOTES_KEY) ?? '';
  }

  /** What the search words find in the Guide (learned entries) and the Questions. */
  private searchHtml(): string {
    const words = this.query.split(/\s+/);
    const hit = (text: string): boolean => {
      const t = text.replace(/<[^>]+>/g, '').toLowerCase();
      return words.every((w) => t.includes(w));
    };
    const entries = this.model.entries
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => e.learned && hit(`${e.title} ${e.body}`));
    const questions = this.model.questions.filter((q) => hit(`${q.q} ${q.a}`));
    if (entries.length + questions.length === 0)
      return '<p class="muted">Nothing found. Entries still locked open as your town grows.</p>';
    return `${entries.map(({ e, i }) => this.entryHtml(e, i, true)).join('')}${questions
      .map((q) => `<details class="help-entry" open><summary>${q.q}</summary><p>${q.a}</p></details>`)
      .join('')}`;
  }

  /** A learned Guide entry, with buttons to the buildings and tabs it is about. */
  private entryHtml(e: GuideEntry, i: number, open: boolean): string {
    const links = e.links
      .map((l, k) => `<button class="hud-goal-show" data-help-link="${i}:${k}">${l.label}</button>`)
      .join('');
    const fresh = !this.seen.has(e.id);
    return `<details class="help-entry" ${open || fresh ? 'open' : ''}><summary>${e.title}${fresh ? ' <span class="help-new">New</span>' : ''}</summary><p>${e.body}</p>${links ? `<div class="help-links">${links}</div>` : ''}</details>`;
  }

  private nextHtml(): string {
    if (this.model.next.length === 0)
      return '<p class="muted">Nothing pressing: your town is running well. The Guide has more to read.</p>';
    return `<ol class="help-next">${this.model.next
      .map(
        (g, i) =>
          `<li><b>${g.text}</b>${g.why ? `<div class="muted">${g.why}</div>` : ''}${g.show ? `<button class="hud-goal-show" data-help-show="${i}">Show me</button>` : ''}</li>`,
      )
      .join('')}</ol>`;
  }

  private guideHtml(): string {
    const learned = this.model.entries.filter((e) => e.learned).length;
    return `<p class="muted">${learned} of ${this.model.entries.length} learned · more open as your town grows.</p>${this.model.entries
      .map((e, i) =>
        e.learned
          ? this.entryHtml(e, i, false)
          : `<div class="help-entry locked">${glyph('🔒')} <span>${e.title}</span> <small class="muted">${e.hint}</small></div>`,
      )
      .join('')}`;
  }

  private questionsHtml(): string {
    return this.model.questions
      .map(
        (q) =>
          `<details class="help-entry"${q.now ? ' open' : ''}><summary>${q.q}</summary><p>${q.a}</p>${q.now ? `<p class="help-now">In your town now: ${q.now}</p>` : ''}</details>`,
      )
      .join('');
  }

  private onClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    if (t.closest('[data-help-close]')) {
      if (this.tab === 'guide') this.markSeen();
      this.root.classList.add('hidden');
      return;
    }
    const tab = t.closest<HTMLElement>('[data-help-tab]')?.dataset['helpTab'];
    if (tab) {
      if (this.tab === 'guide' && tab !== 'guide') this.markSeen();
      this.tab = tab as HelpTab;
      this.query = '';
      this.searchEl.value = '';
      this.render();
      return;
    }
    const link = t.closest<HTMLElement>('[data-help-link]')?.dataset['helpLink'];
    if (link) {
      const [i, k] = link.split(':').map(Number);
      const focus = this.model.entries[i ?? -1]?.links[k ?? -1]?.focus;
      if (focus) this.onShow(focus);
      return;
    }
    const show = t.closest<HTMLElement>('[data-help-show]')?.dataset['helpShow'];
    if (show !== undefined) {
      const focus = this.model.next[Number(show)]?.show;
      if (focus) this.onShow(focus);
    }
  }
}
