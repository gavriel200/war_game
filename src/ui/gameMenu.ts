/**
 * The game menu (Esc with nothing else to close, F10, or the ☰ button):
 * the pause screen every strategy game has. Resume, Settings (graphics,
 * interface size, camera, hover cards, FPS meter), Controls, and New game
 * (choose your arms: color, banner, symbol; the old Restart).
 * The game pauses while it is open. Reads and reports; the game applies.
 */
import { type PlayerArms, SYMBOL_SIZES, SYMBOL_TINTS, TEAM_COLORS } from './arms';
import { isRaidChoice, RAID_CHOICES, type RaidChoice } from './raidChoice';
import { PAN_SPEEDS, type PanSpeed, type PlayerSettings, UI_SCALES, VOLUMES } from './settings';

export interface GameMenuEvents {
  onClose: () => void;
  /** Start a new game with these arms and raids. */
  onNewGame: (arms: PlayerArms, raids: RaidChoice) => void;
  /** The New game page's choice changed: the game redraws the preview and symbol icons for it. */
  armsMenu: (arms: PlayerArms) => ArmsMenu;
  onSettings: (s: PlayerSettings) => void;
  /** A graphics preset id from `GameMenuState.graphicsOptions`. */
  onGraphics: (id: string) => void;
  onFps: (on: boolean) => void;
  /** Save the game: over the save `id`, or as a new one (null). */
  onSave: (id: string | null) => void;
  /** Load the save `id` (the page reloads into it). */
  onLoad: (id: string) => void;
  onDeleteSave: (id: string) => void;
}

/** A save as the menu lists it. */
export interface SaveRow {
  id: string;
  kind: 'manual' | 'quick' | 'auto';
  name: string;
  savedAt: number;
  gameSeconds: number;
}

export interface GameMenuState {
  settings: PlayerSettings;
  graphics: string;
  graphicsOptions: readonly { id: string; label: string; note: string }[];
  fps: boolean;
  arms: ArmsMenu;
  /** When the new game's first raid comes. */
  raids: RaidChoice;
  /** The saves, newest first (null while they are being read). */
  saves: readonly SaveRow[] | null;
}

/** The New game page: the arms being chosen, with pictures the game paints. */
export interface ArmsMenu {
  readonly arms: PlayerArms;
  readonly flags: readonly { id: string; name: string }[];
  /** Symbols with an icon (data URL) on the chosen color. */
  readonly symbols: readonly { id: string; name: string; icon: string }[];
  /** Field patterns, each pictured on the chosen banner (data URL). */
  readonly patterns: readonly { id: string; name: string; icon: string }[];
  /** Where the symbol can sit on the banner. */
  readonly places: readonly { id: string; name: string }[];
  /** The chosen banner laid flat (data URL; '' if it has no cloth). */
  readonly preview: string;
  /** First launch: no game to lose yet, so no warning and no "Keep playing". */
  readonly first: boolean;
}

