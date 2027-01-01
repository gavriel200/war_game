/**
 * DOM overlay, styled like a strategy game's HUD: a resource ribbon across
 * the top (amount, capacity bar, population), a cluster of round buttons
 * (route, speed, clock, lab, help), the command dock and selection panel at
 * the bottom, framed toasts, hover cards (tooltip.ts) and floating
 * "+10 wood" popups. Reads state, never mutates the World.
 */
import type { AlertStyle } from '../render/catalog/alertBanners';
import type { WaitIconVariant } from '../render/catalog/waitIcons';
import { alertBannerNode, type AlertSide } from './alertBanner';
import { glyph } from './glyphs';
import type { FirstTip } from './guide';
import { CONTROLS_HTML, HelpPanel } from './helpPanel';
import type { Goal, GoalFocus } from './goals';
import type { AlarmMode } from '../sim/types';
import type { WorkforceView } from './workforce';
import type { RulesView } from './rules';
import type { ScreenRect } from '../input/picking';
import { RESOURCE_TYPES } from '../sim/config';
import type { TechId } from '../sim/tech';
import type { BuildingKind, Cost, ResourceType, RouteMode, ForestRules } from '../sim/types';
import { formatGameTime, resourceName } from './describe';
import { type BuildOffer, type DevCheat, Dock, type ResearchView } from './dock';
import { activityIcon, POP_ICON, RESOURCE_ICONS, ROUTE_DIRECT_ICON, ROUTE_FAST_ICON } from './icons';
import type { SelectionInfo } from './selectionInfo';
import { type PanelAction, SelectionPanel } from './selectionPanel';
import { installTooltips, setTip, tipAttr } from './tooltip';
import { GameMenu, type GameMenuEvents } from './gameMenu';
import { play } from './sounds';
import type { PlayerSettings } from './settings';

export interface ResourceReading {
  amount: number;
  capacity: number;
  /** Delivered in the last minute (ui/income.ts). */
  perMinute: number;
}

export interface HudState {
  resources: Record<ResourceType, ResourceReading>;
  gameSeconds: number;
  speed: number;
  /** Game seconds per real second actually reached (lower when the sim can't keep up). */
  effectiveSpeed: number;
  paused: boolean;
  selection: SelectionInfo;
  buildOffers: readonly BuildOffer[];
  /** Kinds whose build card shows a picture of the picked model (see DockState). */
  pictures: ReadonlySet<BuildingKind>;
  /** The building being placed, if any (and the store's resource). */
  placing: BuildingKind | null;
  placingStore: ResourceType | null;
  /** Live readout while placing (e.g. "Dirt Road · 12 m · free"), HTML. */
  placingInfo: string | null;
  teamColor: string;
  population: { used: number; cap: number };
  research: ResearchView;
  route: RouteMode;
  devInstantBuild: boolean;
  fogOn: boolean;
  fpsOn: boolean;
  graphics: { current: string; options: readonly { id: string; label: string }[] };
  townSpeed: number;
  devUnlockAll: boolean;
  workforce: WorkforceView;
  forestRules: ForestRules;
  rules: RulesView;
  /** The war horn: blown or not, and how many soldiers answered. */
  horn: { on: boolean; called: number; learned: boolean };
  /** Control groups that have units (number and size). */
  groups: readonly { n: number; count: number }[];
}

/** An arrow on the screen edge pointing at a fight out of view. */
export interface AlertArrow {
  id: number;
  x: number;
  y: number;
  /** Radians, 0 = right, clockwise (screen y down). */
  angle: number;
  /** Distance label, e.g. "42 m". */
  label: string;
  kind: string;
}

/** A Ctrl-highlight label at a screen position. */
export interface MarkerLabel {
  x: number;
  y: number;
  text: string;
  kind: string;
}

