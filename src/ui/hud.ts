/**
 * DOM overlay: resource bar, selection panel, help, debug readout,
 * box-select rectangle and floating "+10 wood" popups.
 * Reads state, never mutates the World.
 */
import type { ScreenRect } from '../input/picking';
import { RESOURCE_TYPES } from '../sim/config';
import type { ResourceType } from '../sim/types';
import { formatGameTime } from './describe';
import { STONE_ICON, WOOD_ICON } from './icons';
import type { SelectionInfo } from './selectionInfo';
import { SelectionPanel, type SelectionPanelEvents } from './selectionPanel';

export const RESOURCE_ICONS: Record<ResourceType, string> = { wood: WOOD_ICON, stone: STONE_ICON };
const RESOURCE_LABELS: Record<ResourceType, string> = { wood: 'Wood', stone: 'Stone' };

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
}

const HELP_HTML = `
  <h3>Controls</h3>
  <dl>
    <dt>Left click</dt><dd>Select a worker, building, tree or stone</dd>
    <dt>Drag</dt><dd>Box-select workers</dd>
    <dt>Double-click</dt><dd>Select all workers on screen</dd>
    <dt>Right click tree</dt><dd>Gather wood</dd>
    <dt>Right click ground</dt><dd>Move (walks around obstacles, crosses rivers at fords)</dd>
    <dt>WASD / arrows / edges</dt><dd>Pan camera</dd>
    <dt>Wheel</dt><dd>Zoom</dd>
    <dt>Middle drag ↔ / Q E</dt><dd>Rotate camera</dd>
    <dt>Middle drag ↕ / R F</dt><dd>Tilt: ground level ↔ top-down</dd>
    <dt>H</dt><dd>Jump to town hall (resets tilt)</dd>
    <dt>Minimap click / drag</dt><dd>Move the camera there</dd>
    <dt>Minimap right click</dt><dd>Send selected workers there</dd>
    <dt>X</dt><dd>Stop</dd>
    <dt>Esc</dt><dd>Deselect</dd>
    <dt>Space</dt><dd>Pause</dd>
    <dt>+ / −</dt><dd>Game speed</dd>
    <dt>F1</dt><dd>Toggle this help</dd>
    <dt>\` (backquote)</dt><dd>Debug overlay</dd>
    <dt>N</dt><dd>Walkability map (dev check; shows a color key)</dd>
  </dl>`;

export class Hud {
  private readonly root: HTMLElement;
  private readonly resourceEls = new Map<
    ResourceType,
    { box: HTMLElement; value: HTMLElement; cap: HTMLElement }
  >();
  private readonly toasts: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly speedLabel: HTMLElement;
  private readonly help: HTMLElement;
  private readonly debug: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly selectBox: HTMLElement;
  private readonly floaters: HTMLElement;
  private readonly selectionPanel: SelectionPanel;

  constructor(container: HTMLElement, events: SelectionPanelEvents) {
    this.root = el('div', 'hud');
    this.root.innerHTML = `
      <div class="hud-top">
        ${RESOURCE_TYPES.map(
          (r) =>
            `<div class="hud-resource" data-ref="${r}Box" title="${RESOURCE_LABELS[r]} (stored / storage capacity)">${RESOURCE_ICONS[r]}<span class="hud-value" data-ref="${r}">0</span><span class="hud-cap" data-ref="${r}Cap"></span></div>`,
        ).join('')}
        <div class="hud-spacer"></div>
        <a class="hud-link" href="/lab.html" target="_blank" title="Pick models and styles">Design Lab ↗</a>
        <div class="hud-clock" data-ref="clock">0:00</div>
        <div class="hud-speed" data-ref="speed"></div>
        <button class="hud-help-btn" data-ref="helpBtn" title="Help (F1)">?</button>
      </div>
      <div class="hud-help" data-ref="help">${HELP_HTML}</div>
      <pre class="hud-debug hidden" data-ref="debug"></pre>
      <div class="hud-legend hidden" data-ref="legend"></div>
      <div class="hud-select-box hidden" data-ref="box"></div>
      <div class="hud-floaters" data-ref="floaters"></div>
      <div class="hud-toasts" data-ref="toasts"></div>
    `;
    this.selectionPanel = new SelectionPanel(events);
    this.root.appendChild(this.selectionPanel.root);
    container.appendChild(this.root);

    for (const r of RESOURCE_TYPES) {
      this.resourceEls.set(r, { box: this.ref(`${r}Box`), value: this.ref(r), cap: this.ref(`${r}Cap`) });
    }
    this.toasts = this.ref('toasts');
    this.clock = this.ref('clock');
    this.speedLabel = this.ref('speed');
    this.help = this.ref('help');
    this.debug = this.ref('debug');
    this.legend = this.ref('legend');
    this.selectBox = this.ref('box');
    this.floaters = this.ref('floaters');
    this.ref('helpBtn').addEventListener('click', () => this.toggleHelp());
  }

  update(state: HudState): void {
    for (const [r, els] of this.resourceEls) {
      const { amount, capacity } = state.resources[r];
      setText(els.value, String(amount));
      setText(els.cap, `/ ${capacity}`);
      els.box.classList.toggle('full', amount >= capacity);
    }
    setText(this.clock, formatGameTime(state.gameSeconds));
    setText(this.speedLabel, state.paused ? 'Paused' : state.speed === 1 ? '' : `×${state.speed}`);
    this.speedLabel.classList.toggle('paused', state.paused);
    this.selectionPanel.render(state.selection);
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

  woodPopup(x: number, y: number, amount: number): void {
    this.floatText(x, y, `+${amount} ${WOOD_ICON}`);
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
