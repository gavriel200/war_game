/**
 * The command dock (bottom left): square buttons with hotkey badges that
 * open a full-screen menu with tabs across the top: Build (cards by group,
 * with sub-tabs), Research (the tech tree by branch, the town hall's level
 * and upgrade) and, in dev builds, Dev. Picking a building closes the menu
 * to place it; the game reopens Build when placing ends. Pure rendering:
 * state comes in through `render`; clicks go out through DockEvents. Rich
 * hover cards come from `data-tip` (see tooltip.ts).
 */
import { glyph } from './glyphs';
import { ALARM } from '../sim/config';
import type { AlarmMode } from '../sim/types';
import { SCENARIOS } from '../sim/scenarios';
import type { WorkforceView } from './workforce';
import type { RulesView } from './rules';
import { PEOPLE_ICON } from './icons';
import type { TechBranch, TechId, TechState } from '../sim/tech';
import { FOREST_RULES } from '../sim/config';
import type { BuildingKind, Cost, ForestRules, ResourceType } from '../sim/types';
import { buildingName, costParts, resourceName } from './describe';
import {
  BOOK_ICON,
  BRANCH_ICONS,
  fenceIcon,
  HAMMER_ICON,
  HORN_ICON,
  RULES_ICON,
  LOCK_ICON,
  RESOURCE_ICONS,
  roadIcon,
  storehouseIcon,
  foresterIcon,
  storeIcon,
  workshopIcon,
  scriptoriumIcon,
} from './icons';
import { tipAttr } from './tooltip';

export interface BuildOffer {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: Cost;
  affordable: boolean;
  /** Set when research is needed first: what to research. */
  lockedBy: string | null;
  /** That research and its branch (a click on the locked card opens it in the tree). */
  lockedTech?: { id: TechId; branch: string } | null;
  /** Set when as many stand as may (sim/buildLimits.ts): why, e.g. "2 of 2: one per hall level". */
  full?: string | null;
  /** Roads and other lines: `cost` is per meter, and it's placed as a line. */
  perMeter: boolean;
  /** Which group of the Build tab it shows in. */
  group: 'Buildings' | 'Storage' | 'Roads' | 'Defenses';
  /** Storehouses: the resource this card's store keeps. */
  store?: ResourceType;
  /** Higher levels it can be built at straight away (researched), with what each costs in all. */
  levels: { level: number; cost: Cost; affordable: boolean }[];
}

export interface TechCard {
  id: TechId;
  /** Researching, paid, but nobody inside to learn it: it waits for a learner. */
  stalled?: boolean;
  name: string;
  description: string;
  cost: Cost;
  seconds: number;
  state: TechState;
  affordable: boolean;
  /** Names of the techs it needs. */
  requires: string[];
  requireIds: TechId[];
  /** 0–1 while researching. */
  progress: number;
  /** Town hall level it needs. */
  hallLevel: number;
  /** Level its own research building needs (1: any), and that building's name. */
  buildingLevel: number;
  building: string;
  /** Why it can't be started now even if available (no building of its field, or all busy); null if it can. */
  blocked: string | null;
}

export interface ResearchView {
  /** One column per field, named after the building where it is studied; `note` says how it's staffed. */
  branches: {
    id: TechBranch;
    name: string;
    note: string;
    /** Best level of the building it is studied at (0: none built yet). */
    level: number;
    techs: TechCard[];
  }[];
  /** False when there's no finished town hall to research at. */
  canResearch: boolean;
  /** Every research slot is taken (the hall's and any scriptorium's). */
  busy: boolean;
  /** Topics under way, and how many can be at once over all research buildings. */
  slots: { used: number; total: number };
  /** Topics under way with no learner inside (paused). */
  waiting: number;
  /** The town hall's level. */
  hallLevel: number;
  /** The hall's next upgrade (null at the top level), and its progress while under way. */
  upgrade: {
    next: { level: number; cost: Cost; seconds: number; affordable: boolean } | null;
    progress: number | null;
  };
}

export type DockTab = 'build' | 'research' | 'people' | 'rules' | 'dev';

export interface DockEvents {
  /** Offer peace to (or declare war on) another town. */
  onRelation(other: number, state: 'war' | 'peace' | 'alliance'): void;
  /** The war horn blown (`on`) or the soldiers stood down. */
  onHorn(on: boolean): void;
  onBuildPick: (kind: BuildingKind, store?: ResourceType, level?: number) => void;
  onResearch: (tech: TechId) => void;
  onCancelResearch: (tech: TechId) => void;
  /** Research menu: upgrade the town hall to its next level. */
  onUpgradeHall: () => void;
  /** Dev tab: add resources to yourself. */
  onDevGive: (resources: Cost) => void;
  /** Dev tab: research everything, or toggle instant free building. */
  onDevCheat: (cheat: DevCheat) => void;
  /** Dev tab: a graphics preset (one of DockState.graphics.options). */
  onGraphics: (id: string) => void;
  /** Dev tab: how fast the small town around the hall grows (1 = normal). */
  onTownSpeed: (speed: number) => void;
  /** Rules tab: how woodcutters treat forests. */
  onForestRules: (rules: ForestRules) => void;
  /** People tab: select these units (closes the menu). */
  onSelectUnits: (ids: readonly number[]) => void;
  /** Rules tab: the alarm bell rule. */
  onAlarm: (mode: AlarmMode) => void;
  /** Rules tab: cancel a guard post or patrol. */
  onRemovePost: (postId: number) => void;
  /** Rules tab: raids from the enemy village every few minutes, or none. */
  onRaids: (on: boolean) => void;
  /**
   * Research: the building whose topics are shown (a branch id), so the
   * camera can fly there; null when the research panel closes or shows the
   * whole tree.
   */
  onResearchFocus: (branch: string | null) => void;
}

export type DevCheat = 'researchAll' | 'instantBuild' | 'unlockAll' | 'spawnRaiders' | 'fog' | 'fps';

