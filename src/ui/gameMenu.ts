/**
 * The game menu (Esc with nothing else to close, F10, or the ☰ button):
 * the pause screen every strategy game has. Resume, Settings (graphics,
 * interface size, camera, hover cards, FPS meter), Controls, Restart.
 * The game pauses while it is open. Reads and reports; the game applies.
 */
import { PAN_SPEEDS, type PanSpeed, type PlayerSettings, UI_SCALES } from './settings';

export interface GameMenuEvents {
  onClose: () => void;
  onRestart: () => void;
  onSettings: (s: PlayerSettings) => void;
  /** A graphics preset id from `GameMenuState.graphicsOptions`. */
  onGraphics: (id: string) => void;
  onFps: (on: boolean) => void;
}

export interface GameMenuState {
  settings: PlayerSettings;
  graphics: string;
  graphicsOptions: readonly { id: string; label: string; note: string }[];
  fps: boolean;
}

type Page = 'main' | 'settings' | 'controls' | 'restart';

const PAN_LABELS: Record<PanSpeed, string> = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };

export class GameMenu {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private page: Page = 'main';
  private state: GameMenuState | null = null;

  constructor(
    private readonly events: GameMenuEvents,
    private readonly controlsHtml: string,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'game-menu hidden';
    this.root.innerHTML = `<div class="game-menu-window" role="dialog" aria-label="Game menu"><div class="gm-body"></div></div>`;
    this.body = this.root.querySelector('.gm-body') as HTMLElement;
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  open(state: GameMenuState): void {
    this.state = state;
    this.page = 'main';
    this.root.classList.remove('hidden');
    this.draw();
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  /** Shows a page by name (dev links: `?menu=settings`); unknown names stay on the main page. */
  showPage(name: string): void {
    if (name === 'settings' || name === 'controls' || name === 'restart') this.page = name;
    this.draw();
  }

  /** Esc: a sub-page goes back to the main page; the main page closes. */
  back(): void {
    if (this.page !== 'main') {
      this.page = 'main';
      this.draw();
    } else this.events.onClose();
  }

  private draw(): void {
    const s = this.state;
    if (!s) return;
    this.body.innerHTML =
      this.page === 'main'
        ? mainHtml()
        : this.page === 'settings'
          ? settingsHtml(s)
          : this.page === 'controls'
            ? `${headHtml('Controls')}<div class="gm-scroll gm-controls">${this.controlsHtml}</div>${backHtml()}`
            : restartHtml();
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target === this.root) {
      this.events.onClose();
      return;
    }
    const btn = target.closest<HTMLElement>('[data-gm]');
    if (!btn || !this.state) return;
    const [action, value] = (btn.dataset['gm'] ?? '').split(':');
    const s = this.state;
    switch (action) {
      case 'resume':
        this.events.onClose();
        return;
      case 'page':
        this.page = (value as Page | undefined) ?? 'main';
        break;
      case 'restart':
        this.events.onRestart();
        return;
      case 'gfx':
        s.graphics = value ?? s.graphics;
        this.events.onGraphics(s.graphics);
        break;
      case 'fps':
        s.fps = value === '1';
        this.events.onFps(s.fps);
        break;
      case 'scale':
        this.setSettings({ ...s.settings, uiScale: Number(value) });
        break;
      case 'edge':
        this.setSettings({ ...s.settings, edgePan: value === '1' });
        break;
      case 'pan':
        this.setSettings({ ...s.settings, panSpeed: value as PanSpeed });
        break;
      case 'tips':
        this.setSettings({ ...s.settings, tooltips: value === '1' });
        break;
    }
    this.draw();
  }

  private setSettings(next: PlayerSettings): void {
    if (!this.state) return;
    this.state.settings = next;
    this.events.onSettings(next);
  }
}

function headHtml(title: string): string {
  return `<div class="gm-head"><span class="gm-rule"></span><h2>${title}</h2><span class="gm-rule"></span></div>`;
}

function backHtml(): string {
  return `<div class="gm-foot"><button class="gm-btn" data-gm="page:main">Back <kbd>Esc</kbd></button></div>`;
}

function mainHtml(): string {
  return `${headHtml('Game Paused')}
    <div class="gm-list">
      <button class="gm-btn gm-primary" data-gm="resume">Resume <kbd>Esc</kbd></button>
      <button class="gm-btn" data-gm="page:settings">Settings</button>
      <button class="gm-btn" data-gm="page:controls">Controls</button>
      <a class="gm-btn" href="/lab.html" target="_blank">Design Lab</a>
      <span class="gm-gap"></span>
      <button class="gm-btn gm-danger" data-gm="page:restart">Restart</button>
    </div>`;
}

function restartHtml(): string {
  return `${headHtml('Restart?')}
    <p class="gm-text">Start a new game? This town and everything in it will be lost.</p>
    <div class="gm-row-btns">
      <button class="gm-btn" data-gm="page:main">Keep playing</button>
      <button class="gm-btn gm-danger" data-gm="restart">Restart</button>
    </div>`;
}

/** A row of choices, like a lever with marked positions; the current one is pressed in. */
function choice(
  label: string,
  items: readonly { gm: string; text: string; on: boolean; tip?: string }[],
): string {
  return `<div class="gm-setting"><span class="gm-label">${label}</span><span class="gm-seg">${items
    .map(
      (i) =>
        `<button class="${i.on ? 'on' : ''}" data-gm="${i.gm}"${i.tip ? ` title="${i.tip}"` : ''}>${i.text}</button>`,
    )
    .join('')}</span></div>`;
}

function onOff(label: string, gm: string, on: boolean): string {
  return choice(label, [
    { gm: `${gm}:1`, text: 'On', on },
    { gm: `${gm}:0`, text: 'Off', on: !on },
  ]);
}

function settingsHtml(s: GameMenuState): string {
  const set = s.settings;
  return `${headHtml('Settings')}
    <div class="gm-scroll">
      <div class="gm-section">Graphics</div>
      ${choice(
        'Quality',
        s.graphicsOptions.map((g) => ({
          gm: `gfx:${g.id}`,
          text: g.label,
          on: s.graphics === g.id,
          tip: g.note,
        })),
      )}
      ${onOff('FPS meter', 'fps', s.fps)}
      <div class="gm-section">Interface</div>
      ${choice(
        'Panel size',
        UI_SCALES.map((v) => ({ gm: `scale:${v}`, text: `${Math.round(v * 100)}%`, on: set.uiScale === v })),
      )}
      ${onOff('Hover cards', 'tips', set.tooltips)}
      <div class="gm-section">Camera</div>
      ${onOff('Screen-edge panning', 'edge', set.edgePan)}
      ${choice(
        'Pan speed',
        PAN_SPEEDS.map((p) => ({ gm: `pan:${p}`, text: PAN_LABELS[p], on: set.panSpeed === p })),
      )}
    </div>
    ${backHtml()}`;
}
