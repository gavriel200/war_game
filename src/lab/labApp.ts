/**
 * The Design Lab: browse model options per category in live 3D, pick one,
 * leave notes, mark it final or close it. Choices save to
 * design/choices.json (via the dev server) and the game uses them.
 *
 * Review loop: notes the user leaves are *new requests*. When Claude has
 * handled them (`/design-review`), they're archived into the category's
 * history, the boxes are cleared, and the category shows "Needs your review"
 * with a summary of what changed.
 */
import { pageLinksHtml } from '../ui/pageLinks';
import { mountSoundBoard, stopSounds } from './soundBoard';
import { Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  type CategoryChoice,
  type ChoiceStatus,
  type DesignChoices,
  emptyChoice,
  hasPendingNotes,
  parseChoices,
  resolveVariant,
} from '../design/choices';
import { designFromChoices } from '../design/design';
import { setColorSwap } from '../render/models/geometryKit';
import { setPeopleShape } from '../render/models/peopleShape';
import { setMotionSet } from '../render/models/motionClips';
import { setWindStrength } from '../render/wind';
import { CATALOG, type CategoryInfo, categoryInfo } from '../render/catalog/index';
import type { CatalogCategory, MediaKind, VariantMeta } from '../render/catalog/types';
import { ChoicesClient, type SaveStatus } from './choicesClient';
import { MultiViewRenderer, type View } from './multiViewRenderer';
import { isFlat, mountFlat } from './flatPreviews';
import {
  buildPreview,
  FLORA_PREVIEW_DENSITY_BOOST,
  type PreviewScene,
  type PreviewSettings,
  type WorkerPoseMode,
} from './previews';
import { PICK_SETS, picksHtml, wirePicks } from './picksPanel';

const UP = new Vector3(0, 1, 0);

const TEAM_COLORS: readonly { name: string; value: number }[] = [
  { name: 'Blue', value: 0x3a6fd8 },
  { name: 'Red', value: 0xc8423a },
  { name: 'Green', value: 0x3f9a4a },
  { name: 'Gold', value: 0xd9a13a },
  { name: 'Purple', value: 0x8250c8 },
];

const POSES: readonly { id: WorkerPoseMode; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'chop', label: 'Work' },
  { id: 'carry', label: 'Carry' },
];

const STATUS_TEXT: Record<SaveStatus, string> = {
  loading: 'Loading…',
  saving: 'Saving…',
  saved: 'All changes saved ✓',
  offline: 'Not saving: open the lab via npm run dev',
  reloaded: 'Reloaded: Claude updated the choices',
};

// ---------------------------------------------------------------- filters & sorting

/** What a category needs right now (drives badges, filters and sorting). */
type NavState = 'review' | 'notes' | 'unpicked' | 'open' | 'final' | 'closed';

const NAV_FILTERS = {
  // Final and closed are done (user: "it still shows stuff I closed already"): Active hides both.
  active: { label: 'Active (hide final and closed)', test: (s: NavState) => s !== 'closed' && s !== 'final' },
  attention: {
    label: 'Needs my attention',
    test: (s: NavState) => s === 'review' || s === 'unpicked' || s === 'open',
  },
  review: { label: 'Needs review', test: (s: NavState) => s === 'review' },
  notes: { label: 'Notes waiting for Claude', test: (s: NavState) => s === 'notes' },
  unpicked: { label: 'Not picked yet', test: (s: NavState) => s === 'unpicked' },
  final: { label: 'Final', test: (s: NavState) => s === 'final' },
  closed: { label: 'Closed', test: (s: NavState) => s === 'closed' },
  all: { label: 'Everything', test: () => true },
} as const;
type NavFilter = keyof typeof NAV_FILTERS;

const NAV_SORTS = {
  default: 'Default order',
  status: 'By status',
  name: 'By name',
  recent: 'Recently changed',
} as const;
type NavSort = keyof typeof NAV_SORTS;

const STATE_ORDER: Record<NavState, number> = {
  review: 0,
  notes: 1,
  unpicked: 2,
  open: 3,
  final: 4,
  closed: 5,
};

const VARIANT_SHOWS = {
  latest: 'Latest round + chosen',
  all: 'All rounds',
  chosen: 'Chosen only',
} as const;
type VariantShow = keyof typeof VARIANT_SHOWS;

const VARIANT_SORTS = { newest: 'Newest first', oldest: 'Oldest first', name: 'By name' } as const;
type VariantSort = keyof typeof VARIANT_SORTS;

interface ViewPrefs {
  navFilter: NavFilter;
  navSort: NavSort;
  variantShow: VariantShow;
  variantSort: VariantSort;
}

