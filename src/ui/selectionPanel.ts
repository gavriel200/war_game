/**
 * Bottom-center selection panel. Renders a SelectionInfo view model:
 * a card grid for groups, a detail sheet for one unit, building or tree.
 */
import type { EntityId, ResourceType } from '../sim/types';
import {
  activityIcon,
  STONE_ICON,
  STONE_NODE_ICON,
  TREE_ICON,
  townHallIcon,
  WOOD_ICON,
  workerPortrait,
} from './icons';
import type { BuildingDetail, NodeDetail, SelectionInfo, Stat, UnitCard, UnitDetail } from './selectionInfo';

export interface SelectionPanelEvents {
  /** A unit card was clicked. Shift = remove from selection. */
  onUnitCard: (id: EntityId, shift: boolean) => void;
}

export class SelectionPanel {
  readonly root: HTMLElement;
  private lastHtml = '';

  constructor(events: SelectionPanelEvents) {
    this.root = document.createElement('div');
    this.root.className = 'sel hidden';
    this.root.addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-unit-id]');
      if (card) events.onUnitCard(Number(card.dataset['unitId']), e.shiftKey);
    });
  }

  render(info: SelectionInfo): void {
    const html = renderInfo(info);
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    this.root.innerHTML = html;
    this.root.classList.toggle('hidden', html === '');
  }
}

function renderInfo(info: SelectionInfo): string {
  switch (info.kind) {
    case 'none':
      return '';
    case 'group':
      return `
        <div class="sel-head"><h3>${info.title}</h3><span class="sel-hint">Click to pick one · Shift-click to remove</span></div>
        <div class="sel-grid">${info.units.map(card).join('')}</div>`;
    case 'unit':
      return unitSheet(info.unit);
    case 'building':
      return buildingSheet(info.building);
    case 'node':
      return nodeSheet(info.node);
  }
}

function card(u: UnitCard): string {
  return `
    <button class="sel-card act-${u.activity}" data-unit-id="${u.id}" title="${u.name}: ${u.activityLabel}">
      <span class="sel-portrait">${workerPortrait(u.teamColor)}</span>
      <span class="sel-badge">${activityIcon(u.activity)}</span>
      <span class="sel-name">${u.name}</span>
      ${miniBar(u.cargo, u.capacity)}
    </button>`;
}

function unitSheet(u: UnitDetail): string {
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${workerPortrait(u.teamColor)}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${u.name}</h3><span class="sel-role">${u.role}</span></div>
        <div class="sel-activity act-${u.activity}">${activityIcon(u.activity)}<span>${u.activityLabel}</span></div>
        ${bar('Carrying', u.cargo, u.capacity, WOOD_ICON)}
        ${u.workplace ? `<div class="sel-line">Working at <b>${u.workplace}</b></div>` : ''}
        ${stats(u.stats)}
      </div>
    </div>`;
}

function buildingSheet(b: BuildingDetail): string {
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${townHallIcon(b.teamColor)}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${b.name}</h3><span class="sel-role">Level ${b.level}</span></div>
        <div class="sel-line muted">${b.description}</div>
        ${stats(b.stats)}
      </div>
    </div>`;
}

const NODE_LOOK: Record<ResourceType, { portrait: string; icon: string; role: string; bar: string }> = {
  wood: { portrait: TREE_ICON, icon: WOOD_ICON, role: 'Tree', bar: 'Wood left' },
  stone: { portrait: STONE_NODE_ICON, icon: STONE_ICON, role: 'Stone', bar: 'Stone left' },
};

function nodeSheet(n: NodeDetail): string {
  const look = NODE_LOOK[n.resource];
  const who = !n.gatherable
    ? 'Quarrying comes later: workers can’t gather stone yet.'
    : n.gatherers === 0
      ? 'Nobody is gathering here. Disappears when empty.'
      : `${n.gatherers} worker${n.gatherers === 1 ? '' : 's'} gathering. Disappears when empty.`;
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${look.portrait}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${n.name}</h3><span class="sel-role">${look.role}</span></div>
        ${bar(look.bar, n.amount, n.max, look.icon)}
        <div class="sel-line muted">${who}</div>
      </div>
    </div>`;
}

function bar(label: string, value: number, max: number, icon: string): string {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return `
    <div class="sel-bar">
      <span class="sel-bar-label">${icon}${label}</span>
      <span class="sel-bar-track"><span class="sel-bar-fill" style="width:${pct}%"></span></span>
      <span class="sel-bar-value">${value} / ${max}</span>
    </div>`;
}

function miniBar(value: number, max: number): string {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return `<span class="sel-mini"><span style="width:${pct}%"></span></span>`;
}

function stats(list: readonly Stat[]): string {
  return `<dl class="sel-stats">${list.map((s) => `<div><dt>${s.label}</dt><dd>${s.value}</dd></div>`).join('')}</dl>`;
}