export interface DockState {
  buildOffers: readonly BuildOffer[];
  /** The building being placed, if any (and the store's resource). */
  placing: BuildingKind | null;
  placingStore: ResourceType | null;
  teamColor: string;
  research: ResearchView;
  /** Dev cheat: anything is placeable, and sites finish at once for free. */
  devInstantBuild: boolean;
  /** Fog of war shown (a dev toggle, render-only). */
  fogOn: boolean;
  /** The FPS meter shown in the top bar (a dev toggle, render-only). */
  fpsOn: boolean;
  /** Graphics presets and the one in use. */
  graphics: { current: string; options: readonly { id: string; label: string }[] };
  /** How fast the small town grows (a dev control, render-only). */
  townSpeed: number;
  /** Dev cheat: every topic, building and level open. */
  devUnlockAll: boolean;
  /** The player's forest rules (Rules tab). */
  forestRules: ForestRules;
  /** Everyone by kind and job (People tab). */
  workforce: WorkforceView;
  /** Standing rules and who they are for (Rules tab). */
  rules: RulesView;
  /** The war horn (call to arms): blown or not, and how many soldiers answered. */
  /** `learned`: War Horn researched at the War Tent (the button is locked before). */
  horn: { on: boolean; called: number; learned: boolean };
  /**
   * Building kinds with a picture of their picked model ready (render/buildingPictures.ts): the
   * card shows it (CSS class `pic-<kind>`, set by the game) instead of the drawn icon.
   */
  pictures: ReadonlySet<BuildingKind>;
}

const ICONS: Record<BuildingKind, (team: string) => string> = {
  townHall: workshopIcon,
  miningWorkshop: workshopIcon,
  storehouse: storehouseIcon,
  warehouse: storehouseIcon,
  guildHall: workshopIcon,
  wallwright: workshopIcon,
  forester: foresterIcon,
  woodcutters: workshopIcon,
  builderYard: workshopIcon,
  trainingYard: workshopIcon,
  throwingRange: workshopIcon,
  scriptorium: scriptoriumIcon,
  roadDirt: () => roadIcon('#7a5a38'),
  roadWood: () => roadIcon('#b8864e'),
  roadStone: () => roadIcon('#a8a49a'),
  trench: () => roadIcon('#3e3020'),
  fence: () => fenceIcon(),
  palisade: () => fenceIcon(),
  wallWalk: () => fenceIcon(),
  stoneFootWall: () => fenceIcon(),
  stoneWall: () => fenceIcon(),
  gate: () => fenceIcon(),
  watchtower: workshopIcon,
  ranch: workshopIcon,
  safeHouse: workshopIcon,
  warTent: workshopIcon,
  quarry: workshopIcon,
};

const DEV_GIFTS: readonly { label: string; resources: Cost }[] = [
  { label: '+100', resources: { wood: 100 } },
  { label: '+100', resources: { stone: 100 } },
  { label: '+100', resources: { gold: 100 } },
  { label: '+500 all', resources: { wood: 500, stone: 500, gold: 500 } },
];

const TABS: { id: DockTab; icon: string; label: string; key: string; tip: string }[] = [
  { id: 'build', icon: HAMMER_ICON, label: 'Build', key: 'B', tip: 'Buildings, roads and defenses' },
  {
    id: 'research',
    icon: BOOK_ICON,
    label: 'Research',
    key: 'T',
    tip: 'Improve your people and unlock new things',
  },
  {
    id: 'people',
    icon: PEOPLE_ICON,
    label: 'People',
    key: 'P',
    tip: 'Your workforce: everyone by kind and by what they are doing; click a row to select them',
  },
  { id: 'rules', icon: RULES_ICON, label: 'Rules', key: 'U', tip: 'How your people work: forests and more' },
];

const BUILD_GROUPS = ['Buildings', 'Storage', 'Roads', 'Defenses'] as const;

export class Dock {
  readonly root: HTMLElement;
  private readonly tabs: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly body: HTMLElement;
  private readonly foot: HTMLElement;
  private openTab: DockTab | null = null;
  private lastState: DockState | null = null;
  /** The chosen sub-tab of each menu ('all' or a group / branch id). */
  private readonly subTab: Record<DockTab, string> = {
    build: 'all',
    // One building's topics at a time by default (user: "skill tree should be per the building").
    research: 'civic',
    people: 'all',
    rules: 'all',
    dev: 'all',
  };
  private last = { sub: '', body: '', foot: '' };
  /** A topic to point out once the tree is drawn (from a locked build card). */
  private flashTech: string | null = null;

