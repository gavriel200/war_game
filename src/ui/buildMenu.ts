/**
 * The Build tab (bottom left): a tab button that opens a row of building
 * cards with their cost. Picking an affordable card starts placement; the
 * game handles the rest. Pure rendering; state comes in through `render`.
 */
import type { BuildingKind, Cost, ResourceType } from '../sim/types';
import { costParts } from './describe';
import { HAMMER_ICON, RESOURCE_ICONS, workshopIcon } from './icons';

export interface BuildOffer {
  kind: BuildingKind;
  name: string;
  description: string;
  cost: Cost;
  affordable: boolean;
}

export interface BuildMenuEvents {
  onPick: (kind: BuildingKind) => void;
}

const ICONS: Partial<Record<BuildingKind, (team: string) => string>> = { miningWorkshop: workshopIcon };

export class BuildMenu {
  readonly root: HTMLElement;
  private readonly tab: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private isOpen = false;
  private lastHtml = '';

  constructor(events: BuildMenuEvents) {
    this.root = document.createElement('div');
    this.root.className = 'build';
    this.root.innerHTML = `
      <div class="build-panel hidden"></div>
      <button class="build-tab" title="Build (B)">${HAMMER_ICON}<span>Build</span><kbd>B</kbd></button>`;
    this.tab = this.root.querySelector('.build-tab') as HTMLButtonElement;
    this.panel = this.root.querySelector('.build-panel') as HTMLElement;
    this.tab.addEventListener('click', () => this.toggle());
    this.panel.addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-kind]');
      if (card && !card.disabled) events.onPick(card.dataset['kind'] as BuildingKind);
    });
  }

  get open(): boolean {
    return this.isOpen;
  }

  toggle(open = !this.isOpen): void {
    this.isOpen = open;
    this.panel.classList.toggle('hidden', !open);
    this.tab.classList.toggle('on', open);
  }

  render(offers: readonly BuildOffer[], placing: BuildingKind | null, teamColor: string): void {
    const html = offers
      .map((o) => {
        const icon = ICONS[o.kind]?.(teamColor) ?? '';
        const cost = costParts(o.cost)
          .map(([r, n]: [ResourceType, number]) => `<span class="build-cost">${RESOURCE_ICONS[r]}${n}</span>`)
          .join('');
        return `
          <button class="build-card ${placing === o.kind ? 'on' : ''}" data-kind="${o.kind}" ${o.affordable ? '' : 'disabled'} title="${o.description}">
            <span class="build-icon">${icon}</span>
            <span class="build-name">${o.name}</span>
            <span class="build-costs">${cost}</span>
          </button>`;
      })
      .join('');
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    this.panel.innerHTML = html;
  }
}
