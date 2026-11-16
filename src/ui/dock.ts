/**
 * The command dock (bottom left): a row of tabs, each opening a panel above
 * it. Build (buildings with their cost) and, in dev builds, Dev (give
 * yourself resources for testing). More tabs (Research) plug in the same
 * way. Pure rendering; state comes in through `render`.
 */
import type { TechId, TechState } from '../sim/tech';
import type { BuildingKind, Cost, ResourceType } from '../sim/types';
import { costParts } from './describe';
import {
  BOOK_ICON,
  fenceIcon,
  HAMMER_ICON,
  RESOURCE_ICONS,
  roadIcon,
  storehouseIcon,
  workshopIcon,
} from './icons';

export interface BuildOffer {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: Cost;
  affordable: boolean;
  /** Set when research is needed first: what to research. */
  lockedBy: string | null;
  /** Roads: `cost` is per meter, and it's placed as a line. */
  perMeter: boolean;
}

export interface TechCard {
  id: TechId;
  name: string;
  description: string;
  cost: Cost;
  seconds: number;
  state: TechState;
  affordable: boolean;
  /** Names of the techs it needs. */
  requires: string[];
  /** 0–1 while researching. */
  progress: number;
}

export interface ResearchView {
  branches: { name: string; techs: TechCard[] }[];
  /** False when there's no finished town hall to research at. */
  canResearch: boolean;
  /** Something is being researched (only one at a time). */
  busy: boolean;
}

export type DockTab = 'build' | 'research' | 'dev';

export interface DockEvents {
  onBuildPick: (kind: BuildingKind) => void;
  onResearch: (tech: TechId) => void;
  onCancelResearch: () => void;
  /** Dev tab: add resources to yourself. */
  onDevGive: (resources: Cost) => void;
}

export interface DockState {
  buildOffers: readonly BuildOffer[];
  /** The building being placed, if any. */
  placing: BuildingKind | null;
  teamColor: string;
  research: ResearchView;
}

const ICONS: Partial<Record<BuildingKind, (team: string) => string>> = {
  miningWorkshop: workshopIcon,
  storehouse: storehouseIcon,
  roadDirt: () => roadIcon('#7a5a38'),
  roadWood: () => roadIcon('#b8864e'),
  roadStone: () => roadIcon('#a8a49a'),
  trench: () => roadIcon('#3e3020'),
  fence: () => fenceIcon(),
};

const DEV_GIFTS: readonly { label: string; resources: Cost }[] = [
  { label: '+100', resources: { wood: 100 } },
  { label: '+100', resources: { stone: 100 } },
  { label: '+100', resources: { gold: 100 } },
  { label: '+500 all', resources: { wood: 500, stone: 500, gold: 500 } },
];

export class Dock {
  readonly root: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly tabs: HTMLElement;
  private openTab: DockTab | null = null;
  private lastHtml = '';

  constructor(
    private readonly events: DockEvents,
    private readonly devTools: boolean,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'dock';
    const tabs: [DockTab, string, string][] = [
      ['build', `${HAMMER_ICON}<span>Build</span><kbd>B</kbd>`, 'Build (B)'],
      [
        'research',
        `${BOOK_ICON}<span>Research</span><kbd>T</kbd>`,
        'Research (T): improve your people and unlock buildings',
      ],
    ];
    if (devTools) tabs.push(['dev', '<span>Dev</span>', 'Developer tools (testing only)']);
    this.root.innerHTML = `
      <div class="dock-panel hidden"></div>
      <div class="dock-tabs">${tabs
        .map(
          ([id, label, title]) =>
            `<button class="dock-tab" data-tab="${id}" title="${title}">${label}</button>`,
        )
        .join('')}</div>`;
    this.panel = this.root.querySelector('.dock-panel') as HTMLElement;
    this.tabs = this.root.querySelector('.dock-tabs') as HTMLElement;
    this.tabs.addEventListener('click', (e) => {
      const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
      if (tab) this.toggle(tab.dataset['tab'] as DockTab);
    });
    this.panel.addEventListener('click', (e) => this.onPanelClick(e));
  }

  get open(): DockTab | null {
    return this.openTab;
  }

  /** Opens `tab`, or closes it if it's already open. */
  toggle(tab: DockTab): void {
    if (tab === 'dev' && !this.devTools) return;
    this.openTab = this.openTab === tab ? null : tab;
    this.panel.classList.toggle('hidden', this.openTab === null);
    for (const b of this.tabs.querySelectorAll<HTMLElement>('[data-tab]'))
      b.classList.toggle('on', b.dataset['tab'] === this.openTab);
    this.lastHtml = '';
  }