type Page = 'main' | 'settings' | 'controls' | 'newgame' | 'save' | 'load';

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

  /** The saves were read (or changed): the save and load pages list them. */
  setSaves(saves: readonly SaveRow[]): void {
    if (!this.state) return;
    this.state.saves = saves;
    if (this.isOpen) this.draw();
  }

  /** Shows a page by name (dev links: `?menu=settings`); unknown names stay on the main page. */
  showPage(name: string): void {
    if (
      name === 'settings' ||
      name === 'controls' ||
      name === 'newgame' ||
      name === 'save' ||
      name === 'load'
    )
      this.page = name;
    else if (name === 'restart') this.page = 'newgame';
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
            : this.page === 'save' || this.page === 'load'
              ? savesHtml(this.page, s.saves)
              : newGameHtml(s.arms, s.raids);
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
      case 'newgame':
        this.events.onNewGame(s.arms.arms, s.raids);
        return;
      case 'save':
        this.events.onSave(value ? value : null);
        return;
      case 'load':
        if (value) this.events.onLoad(value);
        return;
      case 'delsave':
        if (value) this.events.onDeleteSave(value);
        return;
      case 'raids':
        if (isRaidChoice(value)) s.raids = value;
        break;
      case 'armscolor':
        s.arms = this.events.armsMenu({ ...s.arms.arms, color: Number(value) });
        break;
      case 'armsflag':
        s.arms = this.events.armsMenu({ ...s.arms.arms, flag: value ?? '' });
        break;
      case 'armspat':
        s.arms = this.events.armsMenu({ ...s.arms.arms, pattern: value ?? 'own' });
        break;
      case 'armssym':
        s.arms = this.events.armsMenu({ ...s.arms.arms, symbol: value ?? 'own' });
        break;
      case 'armstint':
        s.arms = this.events.armsMenu({
          ...s.arms.arms,
          symbolTint: value === 'auto' || value === undefined ? null : Number(value),
        });
        break;
      case 'armsplace':
        s.arms = this.events.armsMenu({ ...s.arms.arms, symbolPlace: value ?? 'own' });
        break;
      case 'armssize':
        s.arms = this.events.armsMenu({ ...s.arms.arms, symbolSize: Number(value) || 1 });
        break;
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
      case 'newhelp':
        this.setSettings({ ...s.settings, newPlayerHelp: value === '1' });
        break;
      case 'daynight':
        this.setSettings({ ...s.settings, dayNight: value === '1' });
        break;
      case 'vol':
        this.setSettings({ ...s.settings, volume: Number(value) });
        break;
      case 'music':
        this.setSettings({ ...s.settings, music: Number(value) });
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
      <button class="gm-btn" data-gm="page:save">Save game <kbd>F6</kbd></button>
      <button class="gm-btn" data-gm="page:load">Load game</button>
      <button class="gm-btn" data-gm="page:settings">Settings</button>
      <button class="gm-btn" data-gm="page:controls">Controls</button>
      <a class="gm-btn" href="/lab.html" target="_blank">Design Lab ↗</a>
      <a class="gm-btn" href="/questions.html" target="_blank">Questions ↗</a>
      <a class="gm-btn" href="/trials.html" target="_blank">Defense Trials ↗</a>
      <span class="gm-gap"></span>
      <button class="gm-btn gm-danger" data-gm="page:newgame">New game</button>
    </div>`;
}

const SAVE_KIND: Record<SaveRow['kind'], string> = { manual: '', quick: 'Quick save', auto: 'Autosave' };

/** "14:05" of game time, or "1:14:05". */
function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** When it was saved, in this browser's words ("today 18:04", "3 Jan 09:12"). */
function when(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString()
    ? `today ${time}`
    : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${time}`;
}

