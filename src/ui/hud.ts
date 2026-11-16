/**
 * DOM overlay: compact resource bar, Build tab, selection panel, help (hidden
 * until asked for), debug readout, box-select rectangle and floating
 * "+10 wood" popups. Reads state, never mutates the World.
 */
import type { ScreenRect } from '../input/picking';
import { RESOURCE_TYPES } from '../sim/config';
import type { TechId } from '../sim/tech';
import type { BuildingKind, Cost, ResourceType, RouteMode } from '../sim/types';
import { type BuildOffer, Dock, type ResearchView } from './dock';
import { formatGameTime, resourceName } from './describe';
import { POP_ICON, RESOURCE_ICONS, ROUTE_DIRECT_ICON, ROUTE_FAST_ICON } from './icons';
import type { SelectionInfo } from './selectionInfo';
import { type PanelAction, SelectionPanel } from './selectionPanel';

export interface ResourceReading {
  amount: number;
  capacity: number;
}

export interface HudState {
  resources: Record<ResourceType, ResourceReading>;
  gameSeconds: number;
  speed: number;
  paused: boolean;
  selection: SelectionInfo;
  buildOffers: readonly BuildOffer[];
  /** The building being placed, if any. */
  placing: BuildingKind | null;
  teamColor: string;
  population: { used: number; cap: number };
  research: ResearchView;
  route: RouteMode;
}

export interface HudEvents {
  onUnitCard: (id: number, shift: boolean) => void;
  onAction: (action: PanelAction) => void;
  onBuildPick: (kind: BuildingKind) => void;
  onDevGive: (resources: Cost) => void;
  onResearch: (tech: TechId) => void;
  onCancelResearch: () => void;
  onRouteToggle: () => void;
}

const HELP_HTML = `
  <h3>Controls</h3>
  <dl>
    <dt>Left click / drag</dt><dd>Select / box-select</dd>
    <dt>Double-click</dt><dd>Select all of that kind on screen</dd>
    <dt>Right click</dt><dd>Gather, build, train at a workshop, or move</dd>
    <dt>G</dt><dd>Route: fastest (roads) or direct (straight line) for move orders</dd>
    <dt>B</dt><dd>Build tab · click to place a blueprint, right-click it with workers to build</dd>
    <dt>T</dt><dd>Research tab</dd>
    <dt>WASD / edges</dt><dd>Pan</dd>
    <dt>Wheel</dt><dd>Zoom</dd>
    <dt>Middle drag / Q E R F</dt><dd>Rotate and tilt</dd>
    <dt>H</dt><dd>Back to the town hall</dd>
    <dt>X · Esc</dt><dd>Stop · deselect</dd>
    <dt>Space · + / −</dt><dd>Pause · game speed</dd>
    <dt>F1 · \` · N</dt><dd>Help · debug · walkability map</dd>
  </dl>`;

export class Hud {
  private readonly root: HTMLElement;
  private readonly resourceEls = new Map<
    ResourceType,
    { box: HTMLElement; value: HTMLElement; cap: HTMLElement }
  >();
  private readonly popBox: HTMLElement;
  private readonly popValue: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly speedLabel: HTMLElement;
  private readonly help: HTMLElement;
  private readonly debug: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly selectBox: HTMLElement;
  private readonly floaters: HTMLElement;
  private readonly selectionPanel: SelectionPanel;
  readonly dock: Dock;
  private readonly routeBtn: HTMLElement;
  private routeShown: RouteMode | null = null;