export interface HudEvents {
  /** The ☰ button: open the game menu. */
  onMenuOpen: () => void;
  menu: GameMenuEvents;
  onUnitCard: (id: number, shift: boolean) => void;
  onAction: (action: PanelAction) => void;
  onBuildPick: (kind: BuildingKind, store?: ResourceType, level?: number) => void;
  /** First steps: "Show me" on the goal being worked on. */
  onGoalShow: (focus: GoalFocus) => void;
  onSelectUnits: (ids: readonly number[]) => void;
  onDevGive: (resources: Cost) => void;
  onDevCheat: (cheat: DevCheat) => void;
  onGraphics: (id: string) => void;
  onTownSpeed: (speed: number) => void;
  onForestRules: (rules: ForestRules) => void;
  onRemovePost: (postId: number) => void;
  onRaids: (on: boolean) => void;
  /** Offer peace to (or declare war on) another town (Rules tab). */
  onRelation: (other: number, state: 'war' | 'peace' | 'alliance') => void;
  /** The war horn (C): blow it (`on`) or stand the soldiers down. */
  onHorn: (on: boolean) => void;
  onAlarm: (mode: AlarmMode) => void;
  onUpgradeHall: () => void;
  /** A control group chip was clicked. */
  onGroupPick: (n: number) => void;
  onResearch: (tech: TechId) => void;
  onCancelResearch: (tech: TechId) => void;
  onRouteToggle: () => void;
  /** Research shows one building's topics (or none / the whole tree): fly the camera there. */
  onResearchFocus: (branch: string | null) => void;
  /** An off-screen alert's edge arrow was clicked. */
  onAlertJump: (alertId: number) => void;
  /** A speed button: a GAME_SPEEDS multiplier, or 0 to toggle pause. */
  onSpeed: (speed: number) => void;
}

/** What a toast is about: sets its icon and accent color. */
export type NoticeKind = 'info' | 'done' | 'research' | 'unit' | 'warn';

const NOTICE_ICONS: Record<NoticeKind, string> = {
  info: glyph('✦'),
  done: glyph('⚒'),
  research: glyph('✎'),
  unit: glyph('☺'),
  warn: '!',
};

/** Speed buttons (0 = pause) shown in the top bar. */
const SPEEDS_SHOWN = [0, 1, 2, 4, 8, 16] as const;
const SPEED_BUTTONS = SPEEDS_SHOWN.map(
  (v) =>
    `<button class="speed-btn" data-speed="${v}" ${tipAttr(
      v === 0
        ? { title: 'Pause', body: 'Stop the clock; orders can still be given.', hotkey: 'Space' }
        : {
            title: `Speed ×${v}`,
            body: v === 1 ? 'Normal speed.' : `Play ${v} times faster.`,
            hotkey: '+ / −',
          },
    )}>${v === 0 ? '❚❚' : `×${v}`}</button>`,
).join('');

export class Hud {
  private readonly root: HTMLElement;
  private readonly resourceEls = new Map<
    ResourceType,
    { box: HTMLElement; value: HTMLElement; cap: HTMLElement; rate: HTMLElement; fill: HTMLElement }
  >();
  private readonly popBox: HTMLElement;
  private readonly popValue: HTMLElement;
  private readonly popFill: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly speedLabel: HTMLElement;
  /** The Help panel (ui/helpPanel.ts): what next, guide, questions, notes, controls. */
  readonly help: HelpPanel;
  private readonly debug: HTMLElement;
  private readonly fps: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly hoverNameEl: HTMLElement;
  private readonly goalsEl: HTMLElement;
  private lastAlertSound = -1e9;
  private goalsHtml = '';
  /** The goal being worked on (its Show me), and how many were done when last drawn (-1: none yet). */
  private goalNow: Goal | null = null;
  private goalsDone = -1;
  private goalsClosed = readFlag('goalsClosed');
  private newPlayerHelp = true;
  private hoverNameHtml = '';
  private readonly selectBox: HTMLElement;
  private readonly floaters: HTMLElement;
  private readonly markers: HTMLElement;
  private readonly markerEls: HTMLElement[] = [];
  private readonly taskEls: HTMLElement[] = [];
  private readonly groupsBar: HTMLElement;
  private lastGroups = '';
  private readonly selectionPanel: SelectionPanel;
  /** Screen px covered at the bottom by the selection panel or the dock bar, whichever reaches higher. */
  private coveredBelow(): number {
    let top = window.innerHeight;
    for (const el of [this.selectionPanel.root, this.dock.root]) {
      if (el.classList.contains('hidden')) continue;
      top = Math.min(top, el.getBoundingClientRect().top);
    }
    return Math.max(0, window.innerHeight - top);
  }

  /** Screen px the selection panel covers at the bottom (measured at each render; 0 when hidden). */
  bottomCover = 0;
  readonly dock: Dock;
  readonly gameMenu: GameMenu;
  private readonly routeBtn: HTMLElement;
  private routeShown: RouteMode | null = null;

