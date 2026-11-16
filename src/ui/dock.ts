/**
 * The command dock (bottom left): a row of tabs, each opening a panel above
 * it. Build (buildings with their cost) and, in dev builds, Dev (give
 * yourself resources for testing). More tabs (Research) plug in the same
 * way. Pure rendering; state comes in through `render`.
 */
import type { BuildingKind, Cost, ResourceType } from '../sim/types';
import { costParts } from './describe';
import { HAMMER_ICON, RESOURCE_ICONS, storehouseIcon, workshopIcon } from './icons';

export interface BuildOffer {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: Cost;
  affordable: boolean;
}

export type DockTab = 'build' | 'dev';

export interface DockEvents {
  onBuildPick: (kind: BuildingKind) => void;
  /** Dev tab: add resources to yourself. */
  onDevGive: (resources: Cost) => void;
}

export interface DockState {
  buildOffers: readonly BuildOffer[];
  /** The building being placed, if any. */
  placing: BuildingKind | null;
  teamColor: string;
}

const ICONS: Partial<Record<BuildingKind, (team: string) => string>> = {
  miningWorkshop: workshopIcon,
  storehouse: storehouseIcon,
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
    const html = this.openTab === 'build' ? buildHtml(state) : this.openTab === 'dev' ? devHtml() : '';
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    this.panel.innerHTML = html;
  }

  private onPanelClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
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

function buildHtml(state: DockState): string {
  return state.buildOffers
    .map(
      (o) => `
      <button class="dock-card ${state.placing === o.kind ? 'on' : ''} ${o.affordable ? '' : 'short'}" data-kind="${o.kind}" title="${o.description}${o.affordable ? '' : ' (not enough in storage yet: builders will wait for it)'}">
        <span class="dock-icon">${ICONS[o.kind]?.(state.teamColor) ?? ''}</span>
        <span class="dock-name">${o.name}</span>
        <span class="dock-costs">${costHtml(o.cost)}</span>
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