  constructor(
    private readonly events: DockEvents,
    private readonly devTools: boolean,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'dock';
    const tabs = devTools
      ? [
          ...TABS,
          {
            id: 'dev' as const,
            icon: glyph('⚙'),
            label: 'Dev',
            key: '',
            tip: 'Developer tools (testing only)',
          },
        ]
      : TABS;
    const tabButton = (t: (typeof tabs)[number], cls: string): string => `
      <button class="${cls}" data-tab="${t.id}" ${tipAttr({ title: t.label, body: t.tip, ...(t.key ? { hotkey: t.key } : {}) })}>
        <span class="${cls}-icon">${t.icon}</span>
        <span class="${cls}-label">${t.label}</span>
        ${t.key ? `<kbd>${t.key}</kbd>` : ''}
      </button>`;
    this.root.innerHTML = `
      <div class="menu hidden">
        <div class="menu-window">
          <div class="menu-head">
            <div class="menu-tabs">${tabs.map((t) => tabButton(t, 'menu-tab')).join('')}</div>
            <button class="menu-close" data-close ${tipAttr({ title: 'Close', hotkey: 'Esc' })}>${glyph('✕')}</button>
          </div>
          <div class="menu-sub"></div>
          <div class="menu-body"></div>
          <div class="menu-foot"></div>
        </div>
      </div>
      <div class="dock-tabs">${tabs.map((t) => tabButton(t, 'dock-tab')).join('')}
        <button class="dock-tab dock-horn" data-horn ${tipAttr({ title: 'War horn: call to arms', body: 'Blow it: soldiers on posts, on patrol or idle answer, the nearest first and only as many as the enemy near your town needs (with nobody near, they gather at the town hall). Blow it again to send them back to their posts; the all-clear does that too.', hotkey: 'C' })}>
          <span class="dock-tab-icon">${HORN_ICON}</span>
          <span class="dock-tab-label">Horn</span>
          <kbd>C</kbd>
        </button>
      </div>`;
    const q = (sel: string): HTMLElement => this.root.querySelector(sel) as HTMLElement;
    this.tabs = q('.dock-tabs');
    this.menu = q('.menu');
    this.sub = q('.menu-sub');
    this.body = q('.menu-body');
    this.foot = q('.menu-foot');
    this.tabs.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-horn]')) {
        if (!(this.lastState?.horn.learned ?? false)) return;
        this.events.onHorn(!(this.lastState?.horn.on ?? false));
        return;
      }
      const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
      if (tab) this.toggle(tab.dataset['tab'] as DockTab);
    });
    this.menu.addEventListener('click', (e) => this.onMenuClick(e));
    window.addEventListener('resize', () => this.drawConnectors());
  }

  get open(): DockTab | null {
    return this.openTab;
  }

  /** Opens the menu at `tab`, or closes it if that tab is already open. */
  toggle(tab: DockTab): void {
    if (this.openTab === tab) this.close();
    else this.show(tab);
  }

  /** Opens the menu at `tab`. */
  show(tab: DockTab): void {
    if (tab === 'dev' && !this.devTools) return;
    const was = this.openTab;
    this.openTab = tab;
    this.syncOpen();
    if (tab === 'research') this.focusResearch();
    else if (was === 'research') this.events.onResearchFocus(null);
  }

  /** Opens Research at one building's topics (`branch`), or toggles it closed if already there. */
  showResearch(branch: string): void {
    if (this.openTab === 'research' && this.subTab.research === branch) {
      this.close();
      return;
    }
    this.subTab.research = branch;
    this.show('research');
  }

  close(): void {
    const was = this.openTab;
    this.openTab = null;
    this.syncOpen();
    if (was === 'research') this.events.onResearchFocus(null);
  }

  /** Tells the game which building's topics are shown (it flies the camera there). */
  private focusResearch(): void {
    const branch = this.subTab.research;
    this.events.onResearchFocus(branch === 'all' ? null : branch);
    this.syncOpen();
  }

  private syncOpen(): void {
    this.menu.classList.toggle('hidden', this.openTab === null);
    // One building's research, and Build, show as a side panel: the world stays in
    // view (pick a building, then place it, without a screen in the way).
    this.menu.classList.toggle(
      'side',
      this.openTab === 'build' || (this.openTab === 'research' && this.subTab.research !== 'all'),
    );
    this.menu.dataset['tab'] = this.openTab ?? '';
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-tab]'))
      b.classList.toggle('on', b.dataset['tab'] === this.openTab);
    this.last = { sub: '', body: '', foot: '' };
  }

  render(state: DockState): void {
    this.lastState = state;
    const researching = state.research.branches
      .flatMap((b) => b.techs)
      .find((t) => t.state === 'researching');
    this.setTabBadge('research', researching ? `${Math.round(researching.progress * 100)}%` : '');
    this.setTabBadge('people', state.workforce.idle.length > 0 ? `${state.workforce.idle.length} idle` : '');
    const horn = this.tabs.querySelector<HTMLElement>('[data-horn]');
    if (horn) {
      horn.classList.toggle('on', state.horn.on);
      horn.classList.toggle('locked', !state.horn.learned);
      const text = state.horn.on ? `${state.horn.called} out` : '';
      let badge = horn.querySelector<HTMLElement>('.dock-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'dock-badge';
        horn.appendChild(badge);
      }
      if (badge.textContent !== text) badge.textContent = text;
      badge.classList.toggle('hidden', text === '');
    }
    const tab = this.openTab;
    if (!tab) return;
    const sub = subTabsHtml(tab, this.subTab[tab], state);
    const body =
      tab === 'build'
        ? buildHtml(state, this.subTab.build)
        : tab === 'research'
          ? researchHtml(state.research, this.subTab.research)
          : tab === 'rules'
            ? rulesHtml(state)
            : tab === 'people'
              ? peopleHtml(state.workforce)
              : devHtml(state);
    const foot = FOOTS[tab];
    if (sub !== this.last.sub) this.sub.innerHTML = sub;
    if (foot !== this.last.foot) this.foot.innerHTML = foot;
    if (body !== this.last.body) {
      this.body.innerHTML = body;
      if (this.flashTech) {
        const el = this.body.querySelector<HTMLElement>(`[data-tech="${this.flashTech}"]`);
        if (el) {
          el.classList.add('flash');
          el.scrollIntoView({ block: 'center' });
          this.flashTech = null;
        }
      }
      if (tab === 'research') this.drawConnectors();
    }
    this.last = { sub, body, foot };
  }

  /** Build open: number `n` (1–9) picks the n-th card you can build, as its badge shows. */
  pickBuildHotkey(n: number): void {
    if (this.openTab !== 'build') return;
    const card = this.body.querySelector<HTMLButtonElement>(`.menu-card[data-hotkey="${n}"]`);
    card?.click();
  }

  /** Lines from each tech up to the ones it needs (gold once done). */
  private drawConnectors(): void {
    const tree = this.body.querySelector<HTMLElement>('.tech-tree');
    const svg = tree?.querySelector<SVGSVGElement>('svg.tech-lines');
    if (!tree || !svg) return;
    const base = tree.getBoundingClientRect();
    svg.setAttribute('width', String(base.width));
    svg.setAttribute('height', String(base.height));
    const paths: string[] = [];
    for (const el of tree.querySelectorAll<HTMLElement>('.tech[data-requires]')) {
      for (const req of (el.dataset['requires'] ?? '').split(',').filter(Boolean)) {
        const from = tree.querySelector<HTMLElement>(`.tech[data-tech="${req}"]`);
        if (!from) continue;
        const a = from.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        const x1 = a.left + a.width / 2 - base.left;
        const y1 = a.bottom - base.top;
        const x2 = b.left + b.width / 2 - base.left;
        const y2 = b.top - base.top;
        const my = (y1 + y2) / 2;
        const done = from.dataset['state'] === 'done';
        paths.push(
          `<path d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" class="${done ? 'done' : ''}"/>`,
        );
      }
    }
    svg.innerHTML = paths.join('');
  }

  private setTabBadge(tab: DockTab, text: string): void {
    const el = this.tabs.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
    if (!el) return;
    let badge = el.querySelector<HTMLElement>('.dock-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'dock-badge';
      el.appendChild(badge);
    }
    if (badge.textContent !== text) badge.textContent = text;
    badge.classList.toggle('hidden', text === '');
  }

  private onMenuClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    // The backdrop around the window, and the close button, close the menu.
    if (target === this.menu || target.closest('[data-close]')) {
      this.close();
      return;
    }
    const tab = target.closest<HTMLElement>('.menu-tabs [data-tab]');
    if (tab) {
      this.show(tab.dataset['tab'] as DockTab);
      return;
    }
    const sub = target.closest<HTMLElement>('[data-sub]');
    if (sub && this.openTab) {
      this.subTab[this.openTab] = sub.dataset['sub'] ?? 'all';
      this.last.body = '';
      this.last.sub = '';
      if (this.openTab === 'research') this.focusResearch();
      return;
    }
    if (target.closest('[data-upgrade-hall]:not(:disabled)')) {
      this.events.onUpgradeHall();
      return;
    }
    // A locked build card: open its research in the tree and point it out.
    const locked = target.closest<HTMLElement>('[data-locked-tech]');
    if (locked) {
      this.subTab.research = locked.dataset['lockedBranch'] ?? 'all';
      this.flashTech = locked.dataset['lockedTech'] ?? null;
      this.show('research');
      return;
    }
    const tech = target.closest<HTMLButtonElement>('[data-tech]');
    if (tech && !tech.disabled) {
      if (tech.dataset['state'] === 'researching')
        this.events.onCancelResearch(tech.dataset['tech'] as TechId);
      else this.events.onResearch(tech.dataset['tech'] as TechId);
      return;
    }
    const card = target.closest<HTMLButtonElement>('[data-kind]');
    if (card && !card.disabled) {
      const store = card.dataset['store'] as ResourceType | undefined;
      const level = Number(card.dataset['level'] ?? 1);
      // Off to place it: the game brings the menu back when placing ends.
      this.close();
      this.events.onBuildPick(
        card.dataset['kind'] as BuildingKind,
        store || undefined,
        level > 1 ? level : undefined,
      );
      return;
    }
    const removePost = target.closest<HTMLElement>('[data-remove-post]');
    if (removePost) {
      this.events.onRemovePost(Number(removePost.dataset['removePost']));
      return;
    }
    const raids = target.closest<HTMLElement>('[data-raids]');
    if (raids) {
      this.events.onRaids(raids.dataset['raids'] === '1');
      return;
    }
    const relation = target.closest<HTMLElement>('[data-relation]');
    if (relation) {
      const state = relation.dataset['state'];
      if (state === 'war' || state === 'peace')
        this.events.onRelation(Number(relation.dataset['relation']), state);
      return;
    }
    const alarm = target.closest<HTMLElement>('[data-alarm]');
    if (alarm) {
      const mode = alarm.dataset['alarm'];
      if (mode === 'off' || mode === 'near' || mode === 'far') this.events.onAlarm(mode);
      return;
    }
    const people = target.closest<HTMLElement>('[data-units]');
    if (people) {
      const ids = (people.dataset['units'] ?? '').split(',').filter(Boolean).map(Number);
      if (ids.length > 0) {
        this.close();
        this.events.onSelectUnits(ids);
      }
      return;
    }
    const rule = target.closest<HTMLElement>('[data-rule]');
    if (rule && this.lastState) {
      const r = { ...this.lastState.forestRules };
      const step = Number(rule.dataset['step']);
      if (rule.dataset['rule'] === 'keep') r.keep += step;
      else r.resumeAt += step;
      this.events.onForestRules(r);
      return;
    }
    const cheat = target.closest<HTMLElement>('[data-cheat]')?.dataset['cheat'];
    if (
      cheat === 'researchAll' ||
      cheat === 'instantBuild' ||
      cheat === 'unlockAll' ||
      cheat === 'spawnRaiders' ||
      cheat === 'fog' ||
      cheat === 'fps'
    ) {
      this.events.onDevCheat(cheat);
      return;
    }
    const townSpeed = target.closest<HTMLElement>('[data-town-speed]')?.dataset['townSpeed'];
    if (townSpeed) {
      this.events.onTownSpeed(Number(townSpeed));
      return;
    }
    const gfx = target.closest<HTMLElement>('[data-gfx]')?.dataset['gfx'];
    if (gfx) {
      this.events.onGraphics(gfx);
      return;
    }
    const gift = target.closest<HTMLElement>('[data-gift]');
    const resources = gift ? DEV_GIFTS[Number(gift.dataset['gift'])]?.resources : undefined;
    if (resources) this.events.onDevGive(resources);
  }
}