  /** @param devTools show the Dev tab (dev builds only) */
  constructor(container: HTMLElement, events: HudEvents, devTools = false) {
    this.root = el('div', 'hud');
    this.root.innerHTML = `
      <div class="hud-ornaments" aria-hidden="true"><span class="hud-pennant l"></span><span class="hud-crest"></span><span class="hud-pennant r"></span></div>
      <div class="hud-top">
        <div class="ribbon">
          ${RESOURCE_TYPES.map(
            (r) => `
            <div class="res" data-ref="${r}Box">
              <span class="res-icon">${RESOURCE_ICONS[r]}</span>
              <span class="res-text"><b data-ref="${r}">0</b><small data-ref="${r}Cap"></small><em class="res-rate" data-ref="${r}Rate"></em></span>
              <i class="res-bar"><i data-ref="${r}Fill"></i></i>
            </div>`,
          ).join('')}
          <div class="res res-pop" data-ref="popBox">
            <span class="res-icon">${POP_ICON}</span>
            <span class="res-text"><b data-ref="pop">0</b><small class="res-word">People</small></span>
            <i class="res-bar"><i data-ref="popFill"></i></i>
          </div>
        </div>
        <div class="hud-spacer"></div>
        <div class="hud-cluster">
          <button class="hud-btn hud-route" data-ref="route"></button>
          <div class="hud-speed" data-ref="speed">${SPEED_BUTTONS}</div>
          <div class="hud-fps hidden" data-ref="fps"></div>
          <div class="hud-clock" data-ref="clock">0:00</div>
          <a class="hud-btn round" href="/lab.html" target="_blank" ${tipAttr({ title: 'Design Lab', body: 'Pick the looks of buildings, people and the land' })}>${glyph('✎')}</a>
          <a class="hud-btn round" href="/questions.html" target="_blank" ${tipAttr({ title: 'Questions', body: "Claude's open questions for you (the game menu also links the Defense Trials)" })}>${glyph('📜')}</a>
          <button class="hud-btn round hud-help-btn" data-ref="helpBtn" ${tipAttr({ title: 'Help', body: 'What to do next, a guide that grows with your town, questions, your notes, controls', hotkey: 'F1' })}>?</button>
          <button class="hud-btn round hud-menu-btn" data-ref="menuBtn" ${tipAttr({ title: 'Game menu', body: 'Pause, settings, controls, new game', hotkey: 'Esc · F10' })}>${glyph('☰')}</button>
        </div>
      </div>
      <div class="hud-hint hidden" data-ref="hint"></div>
      <div class="hud-hovername hidden" data-ref="hoverName"></div>
      <div class="hud-goals frame hidden" data-ref="goals"></div>
      <pre class="hud-debug frame hidden" data-ref="debug"></pre>
      <div class="hud-legend frame hidden" data-ref="legend"></div>
      <div class="hud-select-box hidden" data-ref="box"></div>
      <div class="hud-floaters" data-ref="floaters"></div>
      <div class="hud-markers" data-ref="markers"></div>
      <div class="hud-alerts" data-ref="alerts"></div>
      <div class="hud-groups" data-ref="groups"></div>
      <div class="hud-toasts" data-ref="toasts"></div>
    `;
    this.selectionPanel = new SelectionPanel({ onUnitCard: events.onUnitCard, onAction: events.onAction });
    this.dock = new Dock(
      {
        onBuildPick: events.onBuildPick,
        onSelectUnits: events.onSelectUnits,
        onResearchFocus: events.onResearchFocus,
        onDevGive: events.onDevGive,
        onDevCheat: events.onDevCheat,
        onGraphics: events.onGraphics,
        onTownSpeed: events.onTownSpeed,
        onForestRules: events.onForestRules,
        onRemovePost: events.onRemovePost,
        onRaids: events.onRaids,
        onAlarm: events.onAlarm,
        onHorn: events.onHorn,
        onRelation: events.onRelation,
        onUpgradeHall: events.onUpgradeHall,
        onResearch: events.onResearch,
        onCancelResearch: events.onCancelResearch,
      },
      devTools,
    );
    this.gameMenu = new GameMenu(events.menu, CONTROLS_HTML);
    this.root.append(this.selectionPanel.root, this.dock.root, this.gameMenu.root);
    container.appendChild(this.root);
    installTooltips(container);

    for (const r of RESOURCE_TYPES)
      this.resourceEls.set(r, {
        box: this.ref(`${r}Box`),
        value: this.ref(r),
        cap: this.ref(`${r}Cap`),
        rate: this.ref(`${r}Rate`),
        fill: this.ref(`${r}Fill`),
      });
    this.popBox = this.ref('popBox');
    this.popValue = this.ref('pop');
    this.popFill = this.ref('popFill');
    this.toasts = this.ref('toasts');
    this.clock = this.ref('clock');
    this.speedLabel = this.ref('speed');
    const helpBtn = this.ref('helpBtn');
    this.help = new HelpPanel(
      (focus) => events.onGoalShow(focus),
      (on) => helpBtn.classList.toggle('has-news', on),
      (title) => this.notify(`New in the Guide: <b>${title}</b> (F1)`),
    );
    this.root.appendChild(this.help.root);
    this.debug = this.ref('debug');
    this.fps = this.ref('fps');
    this.legend = this.ref('legend');
    this.hint = this.ref('hint');
    this.hoverNameEl = this.ref('hoverName');
    this.goalsEl = this.ref('goals');
    // Buttons in the HUD click.
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) play('click');
    });
    this.goalsEl.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-goal-show]')) {
        if (this.goalNow?.show) events.onGoalShow(this.goalNow.show);
        return;
      }
      if (!(e.target as HTMLElement).closest('[data-close-goals]')) return;
      this.goalsClosed = true;
      writeFlag('goalsClosed');
      this.goalsEl.classList.add('hidden');
    });
    this.selectBox = this.ref('box');
    this.floaters = this.ref('floaters');
    this.markers = this.ref('markers');
    this.groupsBar = this.ref('groups');
    this.groupsBar.addEventListener('click', (e) => {
      const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-group]');
      if (chip) events.onGroupPick(Number(chip.dataset['group']));
    });
    this.ref('helpBtn').addEventListener('click', () => this.toggleHelp());
    this.ref('menuBtn').addEventListener('click', () => events.onMenuOpen());
    this.routeBtn = this.ref('route');
    this.routeBtn.addEventListener('click', () => events.onRouteToggle());
    this.ref('alerts').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.hud-alert');
      if (b) events.onAlertJump(Number(b.dataset['id']));
    });
    this.speedLabel.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.speed-btn');
      if (b) events.onSpeed(Number(b.dataset['speed']));
    });
  }

  /**
   * First steps for a new player (ui/goals.ts): the next three goals not yet done, the one before
   * them ticked; hidden once all are done or when closed (remembered in this browser).
   */
  setGoals(goals: readonly Goal[], mode: 'steps' | 'next' = 'steps'): void {
    const next = goals.findIndex((g) => !g.done);
    if (this.goalsClosed || !this.newPlayerHelp || next < 0) {
      this.goalsEl.classList.add('hidden');
      return;
    }
    this.goalNow = goals[next] ?? null;
    const shown = goals.slice(Math.max(0, next - 1), next + 3);
    const row = (g: Goal): string => {
      if (g.done) return `<div class="hud-goal done">${glyph('✔')} ${g.text}</div>`;
      if (g !== this.goalNow) return `<div class="hud-goal later">• ${g.text}</div>`;
      // Steps that build something open the Build tab (user, 2026-12-26: "a button for open
      // building there"); the others take you to what they are about.
      const build = g.show?.kind === 'spot' || g.show?.kind === 'build';
      const label = build ? 'Open the Build tab' : 'Show me';
      const show = g.show
        ? `<button class="hud-goal-show" data-goal-show ${tipAttr({ title: label, body: build ? 'The card to place is there (B)' : 'Takes you to it' })}>${label}</button>`
        : '';
      return `<div class="hud-goal now"><div>› ${g.text}</div>${g.why ? `<div class="hud-goal-why">${g.why}</div>` : ''}${show}</div>`;
    };
    // After First steps the panel goes on with what to do next (ui/guide.ts suggestions).
    const head =
      mode === 'steps'
        ? `<b>First steps</b><span class="hud-goals-count">${next + 1} / ${goals.length}</span>`
        : `<b>Next</b><span class="hud-goals-count">${goals.length} to do · more in Help (F1)</span>`;
    const html = `<div class="hud-goals-head">${head}<button data-close-goals ${tipAttr({ title: 'Hide this panel', body: 'Help (F1) keeps What next' })}>${glyph('✕')}</button></div>${shown.map(row).join('')}`;
    if (html !== this.goalsHtml) {
      // A step just done: a short flash on the panel.
      if (next > this.goalsDone && this.goalsDone >= 0) {
        this.goalsEl.classList.remove('flash');
        void this.goalsEl.offsetWidth;
        this.goalsEl.classList.add('flash');
        play('done');
      }
      this.goalsDone = next;
      this.goalsEl.innerHTML = html;
      this.goalsHtml = html;
    }
    this.goalsEl.classList.remove('hidden');
  }

  private siteEl: HTMLElement | null = null;

  /** The pin over the suggested town spot (screen px; null hides it). */
  setSiteMarker(at: { x: number; y: number } | null): void {
    if (!at) {
      this.siteEl?.classList.add('hidden');
      return;
    }
    if (!this.siteEl) {
      this.siteEl = el('div', 'hud-site');
      this.siteEl.innerHTML = `<span>A good spot for your town</span><i></i>`;
      this.markers.appendChild(this.siteEl);
    }
    this.siteEl.classList.remove('hidden');
    this.siteEl.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -100%)`;
  }

  /**
   * The welcome card of a new game (user, 2026-12-28: "the start of the game suggesting"): the aim,
   * how to begin, and where help is. `onSpot` shows the suggested spot (null: none found).
   */
  showWelcome(onSpot: (() => void) | null, onClose: () => void): boolean {
    if (readFlag('welcomeOff') || !this.newPlayerHelp) return false;
    const card = el('div', 'hud-welcome frame');
    card.innerHTML = `<h3>Found your town</h3>
      <p>Grow a town from one worker into a realm, and hold it against raiders and rival towns. You lose if your town hall falls; you win when no rival hall stands.</p>
      <ol>
        <li><b>Look around:</b> send your scout ahead (select it, right-click far away).</li>
        <li><b>Choose the spot:</b> open, flat ground near trees and grey stone${onSpot ? ': one is marked on the land' : ''}. Build tab (B), Town Hall, click.</li>
        <li><b>Bring wood:</b> your worker chops and carries it to the site, then builds the hall.</li>
      </ol>
      <p class="muted">First steps (left) guide you on; <b>Help</b> (F1) has what to do next, a guide that grows with your town, questions and your notes.</p>
      <div class="hud-welcome-actions">
        ${onSpot ? '<button class="gm-btn" data-spot>Show me a good spot</button>' : ''}
        <button class="gm-btn" data-help>Open Help</button>
        <button class="gm-btn" data-go>Start</button>
        <label class="muted"><input type="checkbox" data-off> Don’t show this again</label>
      </div>`;
    card.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const close = (): void => {
        if (card.querySelector<HTMLInputElement>('[data-off]')?.checked) writeFlag('welcomeOff');
        card.remove();
        onClose();
      };
      if (t.closest('[data-spot]')) {
        close();
        onSpot?.();
      } else if (t.closest('[data-help]')) {
        close();
        this.help.toggle('guide');
      } else if (t.closest('[data-go]')) close();
    });
    this.root.appendChild(card);
    return true;
  }

  /**
   * Shows the first of `tips` not shown before in this browser, as a short notice (one a call, so
   * they never pile up); nothing while Help for new players is off.
   */
  showFirstTips(tips: readonly FirstTip[]): void {
    if (!this.newPlayerHelp) return;
    const tip = tips.find((t) => !readFlag(`tip.${t.id}`));
    if (!tip) return;
    writeFlag(`tip.${tip.id}`);
    this.notify(`${glyph('📜')} <b>Tip:</b> ${tip.text}`);
  }

  /** The end of the game: a banner with Keep playing and New game. */
  showOutcome(o: { win: boolean; title: string; body: string }, onKeep: () => void, onNew: () => void): void {
    const el = document.createElement('div');
    el.className = `hud-outcome frame ${o.win ? 'win' : 'loss'}`;
    el.innerHTML = `<div class="hud-outcome-title">${o.title}</div><p>${o.body}</p>
      <div class="hud-outcome-actions"><button class="gm-btn" data-keep>Keep playing</button><button class="gm-btn" data-new>New game</button></div>`;
    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-keep]')) {
        el.remove();
        onKeep();
      } else if (t.closest('[data-new]')) {
        el.remove();
        onNew();
      }
    });
    this.root.appendChild(el);
  }

  /** The hover name next to the cursor (null hides it). */
  setHoverName(label: { title: string; line: string } | null, x = 0, y = 0): void {
    if (!label) {
      if (this.hoverNameHtml !== '') this.hoverNameEl.classList.add('hidden');
      this.hoverNameHtml = '';
      return;
    }
    const html = `<b>${label.title}</b>${label.line ? `<span>${label.line}</span>` : ''}`;
    if (html !== this.hoverNameHtml) {
      this.hoverNameEl.innerHTML = html;
      this.hoverNameHtml = html;
    }
    this.hoverNameEl.style.transform = `translate(${Math.round(x + 16)}px, ${Math.round(y + 18)}px)`;
    this.hoverNameEl.classList.remove('hidden');
  }

  update(state: HudState): void {
    for (const [r, els] of this.resourceEls) {
      const { amount, capacity, perMinute } = state.resources[r];
      setText(els.value, String(amount));
      setText(els.cap, capacity > 0 ? `/${capacity}` : '');
      setText(els.rate, perMinute > 0 ? `+${perMinute}/min` : '');
      const pct = capacity > 0 ? Math.min(100, (amount / capacity) * 100) : 0;
      els.fill.style.width = `${pct}%`;
      const full = capacity > 0 && amount >= capacity;
      els.box.classList.toggle('full', full);
      els.box.classList.toggle('none', capacity === 0);
      setTip(els.box, {
        title: resourceName(r),
        body:
          capacity === 0
            ? `Nowhere to keep ${r} yet: build a Storehouse for it.`
            : `${amount} stored, room for ${capacity}. ${perMinute > 0 ? `Coming in: ${perMinute} a minute (loads delivered over the last minute).` : 'Nothing delivered in the last minute.'}`,
        ...(full
          ? {
              warn: 'Storage full: gatherers leave their loads by the store and stop. Build a storehouse or research bigger stores.',
            }
          : {}),
      });
    }
    const { used, cap } = state.population;
    setText(this.popValue, `${used}/${cap}`);
    this.popFill.style.width = `${cap > 0 ? Math.min(100, (used / cap) * 100) : 0}%`;
    this.popBox.classList.toggle('full', used >= cap);
    // One total with a people icon and the word People; hovering lists each kind (question
    // popShow, answered 2027-01-01).
    const kinds = state.workforce.groups.map((g) => `${g.name}: ${g.count}`).join(' · ');
    setTip(this.popBox, {
      title: 'People',
      body: `${used} of ${cap} (everyone, and those in training queues).${kinds ? ` ${kinds}.` : ''} The People tab (P) lists them by job.`,
      ...(used >= cap ? { warn: 'Full: research Longhouse for more room.' } : {}),
    });
    setText(this.clock, formatGameTime(state.gameSeconds));
    this.renderSpeed(state);
    this.selectionPanel.render(state.selection);
    this.bottomCover = this.coveredBelow();
    this.dock.render(state);
    this.renderGroups(state.groups);
    if (this.routeShown !== state.route) {
      this.routeShown = state.route;
      const fast = state.route === 'fastest';
      this.routeBtn.innerHTML = `${fast ? ROUTE_FAST_ICON : ROUTE_DIRECT_ICON}<span>${fast ? 'Fastest' : 'Direct'}</span>`;
      setTip(this.routeBtn, {
        title: fast ? 'Route: Fastest' : 'Route: Direct',
        body: fast
          ? 'Move orders take the quickest way: along roads, around trenches and slow ground.'
          : 'Move orders walk the shortest way, straight through trenches and off the roads.',
        hotkey: 'G',
      });
    }
    this.hint.classList.toggle('hidden', state.placing === null);
    const hint = state.placing
      ? `${state.placingInfo ?? ''}<span class="muted">Click to place · Right-click or Esc to cancel</span>`
      : '';
    if (this.hint.innerHTML !== hint) this.hint.innerHTML = hint;
  }

  /** Shows a color key (e.g. the walkability overlay's), or hides it with null. */
  showLegend(title: string, items: readonly { label: string; color: string }[] | null): void {
    this.legend.classList.toggle('hidden', items === null);
    if (!items) return;
    this.legend.innerHTML =
      `<div class="hud-legend-title">${title}</div>` +
      items
        .map(
          (i) => `<div class="hud-legend-item"><span style="background:${i.color}"></span>${i.label}</div>`,
        )
        .join('');
  }

  showSelectBox(rect: ScreenRect | null): void {
    this.selectBox.classList.toggle('hidden', rect === null);
    if (!rect) return;
    const s = this.selectBox.style;
    s.left = `${rect.left}px`;
    s.top = `${rect.top}px`;
    s.width = `${rect.right - rect.left}px`;
    s.height = `${rect.bottom - rect.top}px`;
  }

  /** Ctrl-highlight labels (null hides them). Reuses its elements frame to frame. */
  setMarkers(labels: readonly MarkerLabel[] | null): void {
    const list = labels ?? [];
    while (this.markerEls.length < list.length) {
      const node = el('div', 'hud-marker');
      this.markers.appendChild(node);
      this.markerEls.push(node);
    }
    this.markerEls.forEach((node, i) => {
      const label = list[i];
      node.classList.toggle('hidden', !label);
      if (!label) return;
      if (node.textContent !== label.text) node.textContent = label.text;
      if (node.dataset['kind'] !== label.kind) node.dataset['kind'] = label.kind;
      node.style.transform = `translate(${Math.round(label.x)}px, ${Math.round(label.y)}px) translate(-50%, -100%)`;
    });
  }

  /**
   * What each selected person is doing, as a small icon over their head (user: "a unit's current
   * task easy to see"). Pooled elements; the icon only re-renders when the activity changes.
   */
  setTaskIcons(
    icons: readonly { x: number; y: number; activity: string; label: string; text: boolean }[],
  ): void {
    while (this.taskEls.length < icons.length) {
      const node = el('div', 'hud-task');
      this.markers.appendChild(node);
      this.taskEls.push(node);
    }
    this.taskEls.forEach((node, i) => {
      const icon = icons[i];
      node.classList.toggle('hidden', !icon);
      if (!icon) return;
      if (node.dataset['activity'] !== icon.activity) {
        node.dataset['activity'] = icon.activity;
        const wait = icon.activity === 'waiting' ? this.waitIcon : null;
        node.innerHTML = wait
          ? `<svg viewBox="0 0 24 24" aria-hidden="true">${wait.svg}</svg>`
          : activityIcon(icon.activity);
        node.className = wait ? `hud-task wait-anim-${wait.anim}` : 'hud-task';
        node.appendChild(el('span', 'hud-task-text'));
      }
      if (node.title !== icon.label) node.title = icon.label;
      // A few people selected: what each is doing in words beside the icon (playtest, 2026-12-30:
      // "need to be easier to understand what a worker is doing").
      const text = node.lastElementChild;
      const words = icon.text ? icon.label : '';
      if (text instanceof HTMLElement && text.textContent !== words) {
        text.textContent = words;
        text.classList.toggle('hidden', !words);
      }
      node.style.transform = `translate(${Math.round(icon.x)}px, ${Math.round(icon.y)}px) translate(-50%, -100%)`;
    });
  }

  private readonly alertEls: HTMLElement[] = [];
  private alertsBox: HTMLElement | null = null;

  /** Places the edge arrows for off-screen fights (pooled elements, no rebuilds). */
  setAlertArrows(arrows: readonly AlertArrow[]): void {
    const box = (this.alertsBox ??= this.ref('alerts'));
    while (this.alertEls.length < arrows.length) {
      const node = el('button', 'hud-alert');
      node.innerHTML =
        '<i class="hud-alert-chevron"></i><span class="hud-alert-icon">' +
        glyph('⚔') +
        '</span><small></small>';
      box.appendChild(node);
      this.alertEls.push(node);
    }
    this.alertEls.forEach((node, i) => {
      const a = arrows[i];
      node.classList.toggle('hidden', !a);
      if (!a) return;
      node.dataset['id'] = String(a.id);
      node.dataset['kind'] = a.kind;
      const small = node.querySelector('small');
      if (small && small.textContent !== a.label) small.textContent = a.label;
      node.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px) translate(-50%, -50%)`;
      const chevron = node.firstElementChild as HTMLElement | null;
      if (chevron) chevron.style.transform = `rotate(${a.angle}rad) translateX(26px)`;
    });
  }

  private speedShown = '';

  /** Highlights the active speed; flags when the sim falls behind the chosen speed. */
  private renderSpeed(state: HudState): void {
    const behind = !state.paused && state.effectiveSpeed < state.speed * 0.8 && state.speed > 1;
    const key = `${state.paused}|${state.speed}|${behind ? state.effectiveSpeed.toFixed(1) : ''}`;
    if (key === this.speedShown) return;
    this.speedShown = key;
    for (const b of this.speedLabel.querySelectorAll<HTMLElement>('.speed-btn')) {
      const v = Number(b.dataset['speed']);
      b.classList.toggle('on', v === 0 ? state.paused : !state.paused && v === state.speed);
    }
    this.speedLabel.classList.toggle('paused', state.paused);
    this.speedLabel.classList.toggle('behind', behind);
    this.speedLabel.dataset['behind'] = behind ? `≈×${state.effectiveSpeed.toFixed(1)}` : '';
  }

  private renderGroups(groups: readonly { n: number; count: number }[]): void {
    const html = groups
      .map(
        (g) =>
          `<button class="hud-group" data-group="${g.n}" ${tipAttr({ title: `Group ${g.n}`, body: `${g.count} unit${g.count === 1 ? '' : 's'} · press ${g.n} to select, twice to go there`, hotkey: String(g.n) })}><kbd>${g.n}</kbd><span>${g.count}</span></button>`,
      )
      .join('');
    if (html === this.lastGroups) return;
    this.lastGroups = html;
    this.groupsBar.innerHTML = html;
  }

  /** A short popup that floats up from a screen position and fades out. */
  floatText(x: number, y: number, html: string): void {
    const node = el('div', 'hud-floater');
    node.innerHTML = html;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.addEventListener('animationend', () => node.remove());
    this.floaters.appendChild(node);
  }

  private alertStyle: AlertStyle = 'toast';
  private waitIcon: WaitIconVariant | null = null;

  /** The picked look of "Under attack!" (catalog/alertBanners.ts). */
  setAlertStyle(style: AlertStyle): void {
    this.alertStyle = style;
  }

  /** The picked sign over waiting workers (catalog/waitIcons.ts). */
  setWaitIcon(icon: WaitIconVariant): void {
    this.waitIcon = icon;
    for (const node of this.taskEls) delete node.dataset['activity'];
  }

  /**
   * Calls out a fight out of view in the picked look, with the warning sound (`side`: where the
   * fight is, for looks that point to it).
   */
  alert(title: string, detail: string, side: AlertSide = 'right'): void {
    if (this.alertStyle === 'toast') return this.notify(`<b>${title}</b> ${detail}`, 'warn');
    if (performance.now() - this.lastAlertSound > 1500) {
      this.lastAlertSound = performance.now();
      play('alert');
    }
    this.root.querySelectorAll('.hud-banner').forEach((n) => n.remove());
    this.root.appendChild(alertBannerNode(this.alertStyle, title, detail, side));
  }

  /** A short framed message under the top bar (below any placing hint) that fades out by itself. */
  notify(html: string, kind: NoticeKind = 'info'): void {
    // A warning sounds (at most every 1.5 s, so a battle doesn't ring on and on).
    if (kind === 'warn' && performance.now() - this.lastAlertSound > 1500) {
      this.lastAlertSound = performance.now();
      play('alert');
    }
    const node = el('div', `hud-toast toast-${kind}`);
    node.innerHTML = `<span class="toast-icon">${NOTICE_ICONS[kind]}</span><span>${html}</span>`;
    node.addEventListener('animationend', () => node.remove());
    this.toasts.appendChild(node);
    // Keep the stack short.
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
  }

  resourcePopup(x: number, y: number, resource: ResourceType, amount: number): void {
    this.floatText(x, y, `+${amount} ${RESOURCE_ICONS[resource]}`);
  }

  /** Applies interface settings: panel size and hover cards. */
  applySettings(s: PlayerSettings): void {
    this.newPlayerHelp = s.newPlayerHelp;
    if (!s.newPlayerHelp) this.goalsEl.classList.add('hidden');
    this.root.style.setProperty('--ui-scale', String(s.uiScale));
    document.body.classList.toggle('no-tips', !s.tooltips);
  }

  toggleHelp(): void {
    this.help.toggle();
  }

  toggleDebug(): void {
    this.debug.classList.toggle('hidden');
  }

  get debugVisible(): boolean {
    return !this.debug.classList.contains('hidden');
  }

  setDebugText(text: string): void {
    setText(this.debug, text);
  }

  /** The selection panel's portrait circle (drawn live by render/portrait.ts), if shown. */
  portraitElement(): HTMLElement | null {
    return this.root.querySelector<HTMLElement>('.sel-big-portrait');
  }

  /** The top-bar FPS meter: `null` hides it. */
  setFps(text: string | null): void {
    this.fps.classList.toggle('hidden', text === null);
    if (text !== null) setText(this.fps, text);
  }

  private ref(name: string): HTMLElement {
    const node = this.root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!node) throw new Error(`HUD element missing: ${name}`);
    return node;
  }
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

/** A per-browser flag (a convenience: private windows may not keep it). */
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(`warGame.${key}`) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string): void {
  try {
    localStorage.setItem(`warGame.${key}`, '1');
  } catch {
    // Not kept: fine.
  }
}