const PREFS_KEY = 'design-lab-view';
const DEFAULT_PREFS: ViewPrefs = {
  navFilter: 'active',
  navSort: 'default',
  variantShow: 'latest',
  variantSort: 'newest',
};

/** Per-viewer convenience only; the lab works without it. */
function loadPrefs(): ViewPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<ViewPrefs>;
    return {
      navFilter: raw.navFilter && raw.navFilter in NAV_FILTERS ? raw.navFilter : DEFAULT_PREFS.navFilter,
      navSort: raw.navSort && raw.navSort in NAV_SORTS ? raw.navSort : DEFAULT_PREFS.navSort,
      variantShow:
        raw.variantShow && raw.variantShow in VARIANT_SHOWS ? raw.variantShow : DEFAULT_PREFS.variantShow,
      variantSort:
        raw.variantSort && raw.variantSort in VARIANT_SORTS ? raw.variantSort : DEFAULT_PREFS.variantSort,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: ViewPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or blocked storage: preferences just don't persist.
  }
}

function options<K extends string>(map: Record<K, string | { label: string }>, current: K): string {
  return (Object.entries(map) as [K, string | { label: string }][])
    .map(([key, v]) => {
      const label = typeof v === 'string' ? v : v.label;
      return `<option value="${key}" ${key === current ? 'selected' : ''}>${label}</option>`;
    })
    .join('');
}

// ---------------------------------------------------------------- app

/** Town Houses views (?town=full|hall opens a stages view). */
const TOWN_VIEWS = ['growing', 'full', 'hall'] as const;

export class LabApp {
  private choices: DesignChoices = parseChoices(null);
  private category: CatalogCategory = 'townHall';
  private readonly prefs = loadPrefs();
  private readonly settings: PreviewSettings;
  private readonly client: ChoicesClient;
  private readonly renderer: MultiViewRenderer;
  private cardViews: View[] = [];
  private inspector: { view: View; controls: OrbitControls; root: HTMLElement } | null = null;

  private readonly nav: HTMLElement;
  private readonly content: HTMLElement;
  private readonly status: HTMLElement;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `
      <header class="lab-top">
        <div class="lab-brand">⚒ Design Lab <span>War Game</span></div>
        <p class="lab-how">Pick an option · leave notes on what to change · mark <b>Final</b> or <b>Close</b> it. Then ask Claude for a design review.</p>
        <div class="lab-status" data-ref="status"></div>
        ${pageLinksHtml('lab')}
        <button class="lab-close" data-close-lab title="Close the Design Lab">✕ Close lab</button>
      </header>
      <nav class="lab-nav" data-ref="nav"></nav>
      <main class="lab-content" data-ref="content"></main>
    `;
    this.nav = this.ref('nav');
    this.content = this.ref('content');
    this.status = this.ref('status');

    this.client = new ChoicesClient(
      (s) => this.setStatus(s),
      (fresh) => this.replaceChoices(fresh),
    );
    // ?pose=walk / ?spin=1 (turning) make screenshots and reviews reproducible.
    const params = new URLSearchParams(window.location.search);
    const poseParam = POSES.find((p) => p.id === params.get('pose'))?.id;
    this.settings = {
      teamColor: 0x3a6fd8,
      pose: poseParam ?? 'chop',
      // Still by default (user, 2026-12-26: "in design lab spin off by default"); ?spin=1 or the Rotate chip turns it on.
      turntable: params.get('spin') === '1',
      // ?town=stages opens Town Houses on each hall level's finished town.
      townView: TOWN_VIEWS.find((v) => v === params.get('town')) ?? 'growing',
      design: designFromChoices(this.choices),
    };
    // Every preview is painted in the picked World Colors (that category's own previews swap their own).
    setColorSwap(this.settings.design.worldColors.swap);
    setPeopleShape(this.settings.design.peopleStyle.shape);
    setMotionSet(this.settings.design.motion.set);
    setWindStrength(this.settings.design.worldLife.wind);
    this.renderer = new MultiViewRenderer(this.content, Number(params.get('time') ?? 0) || 0);