const FOOTS: Record<DockTab, string> = {
  build:
    'Click or press its number to place it · keep placing until right-click or <kbd>Esc</kbd> (back here) · <kbd>Esc</kbd> again closes',
  research:
    'Each field is studied at its own building · send learners in yourself (more learners, faster) · building levels and the town hall levels open more',
  people: 'Click a row to select those people · <kbd>P</kbd> opens this from the game',
  rules: 'Rules apply to everyone from now on · a direct order always does what you say',
  dev: 'Testing only',
};

/** A number with − and + buttons. */
function stepper(rule: 'keep' | 'resumeAt', value: number, min: number, max: number): string {
  return `<span class="rule-stepper">
    <button class="dock-dev" data-rule="${rule}" data-step="-1" ${value <= min ? 'disabled' : ''}>−</button>
    <b class="rule-value">${value}</b>
    <button class="dock-dev" data-rule="${rule}" data-step="1" ${value >= max ? 'disabled' : ''}>+</button>
  </span>`;
}

function peopleHtml(w: WorkforceView): string {
  const idle =
    w.idle.length > 0
      ? `<button class="menu-level people-idle" data-units="${w.idle.join(',')}">Select the ${w.idle.length} idle</button>`
      : '<span class="muted">Nobody idle</span>';
  const groups = w.groups
    .map(
      (g) => `
      <div class="menu-group">
        <div class="menu-group-title">${g.name} · ${g.count}</div>
        <div class="people-rows">${g.rows
          .map(
            (r) => `
          <button class="people-row ${r.job === 'idle' ? 'idle' : ''}" data-units="${r.ids.join(',')}">
            <span class="people-count">${r.ids.length}</span>
            <span class="people-job">${r.label}${r.where ? ` <span class="muted">· ${r.where}</span>` : ''}</span>
            <span class="people-bar"><span style="width:${Math.round((r.ids.length / Math.max(1, g.count)) * 100)}%"></span></span>
          </button>`,
          )
          .join('')}</div>
      </div>`,
    )
    .join('');
  // Each kind's room at its own building (more room: upgrade it or build another).
  const rooms = w.housing
    .map(
      (h) =>
        `<span class="people-room ${h.used >= h.cap ? 'full' : ''}" ${tipAttr({ title: h.label, body: `Room for ${h.cap} at your ${buildingName(h.building)}${h.cap === 0 ? '' : 's'}. Upgrade it or build another for more.` })}>${h.label} <b>${h.used}/${h.cap}</b></span>`,
    )
    .join('');
  return `<div class="menu-status"><span class="sel-level">${w.total} / ${w.cap} people</span>${idle}</div><div class="people-rooms">${rooms}</div>${groups}`;
}

