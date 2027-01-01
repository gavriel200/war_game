/**
 * The player's arms, chosen on the New game page of the game menu (user:
 * "when starting a game allow to choose the flag, have color choice which
 * will be the color of the player: buildings, people and all, and the
 * symbol"). The banner can also change mid-game on the hall's
 * panel; the color only at a new game (it is the player's, in the world).
 * Kept per browser.
 */

export interface PlayerArms {
  /** A base-flag catalog id ('' = the lab's Base Flag pick). */
  readonly flag: string;
  /** Team color, 0xRRGGBB (one of TEAM_COLORS). */
  readonly color: number;
  /** The field's pattern (a flag pattern id, 'own' = the banner's own). */
  readonly pattern: string;
  /** A flag symbol id ('own' = the banner's own, 'none' = no symbol). */
  readonly symbol: string;
  /** The symbol's tincture, 0xRRGGBB, or null = gold (dark on light cloth). */
  readonly symbolTint: number | null;
  /** Where the symbol sits (a place id, 'own' = where the banner puts it). */
  readonly symbolPlace: string;
  /** The symbol's size, 1 = the banner's own. */
  readonly symbolSize: number;
}

/** Tinctures for the symbol (playtest, 2026-12-30: "color of symbol"); null = gold, or dark on light cloth. */
export const SYMBOL_TINTS: readonly { value: number | null; name: string }[] = [
  { value: null, name: 'Gold' },
  { value: 0xf1ece0, name: 'White' },
  { value: 0xc3c7cf, name: 'Silver' },
  { value: 0x2a221c, name: 'Black' },
  { value: 0xb3261e, name: 'Red' },
  { value: 0x2f8a46, name: 'Green' },
  { value: 0x2c4f9e, name: 'Blue' },
];

export const SYMBOL_SIZES: readonly { value: number; name: string }[] = [
  { value: 0.7, name: 'Small' },
  { value: 1, name: 'Normal' },
  { value: 1.3, name: 'Large' },
];

/**
 * Colors a player can take. Crimson is left out: it is the raiders'. Each
 * reads apart from the others on grass and on the strategic map.
 */
export const TEAM_COLORS: readonly { value: number; name: string }[] = [
  { value: 0x3a6fd8, name: 'Royal blue' },
  { value: 0x2f8a46, name: 'Forest green' },
  { value: 0x7d3fb0, name: 'Purple' },
  { value: 0x168a8a, name: 'Teal' },
  { value: 0xd9732a, name: 'Orange' },
  { value: 0xd8b02a, name: 'Saffron' },
  { value: 0xe7e1d2, name: 'Linen white' },
  { value: 0x2b2b30, name: 'Black' },
];

export const DEFAULT_ARMS: PlayerArms = {
  flag: '',
  color: 0x3a6fd8,
  pattern: 'own',
  symbol: 'own',
  symbolTint: null,
  symbolPlace: 'own',
  symbolSize: 1,
};

const KEY = 'war-game.arms';
/** Where the banner alone was kept before arms (the hall panel's switch). */
const OLD_BANNER_KEY = 'war-game.banner';

/** Reads saved arms, field by field falling back to the defaults; `null` = never chosen. */
export function parseArms(raw: string | null, oldBanner: string | null = null): PlayerArms | null {
  if (!raw) return oldBanner ? { ...DEFAULT_ARMS, flag: oldBanner } : null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const color = TEAM_COLORS.find((c) => c.value === d['color'])?.value ?? DEFAULT_ARMS.color;
  return {
    flag: typeof d['flag'] === 'string' ? d['flag'] : DEFAULT_ARMS.flag,
    color,
    pattern: typeof d['pattern'] === 'string' ? d['pattern'] : DEFAULT_ARMS.pattern,
    symbol: typeof d['symbol'] === 'string' ? d['symbol'] : DEFAULT_ARMS.symbol,
    symbolTint: SYMBOL_TINTS.find((t) => t.value === d['symbolTint'])?.value ?? DEFAULT_ARMS.symbolTint,
    symbolPlace: typeof d['symbolPlace'] === 'string' ? d['symbolPlace'] : DEFAULT_ARMS.symbolPlace,
    symbolSize: SYMBOL_SIZES.find((z) => z.value === d['symbolSize'])?.value ?? DEFAULT_ARMS.symbolSize,
  };
}

/** The saved arms, or `null` before the first choice (the game then opens on the New game page). */
export function loadArms(): PlayerArms | null {
  try {
    return parseArms(localStorage.getItem(KEY), localStorage.getItem(OLD_BANNER_KEY));
  } catch {
    return null;
  }
}

export function saveArms(a: PlayerArms): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch {
    // Storage blocked: the choice lasts this visit only.
  }
}
