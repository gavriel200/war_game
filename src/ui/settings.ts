/**
 * Player settings from the game menu (ui/gameMenu.ts): how the interface and
 * camera behave, kept per browser. Graphics quality and the FPS meter keep
 * their own older storage keys (game/game.ts); everything new lives here.
 */

export type PanSpeed = 'slow' | 'normal' | 'fast';

export interface PlayerSettings {
  /** Size of the HUD panels (1 = as designed). */
  readonly uiScale: number;
  /** Pan when the mouse touches a screen edge. */
  readonly edgePan: boolean;
  readonly panSpeed: PanSpeed;
  /** Hover cards on buttons and cards. */
  readonly tooltips: boolean;
  /** UI sounds' volume (0 silent – 1). */
  readonly volume: number;
  /** Background music's volume (0 off – 1). */
  readonly music: number;
  /** The light goes round a day and a night (render only). */
  readonly dayNight: boolean;
  /** The welcome card, First steps and Next, and first-time tips (user, 2026-12-28: an option
   * "to have it or not; if you played already then no need"). */
  readonly newPlayerHelp: boolean;
}

export const UI_SCALES: readonly number[] = [0.85, 1, 1.15, 1.3];
export const VOLUMES: readonly number[] = [0, 0.25, 0.5, 1];
export const PAN_SPEEDS: readonly PanSpeed[] = ['slow', 'normal', 'fast'];
export const PAN_SPEED_FACTOR: Record<PanSpeed, number> = { slow: 0.6, normal: 1, fast: 1.6 };

export const DEFAULT_SETTINGS: PlayerSettings = {
  uiScale: 1,
  edgePan: true,
  panSpeed: 'normal',
  tooltips: true,
  volume: 0.5,
  music: 0.5,
  dayNight: false,
  newPlayerHelp: true,
};

const KEY = 'war-game.settings';

/** Reads saved settings, falling back field by field to the defaults (old or broken saves). */
export function parseSettings(raw: string | null): PlayerSettings {
  if (!raw) return DEFAULT_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
  const d = data as Record<string, unknown>;
  const uiScale = typeof d['uiScale'] === 'number' && UI_SCALES.includes(d['uiScale']) ? d['uiScale'] : 1;
  const panSpeed = PAN_SPEEDS.find((p) => p === d['panSpeed']) ?? DEFAULT_SETTINGS.panSpeed;
  return {
    uiScale,
    edgePan: typeof d['edgePan'] === 'boolean' ? d['edgePan'] : DEFAULT_SETTINGS.edgePan,
    panSpeed,
    tooltips: typeof d['tooltips'] === 'boolean' ? d['tooltips'] : DEFAULT_SETTINGS.tooltips,
    dayNight: typeof d['dayNight'] === 'boolean' ? d['dayNight'] : DEFAULT_SETTINGS.dayNight,
    newPlayerHelp:
      typeof d['newPlayerHelp'] === 'boolean' ? d['newPlayerHelp'] : DEFAULT_SETTINGS.newPlayerHelp,
    volume:
      typeof d['volume'] === 'number' && VOLUMES.includes(d['volume'])
        ? d['volume']
        : DEFAULT_SETTINGS.volume,
    music:
      typeof d['music'] === 'number' && VOLUMES.includes(d['music']) ? d['music'] : DEFAULT_SETTINGS.music,
  };
}

export function loadSettings(): PlayerSettings {
  try {
    return parseSettings(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: PlayerSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage blocked: the settings last for this visit only.
  }
}