/** The other towns: war or peace with each, and the button to change it. */
function neighboursHtml(v: RulesView): string {
  if (v.neighbours.length === 0) return '';
  const rows = v.neighbours
    .map(
      (n) => `
    <div class="rule-row">
      <span class="rule-label"><span class="neighbour-dot" style="background:${n.color}"></span>${n.name}<small>${n.offersPeace ? '<b>They offer peace.</b> Accept, and nobody fights; refuse, and the war goes on.' : n.atWar ? 'At war: their soldiers and yours fight on sight, their raiders may come.' : n.allied ? 'Allies: nobody fights and you see what they see.' : 'At peace: nobody fights. After five minutes of peace they may ally with you (shared sight).'}</small></span>
      <span class="rule-buttons">${
        n.offersPeace
          ? `<button class="menu-level on" data-relation="${n.id}" data-state="peace">Accept peace</button><button class="menu-level off" data-relation="${n.id}" data-state="war">Refuse</button>`
          : n.atWar
            ? `<button class="menu-level" data-relation="${n.id}" data-state="peace" ${tipAttr({ title: 'Offer peace', body: 'A town takes it unless its soldiers are much stronger than yours.' })}>Offer peace</button>`
            : n.allied
              ? `<button class="menu-level off" data-relation="${n.id}" data-state="peace">End alliance</button>`
              : `<button class="menu-level" data-relation="${n.id}" data-state="alliance" ${tipAttr({ title: 'Offer an alliance', body: 'Allies share sight. A town agrees after five minutes of peace if your soldiers are at least half as strong as theirs.' })}>Offer alliance</button><button class="menu-level off" data-relation="${n.id}" data-state="war">Declare war</button>`
      }</span>
    </div>`,
    )
    .join('');
  return `<div class="menu-group"><div class="menu-group-title">Neighbours</div>${rows}</div>`;
}

/** The alarm bell rule: Off / Near the town / Far out, and whether it rings now. */
function alarmHtml(v: RulesView): string {
  const a = v.alarm;
  const chip = (mode: AlarmMode, label: string): string =>
    `<button class="menu-level ${a.mode === mode ? 'on' : 'off'}" data-alarm="${mode}" ${a.learned ? '' : 'disabled'}>${label}</button>`;
  const note = !a.learned
    ? 'Not learned yet: research <b>Warcraft</b> at the town hall, build a <b>War Tent</b> and research <b>Alarm Bell</b> there.'
    : a.ringing
      ? `<b>Ringing now:</b> ${a.sheltered} sent inside; they go back to work at the all-clear.`
      : a.mode === 'off'
        ? 'No bell: villagers keep working whatever comes.'
        : `Rings when enemy fighters come within ${ALARM.radius[a.mode]} m of your buildings. Workers, miners and builders run into the town hall and go back to their jobs ${ALARM.clearSeconds} s after the last enemy has gone.`;
  return `<div class="menu-group"><div class="menu-group-title">Alarm bell</div>
    <div class="rule-row"><span class="rule-label">When raiders come near<small>${note}</small></span><span class="rule-buttons">${chip('off', 'Off')}${chip('near', 'Near the town')}${chip('far', 'Far out')}</span></div>
  </div>`;
}

function rulesHtml(state: DockState): string {
  const r = state.forestRules;
  const v = state.rules;
  const posts =
    v.posts.length === 0
      ? '<div class="muted small">No guard posts or patrols. Select soldiers and press <b>K</b> (guard a spot) or <b>J</b> (patrol: click the points, right-click to finish).</div>'
      : v.posts
          .map(
            (p) => `
      <div class="rule-row post-row">
        <span class="rule-label">${p.kind === 'guard' ? glyph('🛡') : glyph('🔁')} ${p.title}<small>${p.unitIds.length} on it: ${p.who}</small></span>
        <span class="rule-buttons">
          <button class="menu-level" data-units="${p.unitIds.join(',')}">Select</button>
          <button class="menu-level danger" data-remove-post="${p.id}">Remove</button>
        </span>
      </div>`,
          )
          .join('');
  const rd = v.raids;
  const raidChip = (on: boolean, label: string): string =>
    `<button class="menu-level ${rd.on === on ? 'on' : 'off'}" data-raids="${on ? 1 : 0}" ${rd.village ? '' : 'disabled'}>${label}</button>`;
  const raidNote = !rd.village
    ? 'The enemy village has fallen: no more raids.'
    : rd.on
      ? `Next band in ${Math.floor(rd.nextIn / 60)}:${String(rd.nextIn % 60).padStart(2, '0')}${rd.wave > 0 ? ` · ${rd.wave} so far, each one bigger` : ''}.`
      : 'Peace: nobody comes. Switch on to be raided every few minutes from the village in the south-east.';
  return `<div class="menu-group"><div class="menu-group-title">Raids</div>
    <div class="rule-row"><span class="rule-label">Raiders from the enemy village<small>${raidNote} Burn their town hall to end the raids.</small></span><span class="rule-buttons">${raidChip(false, 'Off')}${raidChip(true, 'Every few minutes')}</span></div>
  </div>
  ${neighboursHtml(v)}
  <div class="menu-group"><div class="menu-group-title">Soldiers: guard posts and patrols</div>${posts}</div>
  ${alarmHtml(v)}
  <div class="menu-group"><div class="menu-group-title">Forests · all woodcutters</div>
    <div class="rule-row"><span class="rule-label">Trees to leave standing in every forest<small>Woodcutters going on by themselves stop when only this many mature trees are left, so the forest seeds itself again. Young trees are always spared.</small></span>${stepper('keep', r.keep, FOREST_RULES.keep.min, FOREST_RULES.keep.max)}</div>
    <div class="rule-row"><span class="rule-label">Come back to a forest at<small>A forest cut down to its seed trees rests until this many mature trees stand there again.</small></span>${stepper('resumeAt', r.resumeAt, r.keep + 1, FOREST_RULES.resumeAt.max)}</div>
  </div>`;
}

function subTabsHtml(tab: DockTab, current: string, state: DockState): string {
  const tabs: { id: string; label: string; icon?: string }[] =
    tab === 'build'
      ? [
          { id: 'all', label: 'All' },
          ...BUILD_GROUPS.filter((g) => state.buildOffers.some((o) => o.group === g)).map((g) => ({
            id: g,
            label: g,
          })),
        ]
      : tab === 'research'
        ? [
            // Only fields whose building stands (user: "don't show research tabs that are still
            // not unlocked").
            ...visibleBranches(state.research).map((b) => ({
              id: b.id,
              label: b.name,
              icon: BRANCH_ICONS[b.id] ?? '',
            })),
            { id: 'all', label: 'Whole tree' },
          ]
        : [];
  return tabs
    .map(
      (t) =>
        `<button class="menu-subtab ${t.id === current ? 'on' : ''}" data-sub="${t.id}">${t.icon ?? ''}<span>${t.label}</span></button>`,
    )
    .join('');
}