/** Save game: a new save or over one of yours. Load game: every save, quick and auto too. */
function savesHtml(page: 'save' | 'load', saves: readonly SaveRow[] | null): string {
  const list = (saves ?? []).filter((r) => page === 'load' || r.kind === 'manual');
  const rows = list
    .map((r) => {
      const tag = SAVE_KIND[r.kind] ? `<span class="gm-save-tag">${SAVE_KIND[r.kind]}</span>` : '';
      const act =
        page === 'save'
          ? `<button class="gm-btn gm-small" data-gm="save:${r.id}">Save over</button>`
          : `<button class="gm-btn gm-small gm-primary" data-gm="load:${r.id}">Load</button>`;
      return `<div class="gm-save"><div class="gm-save-name">${tag}${r.name}<small>Game time ${clock(r.gameSeconds)} · saved ${when(r.savedAt)}</small></div>${act}<button class="gm-btn gm-small" data-gm="delsave:${r.id}" title="Delete this save">✕</button></div>`;
    })
    .join('');
  const empty =
    saves === null
      ? '<p class="gm-note">Reading your saves…</p>'
      : list.length === 0
        ? `<p class="gm-note">${page === 'save' ? 'No saves yet.' : 'No saves yet: save from this menu or press F6.'}</p>`
        : '';
  const top =
    page === 'save'
      ? '<button class="gm-btn gm-primary" data-gm="save:">Save as a new game</button>'
      : '<p class="gm-note">Loading leaves this game (save it first to keep it).</p>';
  return `${headHtml(page === 'save' ? 'Save game' : 'Load game')}<div class="gm-list">${top}</div><div class="gm-scroll gm-saves">${empty}${rows}</div>${backHtml()}`;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** New game: your color, banner and symbol beside the banner laid out flat, then start. */
function newGameHtml(m: ArmsMenu, raids: RaidChoice): string {
  const a = m.arms;
  const colorName = TEAM_COLORS.find((c) => c.value === a.color)?.name ?? '';
  const swatches = TEAM_COLORS.map(
    (c) =>
      `<button class="gm-swatch ${c.value === a.color ? 'on' : ''}" data-gm="armscolor:${c.value}" title="${c.name}" style="--c:${hex(c.value)}"></button>`,
  ).join('');
  const flags = m.flags
    .map(
      (f) => `<button class="${f.id === a.flag ? 'on' : ''}" data-gm="armsflag:${f.id}">${f.name}</button>`,
    )
    .join('');
  const symbols = m.symbols
    .map(
      (s) =>
        `<button class="gm-symbol ${s.id === a.symbol ? 'on' : ''}" data-gm="armssym:${s.id}" title="${s.name}">${
          s.icon ? `<img src="${s.icon}" alt="">` : '<span class="gm-none">None</span>'
        }</button>`,
    )
    .join('');
  const patterns = m.patterns
    .map(
      (p) =>
        `<button class="gm-symbol gm-pattern ${p.id === a.pattern ? 'on' : ''}" data-gm="armspat:${p.id}" title="${p.name}">${
          p.icon ? `<img src="${p.icon}" alt="">` : `<span>${p.name}</span>`
        }</button>`,
    )
    .join('');
  const tints = SYMBOL_TINTS.map(
    (t) =>
      `<button class="gm-swatch gm-tint ${t.value === a.symbolTint ? 'on' : ''}" data-gm="armstint:${
        t.value === null ? 'auto' : t.value
      }" title="${t.name}" style="--c:${t.value === null ? '#e0b445' : hex(t.value)}"></button>`,
  ).join('');
  const places = m.places
    .map(
      (p) =>
        `<button class="${p.id === a.symbolPlace ? 'on' : ''}" data-gm="armsplace:${p.id}">${p.name}</button>`,
    )
    .join('');
  const sizes = SYMBOL_SIZES.map(
    (z) =>
      `<button class="${z.value === a.symbolSize ? 'on' : ''}" data-gm="armssize:${z.value}">${z.name}</button>`,
  ).join('');
  return `${headHtml(m.first ? 'Your Arms' : 'New Game')}
    <div class="gm-arms">
      <div class="gm-arms-flag">${m.preview ? `<img src="${m.preview}" alt="Your banner">` : ''}<span>${colorName}</span></div>
      <div class="gm-arms-pick gm-scroll">
        <div class="gm-section">Color</div>
        <div class="gm-swatches">${swatches}</div>
        <div class="gm-section">Flag shape</div>
        <div class="gm-chips">${flags}</div>
        <div class="gm-section">Pattern</div>
        <div class="gm-symbols">${patterns}</div>
        <div class="gm-section">Symbol</div>
        <div class="gm-symbols">${symbols}</div>
        <div class="gm-section">Symbol color</div>
        <div class="gm-swatches">${tints}</div>
        <div class="gm-section">Symbol place</div>
        <div class="gm-chips">${places}</div>
        <div class="gm-section">Symbol size</div>
        <div class="gm-chips">${sizes}</div>
      </div>
    </div>
    ${choice(
      'First raid',
      RAID_CHOICES.map((c) => ({ gm: `raids:${c.id}`, text: c.label, on: c.id === raids, tip: c.tip })),
    )}
    <p class="gm-text gm-note">Your color marks your buildings, people and banner.${
      m.first ? '' : ' This town and everything in it will be lost.'
    }</p>
    <div class="gm-row-btns${m.first ? ' gm-one' : ''}">
      ${m.first ? '' : '<button class="gm-btn" data-gm="page:main">Keep playing</button>'}
      <button class="gm-btn ${m.first ? 'gm-primary' : 'gm-danger'}" data-gm="newgame">${m.first ? 'Begin' : 'Start new game'}</button>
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
      ${onOff('Day and night', 'daynight', set.dayNight)}
      <div class="gm-section">Interface</div>
      ${choice(
        'Panel size',
        UI_SCALES.map((v) => ({ gm: `scale:${v}`, text: `${Math.round(v * 100)}%`, on: set.uiScale === v })),
      )}
      ${onOff('Hover cards', 'tips', set.tooltips)}
      ${onOff('Help for new players', 'newhelp', set.newPlayerHelp)}
      ${choice(
        'Sounds',
        VOLUMES.map((v) => ({
          gm: `vol:${v}`,
          text: v === 0 ? 'Off' : `${Math.round(v * 100)}%`,
          on: set.volume === v,
        })),
      )}
      ${choice(
        'Music',
        VOLUMES.map((v) => ({
          gm: `music:${v}`,
          text: v === 0 ? 'Off' : `${Math.round(v * 100)}%`,
          on: set.music === v,
        })),
      )}
      <div class="gm-section">Camera</div>
      ${onOff('Screen-edge panning', 'edge', set.edgePan)}
      ${choice(
        'Pan speed',
        PAN_SPEEDS.map((p) => ({ gm: `pan:${p}`, text: PAN_LABELS[p], on: set.panSpeed === p })),
      )}
    </div>
    ${backHtml()}`;
}
