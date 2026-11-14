/**
 * The Design Lab: browse model options per category in live 3D, pick one,
 * leave notes, and mark a category as final. Choices save to
 * design/choices.json (via the dev server) and the game uses them.
 */
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  type CategoryChoice,
  type DesignChoices,
  emptyChoice,
  parseChoices,
  resolveVariant,
} from '../design/choices';
import { designFromChoices } from '../design/design';
import { CATALOG, categoryInfo } from '../render/catalog/index';
import type { CatalogCategory, VariantMeta } from '../render/catalog/types';
import { ChoicesClient, type SaveStatus } from './choicesClient';
import { MultiViewRenderer, type View } from './multiViewRenderer';
import {
  buildPreview,
  FLORA_PREVIEW_DENSITY_BOOST,
  type PreviewSettings,
  type WorkerPoseMode,
} from './previews';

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
  { id: 'chop', label: 'Chop' },
  { id: 'carry', label: 'Carry' },
];

const STATUS_TEXT: Record<SaveStatus, string> = {
  loading: 'Loading…',
  saving: 'Saving…',
  saved: 'All changes saved ✓',
  offline: 'Not saving: open the lab via npm run dev',
};

export class LabApp {
  private choices: DesignChoices = parseChoices(null);
  private category: CatalogCategory = 'townHall';
  private showAllRounds = false;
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
        <p class="lab-how">Pick one option per category · add notes on what to keep or change · mark <b>Final</b> when it's perfect. Then tell Claude to check the lab.</p>
        <div class="lab-status" data-ref="status"></div>
        <a class="lab-game-link" href="/" target="_blank">Open game ↗</a>
      </header>
      <nav class="lab-nav" data-ref="nav"></nav>
      <main class="lab-content" data-ref="content"></main>
    `;
    this.nav = this.ref('nav');
    this.content = this.ref('content');
    this.status = this.ref('status');

    this.client = new ChoicesClient((s) => this.setStatus(s));
    // ?pose=walk / ?spin=0 make screenshots and reviews reproducible.
    const params = new URLSearchParams(window.location.search);
    const poseParam = POSES.find((p) => p.id === params.get('pose'))?.id;
    this.settings = {
      teamColor: 0x3a6fd8,
      pose: poseParam ?? 'chop',
      turntable: params.get('spin') !== '0',
      design: designFromChoices(this.choices),
    };
    this.renderer = new MultiViewRenderer(this.content);

    this.nav.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
      if (btn) this.openCategory(btn.dataset['cat'] as CatalogCategory);
    });
    this.content.addEventListener('click', (e) => this.onContentClick(e));
    this.content.addEventListener('input', (e) => this.onContentInput(e));
    window.addEventListener('keydown', (e) => e.key === 'Escape' && this.closeInspector());
  }

  async start(): Promise<void> {
    this.choices = await this.client.load();
    const fromHash = window.location.hash.slice(1);
    if (CATALOG.some((c) => c.id === fromHash)) this.category = fromHash as CatalogCategory;
    this.refreshDesign();
    this.renderNav();
    this.renderCategory();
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

  private changed(): void {
    this.client.save(this.choices);
    this.refreshDesign();
    this.renderNav();
  }

  private refreshDesign(): void {
    this.settings.design = designFromChoices(this.choices);
  }

  private setStatus(status: SaveStatus): void {
    this.status.textContent = STATUS_TEXT[status];
    this.status.dataset['status'] = status;
  }

  // ---------------------------------------------------------------- rendering

  private renderNav(): void {
    this.nav.innerHTML = CATALOG.map((cat) => {
      const c = this.choices.categories[cat.id];
      const picked = c?.selected ? cat.variants.find((v) => v.id === c.selected) : undefined;
      const state = c?.approved && picked ? 'final' : picked ? 'picked' : 'open';
      const label = state === 'final' ? '✓ Final' : picked ? picked.name : 'Not picked yet';
      return `
        <button class="nav-item ${cat.id === this.category ? 'active' : ''}" data-cat="${cat.id}">
          <span class="nav-label">${cat.label}</span>
          <span class="nav-state state-${state}">${escapeHtml(label)}</span>
        </button>`;
    }).join('');
  }

  private openCategory(id: CatalogCategory): void {
    if (id === this.category) return;
    this.category = id;
    history.replaceState(null, '', `#${id}`);
    this.renderNav();
    this.renderCategory();
    this.content.scrollTop = 0;
  }

  private renderCategory(): void {
    for (const view of this.cardViews) this.renderer.remove(view);
    this.cardViews = [];

    const info = categoryInfo(this.category);
    const c = this.choice();
    const latest = Math.max(...info.variants.map((v) => v.round));
    const visible = info.variants.filter(
      (v) => this.showAllRounds || v.round === latest || v.id === c.selected,
    );
    const inGame = resolveVariant(info.variants, c.selected).id;

    this.content.innerHTML = `
      <section class="cat-head">
        <div>
          <h1>${info.label}</h1>
          <p>${info.description}</p>
        </div>
        <div class="toolbar">${this.toolbarHtml(latest)}</div>
      </section>
      <section class="cat-notes">
        <label>Overall notes for ${info.label}
          <textarea data-cat-notes rows="2" placeholder="e.g. 'Mix the roof of #2 with the walls of #4', 'more color', 'none of these, try…'"></textarea>
        </label>
        <button class="approve ${c.approved ? 'on' : ''}" data-approve ${c.selected ? '' : 'disabled title="Pick an option first"'}>
          ${c.approved ? '✓ Final: locked in' : 'Mark as final'}
        </button>
      </section>
      <section class="grid">
        ${visible.map((v, i) => this.cardHtml(v, i + 1, v.id === c.selected, v.id === inGame)).join('')}
      </section>
    `;

    const notes = this.content.querySelector<HTMLTextAreaElement>('[data-cat-notes]');
    if (notes) notes.value = c.notes;
    for (const ta of this.content.querySelectorAll<HTMLTextAreaElement>('[data-note]')) {
      ta.value = c.variantNotes[ta.dataset['note'] ?? ''] ?? '';
    }
    this.buildCardViews();
  }

  private toolbarHtml(latestRound: number): string {
    const parts: string[] = [];
    if (this.category === 'townHall' || this.category === 'worker') {
      parts.push(
        `<div class="tool-group"><span>Team</span>${TEAM_COLORS.map(
          (t) =>
            `<button class="swatch ${t.value === this.settings.teamColor ? 'on' : ''}" data-team="${t.value}" title="${t.name}" style="--c:#${t.value.toString(16).padStart(6, '0')}"></button>`,
        ).join('')}</div>`,
      );
    }
    if (this.category === 'worker') {
      parts.push(
        `<div class="tool-group"><span>Animation</span>${POSES.map(
          (p) =>
            `<button class="chip ${p.id === this.settings.pose ? 'on' : ''}" data-pose="${p.id}">${p.label}</button>`,
        ).join('')}</div>`,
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
    parts.push(
      `<button class="chip ${this.settings.turntable ? 'on' : ''}" data-turntable>⟳ Rotate</button>`,
    );
    if (latestRound > 1) {
      parts.push(
        `<button class="chip ${this.showAllRounds ? 'on' : ''}" data-rounds>${this.showAllRounds ? 'All rounds' : `Round ${latestRound} only`}</button>`,
      );
    }
    return parts.join('');
  }

  private cardHtml(v: VariantMeta, index: number, chosen: boolean, inGame: boolean): string {
    return `
      <article class="card ${chosen ? 'chosen' : ''}" data-variant="${v.id}">
        <div class="card-view" data-view="${v.id}" data-inspect="${v.id}" title="Click to inspect in 3D"></div>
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
            <button class="chip" data-inspect="${v.id}">⤢ Inspect</button>
          </div>
          <textarea data-note="${v.id}" rows="2" placeholder="Notes on this option: what to keep, what to change…"></textarea>
        </div>
      </article>`;
  }

  private buildCardViews(): void {
    for (const el of this.content.querySelectorAll<HTMLElement>('[data-view]')) {
      const id = el.dataset['view'] ?? '';
      const view: View = { element: el, preview: buildPreview(this.category, id, this.settings) };
      this.renderer.add(view);
      this.cardViews.push(view);
    }
  }

  private rebuildPreviews(): void {
    for (const view of this.cardViews) this.renderer.remove(view);
    this.cardViews = [];
    this.buildCardViews();
  }

  // ---------------------------------------------------------------- events

  private onContentClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    const choose = t.closest<HTMLElement>('[data-choose]');
    if (choose) return this.toggleChoose(choose.dataset['choose'] ?? '');

    const inspect = t.closest<HTMLElement>('[data-inspect]');
    if (inspect) return this.openInspector(inspect.dataset['inspect'] ?? '');

    if (t.closest('[data-approve]')) {
      const c = this.choice();
      if (!c.selected) return;
      c.approved = !c.approved;
      this.changed();
      this.renderCategory();
      return;
    }

    const team = t.closest<HTMLElement>('[data-team]');
    if (team) {
      this.settings.teamColor = Number(team.dataset['team']);
      this.content.querySelectorAll('[data-team]').forEach((b) => b.classList.toggle('on', b === team));
      this.rebuildPreviews();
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
      return;
    }

    if (t.closest('[data-rounds]')) {
      this.showAllRounds = !this.showAllRounds;
      this.renderCategory();
    }
  }

  private onContentInput(e: Event): void {
    const t = e.target as HTMLElement;
    if (!(t instanceof HTMLTextAreaElement)) return;
    const c = this.choice();
    if (t.dataset['note'] !== undefined) {
      const id = t.dataset['note'];
      if (t.value.trim()) c.variantNotes[id] = t.value;
      else c.variantNotes = Object.fromEntries(Object.entries(c.variantNotes).filter(([k]) => k !== id));
      this.changed();
    } else if (t.hasAttribute('data-cat-notes')) {
      c.notes = t.value;
      this.changed();
    }
  }

  private toggleChoose(id: string): void {
    const c = this.choice();
    c.selected = c.selected === id ? null : id;
    if (!c.selected) c.approved = false;
    this.changed();
    for (const card of this.content.querySelectorAll<HTMLElement>('[data-variant]')) {
      const chosen = card.dataset['variant'] === c.selected;
      card.classList.toggle('chosen', chosen);
      const btn = card.querySelector('[data-choose]');
      if (btn) btn.textContent = chosen ? '✓ Chosen' : 'Choose this';
    }
    const approve = this.content.querySelector<HTMLButtonElement>('[data-approve]');
    if (approve) {
      approve.disabled = !c.selected;
      approve.classList.toggle('on', c.approved);
      approve.textContent = c.approved ? '✓ Final: locked in' : 'Mark as final';
    }
  }

  // ---------------------------------------------------------------- inspector

  private openInspector(id: string): void {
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
    const preview = buildPreview(this.category, id, this.settings);
    const controls = new OrbitControls(preview.camera, element);
    controls.target.copy(preview.target);
    controls.enableDamping = true;
    controls.update();
    const view: View = { element, preview, beforeRender: () => controls.update() };
    this.renderer.add(view);
    this.renderer.setExclusive(view);
    this.inspector = { view, controls, root };

    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-close]')) this.closeInspector();
      const choose = t.closest<HTMLElement>('[data-choose]');
      if (choose) {
        this.toggleChoose(id);
        choose.textContent = this.choice().selected === id ? '✓ Chosen' : 'Choose this';
      }
    });
  }

  private closeInspector(): void {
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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}
