/**
 * DOM overlay: resource bar, selection panel, help, debug readout,
 * box-select rectangle and floating "+10 wood" popups.
 * Reads state, never mutates the World.
 */
import type { ScreenRect } from '../input/picking';
import { formatGameTime } from './describe';
import { WOOD_ICON } from './icons';
import type { SelectionInfo } from './selectionInfo';
import { SelectionPanel, type SelectionPanelEvents } from './selectionPanel';

export interface HudState {
  wood: number;
  woodCapacity: number;
  gameSeconds: number;
  speed: number;
  paused: boolean;
  selection: SelectionInfo;
}

const HELP_HTML = `
  <h3>Controls</h3>
  <dl>
    <dt>Left click</dt><dd>Select a worker, the town hall or a tree</dd>
    <dt>Drag</dt><dd>Box-select workers</dd>
    <dt>Double-click</dt><dd>Select all workers on screen</dd>
    <dt>Right click tree</dt><dd>Gather wood</dd>
    <dt>Right click ground</dt><dd>Move</dd>
    <dt>WASD / arrows / edges</dt><dd>Pan camera</dd>
    <dt>Wheel</dt><dd>Zoom</dd>
    <dt>Middle drag ↔ / Q E</dt><dd>Rotate camera</dd>
    <dt>Middle drag ↕ / R F</dt><dd>Tilt: ground level ↔ top-down</dd>
    <dt>H</dt><dd>Jump to town hall (resets tilt)</dd>
    <dt>X</dt><dd>Stop</dd>
    <dt>Esc</dt><dd>Deselect</dd>
    <dt>Space</dt><dd>Pause</dd>
    <dt>+ / −</dt><dd>Game speed</dd>
    <dt>F1</dt><dd>Toggle this help</dd>
    <dt>\` (backquote)</dt><dd>Debug overlay</dd>
  </dl>`;

export class Hud {
  private readonly root: HTMLElement;
  private readonly woodValue: HTMLElement;
  private readonly woodCap: HTMLElement;
  private readonly woodBox: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly speedLabel: HTMLElement;
  private readonly help: HTMLElement;
  private readonly debug: HTMLElement;
  private readonly selectBox: HTMLElement;
  private readonly floaters: HTMLElement;
  private readonly selectionPanel: SelectionPanel;

  constructor(container: HTMLElement, events: SelectionPanelEvents) {
    this.root = el('div', 'hud');
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-resource" data-ref="woodBox" title="Wood (stored / storage capacity)">${WOOD_ICON}<span class="hud-value" data-ref="wood">0</span><span class="hud-cap" data-ref="woodCap"></span></div>
        <div class="hud-spacer"></div>
        <a class="hud-link" href="/lab.html" target="_blank" title="Pick models and styles">Design Lab ↗</a>
        <div class="hud-clock" data-ref="clock">0:00</div>
        <div class="hud-speed" data-ref="speed"></div>
        <button class="hud-help-btn" data-ref="helpBtn" title="Help (F1)">?</button>
      </div>
      <div class="hud-help" data-ref="help">${HELP_HTML}</div>
      <pre class="hud-debug hidden" data-ref="debug"></pre>
      <div class="hud-select-box hidden" data-ref="box"></div>
      <div class="hud-floaters" data-ref="floaters"></div>
      <div class="hud-toasts" data-ref="toasts"></div>
    `;
    this.selectionPanel = new SelectionPanel(events);
    this.root.appendChild(this.selectionPanel.root);
    container.appendChild(this.root);

    this.woodValue = this.ref('wood');
    this.woodCap = this.ref('woodCap');
    this.woodBox = this.ref('woodBox');
    this.toasts = this.ref('toasts');
    this.clock = this.ref('clock');
    this.speedLabel = this.ref('speed');
    this.help = this.ref('help');
    this.debug = this.ref('debug');
    this.selectBox = this.ref('box');
    this.floaters = this.ref('floaters');
    this.ref('helpBtn').addEventListener('click', () => this.toggleHelp());
  }

  update(state: HudState): void {
    setText(this.woodValue, String(state.wood));
    setText(this.woodCap, `/ ${state.woodCapacity}`);
    this.woodBox.classList.toggle('full', state.wood >= state.woodCapacity);
    setText(this.clock, formatGameTime(state.gameSeconds));
    setText(this.speedLabel, state.paused ? 'Paused' : state.speed === 1 ? '' : `×${state.speed}`);
    this.speedLabel.classList.toggle('paused', state.paused);
    this.selectionPanel.render(state.selection);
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