  /** @param devTools show the Dev tab (dev builds only) */
  constructor(container: HTMLElement, events: HudEvents, devTools = false) {
    this.root = el('div', 'hud');
    this.root.innerHTML = `
      <div class="hud-top">
        ${RESOURCE_TYPES.map(
          (r) =>
            `<div class="hud-resource" data-ref="${r}Box">${RESOURCE_ICONS[r]}<span class="hud-value" data-ref="${r}">0</span><span class="hud-cap" data-ref="${r}Cap"></span></div>`,
        ).join('')}
        <div class="hud-resource" data-ref="popBox">${POP_ICON}<span class="hud-value" data-ref="pop">0</span></div>
        <div class="hud-spacer"></div>
        <button class="hud-btn hud-route" data-ref="route" title="Route (G)"></button>
        <div class="hud-speed" data-ref="speed"></div>
        <div class="hud-clock" data-ref="clock">0:00</div>
        <a class="hud-btn" href="/lab.html" target="_blank" title="Design Lab: pick models and styles">Lab</a>
        <button class="hud-btn" data-ref="helpBtn" title="Help (F1)">?</button>
      </div>
      <div class="hud-help hidden" data-ref="help">${HELP_HTML}</div>
      <div class="hud-hint hidden" data-ref="hint"></div>
      <pre class="hud-debug hidden" data-ref="debug"></pre>
      <div class="hud-legend hidden" data-ref="legend"></div>
      <div class="hud-select-box hidden" data-ref="box"></div>
      <div class="hud-floaters" data-ref="floaters"></div>
      <div class="hud-toasts" data-ref="toasts"></div>
    `;
    this.selectionPanel = new SelectionPanel({ onUnitCard: events.onUnitCard, onAction: events.onAction });
    this.dock = new Dock(
      {
        onBuildPick: events.onBuildPick,
        onDevGive: events.onDevGive,
        onResearch: events.onResearch,
        onCancelResearch: events.onCancelResearch,
      },
      devTools,
    );
    this.root.append(this.selectionPanel.root, this.dock.root);
    container.appendChild(this.root);

    for (const r of RESOURCE_TYPES)
      this.resourceEls.set(r, { box: this.ref(`${r}Box`), value: this.ref(r), cap: this.ref(`${r}Cap`) });
    this.popBox = this.ref('popBox');
    this.popValue = this.ref('pop');
    this.toasts = this.ref('toasts');
    this.clock = this.ref('clock');
    this.speedLabel = this.ref('speed');
    this.help = this.ref('help');
    this.debug = this.ref('debug');
    this.legend = this.ref('legend');
    this.hint = this.ref('hint');
    this.selectBox = this.ref('box');
    this.floaters = this.ref('floaters');
    this.ref('helpBtn').addEventListener('click', () => this.toggleHelp());
    this.routeBtn = this.ref('route');
    this.routeBtn.addEventListener('click', () => events.onRouteToggle());
  }

  update(state: HudState): void {
    for (const [r, els] of this.resourceEls) {
      const { amount, capacity } = state.resources[r];
      setText(els.value, String(amount));
      setText(els.cap, `/${capacity}`);
      els.box.title = `${resourceName(r)}: ${amount} stored, room for ${capacity}`;
      els.box.classList.toggle('full', capacity > 0 && amount >= capacity);
    }
    const { used, cap } = state.population;
    setText(this.popValue, `${used}/${cap}`);
    this.popBox.title = `Population: ${used} of ${cap} (units plus those in training queues)`;
    this.popBox.classList.toggle('full', used >= cap);
    setText(this.clock, formatGameTime(state.gameSeconds));
    setText(this.speedLabel, state.paused ? 'Paused' : state.speed === 1 ? '' : `×${state.speed}`);
    this.speedLabel.classList.toggle('paused', state.paused);
    this.selectionPanel.render(state.selection);
    this.dock.render(state);
    if (this.routeShown !== state.route) {
      this.routeShown = state.route;
      const fast = state.route === 'fastest';
      this.routeBtn.innerHTML = `${fast ? ROUTE_FAST_ICON : ROUTE_DIRECT_ICON}<span>${fast ? 'Fastest' : 'Direct'}</span>`;
      this.routeBtn.title = fast
        ? 'Move orders take the quickest way (roads, around slow ground). Click or G: walk straight instead.'
        : 'Move orders walk the shortest way, ignoring roads and slow ground. Click or G: take the quickest way.';
    }
    this.hint.classList.toggle('hidden', state.placing === null);
    setText(
      this.hint,
      state.placing ? 'Click to place · Shift-click to place more · Right-click or Esc to cancel' : '',
    );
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

  /** A short popup that floats up from a screen position and fades out. */
  floatText(x: number, y: number, html: string): void {
    const node = el('div', 'hud-floater');
    node.innerHTML = html;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.addEventListener('animationend', () => node.remove());
    this.floaters.appendChild(node);
  }

  /** A short message at the top of the screen that fades out by itself. */
  notify(html: string): void {
    const node = el('div', 'hud-toast');
    node.innerHTML = html;
    node.addEventListener('animationend', () => node.remove());
    this.toasts.appendChild(node);
  }

  resourcePopup(x: number, y: number, resource: ResourceType, amount: number): void {
    this.floatText(x, y, `+${amount} ${RESOURCE_ICONS[resource]}`);
  }

  toggleHelp(): void {
    this.help.classList.toggle('hidden');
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