function costHtml(cost: Cost): string {
  return costParts(cost)
    .map(([r, n]: [ResourceType, number]) => `<span class="cost">${RESOURCE_ICONS[r]}${n}</span>`)
    .join('');
}

/** "100 wood, 40 stone" as a tooltip line with icons. */
function costTip(cost: Cost, perMeter = false): string {
  const parts = costParts(cost);
  if (parts.length === 0) return '<span class="cost free">Free</span>';
  return parts
    .map(
      ([r, n]) =>
        `<span class="cost">${RESOURCE_ICONS[r]}${n} ${resourceName(r).toLowerCase()}${perMeter ? '/m' : ''}</span>`,
    )
    .join('');
}

function hallStrip(r: ResearchView): string {
  if (!r.canResearch) return '';
  const u = r.upgrade;
  const level = `<span class="menu-level">Town Hall ${roman(r.hallLevel)}</span>`;
  const action =
    u.progress !== null && u.next
      ? `<span class="menu-upgrading">Upgrading to ${roman(u.next.level)} · ${Math.round(u.progress * 100)}%<span class="menu-upgrading-fill" style="width:${Math.round(u.progress * 100)}%"></span></span>`
      : u.next
        ? `<button class="menu-upgrade ${u.next.affordable ? '' : 'short'}" data-upgrade-hall ${tipAttr({ title: `Upgrade to Town Hall ${roman(u.next.level)}`, body: `Opens the next row of research and houses more villagers. Builders bring the materials and build it: ${u.next.seconds} s with one.`, extra: costTip(u.next.cost), ...(u.next.affordable ? {} : { warn: 'Not enough in storage yet: builders will wait for it' }) })}>${glyph('⬆')} Upgrade to ${roman(u.next.level)} ${costHtml(u.next.cost)}</button>`
        : '<span class="muted">Fully upgraded</span>';
  return `<div class="menu-strip">${level}${action}</div>`;
}

function researchHtml(r: ResearchView, branch: string): string {
  const status = !r.canResearch
    ? 'Build a town hall to research.'
    : r.waiting > 0
      ? `<span class="bad">${r.waiting} topic${r.waiting === 1 ? '' : 's'} waiting for learners · select the building and press + Learner (or right-click it with workers)</span>`
      : r.slots.used > 0
        ? `Studying ${r.slots.used} of ${r.slots.total} topic${r.slots.total === 1 ? '' : 's'} at once · click a topic to cancel (refund)`
        : 'Each field is studied at its own building · pick a topic, then send learners in (right-click the building with workers) · more learners go faster';
  const shown = visibleBranches(r);
  const pick = shown.some((b) => b.id === branch) ? branch : 'all';
  const columns = shown
    .filter((b) => pick === 'all' || b.id === pick)
    .map((b) => {
      // User, 2026-12-26: "what you can unlock at the current level is above a line on a coloured
      // background, the rest below, greyed, on another background; when upgrading the line moves".
      const now = b.techs.filter((t) => t.buildingLevel <= b.level);
      const later = b.techs.filter((t) => t.buildingLevel > b.level);
      // Rows by depth in the tree: a tech sits one row below what it needs (within its band).
      const depth = new Map<TechId, number>();
      const depthOf = (t: TechCard): number => {
        const known = depth.get(t.id);
        if (known !== undefined) return known;
        const parents = now.filter((p) => t.requireIds.includes(p.id));
        const d = parents.length === 0 ? 0 : 1 + Math.max(...parents.map(depthOf));
        depth.set(t.id, d);
        return d;
      };
      const rows: TechCard[][] = [];
      for (const t of now) (rows[depthOf(t)] ??= []).push(t);
      const levels = [...new Set(later.map((t) => t.buildingLevel))].sort((p, q) => p - q);
      const place = b.id === 'civic' ? 'Town Hall' : (b.techs[0]?.building ?? 'its building');
      const line = later.length
        ? `<div class="tech-line"><span>${glyph('⬆')} ${place} ${roman(b.level + 1)} opens the next row</span></div>`
        : '';
      const laterHtml = levels
        .map(
          (n) =>
            `<div class="tech-later-head">${place} ${roman(n)}</div><div class="tech-row">${later
              .filter((t) => t.buildingLevel === n)
              .map((t) => techHtml(t, r))
              .join('')}</div>`,
        )
        .join('');
      return `
        <div class="tech-col" style="--branch:${BRANCH_COLORS[b.id] ?? '#8a7a5a'}">
          <div class="tech-branch">${BRANCH_ICONS[b.id] ?? ''}<span>${b.name}</span><span class="tech-branch-level">${roman(b.level)}</span>${b.note ? `<span class="tech-branch-note">${b.note}</span>` : ''}</div>
          <div class="tech-now">${rows.map((row) => `<div class="tech-row">${row.map((t) => techHtml(t, r)).join('')}</div>`).join('') || '<div class="muted tech-empty">Nothing at this level</div>'}</div>
          ${line}
          ${laterHtml ? `<div class="tech-later">${laterHtml}</div>` : ''}
        </div>`;
    })
    .join('');
  return `
    <div class="menu-status">${hallStrip(r)}<span class="muted">${status}</span></div>
    <div class="tech-tree ${pick === 'all' ? '' : 'single'}"><svg class="tech-lines"></svg>${columns}</div>`;
}

/** Each field's colour for its band in the tree (the coloured background of what can be learned now). */
const BRANCH_COLORS: Partial<Record<TechBranch, string>> = {
  civic: '#c9a24a',
  woodcraft: '#6f9a4a',
  workers: '#b07a4a',
  building: '#c8823a',
  defenses: '#7a8aa0',
  mining: '#8a8f98',
  melee: '#b0504a',
  ranged: '#4a9a9a',
  horses: '#a88a5a',
  learning: '#8a6ab0',
};

/** Fields whose building stands (the town hall's always does), with topics to show. */
function visibleBranches(r: ResearchView): ResearchView['branches'] {
  return r.branches.filter((b) => b.techs.length > 0 && (b.id === 'civic' || b.level > 0));
}