    this.nav.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
      if (btn) this.openCategory(btn.dataset['cat'] as CatalogCategory);
    });
    this.nav.addEventListener('change', (e) => this.onNavChange(e));
    this.content.addEventListener('click', (e) => this.onContentClick(e));
    this.content.addEventListener('input', (e) => this.onContentInput(e));
    this.content.addEventListener('change', (e) => this.onContentChange(e));
    root.querySelector('[data-close-lab]')?.addEventListener('click', () => closeLab());
    window.addEventListener('keydown', (e) => e.key === 'Escape' && this.closeInspector());
    // Pick up changes Claude made to choices.json while this tab was in the background.
    window.addEventListener('focus', () => void this.refreshFromDisk());
  }

  async start(): Promise<void> {
    this.choices = await this.client.load();
    const fromHash = window.location.hash.slice(1);
    if (CATALOG.some((c) => c.id === fromHash)) this.category = fromHash as CatalogCategory;
    this.refreshDesign();
    this.renderNav();
    this.renderCategory();
    // ?inspect=<variant id>[&zoom=0.5][&orbit=1.57] opens the full-screen
    // inspector, optionally closer and turned around the model (screenshots, reviews).
    const params = new URLSearchParams(window.location.search);
    const inspect = params.get('inspect');
    if (inspect) {
      this.openInspector(
        inspect,
        Number(params.get('zoom') ?? 1) || 1,
        Number(params.get('orbit') ?? 0) || 0,
      );
    }
  }

  // ---------------------------------------------------------------- state

  private choice(category = this.category): CategoryChoice {
    let c = this.choices.categories[category];
    if (!c) {
      c = emptyChoice();
      this.choices.categories[category] = c;
    }
    return c;
  }

  private navState(id: CatalogCategory): NavState {
    const c = this.choices.categories[id];
    if (!c) return 'unpicked';
    if (c.status === 'closed') return 'closed';
    if (hasPendingNotes(c)) return 'notes';
    if (c.status === 'review') return 'review';
    if (c.status === 'final' && c.selected) return 'final';
    return c.selected ? 'open' : 'unpicked';
  }

  private changed(c: CategoryChoice = this.choice()): void {
    c.updatedAt = new Date().toISOString();
    this.client.save(this.choices);
    this.refreshDesign();
    this.renderNav();
  }

  private setChoiceStatus(status: ChoiceStatus): void {
    const c = this.choice();
    c.status = status;
    if (status !== 'review') delete c.changeSummary;
    this.changed(c);
    this.renderCategory();
  }

  private refreshDesign(): void {
    this.settings.design = designFromChoices(this.choices);
    setColorSwap(this.settings.design.worldColors.swap);
    setPeopleShape(this.settings.design.peopleStyle.shape);
    setMotionSet(this.settings.design.motion.set);
    setWindStrength(this.settings.design.worldLife.wind);
  }

  private replaceChoices(fresh: DesignChoices): void {
    this.choices = fresh;
    this.refreshDesign();
    this.renderNav();
    this.renderCategory();
  }

  private async refreshFromDisk(): Promise<void> {
    const fresh = await this.client.refresh();
    if (fresh) {
      this.replaceChoices(fresh);
      this.setStatus('reloaded');
    }
  }

  private setStatus(status: SaveStatus): void {
    this.status.textContent = STATUS_TEXT[status];
    this.status.dataset['status'] = status;
  }

  // ---------------------------------------------------------------- navigation

  private sortedCategories(): CategoryInfo[] {
    const list = CATALOG.filter((cat) => NAV_FILTERS[this.prefs.navFilter].test(this.navState(cat.id)));
    const order = CATALOG.map((c) => c.id);
    switch (this.prefs.navSort) {
      case 'status':
        return list.sort((a, b) => STATE_ORDER[this.navState(a.id)] - STATE_ORDER[this.navState(b.id)]);
      case 'name':
        return list.sort((a, b) => a.label.localeCompare(b.label));
      case 'recent':
        return list.sort((a, b) =>
          (this.choices.categories[b.id]?.updatedAt ?? '').localeCompare(
            this.choices.categories[a.id]?.updatedAt ?? '',
          ),
        );
      case 'default':
        return list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    }
  }

  private renderNav(): void {
    const shown = this.sortedCategories();
    const items = shown
      .map((cat) => {
        const state = this.navState(cat.id);
        const c = this.choices.categories[cat.id];
        const picked = c?.selected ? cat.variants.find((v) => v.id === c.selected) : undefined;
        const label: Record<NavState, string> = {
          review: '● Needs your review',
          notes: '✎ Notes waiting for Claude',
          unpicked: 'Not picked yet',
          open: picked?.name ?? 'Picked',
          final: `✓ Final · ${picked?.name ?? ''}`,
          closed: `Closed · ${picked?.name ?? ''}`,
        };
        return `
          <button class="nav-item ${cat.id === this.category ? 'active' : ''}" data-cat="${cat.id}">
            <span class="nav-label">${cat.label}</span>
            <span class="nav-state state-${state}">${escapeHtml(label[state])}</span>
          </button>`;
      })
      .join('');
    this.nav.innerHTML = `
      <div class="nav-tools">
        <select data-nav-filter title="Filter categories">${options(NAV_FILTERS, this.prefs.navFilter)}</select>
        <select data-nav-sort title="Sort categories">${options(NAV_SORTS, this.prefs.navSort)}</select>
      </div>
      <div class="nav-list">${items || '<p class="nav-empty">Nothing matches this filter.</p>'}</div>
      <p class="nav-count">${shown.length} of ${CATALOG.length} categories</p>`;
  }

  private onNavChange(e: Event): void {
    const t = e.target as HTMLSelectElement;
    if (t.hasAttribute('data-nav-filter')) this.prefs.navFilter = t.value as NavFilter;
    if (t.hasAttribute('data-nav-sort')) this.prefs.navSort = t.value as NavSort;
    savePrefs(this.prefs);
    this.renderNav();
  }

  private openCategory(id: CatalogCategory): void {
    stopSounds();
    if (id === this.category) return;
    this.category = id;
    history.replaceState(null, '', `#${id}`);
    this.renderNav();
    this.renderCategory();
    this.content.scrollTop = 0;
  }

  // ---------------------------------------------------------------- category page

  private visibleVariants(info: CategoryInfo, c: CategoryChoice): VariantMeta[] {
    const latest = Math.max(...info.variants.map((v) => v.round));
    const shown = info.variants.filter((v) => {
      if (this.prefs.variantShow === 'all') return true;
      if (this.prefs.variantShow === 'chosen') return v.id === c.selected;
      return v.round === latest || v.id === c.selected;
    });
    const index = (v: VariantMeta): number => info.variants.indexOf(v);
    switch (this.prefs.variantSort) {
      case 'newest':
        return shown.sort((a, b) => b.round - a.round || index(a) - index(b));
      case 'oldest':
        return shown.sort((a, b) => a.round - b.round || index(a) - index(b));
      case 'name':
        return shown.sort((a, b) => a.name.localeCompare(b.name));
    }
  }

  /** Stops the timers of 2D previews (flatPreviews.ts) before their cards go. */
  private flatCleanups: (() => void)[] = [];

  private clearFlat(): void {
    for (const stop of this.flatCleanups) stop();
    this.flatCleanups = [];
  }

  /** What this category's cards show (catalog MediaKind). */
  private media(): MediaKind {
    return categoryInfo(this.category).media ?? 'model';
  }

  private renderCategory(): void {
    for (const view of this.cardViews) this.renderer.remove(view);
    this.cardViews = [];
    this.clearFlat();
    this.clearCaptions();

    const info = categoryInfo(this.category);
    const c = this.choice();
    const visible = this.visibleVariants(info, c);
    const inGame = resolveVariant(info.variants, c.selected).id;
    const final = c.status === 'final';
    const closed = c.status === 'closed';

    this.content.innerHTML = `
      <section class="cat-head">
        <div>
          <h1>${info.label} <span class="media-tag" title="What the cards show">${MEDIA_LABEL[info.media ?? 'model']}</span> ${closed ? '<span class="closed-tag">Closed</span>' : ''}</h1>
          <p>${info.description}</p>
        </div>
        <div class="toolbar">${this.toolbarHtml()}</div>
      </section>
      ${c.status === 'review' ? this.reviewBannerHtml(c) : ''}
      <section class="cat-notes">
        <label>New notes for ${info.label} <span class="hint">(cleared once Claude has handled them)</span>
          <textarea data-cat-notes rows="2" placeholder="e.g. 'Mix the roof of #2 with the walls of #4', 'more color', 'none of these, try…'"></textarea>
        </label>
        <div class="cat-actions">
          <button class="approve ${final ? 'on' : ''}" data-approve ${c.selected ? '' : 'disabled title="Pick an option first"'}>
            ${final ? '✓ Final: locked in' : 'Mark as final'}
          </button>
          <button class="chip" data-close-design>${closed ? '↺ Reopen design' : '✕ Close design'}</button>
        </div>
      </section>
      ${this.historyHtml(c, info)}
      ${PICK_SETS[this.category] ? '<section class="picks-host" data-picks></section><h2 class="picks-cards-head">The looks as cards</h2>' : ''}
      <section class="grid-tools">
        <label>Show <select data-variant-show>${options(VARIANT_SHOWS, this.prefs.variantShow)}</select></label>
        <label>Sort <select data-variant-sort>${options(VARIANT_SORTS, this.prefs.variantSort)}</select></label>
        <span class="tool-hint">${visible.length} of ${info.variants.length} options</span>
      </section>
      <section class="grid">
        ${visible.map((v) => this.cardHtml(v, info.variants.indexOf(v) + 1, v.id === c.selected, v.id === inGame)).join('')}
      </section>
    `;

    const notes = this.content.querySelector<HTMLTextAreaElement>('[data-cat-notes]');
    if (notes) notes.value = c.notes;
    for (const ta of this.content.querySelectorAll<HTMLTextAreaElement>('[data-note]')) {
      ta.value = c.variantNotes[ta.dataset['note'] ?? ''] ?? '';
    }
    this.renderPicks();
    this.buildCardViews();
  }

  /**
   * The category's picks, item by item, right in the lab (lab note, 2026-12-31: "make the page part
   * of the lab, not a page we need to open"); redrawn alone when a pick changes.
   */
  private renderPicks(): void {
    const host = this.content.querySelector<HTMLElement>('[data-picks]');
    const make = PICK_SETS[this.category];
    if (!host || !make) return;
    const c = this.choice();
    const set = make(c.itemPicks ?? {}, c.selected);
    host.innerHTML = picksHtml(set, c);
    wirePicks(host, set, (fn, redraw) => {
      fn(c);
      if (c.status === 'review' || c.status === 'final') c.status = 'open';
      this.changed(c);
      if (redraw) this.renderPicks();
    });
  }

  private reviewBannerHtml(c: CategoryChoice): string {
    return `
      <section class="review-banner">
        <div><b>● Updated by Claude</b>${c.changeSummary ? `: ${escapeHtml(c.changeSummary)}` : ''}</div>
        <div class="review-actions">
          <button class="approve" data-approve>Looks good: mark final</button>
          <span class="tool-hint">or leave new notes below</span>
        </div>
      </section>`;
  }

  private historyHtml(c: CategoryChoice, info: CategoryInfo): string {
    if (c.history.length === 0) return '';
    const name = (id: string | null): string =>
      info.variants.find((v) => v.id === id)?.name ?? id ?? '(none)';
    const entries = [...c.history]
      .reverse()
      .map((h) => {
        const variantNotes = Object.entries(h.variantNotes)
          .map(([id, note]) => `<li><i>${escapeHtml(name(id))}:</i> ${escapeHtml(note)}</li>`)
          .join('');
        return `
          <li class="history-entry">
            <div class="history-meta">${h.at ? new Date(h.at).toLocaleString() : ''} · picked ${escapeHtml(name(h.selected))}</div>
            <ul class="history-notes">
              ${h.notes ? `<li>${escapeHtml(h.notes)}</li>` : ''}${variantNotes}
            </ul>
            <div class="history-resolution">→ ${escapeHtml(h.resolution)}</div>
          </li>`;
      })
      .join('');
    return `
      <details class="history">
        <summary>Handled feedback (${c.history.length})</summary>
        <ol>${entries}</ol>
      </details>`;
  }

  private toolbarHtml(): string {
    const parts: string[] = [];
    const people = this.category === 'worker' || this.category === 'miner' || this.category === 'builder';
    const teamColored =
      people ||
      this.category === 'townHall' ||
      this.category === 'workshop' ||
      this.category === 'storehouse';
    if (teamColored) {
      parts.push(
        `<div class="tool-group"><span>Team</span>${TEAM_COLORS.map(
          (t) =>
            `<button class="swatch ${t.value === this.settings.teamColor ? 'on' : ''}" data-team="${t.value}" title="${t.name}" style="--c:#${t.value.toString(16).padStart(6, '0')}"></button>`,
        ).join('')}</div>`,
      );
    }
    if (people) {
      parts.push(
        `<div class="tool-group"><span>Animation</span>${POSES.map(
          (p) =>
            `<button class="chip ${p.id === this.settings.pose ? 'on' : ''}" data-pose="${p.id}">${p.label}</button>`,
        ).join('')}</div>`,
      );
    }
    if (this.category === 'cottages') {
      parts.push(
        `<div class="tool-group"><span>Show</span>${(
          [
            ['growing', 'Growing (a town over time)'],
            ['full', 'Stages I–V: fullest'],
            ['hall', 'Stages I–V: hall only'],
          ] as const
        )
          .map(
            ([id, label]) =>
              `<button class="chip ${id === this.settings.townView ? 'on' : ''}" data-town-view="${id}">${label}</button>`,
          )
          .join('')}</div>`,
      );
      if (this.settings.townView !== 'growing')
        parts.push(
          `<span class="tool-hint">Each hall level's town once it's done, I → V in turn (4 s each, the level in stones in front), nothing built near the hall. Fullest: as big as the hall level allows. Hall only: with no other buildings (houses also follow how much the town has built).</span>`,
        );
    }
    if (this.category === 'flora') {
      parts.push(
        `<span class="tool-hint">Shown ~${FLORA_PREVIEW_DENSITY_BOOST}× denser than in game so every plant is visible.</span>`,
      );
    }
    if (this.category === 'ground') {
      parts.push(
        `<span class="tool-hint">A real piece of the map, using your current grass and rock picks.</span>`,
      );
    }
    // Sounds are heard and 2D pieces are flat: neither turns.
    if (this.media() === 'model' || this.media() === 'moment')
      parts.push(
        `<button class="chip ${this.settings.turntable ? 'on' : ''}" data-turntable>⟳ Rotate</button>`,
      );
    return parts.join('');
  }

  private cardHtml(v: VariantMeta, index: number, chosen: boolean, inGame: boolean): string {
    const media = this.media();
    const live = categoryInfo(this.category).live;
    const hint = v.video
      ? 'Click to watch it big'
      : media === 'flat'
        ? 'Click to see it big'
        : 'Click to inspect in 3D';
    return `
      <article class="card ${chosen ? 'chosen' : ''}" data-variant="${v.id}">
        <div class="card-view" data-view="${v.id}" data-inspect="${v.id}" title="${hint}"></div>
        <div class="card-body">
          <div class="card-title">
            <span class="card-index">#${index}</span>
            <h3>${v.name}</h3>
            ${inGame ? '<span class="card-ingame">In game now</span>' : ''}
            <span class="card-round">R${v.round}</span>
          </div>
          <p>${v.description}</p>
          <div class="card-actions">
            <button class="choose" data-choose="${v.id}">${chosen ? '✓ Chosen' : 'Choose this'}</button>
            ${media === 'sound' ? '' : `<button class="chip" data-inspect="${v.id}">⤢ ${media === 'model' ? 'Inspect' : 'Big'}</button>`}
            ${live ? `<button class="chip live" data-live="${v.id}" title="The real game with this option, here in the lab">▶ In the game</button>` : ''}

          </div>
          <textarea data-note="${v.id}" rows="2" placeholder="Notes on this option: what to keep, what to change…"></textarea>
        </div>
      </article>`;
  }

  private buildCardViews(): void {
    const info = categoryInfo(this.category);
    for (const el of this.content.querySelectorAll<HTMLElement>('[data-view]')) {
      const id = el.dataset['view'] ?? '';
      // A recorded clip stands in for any preview.
      const video = info.variants.find((v) => v.id === id)?.video;
      if (video) {
        mountVideo(el, video);
        continue;
      }
      // 2D pieces (HUD themes, icons, banners) are HTML over a mock of the game screen.
      if (isFlat(this.category)) {
        this.flatCleanups.push(mountFlat(this.category, el, id, this.settings.design.hudTheme, false));
        continue;
      }
      // Music and place sounds are heard, not seen: a sound board on the card.
      if (this.category === 'music' || this.category === 'placeSounds') {
        el.removeAttribute('data-inspect');
        el.removeAttribute('title');
        mountSoundBoard(el, this.category, id);
        continue;
      }
      this.cardViews.push(this.addView(el, buildPreview(this.category, id, this.settings)));
    }
  }

  /**
   * Adds a 3D view; a scripted moment's caption is drawn over it and kept current. The shared
   * WebGL canvas covers the cards, so card captions float in their own layer above it, following
   * the card; in the inspector the caption goes in the side panel.
   */
  private addView(element: HTMLElement, preview: PreviewScene, beforeRender?: () => void): View {
    let caption: HTMLElement | null = null;
    let shown = '';
    const side = element.closest('.inspector')?.querySelector('.inspector-side') ?? null;
    const view: View = {
      element,
      preview,
      beforeRender: () => {
        beforeRender?.();
        const text = preview.caption ?? '';
        if (text === '' && !caption) return;
        if (!caption) {
          caption = document.createElement('div');
          caption.className = side ? 'card-caption' : 'card-caption floating';
          (side ?? document.body).appendChild(caption);
          if (!side) this.captions.push(caption);
        }
        if (text !== shown) {
          shown = text;
          caption.textContent = text;
        }
        if (side) return;
        // Follow the card; hidden when scrolled out of the grid or under the inspector.
        const r = element.getBoundingClientRect();
        const clip = this.content.getBoundingClientRect();
        const off = text === '' || this.inspector !== null || r.bottom > clip.bottom || r.top < clip.top;
        caption.hidden = off;
        if (!off) {
          caption.style.left = `${r.left + 8}px`;
          caption.style.width = `${r.width - 16}px`;
          caption.style.top = `${r.bottom - 8}px`;
        }
      },
    };
    this.renderer.add(view);
    return view;
  }

  /** The floating card captions (removed with their cards). */
  private captions: HTMLElement[] = [];

  private clearCaptions(): void {
    for (const c of this.captions) c.remove();
    this.captions = [];
  }

  private rebuildPreviews(): void {
    for (const view of this.cardViews) this.renderer.remove(view);
    this.cardViews = [];
    this.clearFlat();
    this.clearCaptions();
    this.buildCardViews();
  }

  // ---------------------------------------------------------------- events

  private onContentClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    const choose = t.closest<HTMLElement>('[data-choose]');
    if (choose) return this.toggleChoose(choose.dataset['choose'] ?? '');

    const live = t.closest<HTMLElement>('[data-live]');
    if (live) return this.openLive(live.dataset['live'] ?? '');

    const inspect = t.closest<HTMLElement>('[data-inspect]');
    if (inspect) return this.openInspector(inspect.dataset['inspect'] ?? '');

    if (t.closest('[data-approve]')) {
      const c = this.choice();
      if (!c.selected) return;
      return this.setChoiceStatus(c.status === 'final' ? 'open' : 'final');
    }

    if (t.closest('[data-close-design]')) {
      return this.setChoiceStatus(this.choice().status === 'closed' ? 'open' : 'closed');
    }

    const team = t.closest<HTMLElement>('[data-team]');
    if (team) {
      this.settings.teamColor = Number(team.dataset['team']);
      this.content.querySelectorAll('[data-team]').forEach((b) => b.classList.toggle('on', b === team));
      this.rebuildPreviews();
      return;
    }

    const townView = t.closest<HTMLElement>('[data-town-view]');
    if (townView) {
      const v = townView.dataset['townView'];
      this.settings.townView = v === 'full' || v === 'hall' ? v : 'growing';
      this.renderCategory();
      return;
    }

    const pose = t.closest<HTMLElement>('[data-pose]');
    if (pose) {
      this.settings.pose = pose.dataset['pose'] as WorkerPoseMode;
      this.content.querySelectorAll('[data-pose]').forEach((b) => b.classList.toggle('on', b === pose));
      return;
    }

    const turn = t.closest<HTMLElement>('[data-turntable]');
    if (turn) {
      this.settings.turntable = !this.settings.turntable;
      turn.classList.toggle('on', this.settings.turntable);
    }
  }

  private onContentChange(e: Event): void {
    const t = e.target as HTMLSelectElement;
    if (t.hasAttribute('data-variant-show')) this.prefs.variantShow = t.value as VariantShow;
    else if (t.hasAttribute('data-variant-sort')) this.prefs.variantSort = t.value as VariantSort;
    else return;
    savePrefs(this.prefs);
    this.renderCategory();
  }

  private onContentInput(e: Event): void {
    const t = e.target as HTMLElement;
    if (!(t instanceof HTMLTextAreaElement)) return;
    const c = this.choice();
    if (t.dataset['note'] !== undefined) {
      const id = t.dataset['note'];
      if (t.value.trim()) c.variantNotes[id] = t.value;
      else c.variantNotes = Object.fromEntries(Object.entries(c.variantNotes).filter(([k]) => k !== id));
    } else if (t.hasAttribute('data-cat-notes')) {
      c.notes = t.value;
    } else {
      return;
    }
    // New notes mean changes are wanted: no longer final / in review / closed.
    if (hasPendingNotes(c) && c.status !== 'open') {
      c.status = 'open';
      delete c.changeSummary;
    }
    this.changed(c);
  }

  private toggleChoose(id: string): void {
    const c = this.choice();
    c.selected = c.selected === id ? null : id;
    if (c.status !== 'open') {
      // A different pick reopens the category.
      c.status = 'open';
      delete c.changeSummary;
    }
    this.changed(c);
    this.renderCategory();
    const inspectorButton = this.inspector?.root.querySelector('[data-choose]');
    if (inspectorButton) inspectorButton.textContent = c.selected === id ? '✓ Chosen' : 'Choose this';
  }

  // ---------------------------------------------------------------- inspector

  /**
   * @param zoom camera distance factor (< 1 = closer)
   * @param orbit radians to turn the camera around the model
   */
  private openInspector(id: string, zoom = 1, orbit = 0): void {
    this.closeInspector();
    const variant = categoryInfo(this.category).variants.find((v) => v.id === id);
    if (!variant) return;

    const root = document.createElement('div');
    root.className = 'inspector';
    root.innerHTML = `
      <div class="inspector-view" data-ref="view"></div>
      <aside class="inspector-side">
        <h2>${variant.name}</h2>
        <p>${variant.description}</p>
        <p class="tool-hint">Drag to orbit · wheel to zoom · right-drag to pan · Esc to close</p>
        <button class="choose" data-choose="${id}">${this.choice().selected === id ? '✓ Chosen' : 'Choose this'}</button>
        <button class="chip" data-close>Close</button>
      </aside>`;
    document.body.appendChild(root);

    const element = root.querySelector<HTMLElement>('[data-ref="view"]');
    if (!element) return;
    // Not 3D (a clip, a 2D piece): shown big, no orbit.
    if (variant.video || isFlat(this.category)) {
      const live = categoryInfo(this.category).live;
      const side = root.querySelector('.inspector-side p.tool-hint');
      if (side)
        side.innerHTML = `${live ? `<button class="chip live" data-live="${id}">▶ In the game</button> · ` : ''}Esc to close`;
      if (variant.video) mountVideo(element, variant.video);
      else this.inspectorStop = mountFlat(this.category, element, id, this.settings.design.hudTheme, true);
      root.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('[data-close]')) this.closeInspector();
        if (t.closest('[data-choose]')) this.toggleChoose(id);
        const go = t.closest<HTMLElement>('[data-live]');
        if (go) this.openLive(go.dataset['live'] ?? '');
      });
      this.hudInspector = root;
      return;
    }
    const preview = buildPreview(this.category, id, this.settings);
    preview.camera.position
      .sub(preview.target)
      .multiplyScalar(zoom)
      .applyAxisAngle(UP, orbit)
      .add(preview.target);
    const controls = new OrbitControls(preview.camera, element);
    controls.target.copy(preview.target);
    controls.enableDamping = true;
    controls.update();
    const view = this.addView(element, preview, () => controls.update());
    this.renderer.setExclusive(view);
    this.inspector = { view, controls, root };

    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-close]')) this.closeInspector();
      if (t.closest('[data-choose]')) this.toggleChoose(id);
    });
  }

  /** The open inspector of a 2D option or a clip (HTML, no 3D view). */
  private hudInspector: HTMLElement | null = null;

  /**
   * The real game with option `id` tried (the category's `live` link), inside the lab: a
   * moment in the game, not a model (user, 2026-12-28: "in game moment").
   */
  private openLive(id: string): void {
    const live = categoryInfo(this.category).live;
    const variant = categoryInfo(this.category).variants.find((v) => v.id === id);
    if (!live || !variant) return;
    this.closeInspector();
    const url = live.replace('{id}', encodeURIComponent(id));
    const root = document.createElement('div');
    root.className = 'inspector';
    root.innerHTML = `
      <div class="inspector-view"><iframe class="live-frame" src="${url}" title="The game"></iframe></div>
      <aside class="inspector-side">
        <h2>${variant.name}</h2>
        <p>${variant.description}</p>
        <p class="tool-hint">The real game with this option. Click in it to play; Esc here (outside it) closes.</p>
        <button class="choose" data-choose="${id}">${this.choice().selected === id ? '✓ Chosen' : 'Choose this'}</button>
        <a class="chip" href="${url}" target="_blank">Open in a new tab</a>
        <button class="chip" data-close>Close</button>
      </aside>`;
    document.body.appendChild(root);
    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-close]')) this.closeInspector();
      if (t.closest('[data-choose]')) this.toggleChoose(id);
    });
    this.hudInspector = root;
  }

  /** Stops the open 2D inspector's timers. */
  private inspectorStop: (() => void) | null = null;

  private closeInspector(): void {
    this.inspectorStop?.();
    this.inspectorStop = null;
    this.hudInspector?.remove();
    this.hudInspector = null;
    if (!this.inspector) return;
    this.renderer.remove(this.inspector.view);
    this.renderer.setExclusive(null);
    this.inspector.controls.dispose();
    this.inspector.root.remove();
    this.inspector = null;
  }

  private ref(name: string): HTMLElement {
    const el = this.root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`Lab element missing: ${name}`);
    return el;
  }
}

/** Closes the lab tab (works when the game opened it); otherwise goes back to the game. */
function closeLab(): void {
  window.close();
  setTimeout(() => {
    if (!window.closed) window.location.href = '/';
  }, 150);
}

/** What each kind of card shows, for the category heading. */
const MEDIA_LABEL: Record<MediaKind, string> = {
  model: '3D model',
  moment: 'Moment in 3D',
  flat: '2D on screen',
  sound: 'Sound',
};

/** A recorded clip on a card or in the inspector: plays silently in a loop. */
function mountVideo(host: HTMLElement, src: string): void {
  const video = document.createElement('video');
  Object.assign(video, { src, autoplay: true, loop: true, muted: true, playsInline: true });
  video.className = 'card-video';
  host.replaceChildren(video);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}
