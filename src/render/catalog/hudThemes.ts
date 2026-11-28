/**
 * HUD themes (user: "the look of the UI looks very meh … make everything
 * far better"): each theme is a set of values for the CSS variables the HUD
 * is styled with (ui/hud.css), applied to the page by the game and inside
 * the lab's preview. The layout is the same for all; colors, panel surface
 * and type change.
 */
import type { VariantMeta } from './types';

export interface HudTheme extends VariantMeta {
  /** CSS custom properties (name → value) overriding hud.css's defaults. */
  readonly vars: Readonly<Record<string, string>>;
}

const GRAIN = 'var(--grain)';

export const HUD_THEMES: readonly HudTheme[] = [
  {
    id: 'dark-oak',
    name: 'Dark Oak',
    description:
      'The current look: carved dark wood with a fine grain, brass edges and warm parchment text, like classic city-builders.',
    round: 1,
    vars: {},
  },
  {
    id: 'parchment-leather',
    name: 'Parchment & Leather',
    description:
      'Light parchment panels with dark ink text, framed in tooled brown leather; bright and readable, like a lord’s ledger.',
    round: 1,
    vars: {
      '--frame-bg': `${GRAIN}, linear-gradient(180deg, rgba(240, 228, 198, 0.97), rgba(219, 201, 160, 0.97))`,
      '--text': '#2e2214',
      '--muted': '#6b5a40',
      '--accent': '#8a3f0c',
      '--brass': '#6e4a2a',
      '--brass-hi': '#a0662c',
      '--brass-dim': 'rgba(110, 74, 42, 0.45)',
      '--good': '#3f7a22',
      '--bad': '#b0401e',
      '--info': '#2a5a8a',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(80, 50, 20, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 8px 26px rgba(0, 0, 0, 0.4)',
      '--btn-bg': 'linear-gradient(180deg, #fbf3de, #e2cfa4)',
      '--card-bg': 'linear-gradient(180deg, rgba(255, 252, 240, 0.7), rgba(226, 208, 168, 0.6))',
    },
  },
  {
    id: 'iron-slate',
    name: 'Iron & Slate',
    description:
      'Cool slate-grey panels with forged steel edges and a warm gold for what matters: stern and clean, a castle armory.',
    round: 1,
    vars: {
      '--frame-bg': 'linear-gradient(180deg, rgba(58, 63, 70, 0.96), rgba(32, 35, 40, 0.96))',
      '--text': '#e6eaee',
      '--muted': '#a3acb4',
      '--accent': '#ffcf6a',
      '--brass': '#8f99a3',
      '--brass-hi': '#dde4ea',
      '--brass-dim': 'rgba(143, 153, 163, 0.45)',
      '--good': '#8fd67a',
      '--bad': '#f08060',
      '--info': '#9fd0ff',
      '--btn-bg': 'linear-gradient(180deg, #59616a, #2c3036)',
      '--card-bg': 'linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(0, 0, 0, 0.25))',
    },
  },
  {
    id: 'royal-banner',
    name: 'Royal Banner',
    description:
      'Deep blue velvet panels with gold trim and cream text, like a royal standard: rich and regal, still calm to read.',
    round: 1,
    vars: {
      '--frame-bg': `${GRAIN}, linear-gradient(180deg, rgba(36, 46, 86, 0.96), rgba(18, 23, 48, 0.96))`,
      '--text': '#f5ecd6',
      '--muted': '#b9b3c9',
      '--accent': '#ffd76a',
      '--brass': '#c9a24a',
      '--brass-hi': '#ffe08a',
      '--brass-dim': 'rgba(201, 162, 74, 0.45)',
      '--good': '#a4e07e',
      '--bad': '#ff8a6a',
      '--info': '#a8d8ff',
      '--btn-bg': 'linear-gradient(180deg, #34437a, #1a2246)',
      '--card-bg': 'linear-gradient(180deg, rgba(160, 180, 255, 0.08), rgba(0, 0, 20, 0.3))',
    },
  },
  // Round 2 (user: "not look like a web made by AI"): the same palettes cut square,
  // like carved and iron-bound game panels instead of rounded web pills.
  {
    id: 'square-oak',
    name: 'Square-cut Oak',
    description:
      'Dark Oak cut square: hard bevelled corners, a double brass inlay around every panel and pressed-in buttons. Reads like a carved game panel, not a web page.',
    round: 2,
    vars: {
      '--round': '0.18',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.6), inset 0 0 0 3px rgba(180, 138, 72, 0.28), inset 0 0 0 4px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 230, 180, 0.14), 0 8px 26px rgba(0, 0, 0, 0.5)',
      '--btn-bg': 'linear-gradient(180deg, #5c4331 0%, #3a2a1d 55%, #2a1e14 100%)',
    },
  },
  {
    id: 'iron-bound',
    name: 'Iron-bound Oak',
    description:
      'Near-black oak bound in dark iron with square corners; gold only for what matters (costs, the chosen tab). Stern and martial, like a war chest.',
    round: 2,
    vars: {
      '--round': '0',
      '--frame-bg': `${GRAIN}, linear-gradient(180deg, rgba(42, 32, 24, 0.97), rgba(18, 13, 10, 0.97))`,
      '--brass': '#7f8389',
      '--brass-hi': '#e9c873',
      '--brass-dim': 'rgba(127, 131, 137, 0.45)',
      '--muted': '#b3a58a',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.7), inset 0 0 0 3px rgba(127, 131, 137, 0.35), inset 0 0 0 4px rgba(0, 0, 0, 0.5), 0 8px 26px rgba(0, 0, 0, 0.55)',
      '--btn-bg': 'linear-gradient(180deg, #3d3229, #1c1611)',
      '--card-bg': `${GRAIN}, linear-gradient(180deg, rgba(255, 240, 210, 0.05), rgba(0, 0, 0, 0.35))`,
    },
  },
];

/** Applies a theme's variables to `el` (the page root in the game, a preview host in the lab). */
export function applyHudTheme(el: HTMLElement, theme: HudTheme): void {
  for (const t of HUD_THEMES) for (const k of Object.keys(t.vars)) el.style.removeProperty(k);
  for (const [k, v] of Object.entries(theme.vars)) el.style.setProperty(k, v);
}