/** Level numbers as on the town hall's sign. */
export function roman(n: number): string {
  return ['', 'I', 'II', 'III', 'IV', 'V'][n] ?? String(n);
}

function techHtml(t: TechCard, r: ResearchView): string {
  const clickable =
    t.state === 'researching' ||
    (t.state === 'available' && t.affordable && t.blocked === null && r.canResearch);
  const status =
    t.state === 'done'
      ? '<span class="tech-done-mark">' + glyph('✔') + ' Learned</span>'
      : t.state === 'researching'
        ? t.stalled
          ? `<span class="tech-stalled">${Math.round(t.progress * 100)}% · waiting for a learner</span>`
          : `<span>${Math.round(t.progress * 100)}%</span>`
        : t.state === 'locked'
          ? `${LOCK_ICON}<span>${t.requires.join(', ')}</span>`
          : t.state === 'needsHall' || t.state === 'hidden'
            ? `${LOCK_ICON}<span>Town Hall ${roman(t.hallLevel)}</span>`
            : t.state === 'needsBuilding'
              ? `${LOCK_ICON}<span>${t.building} ${roman(t.buildingLevel)}</span>`
              : `${costHtml(t.cost)}<span class="muted">${t.seconds}s</span>`;
  const warn =
    t.state === 'needsHall' || t.state === 'hidden'
      ? `Upgrade the town hall to level ${roman(t.hallLevel)} first`
      : t.state === 'needsBuilding'
        ? `Raise a ${t.building} to level ${roman(t.buildingLevel)} first`
        : t.state === 'available' && !t.affordable
          ? 'Not enough in storage'
          : t.state === 'available' && t.blocked !== null
            ? t.blocked
            : undefined;
  const tip = tipAttr({
    title: t.name,
    body: t.description,
    extra:
      t.state === 'done'
        ? 'Learned'
        : t.state === 'researching'
          ? `Researching: ${Math.round(t.progress * 100)}%${t.stalled ? ' · paused: send a learner into the building' : ''} · click to cancel (refund)`
          : `${costTip(t.cost)}<span class="muted"> · ${t.seconds} s</span>${t.requires.length ? `<div class="muted">Needs ${t.requires.join(', ')}</div>` : ''}`,
    ...(warn ? { warn } : {}),
  });
  return `
    <button class="tech tech-${t.state} ${t.affordable ? '' : 'short'}" data-tech="${t.id}" data-state="${t.state}" data-requires="${t.requireIds.join(',')}" ${clickable ? '' : 'disabled'} ${tip}>
      <span class="tech-name">${t.name}</span>
      <span class="tech-status">${status}</span>
      ${t.state === 'researching' ? `<span class="tech-fill" style="width:${Math.round(t.progress * 100)}%"></span>` : ''}
    </button>`;
}

function buildHtml(state: DockState, group: string): string {
  // Cards you can build come first in each group, numbered 1–9 in screen order.
  let hotkey = 0;
  return BUILD_GROUPS.filter((g) => group === 'all' || g === group)
    .map((g) => {
      const offers = state.buildOffers.filter((o) => o.group === g);
      if (offers.length === 0) return '';
      const ordered = [...offers.filter((o) => !o.lockedBy), ...offers.filter((o) => o.lockedBy)];
      const cards = ordered.map((o) => cardHtml(o, state, o.lockedBy || hotkey >= 9 ? 0 : ++hotkey));
      return `
        <div class="menu-group">
          <div class="menu-group-title">${g}</div>
          <div class="menu-cards">${cards.join('')}</div>
        </div>`;
    })
    .join('');
}

/** @param hotkey the number key that places it (0: none) */
function cardHtml(o: BuildOffer, state: DockState, hotkey: number): string {
  // The picked model's picture when it's ready (user: "show an image of the building, easier to
  // read"); a store card keeps its resource as a badge. Else the drawn icon.
  const icon = state.pictures.has(o.kind)
    ? `<span class="menu-card-pic pic-${o.kind}"></span>${o.store ? `<span class="menu-card-badge">${storeIcon(o.store)}</span>` : ''}`
    : o.store
      ? storeIcon(o.store)
      : ICONS[o.kind](state.teamColor);
  if (o.lockedBy) {
    return `
      <button class="menu-card locked" ${o.lockedTech ? `data-locked-tech="${o.lockedTech.id}" data-locked-branch="${o.lockedTech.branch}"` : 'disabled'} ${tipAttr({ title: o.name, body: o.description, warn: `Research ${o.lockedBy} first${o.lockedTech ? ' · click to see it in the tree' : ''}` })}>
        <span class="menu-card-icon">${icon}<span class="dock-lock">${LOCK_ICON}</span></span>
        <span class="menu-card-text">
          <span class="menu-card-name">${o.name}</span>
          <span class="menu-card-desc">${o.description}</span>
          <span class="menu-card-lock">${LOCK_ICON}Research ${o.lockedBy}</span>
        </span>
      </button>`;
  }
  if (o.full) {
    return `
      <button class="menu-card locked" disabled ${tipAttr({ title: o.name, body: o.description, warn: o.full })}>
        <span class="menu-card-icon">${icon}</span>
        <span class="menu-card-text">
          <span class="menu-card-name">${o.name}</span>
          <span class="menu-card-desc">${o.description}</span>
          <span class="menu-card-lock">${o.full}</span>
        </span>
      </button>`;
  }
  const cost = o.perMeter
    ? costParts(o.cost).length
      ? `${costHtml(o.cost)}<span class="muted">per meter</span>`
      : '<span class="muted">Free</span>'
    : costParts(o.cost).length
      ? costHtml(o.cost)
      : '<span class="muted">Free</span>';
  const on = state.placing === o.kind && (state.placingStore ?? undefined) === o.store;
  // Researched levels: build it straight at one of them (costs and takes all the levels below).
  const levels = o.levels.map((l) => levelChip(o, l)).join('');
  // The description also rides in the hover card: the side palette hides it on the card.
  const tip = tipAttr({
    title: o.name,
    body: o.description,
    ...(hotkey ? { hotkey: String(hotkey) } : {}),
    ...(o.affordable ? {} : { warn: 'Not enough in storage yet: builders will wait for it' }),
  });
  return `<div class="menu-card-wrap">
    <button class="menu-card ${on ? 'on' : ''} ${o.affordable ? '' : 'short'}" data-kind="${o.kind}" data-store="${o.store ?? ''}"${hotkey ? ` data-hotkey="${hotkey}"` : ''} ${tip}>
      ${hotkey ? `<kbd class="menu-card-key">${hotkey}</kbd>` : ''}
      <span class="menu-card-icon">${icon}</span>
      <span class="menu-card-text">
        <span class="menu-card-name">${o.name}</span>
        <span class="menu-card-desc">${o.description}</span>
        <span class="menu-card-cost">${cost}</span>
      </span>
    </button>
    ${levels ? `<div class="menu-levels"><span class="muted">Build at level</span>${levels}</div>` : ''}
    </div>`;
}