  render(state: DockState): void {
    const html =
      this.openTab === 'build'
        ? buildHtml(state)
        : this.openTab === 'research'
          ? researchHtml(state.research)
          : this.openTab === 'dev'
            ? devHtml()
            : '';
    const researching = state.research.branches
      .flatMap((b) => b.techs)
      .find((t) => t.state === 'researching');
    this.setTabBadge('research', researching ? `${Math.round(researching.progress * 100)}%` : '');
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    this.panel.innerHTML = html;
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

  private onPanelClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const tech = target.closest<HTMLButtonElement>('[data-tech]');
    if (tech && !tech.disabled) {
      if (tech.dataset['state'] === 'researching') this.events.onCancelResearch();
      else this.events.onResearch(tech.dataset['tech'] as TechId);
      return;
    }
    const card = target.closest<HTMLButtonElement>('[data-kind]');
    if (card && !card.disabled) {
      this.events.onBuildPick(card.dataset['kind'] as BuildingKind);
      return;
    }
    const gift = target.closest<HTMLElement>('[data-gift]');
    const resources = gift ? DEV_GIFTS[Number(gift.dataset['gift'])]?.resources : undefined;
    if (resources) this.events.onDevGive(resources);
  }
}

function costHtml(cost: Cost): string {
  return costParts(cost)
    .map(([r, n]: [ResourceType, number]) => `<span class="dock-cost">${RESOURCE_ICONS[r]}${n}</span>`)
    .join('');
}

function researchHtml(r: ResearchView): string {
  const note = !r.canResearch
    ? '<div class="dock-note">Research needs a finished town hall.</div>'
    : r.busy
      ? '<div class="dock-note">One topic at a time · click the one in progress to cancel (refund)</div>'
      : '<div class="dock-note">Research at the town hall, one topic at a time</div>';
  const columns = r.branches
    .map(
      (b) => `
      <div class="tech-col">
        <div class="tech-branch">${b.name}</div>
        ${b.techs.map((t) => techHtml(t, r)).join('')}
      </div>`,
    )
    .join('');
  return `<div class="tech-tree">${columns}</div>${note}`;
}

function techHtml(t: TechCard, r: ResearchView): string {
  const clickable =
    t.state === 'researching' || (t.state === 'available' && t.affordable && !r.busy && r.canResearch);
  const status =
    t.state === 'done'
      ? 'Done'
      : t.state === 'researching'
        ? `${Math.round(t.progress * 100)}%`
        : t.state === 'locked'
          ? `Needs ${t.requires.join(', ')}`
          : `${costHtml(t.cost)} <span class="muted">${t.seconds}s</span>`;
  return `
    <button class="tech tech-${t.state} ${t.affordable ? '' : 'short'}" data-tech="${t.id}" data-state="${t.state}" ${clickable ? '' : 'disabled'} title="${t.description}">
      <span class="tech-name">${t.name}</span>
      <span class="tech-desc">${t.description}</span>
      <span class="tech-status">${status}</span>
      ${t.state === 'researching' ? `<span class="tech-fill" style="width:${Math.round(t.progress * 100)}%"></span>` : ''}
    </button>`;
}

function lockedCardHtml(o: BuildOffer, teamColor: string): string {
  return `
    <button class="dock-card" disabled title="Research ${o.lockedBy ?? ''} first">
      <span class="dock-icon">${ICONS[o.kind]?.(teamColor) ?? ''}</span>
      <span class="dock-name">${o.name}</span>
      <span class="dock-costs muted">Needs ${o.lockedBy ?? 'research'}</span>
    </button>`;
}

function buildHtml(state: DockState): string {
  return state.buildOffers
    .map((o) =>
      o.lockedBy
        ? lockedCardHtml(o, state.teamColor)
        : `
      <button class="dock-card ${state.placing === o.kind ? 'on' : ''} ${o.affordable ? '' : 'short'}" data-kind="${o.kind}" title="${o.description}${o.affordable ? '' : ' (not enough in storage yet: builders will wait for it)'}">
        <span class="dock-icon">${ICONS[o.kind]?.(state.teamColor) ?? ''}</span>
        <span class="dock-name">${o.name}</span>
        <span class="dock-costs">${o.perMeter ? (costParts(o.cost).length ? `${costHtml(o.cost)}<span class="muted">/m</span>` : '<span class="muted">free</span>') : costHtml(o.cost)}</span>
      </button>`,
    )
    .join('');
}

function devHtml(): string {
  const gifts = DEV_GIFTS.map((g, i) => {
    const parts = costParts(g.resources);
    const icon = parts.length === 1 && parts[0] ? RESOURCE_ICONS[parts[0][0]] : '';
    return `<button class="dock-dev" data-gift="${i}">${icon}${g.label}</button>`;
  }).join('');
  return `<div class="dock-dev-row"><span class="muted">Give yourself</span>${gifts}</div>`;
}