function levelChip(o: BuildOffer, l: BuildOffer['levels'][number]): string {
  const tip = tipAttr({
    title: `${o.name}, level ${roman(l.level)}`,
    body: 'Built straight at this level: the site needs the building and every level up to it.',
    extra: costHtml(l.cost),
    ...(l.affordable ? {} : { warn: 'Not enough in storage yet: builders will wait for it' }),
  });
  return `<button class="menu-level ${l.affordable ? '' : 'short'}" data-kind="${o.kind}" data-store="${o.store ?? ''}" data-level="${l.level}" ${tip}>${roman(l.level)}</button>`;
}

const GFX_TIPS: Record<string, string> = {
  high: 'The full look: smooth edges (4× antialiasing), people in full detail out to 55 m.',
  medium:
    'Lighter edge smoothing (2×) and people turn into far figures from 42 m. Much faster zoomed out on a laptop.',
  low: 'No edge smoothing, the 3D view drawn slightly softer, far figures from 32 m. The fastest.',
};

/** The Dev tab's town growth speeds. */
const TOWN_SPEEDS = [0.5, 1, 2, 4, 8, 16] as const;

function devHtml(state: DockState): string {
  const gifts = DEV_GIFTS.map((g, i) => {
    const parts = costParts(g.resources);
    const icon = parts.length === 1 && parts[0] ? RESOURCE_ICONS[parts[0][0]] : '';
    return `<button class="dock-dev" data-gift="${i}">${icon}${g.label}</button>`;
  }).join('');
  const instant = state.devInstantBuild;
  const unlock = state.devUnlockAll;
  const unlockTip = tipAttr({
    title: 'Unlock all research',
    body: 'Every topic can be started at once (no prerequisites or hall level), and every building and level can be built. Nothing is researched for you.',
  });
  const cheats = `
    <button class="dock-dev ${unlock ? 'on' : ''}" data-cheat="unlockAll" ${unlockTip}>${glyph('🔓')} Unlock all: ${unlock ? 'on' : 'off'}</button>
    <button class="dock-dev ${state.fogOn ? 'on' : ''}" data-cheat="fog" ${tipAttr({ title: 'Fog of war', body: 'Land out of sight is veiled and enemies there are hidden. Off: see the whole map (also ?fog=0).' })}>${glyph('🌫')} Fog: ${state.fogOn ? 'on' : 'off'}</button>
    <button class="dock-dev ${state.fpsOn ? 'on' : ''}" data-cheat="fps" ${tipAttr({ title: 'FPS meter', body: 'Frames per second, frame time and the slowest frame of the last half second, in the top bar. Remembered in this browser (also ?fps=1). The backquote key shows the full debug readout.' })}>⏱ FPS: ${state.fpsOn ? 'on' : 'off'}</button>
    <button class="dock-dev" data-cheat="spawnRaiders" ${tipAttr({ title: 'Spawn raiders', body: 'A band of raiders (clubmen, a spearman, slingers) appears at the east edge and marches on your town hall.' })}>${glyph('⚔')} Raiders</button>
    <button class="dock-dev" data-cheat="researchAll" ${tipAttr({ title: 'Research everything', body: 'Every tech is done at once: all buildings, roads and upgrades unlock.' })}>${glyph('📜')} Research all</button>
    <button class="dock-dev ${instant ? 'on' : ''}" data-cheat="instantBuild" ${tipAttr({ title: 'Instant build', body: 'Place anything, free, and it is finished the moment you place it.' })}>${glyph('⚒')} Instant build: ${instant ? 'on' : 'off'}</button>`;
  const jumps = SCENARIOS.map(
    (sc) =>
      `<a class="dock-dev" href="?scenario=${sc.id}" ${tipAttr({ title: sc.name, body: `${sc.description} The scripted player plays there for real first (a few seconds).` })}>${sc.name}</a>`,
  ).join('');
  const rivals = `<a class="dock-dev" href="?rivals=2" ${tipAttr({ title: 'Highlands with two rival towns (new game)', body: 'Two more towns on the map, each played by the scripted brain: they gather, build, research, wall themselves and raise militia. At war with everyone for now (diplomacy comes later).' })}>${glyph('⚔')} Rival towns</a>`;
  const maps = `<a class="dock-dev" href="?layout=highlands" ${tipAttr({ title: 'Highlands (new game)', body: 'The big map: your town in the middle, a ring of mountains with stone at their feet, a river with four fords, and the enemy village beyond it.' })}>${glyph('⛰')} Highlands map</a>`;
  const gfx = state.graphics.options
    .map(
      (o) =>
        `<button class="dock-dev ${o.id === state.graphics.current ? 'on' : ''}" data-gfx="${o.id}" ${tipAttr({ title: `Graphics: ${o.label}`, body: GFX_TIPS[o.id] ?? '' })}>${o.label}</button>`,
    )
    .join('');
  const town = TOWN_SPEEDS.map(
    (x) =>
      `<button class="dock-dev ${x === state.townSpeed ? 'on' : ''}" data-town-speed="${x}" ${tipAttr({ title: `Town growth ×${x}`, body: 'How fast the small town around the town hall grows: its streets, new houses and their upgrades (also ?townSpeed=4). Only the look: the game itself is not sped up.' })}>×${x}</button>`,
  ).join('');
  return `<div class="menu-group"><div class="menu-group-title">Town growth speed (small town around the hall)</div><div class="dock-dev-row">${town}</div></div><div class="menu-group"><div class="menu-group-title">Jump in (a real game played up to a point)</div><div class="dock-dev-row">${jumps}${maps}${rivals}</div></div><div class="menu-group"><div class="menu-group-title">Graphics (for weaker computers; remembered)</div><div class="dock-dev-row">${gfx}</div></div><div class="menu-group"><div class="menu-group-title">Resources</div><div class="dock-dev-row">${gifts}</div></div><div class="menu-group"><div class="menu-group-title">Cheats</div><div class="dock-dev-row">${cheats}</div></div>`;
}
