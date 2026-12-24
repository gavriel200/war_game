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
  /** Button style: 'bevel' draws raised game buttons (rim, lit edge, drop) instead of flat ones. */
  readonly buttons?: 'bevel';
  /** Layout: 'bar' anchors the HUD to the screen edges (a top strip, a bottom command band). */
  readonly layout?: 'bar';
}

const GRAIN = 'var(--grain)';

/** Engraved one-color symbols instead of colored emoji (ui/glyphs.ts). */
const ENGRAVED = { '--glyph-svg': 'inline-flex', '--glyph-emoji': 'none' } as const;

// Round 7 (user: "please generate a lot lot more options for me to choose from"). The edge-fixed
// bar layout of round 6 in a dozen materials and moods, built from one recipe so each differs in
// what matters at a glance: the band's material and colour, the trim, the buttons, the lettering.

interface BarLook {
  id: string;
  name: string;
  description: string;
  /** The band's colour (top, bottom) and an optional texture under it. */
  band: [string, string];
  tex?: 'oak' | 'iron' | 'leather' | 'parchment';
  trim: string;
  /** Panels: dark (light text) or light (dark text). */
  panel: 'dark' | 'light';
  panelBg: [string, string];
  btn: [string, string];
  btnText: string;
  accent: string;
  metal: string;
  metalHi: string;
  round: number;
  display: string;
  frame: 'goldline' | 'steel' | 'brass' | 'gold' | 'ink';
}

function barTheme(b: BarLook): HudTheme {
  const tex = b.tex ? `, url(/ui/tex/${b.tex}.jpg) center / 260px` : '';
  const dark = b.panel === 'dark';
  return {
    id: b.id,
    name: b.name,
    description: b.description,
    round: 7,
    buttons: 'bevel',
    layout: 'bar',
    vars: {
      ...ENGRAVED,
      '--round': String(b.round),
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': b.display,
      '--bar-bg': `linear-gradient(180deg, ${b.band[0]}, ${b.band[1]})${tex}`,
      '--bar-trim': b.trim,
      '--bar-trim-dark': 'rgba(0, 0, 0, 0.85)',
      '--bar-divider': `color-mix(in srgb, ${b.metal} 30%, transparent)`,
      '--medallion': b.metal,
      '--medallion-outer': b.band[1],
      '--frame-bg': `linear-gradient(180deg, ${b.panelBg[0]}, ${b.panelBg[1]})${b.panel === 'light' ? ', url(/ui/tex/parchment.jpg) center / 420px' : tex}`,
      '--card-bg': dark
        ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(0, 0, 0, 0.28))'
        : 'linear-gradient(180deg, rgba(255, 252, 240, 0.5), rgba(176, 136, 84, 0.25))',
      '--btn-bg': `linear-gradient(180deg, ${b.btn[0]} 0%, ${b.btn[1]} 100%)${b.tex === 'oak' || b.tex === 'iron' ? `, url(/ui/tex/${b.tex}.jpg) center / 180px` : ''}`,
      '--btn-text': b.btnText,
      '--btn-muted': `color-mix(in srgb, ${b.btnText} 75%, transparent)`,
      '--btn-accent': b.accent,
      '--btn-hi': b.btnText,
      '--btn-rim': 'rgba(0, 0, 0, 0.85)',
      '--btn-inner': `color-mix(in srgb, ${b.metal} 75%, transparent)`,
      '--kbd-text': '#1e1408',
      '--frame-border-image': `url(/ui/frame/${b.frame}.png) 64 / 18px / 0 stretch`,
      '--frame-shadow': 'inset 0 0 0 1px rgba(0, 0, 0, 0.6), 0 10px 28px rgba(0, 0, 0, 0.5)',
      '--text': dark ? '#f1ead8' : '#24170a',
      '--muted': dark ? '#bfb39a' : '#5a4428',
      '--accent': dark ? b.accent : '#8a2e0c',
      '--brass': b.metal,
      '--brass-hi': b.metalHi,
      '--brass-dim': `color-mix(in srgb, ${b.metal} 45%, transparent)`,
      '--good': dark ? '#8fd67a' : '#2f6418',
      '--bad': dark ? '#ff8a66' : '#a0301a',
      '--info': dark ? '#9fd4ff' : '#1e4a78',
      '--inset-bg': dark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(240, 230, 210, 0.9)',
      '--glyph-hole': dark ? b.band[1] : '#e8d6ae',
    },
  };
}

const GOTHIC = "'Grenze Gotisch', 'IM Fell English SC', serif";
const FELL = "'IM Fell English SC', 'Book Antiqua', serif";
const CINZEL = "'Cinzel', 'Alegreya SC', serif";
const SMALLCAPS = "'Alegreya SC', 'Alegreya', serif";

const MORE_BARS: readonly HudTheme[] = [
  barTheme({
    id: 'bloodstone-gold',
    name: 'Bloodstone & Gold',
    description:
      'A deep crimson band with heavy gold trim and gold-rimmed buttons, Cinzel capitals: a king’s war tent, rich and bold.',
    band: ['rgba(110, 22, 26, 0.95)', 'rgba(52, 8, 12, 0.98)'],
    tex: 'leather',
    trim: '3px solid #d9b45a',
    panel: 'dark',
    panelBg: ['rgba(92, 24, 28, 0.95)', 'rgba(40, 10, 12, 0.97)'],
    btn: ['#8c2a2c', '#4a0f12'],
    btnText: '#fbe9c4',
    accent: '#ffd27a',
    metal: '#d9b45a',
    metalHi: '#ffe39a',
    round: 0.3,
    display: CINZEL,
    frame: 'gold',
  }),
  barTheme({
    id: 'greenwood',
    name: 'Greenwood',
    description:
      'Forest green over oak with bronze trim and leaf-green buttons, IM Fell lettering: the outlaws’ camp, calm and natural over grass and trees.',
    band: ['rgba(38, 70, 40, 0.9)', 'rgba(16, 34, 18, 0.97)'],
    tex: 'oak',
    trim: '3px solid #b08a4a',
    panel: 'dark',
    panelBg: ['rgba(34, 62, 36, 0.95)', 'rgba(14, 30, 16, 0.97)'],
    btn: ['#3f6e3a', '#1c3a1c'],
    btnText: '#f0ecd0',
    accent: '#e8d070',
    metal: '#b08a4a',
    metalHi: '#e8c47a',
    round: 0.5,
    display: FELL,
    frame: 'brass',
  }),
  barTheme({
    id: 'northern-frost',
    name: 'Northern Frost',
    description:
      'Cold blue-grey iron with silver trim and pale steel buttons, Cinzel capitals: a northern keep in winter, crisp and high-contrast.',
    band: ['rgba(70, 86, 100, 0.94)', 'rgba(26, 34, 44, 0.98)'],
    tex: 'iron',
    trim: '3px solid #c8d4de',
    panel: 'dark',
    panelBg: ['rgba(56, 70, 84, 0.95)', 'rgba(22, 30, 40, 0.97)'],
    btn: ['#6c8296', '#2a3a4a'],
    btnText: '#f2f6fa',
    accent: '#bfe4ff',
    metal: '#c8d4de',
    metalHi: '#ffffff',
    round: 0,
    display: CINZEL,
    frame: 'steel',
  }),
  barTheme({
    id: 'sandstone-copper',
    name: 'Sandstone & Copper',
    description:
      'Warm sandstone panels with dark ink, a copper band and copper buttons: sunlit and friendly, bright like a southern market town.',
    band: ['rgba(150, 86, 46, 0.95)', 'rgba(86, 44, 20, 0.98)'],
    tex: 'leather',
    trim: '3px solid #e0a060',
    panel: 'light',
    panelBg: ['rgba(240, 220, 182, 0.55)', 'rgba(200, 160, 110, 0.5)'],
    btn: ['#b2683a', '#6a3418'],
    btnText: '#fff0d8',
    accent: '#ffe09a',
    metal: '#e0a060',
    metalHi: '#ffd2a0',
    round: 0.6,
    display: SMALLCAPS,
    frame: 'brass',
  }),
  barTheme({
    id: 'ebony-ivory',
    name: 'Ebony & Ivory',
    description:
      'Near-black lacquered wood with ivory trim and ivory lettering, square edges and Grenze Gotisch titles: stark, elegant, nothing competes with the map.',
    band: ['rgba(30, 26, 24, 0.95)', 'rgba(8, 6, 6, 0.98)'],
    trim: '2px solid #eee4cc',
    panel: 'dark',
    panelBg: ['rgba(28, 24, 22, 0.96)', 'rgba(10, 8, 8, 0.97)'],
    btn: ['#3a3430', '#141010'],
    btnText: '#f4ecd6',
    accent: '#f4ecd6',
    metal: '#eee4cc',
    metalHi: '#ffffff',
    round: 0,
    display: GOTHIC,
    frame: 'ink',
  }),
  barTheme({
    id: 'heraldic-azure',
    name: 'Heraldic Azure',
    description:
      'Royal blue with silver trim and round silver-rimmed buttons, Cinzel capitals: a herald’s tabard, clean and noble.',
    band: ['rgba(30, 56, 120, 0.95)', 'rgba(12, 24, 62, 0.98)'],
    trim: '3px solid #d0d6dc',
    panel: 'dark',
    panelBg: ['rgba(28, 50, 104, 0.95)', 'rgba(12, 22, 54, 0.97)'],
    btn: ['#3a5ca8', '#1a2c60'],
    btnText: '#f4f2ea',
    accent: '#ffe08a',
    metal: '#d0d6dc',
    metalHi: '#ffffff',
    round: 1,
    display: CINZEL,
    frame: 'steel',
  }),
  barTheme({
    id: 'monastery-vellum',
    name: 'Monastery Vellum',
    description:
      'Pale vellum panels and a light band with red-ink rules and gold leaf, IM Fell lettering: an illuminated manuscript, the brightest of all.',
    band: ['rgba(236, 222, 190, 0.97)', 'rgba(204, 182, 140, 0.98)'],
    tex: 'parchment',
    trim: '3px solid #a8322a',
    panel: 'light',
    panelBg: ['rgba(255, 248, 226, 0.6)', 'rgba(220, 196, 150, 0.5)'],
    btn: ['#f6ecd2', '#cdb486'],
    btnText: '#2a1a0a',
    accent: '#a8322a',
    metal: '#b8862e',
    metalHi: '#a8322a',
    round: 0.4,
    display: FELL,
    frame: 'goldline',
  }),
  barTheme({
    id: 'ashwood',
    name: 'Ashwood',
    description:
      'Pale ash timber with dark iron trim and wooden buttons, dark lettering: light, warm and handmade, like a carpenter’s sign.',
    band: ['rgba(196, 160, 112, 0.92)', 'rgba(146, 108, 66, 0.96)'],
    tex: 'oak',
    trim: '3px solid #3a3634',
    panel: 'light',
    panelBg: ['rgba(240, 222, 188, 0.6)', 'rgba(196, 158, 108, 0.55)'],
    btn: ['#c8a272', '#8a643a'],
    btnText: '#1e1408',
    accent: '#5a2a0c',
    metal: '#3a3634',
    metalHi: '#7a2e0e',
    round: 0.3,
    display: SMALLCAPS,
    frame: 'steel',
  }),
  barTheme({
    id: 'iron-crown',
    name: 'Iron Crown',
    description:
      'Gunmetal plate with red enamel trim and riveted iron buttons, Grenze Gotisch titles: a warlord’s armour, hard and martial.',
    band: ['rgba(64, 66, 70, 0.95)', 'rgba(22, 22, 26, 0.98)'],
    tex: 'iron',
    trim: '3px solid #a8282a',
    panel: 'dark',
    panelBg: ['rgba(54, 56, 60, 0.95)', 'rgba(20, 20, 24, 0.97)'],
    btn: ['#5a5c62', '#202226'],
    btnText: '#f2eee6',
    accent: '#ff6a5a',
    metal: '#a8282a',
    metalHi: '#ff8a7a',
    round: 0.1,
    display: GOTHIC,
    frame: 'steel',
  }),
  barTheme({
    id: 'tyrian-purple',
    name: 'Tyrian Purple',
    description:
      'Imperial purple with gold trim and round gold-rimmed buttons, Cinzel capitals: an emperor’s court, rich and unusual.',
    band: ['rgba(78, 30, 92, 0.95)', 'rgba(34, 10, 44, 0.98)'],
    tex: 'leather',
    trim: '3px solid #e0bc62',
    panel: 'dark',
    panelBg: ['rgba(66, 26, 80, 0.95)', 'rgba(30, 10, 38, 0.97)'],
    btn: ['#6e3384', '#33123e'],
    btnText: '#fbeedc',
    accent: '#ffd76e',
    metal: '#e0bc62',
    metalHi: '#fff0b0',
    round: 0.8,
    display: CINZEL,
    frame: 'gold',
  }),
  barTheme({
    id: 'forge-glow',
    name: 'Forge Glow',
    description:
      'Blackened iron lit from below with an ember-orange trim and glowing copper buttons: the smithy at night, warm and dramatic.',
    band: ['rgba(50, 34, 26, 0.95)', 'rgba(16, 10, 8, 0.98)'],
    tex: 'iron',
    trim: '3px solid #f08a3a',
    panel: 'dark',
    panelBg: ['rgba(46, 32, 24, 0.95)', 'rgba(16, 10, 8, 0.97)'],
    btn: ['#8a4a26', '#2a160c'],
    btnText: '#ffe8c8',
    accent: '#ffb35a',
    metal: '#f08a3a',
    metalHi: '#ffc88a',
    round: 0.2,
    display: FELL,
    frame: 'brass',
  }),
  barTheme({
    id: 'mossy-keep',
    name: 'Mossy Keep',
    description:
      'Grey castle stone with a moss-green trim and stone-block buttons, IM Fell lettering: an old fortress overgrown, quiet and earthy.',
    band: ['rgba(96, 98, 92, 0.94)', 'rgba(44, 46, 42, 0.98)'],
    tex: 'iron',
    trim: '3px solid #6a8a46',
    panel: 'dark',
    panelBg: ['rgba(82, 84, 78, 0.95)', 'rgba(38, 40, 36, 0.97)'],
    btn: ['#7a7c74', '#3a3c36'],
    btnText: '#f0f0e4',
    accent: '#c8e08a',
    metal: '#6a8a46',
    metalHi: '#b8d48a',
    round: 0,
    display: FELL,
    frame: 'steel',
  }),
  barTheme({
    id: 'night-watch',
    name: 'Night Watch',
    description:
      'Midnight navy with a lantern-amber trim and dark buttons that glow amber, small capitals: the town walls at night, easy on the eyes.',
    band: ['rgba(20, 26, 44, 0.95)', 'rgba(6, 8, 16, 0.98)'],
    trim: '2px solid #f0b34a',
    panel: 'dark',
    panelBg: ['rgba(20, 26, 44, 0.95)', 'rgba(6, 8, 16, 0.97)'],
    btn: ['#2a3456', '#0c1022'],
    btnText: '#fbe6bc',
    accent: '#f0b34a',
    metal: '#f0b34a',
    metalHi: '#ffd88a',
    round: 0.6,
    display: SMALLCAPS,
    frame: 'goldline',
  }),
  barTheme({
    id: 'harvest-home',
    name: 'Harvest Home',
    description:
      'Autumn straw-gold and russet with a brown leather trim and rounded wheat-coloured buttons: a village fair, cheerful and warm.',
    band: ['rgba(170, 110, 40, 0.95)', 'rgba(104, 56, 20, 0.98)'],
    tex: 'leather',
    trim: '3px solid #5a3418',
    panel: 'light',
    panelBg: ['rgba(250, 230, 180, 0.6)', 'rgba(214, 170, 100, 0.5)'],
    btn: ['#d8a650', '#8a5a20'],
    btnText: '#2a1606',
    accent: '#7a2a0a',
    metal: '#5a3418',
    metalHi: '#a0441a',
    round: 1,
    display: SMALLCAPS,
    frame: 'brass',
  }),
];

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
  // Round 3 (user: "needs even more improving, check online examples, this all
  // still looks very web AI style; find assets and images and use them"). Like
  // the HUDs of AoE II, Stronghold and Anno: real materials (CC0 photo
  // textures, ambientCG), carved ornament frames (CC0, Kenney's Fantasy UI
  // Borders), an inscription face for titles (Cinzel / IM Fell, OFL) and
  // engraved one-color symbols in place of colored emoji (ui/glyphs.ts).
  // Credits: public/ui/CREDITS.md.
  {
    id: 'carved-oak',
    name: 'Carved Oak',
    description:
      'Real stained oak planks behind every panel, a brass double inlay with squared corner knots, titles cut in Roman capitals (Cinzel) and engraved symbols instead of emoji. Closest to AoE II and Stronghold.',
    round: 3,
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--display': "'Cinzel', 'Palatino Linotype', serif",
      '--frame-bg':
        'linear-gradient(180deg, rgba(30, 18, 9, 0.55), rgba(12, 7, 3, 0.74)), url(/ui/tex/oak.jpg) center / 300px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 228, 180, 0.07), rgba(0, 0, 0, 0.4)), url(/ui/tex/oak.jpg) 30% 60% / 260px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(110, 76, 44, 0.55) 0%, rgba(40, 25, 13, 0.82) 100%), url(/ui/tex/oak.jpg) center / 220px',
      '--frame-border-image': 'url(/ui/frame/brass.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.75), inset 0 0 26px rgba(0, 0, 0, 0.6), 0 10px 28px rgba(0, 0, 0, 0.6)',
      '--brass': '#c9a054',
      '--brass-hi': '#f3d78f',
    },
  },
  {
    id: 'ledger-leather',
    name: 'Ledger & Leather',
    description:
      'Real aged parchment panels in a dark-ink knotwork frame, blackletter-era small capitals (IM Fell English), engraved ink symbols: the steward’s ledger. Bright and calm; closest to Anno and Manor Lords.',
    round: 3,
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--display': "'IM Fell English SC', 'Book Antiqua', serif",
      '--inset-bg': 'rgba(255, 248, 228, 0.45)',
      '--kbd-bg': 'rgba(255, 248, 228, 0.75)',
      '--frame-bg':
        'linear-gradient(180deg, rgba(255, 246, 220, 0.2), rgba(120, 86, 44, 0.22)), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.4), rgba(170, 132, 80, 0.25)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(255, 250, 232, 0.55), rgba(196, 160, 104, 0.45)), url(/ui/tex/parchment.jpg) center / 260px',
      '--frame-border-image': 'url(/ui/frame/ink.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(80, 50, 20, 0.6), inset 0 0 30px rgba(110, 70, 30, 0.35), 0 10px 28px rgba(0, 0, 0, 0.45)',
      '--text': '#2b1d10',
      '--muted': '#634e33',
      '--accent': '#8a3410',
      '--brass': '#5c3a1e',
      '--brass-hi': '#7a3d12',
      '--brass-dim': 'rgba(92, 58, 30, 0.45)',
      '--good': '#3a6e1e',
      '--bad': '#a8381a',
      '--info': '#24507e',
      '--glyph-hole': '#e8d6ae',
    },
  },
  {
    id: 'forged-iron',
    name: 'Forged Iron',
    description:
      'Real blackened iron plate behind every panel, a riveted steel frame, gold kept for what matters (costs, the chosen tab), Roman capitals and engraved symbols: a war chest. Closest to AoE IV and Stronghold Crusader.',
    round: 3,
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--display': "'Cinzel', 'Palatino Linotype', serif",
      '--frame-bg':
        'linear-gradient(180deg, rgba(26, 28, 32, 0.5), rgba(8, 9, 11, 0.72)), url(/ui/tex/iron.jpg) center / 360px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(0, 0, 0, 0.45)), url(/ui/tex/iron.jpg) 60% 40% / 300px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(96, 100, 108, 0.55), rgba(22, 24, 27, 0.88)), url(/ui/tex/iron.jpg) center / 200px',
      '--frame-border-image': 'url(/ui/frame/steel.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.8), inset 0 0 24px rgba(0, 0, 0, 0.65), 0 10px 28px rgba(0, 0, 0, 0.6)',
      '--text': '#e9e6df',
      '--muted': '#aeb0b0',
      '--accent': '#f0c860',
      '--brass': '#8d949c',
      '--brass-hi': '#ecc66c',
      '--brass-dim': 'rgba(141, 148, 156, 0.45)',
      '--glyph-hole': '#1a1c1f',
    },
  },
  // Round 4 (user on round 3: "#8 [Ledger & Leather] is the best, build on it:
  // more life, more shades… better UI, nothing clipping out of bounds; look at
  // more indie and real game screenshots"). The same parchment, now with depth
  // the way painted game UIs have it: burnt page edges, a leather binding with
  // a stitched seam, raised leather buttons with light lettering, and a
  // stronger ink so muted text still reads on the page.
  {
    id: 'ledger-bound',
    name: 'Leather-bound Ledger',
    description:
      'Ledger & Leather bound in dark leather: a stitched seam round every page, burnt edges that darken toward the frame, raised leather buttons with cream lettering, deeper ink. The parchment you liked, with weight and shade.',
    round: 4,
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--display': "'IM Fell English SC', 'Book Antiqua', serif",
      '--frame-bg':
        'radial-gradient(ellipse at 50% 40%, rgba(255, 248, 226, 0.28), rgba(120, 76, 32, 0.32) 85%), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.45), rgba(176, 136, 84, 0.3)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(150, 92, 48, 0.55) 0%, rgba(70, 38, 16, 0.88) 100%), url(/ui/tex/leather.jpg) center / 180px',
      '--btn-text': '#f6e6c4',
      '--btn-muted': '#d9c29c',
      '--btn-accent': '#ffd27a',
      '--btn-hi': '#f6e6c4',
      '--kbd-text': '#3a2410',
      '--frame-border-image': 'url(/ui/frame/ink.png) 64 / 18px / 0 stretch',
      '--frame-stitch': '1.5px dashed rgba(236, 206, 150, 0.75)',
      '--frame-stitch-offset': '-6px',
      '--frame-shadow':
        'inset 0 0 0 4px #5a3418, inset 0 0 0 5px rgba(0, 0, 0, 0.45), inset 0 0 42px rgba(112, 64, 22, 0.5), 0 3px 0 rgba(40, 20, 8, 0.6), 0 14px 32px rgba(0, 0, 0, 0.55)',
      '--text': '#24170a',
      '--muted': '#5a4428',
      '--accent': '#8a2e0c',
      '--brass': '#5a3418',
      '--brass-hi': '#7a2e0e',
      '--brass-dim': 'rgba(90, 52, 24, 0.5)',
      '--good': '#2f6418',
      '--bad': '#a0301a',
      '--info': '#1e4a78',
      '--inset-bg': 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(255, 246, 224, 0.82)',
      '--glyph-hole': '#e8d6ae',
    },
  },
  {
    id: 'illuminated-ledger',
    name: 'Illuminated Ledger',
    description:
      'Ledger & Leather as an illuminated manuscript: a fine gold double frame, titles in rubric red, crimson leather buttons with gold lettering, burnt page edges. Rich and festive, still calm to read.',
    round: 4,
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--display': "'IM Fell English SC', 'Book Antiqua', serif",
      '--frame-bg':
        'radial-gradient(ellipse at 50% 40%, rgba(255, 250, 232, 0.3), rgba(130, 84, 36, 0.3) 85%), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.45), rgba(176, 136, 84, 0.28)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(168, 46, 30, 0.6) 0%, rgba(84, 16, 10, 0.9) 100%), url(/ui/tex/leather.jpg) center / 180px',
      '--btn-text': '#f4d68a',
      '--btn-muted': '#e6c8a0',
      '--btn-accent': '#ffe08a',
      '--btn-hi': '#f4d68a',
      '--kbd-text': '#3a2410',
      '--frame-border-image': 'url(/ui/frame/goldline.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(120, 80, 20, 0.6), inset 0 0 40px rgba(112, 64, 22, 0.45), 0 3px 0 rgba(60, 30, 8, 0.5), 0 14px 32px rgba(0, 0, 0, 0.5)',
      '--text': '#24170a',
      '--muted': '#5a4428',
      '--accent': '#9a1c12',
      '--brass': '#a07a2a',
      '--brass-hi': '#9a1c12',
      '--brass-dim': 'rgba(160, 122, 42, 0.5)',
      '--good': '#2f6418',
      '--bad': '#a0301a',
      '--info': '#1e4a78',
      '--inset-bg': 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(255, 246, 224, 0.82)',
      '--glyph-hole': '#e8d6ae',
    },
  },
  // Round 5 (user on round 4: "it's ok but still something is missing, maybe the buttons
  // still look too web, the font maybe; play around with it more"). What made it read as a
  // web page: a system sans-serif for every label and flat buttons with a hairline border.
  // These use a book face for all text (Alegreya), small capitals on buttons, and raised,
  // bevelled buttons that press in, the way painted game interfaces do.
  {
    id: 'guild-ledger',
    name: 'Guild Ledger',
    description:
      'The leather-bound ledger with game buttons: raised dark-leather buttons with a brass inner line that press in, Alegreya book type everywhere (no more web font), small-capital labels, titles in a sharp blackletter (Grenze Gotisch).',
    round: 5,
    buttons: 'bevel',
    vars: {
      ...ENGRAVED,
      '--round': '0.25',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'Grenze Gotisch', 'IM Fell English SC', serif",
      '--frame-bg':
        'radial-gradient(ellipse at 50% 40%, rgba(255, 248, 226, 0.28), rgba(120, 76, 32, 0.34) 85%), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.45), rgba(176, 136, 84, 0.3)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(160, 100, 52, 0.5) 0%, rgba(74, 40, 16, 0.9) 100%), url(/ui/tex/leather.jpg) center / 180px',
      '--btn-text': '#f8e8c6',
      '--btn-muted': '#dcc59e',
      '--btn-accent': '#ffd27a',
      '--btn-hi': '#f8e8c6',
      '--btn-rim': '#2a160a',
      '--btn-inner': 'rgba(222, 176, 98, 0.6)',
      '--kbd-text': '#3a2410',
      '--frame-border-image': 'url(/ui/frame/ink.png) 64 / 18px / 0 stretch',
      '--frame-stitch': '1.5px dashed rgba(236, 206, 150, 0.75)',
      '--frame-stitch-offset': '-6px',
      '--frame-shadow':
        'inset 0 0 0 4px #5a3418, inset 0 0 0 5px rgba(0, 0, 0, 0.45), inset 0 0 42px rgba(112, 64, 22, 0.5), 0 3px 0 rgba(40, 20, 8, 0.6), 0 14px 32px rgba(0, 0, 0, 0.55)',
      '--text': '#24170a',
      '--muted': '#5a4428',
      '--accent': '#8a2e0c',
      '--brass': '#5a3418',
      '--brass-hi': '#7a2e0e',
      '--brass-dim': 'rgba(90, 52, 24, 0.5)',
      '--good': '#2f6418',
      '--bad': '#a0301a',
      '--info': '#1e4a78',
      '--inset-bg': 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(255, 246, 224, 0.82)',
      '--glyph-hole': '#e8d6ae',
    },
  },
  {
    id: 'oak-and-parchment',
    name: 'Oak & Parchment',
    description:
      'Parchment pages in a carved oak frame, chunky raised oak buttons with an iron rim and cream lettering, Alegreya throughout, titles in IM Fell small capitals: warm and sturdy, like a castle-builder’s workbench.',
    round: 5,
    buttons: 'bevel',
    vars: {
      ...ENGRAVED,
      '--round': '0.3',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'IM Fell English SC', 'Book Antiqua', serif",
      '--frame-bg':
        'radial-gradient(ellipse at 50% 40%, rgba(255, 250, 232, 0.3), rgba(130, 84, 36, 0.3) 85%), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.45), rgba(176, 136, 84, 0.28)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(150, 104, 62, 0.35) 0%, rgba(52, 32, 16, 0.8) 100%), url(/ui/tex/oak.jpg) center / 160px',
      '--btn-text': '#fbefd2',
      '--btn-muted': '#e0cba6',
      '--btn-accent': '#ffd98a',
      '--btn-hi': '#fbefd2',
      '--btn-rim': '#1d1a17',
      '--btn-inner': 'rgba(150, 150, 150, 0.55)',
      '--btn-light': 'rgba(255, 226, 170, 0.5)',
      '--kbd-text': '#3a2410',
      '--frame-border-image': 'url(/ui/frame/brass.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 4px #4a2c14, inset 0 0 0 5px rgba(0, 0, 0, 0.5), inset 0 0 40px rgba(112, 64, 22, 0.45), 0 3px 0 rgba(40, 20, 8, 0.6), 0 14px 32px rgba(0, 0, 0, 0.55)',
      '--text': '#24170a',
      '--muted': '#5a4428',
      '--accent': '#8a2e0c',
      '--brass': '#4a2c14',
      '--brass-hi': '#7a2e0e',
      '--brass-dim': 'rgba(74, 44, 20, 0.5)',
      '--good': '#2f6418',
      '--bad': '#a0301a',
      '--info': '#1e4a78',
      '--inset-bg': 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(255, 246, 224, 0.82)',
      '--glyph-hole': '#e8d6ae',
    },
  },
  {
    id: 'painted-keep',
    name: 'Painted Keep',
    description:
      'Bright indie: deep oak panels with cream insets, big rounded buttons in your banner blue with a gold rim and a thick drop edge (they click like toy blocks), Alegreya SC lettering. Closest to the cheerful strategy games in your references.',
    round: 5,
    buttons: 'bevel',
    vars: {
      ...ENGRAVED,
      '--round': '0.6',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'Alegreya SC', 'Alegreya', serif",
      '--frame-bg':
        'linear-gradient(180deg, rgba(120, 78, 42, 0.5) 0%, rgba(46, 28, 14, 0.85) 100%), url(/ui/tex/oak.jpg) center / 220px',
      '--card-bg': 'linear-gradient(180deg, rgba(255, 240, 210, 0.14), rgba(0, 0, 0, 0.28))',
      '--btn-bg': 'linear-gradient(180deg, #4f7fc4 0%, #2c5596 55%, #213f72 100%)',
      '--btn-text': '#fff6df',
      '--btn-muted': '#d8e2f2',
      '--btn-accent': '#ffd76e',
      '--btn-hi': '#fff6df',
      '--btn-rim': '#1a2440',
      '--btn-inner': 'rgba(240, 200, 100, 0.85)',
      '--btn-light': 'rgba(200, 225, 255, 0.6)',
      '--btn-drop': '#121a30',
      '--kbd-text': '#2a1e15',
      '--frame-border-image': 'url(/ui/frame/goldline.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.7), inset 0 0 26px rgba(0, 0, 0, 0.55), 0 3px 0 rgba(20, 10, 4, 0.7), 0 12px 28px rgba(0, 0, 0, 0.55)',
      '--text': '#fbf0d8',
      '--muted': '#d6c39c',
      '--accent': '#ffd76e',
      '--brass': '#c99a42',
      '--brass-hi': '#ffe39a',
      '--brass-dim': 'rgba(201, 154, 66, 0.45)',
      '--inset-bg': 'rgba(255, 240, 210, 0.1)',
      '--kbd-bg': 'rgba(255, 240, 210, 0.85)',
      '--glyph-hole': '#2e1d10',
    },
  },
  // Round 6 (user on round 5: "no, it doesn't look better; check screenshots of other games
  // such as Total War and RTS games and games like Civ"). What sets those apart is structure, not
  // colour: the HUD is fixed to the screen's edges (a strip across the top, a command band along
  // the bottom holding the selection, the orders and the minimap), heavy trim, a big portrait
  // medallion, icon tiles. These three use that layout, each after one of those games.
  {
    id: 'warlords-bar',
    name: "Warlord's Bar",
    description:
      'After Total War: the HUD fixed to the screen edges, a dark bronze band along the bottom holding the selection (a big medallion portrait), the orders and a heavily framed minimap, a matching strip across the top for resources; gold trim, parchment insets for text, Grenze Gotisch titles, raised metal buttons.',
    round: 6,
    buttons: 'bevel',
    layout: 'bar',
    vars: {
      ...ENGRAVED,
      '--round': '0.2',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'Grenze Gotisch', 'IM Fell English SC', serif",
      '--bar-bg':
        'linear-gradient(180deg, rgba(70, 52, 32, 0.92), rgba(28, 20, 12, 0.97)), url(/ui/tex/iron.jpg) center / 300px',
      '--bar-trim': '3px solid #c9a050',
      '--bar-trim-dark': '#140d06',
      '--bar-divider': 'rgba(201, 160, 80, 0.3)',
      '--medallion': '#e3c06a',
      '--medallion-outer': '#8a6a2a',
      '--frame-bg':
        'linear-gradient(180deg, rgba(255, 246, 220, 0.2), rgba(150, 110, 60, 0.28)), url(/ui/tex/parchment.jpg) center / 420px',
      '--card-bg':
        'linear-gradient(180deg, rgba(255, 252, 240, 0.45), rgba(176, 136, 84, 0.3)), url(/ui/tex/parchment.jpg) 20% 70% / 360px',
      '--btn-bg':
        'linear-gradient(180deg, rgba(110, 96, 78, 0.55) 0%, rgba(30, 24, 18, 0.92) 100%), url(/ui/tex/iron.jpg) center / 200px',
      '--btn-text': '#f3e2b8',
      '--btn-muted': '#cdb88c',
      '--btn-accent': '#ffd27a',
      '--btn-hi': '#f3e2b8',
      '--btn-rim': '#140d06',
      '--btn-inner': 'rgba(227, 192, 106, 0.7)',
      '--kbd-text': '#2a1a0a',
      '--frame-border-image': 'url(/ui/frame/goldline.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(80, 50, 20, 0.6), inset 0 0 36px rgba(110, 70, 30, 0.4), 0 10px 28px rgba(0, 0, 0, 0.5)',
      '--text': '#24170a',
      '--muted': '#5a4428',
      '--accent': '#8a2e0c',
      '--brass': '#c9a050',
      '--brass-hi': '#7a2e0e',
      '--brass-dim': 'rgba(150, 110, 50, 0.5)',
      '--good': '#2f6418',
      '--bad': '#a0301a',
      '--info': '#1e4a78',
      '--inset-bg': 'rgba(255, 246, 224, 0.5)',
      '--kbd-bg': 'rgba(255, 236, 190, 0.9)',
      '--glyph-hole': '#e8d6ae',
    },
  },
  {
    id: 'imperial-atlas',
    name: 'Imperial Atlas',
    description:
      'After Civilization VI: the same edge-fixed layout in deep sea blue with a fine gold line, round buttons and portrait, clean light lettering (Alegreya, small-capital labels), the top strip like an atlas ribbon. Calm and readable over a busy map.',
    round: 6,
    buttons: 'bevel',
    layout: 'bar',
    vars: {
      ...ENGRAVED,
      '--round': '1',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'Alegreya SC', 'Alegreya', serif",
      '--bar-bg': 'linear-gradient(180deg, rgba(22, 52, 74, 0.95), rgba(10, 26, 40, 0.98))',
      '--bar-trim': '2px solid #d8b55e',
      '--bar-trim-dark': '#06121c',
      '--bar-divider': 'rgba(216, 181, 94, 0.28)',
      '--medallion': '#d8b55e',
      '--medallion-outer': '#2d6a8a',
      '--frame-bg': 'linear-gradient(180deg, rgba(26, 60, 84, 0.96), rgba(12, 30, 46, 0.97))',
      '--card-bg': 'linear-gradient(180deg, rgba(120, 190, 230, 0.12), rgba(0, 0, 0, 0.25))',
      '--btn-bg': 'linear-gradient(180deg, #2f6f96 0%, #1c4c6c 55%, #143a54 100%)',
      '--btn-text': '#f2ecd8',
      '--btn-muted': '#bcd2e0',
      '--btn-accent': '#ffd76e',
      '--btn-hi': '#f2ecd8',
      '--btn-rim': '#0a1a26',
      '--btn-inner': 'rgba(216, 181, 94, 0.8)',
      '--btn-light': 'rgba(170, 220, 250, 0.5)',
      '--btn-drop': '#06121c',
      '--kbd-text': '#0e2232',
      '--frame-border-image': 'url(/ui/frame/goldline.png) 64 / 18px / 0 stretch',
      '--frame-shadow': 'inset 0 0 0 1px rgba(0, 0, 0, 0.6), 0 10px 28px rgba(0, 0, 0, 0.5)',
      '--text': '#eef2f2',
      '--muted': '#a9c2d0',
      '--accent': '#ffd76e',
      '--brass': '#d8b55e',
      '--brass-hi': '#ffe39a',
      '--brass-dim': 'rgba(216, 181, 94, 0.4)',
      '--good': '#8fe07a',
      '--bad': '#ff8a66',
      '--info': '#9fd4ff',
      '--inset-bg': 'rgba(0, 0, 0, 0.25)',
      '--kbd-bg': 'rgba(240, 230, 200, 0.9)',
      '--glyph-hole': '#14324a',
    },
  },
  {
    id: 'keep-and-banner',
    name: 'Keep & Banner',
    description:
      'After Age of Empires IV and Stronghold: the edge-fixed layout in carved oak with an iron-riveted trim, stone-grey insets, chunky square oak buttons with iron rims, IM Fell titles; sturdy and medieval, the minimap framed like a shield.',
    round: 6,
    buttons: 'bevel',
    layout: 'bar',
    vars: {
      ...ENGRAVED,
      '--round': '0',
      '--ui-font': "'Alegreya', 'Book Antiqua', serif",
      '--btn-font': "'Alegreya SC', 'Alegreya', serif",
      '--display': "'IM Fell English SC', 'Book Antiqua', serif",
      '--bar-bg':
        'linear-gradient(180deg, rgba(120, 80, 44, 0.55) 0%, rgba(40, 24, 12, 0.9) 100%), url(/ui/tex/oak.jpg) center / 240px',
      '--bar-trim': '4px solid #5d6066',
      '--bar-trim-dark': '#15100b',
      '--bar-divider': 'rgba(200, 190, 170, 0.22)',
      '--medallion': '#9aa0a8',
      '--medallion-outer': '#4a3020',
      '--frame-bg':
        'linear-gradient(180deg, rgba(90, 90, 92, 0.6), rgba(40, 40, 44, 0.85)), url(/ui/tex/iron.jpg) center / 340px',
      '--card-bg': 'linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(0, 0, 0, 0.3))',
      '--btn-bg':
        'linear-gradient(180deg, rgba(150, 104, 62, 0.35) 0%, rgba(52, 32, 16, 0.85) 100%), url(/ui/tex/oak.jpg) center / 160px',
      '--btn-text': '#fbefd2',
      '--btn-muted': '#e0cba6',
      '--btn-accent': '#ffd98a',
      '--btn-hi': '#fbefd2',
      '--btn-rim': '#15100b',
      '--btn-inner': 'rgba(160, 165, 172, 0.7)',
      '--kbd-text': '#2a1a0a',
      '--frame-border-image': 'url(/ui/frame/steel.png) 64 / 18px / 0 stretch',
      '--frame-shadow':
        'inset 0 0 0 1px rgba(0, 0, 0, 0.8), inset 0 0 26px rgba(0, 0, 0, 0.6), 0 10px 28px rgba(0, 0, 0, 0.55)',
      '--text': '#efe9dc',
      '--muted': '#bdb5a4',
      '--accent': '#f0c860',
      '--brass': '#8d949c',
      '--brass-hi': '#ecc66c',
      '--brass-dim': 'rgba(141, 148, 156, 0.45)',
      '--inset-bg': 'rgba(0, 0, 0, 0.28)',
      '--kbd-bg': 'rgba(240, 230, 210, 0.88)',
      '--glyph-hole': '#1a1c1f',
    },
  },
  ...MORE_BARS,
];

/** Applies a theme's variables to `el` (the page root in the game, a preview host in the lab). */
export function applyHudTheme(el: HTMLElement, theme: HudTheme): void {
  for (const t of HUD_THEMES) for (const k of Object.keys(t.vars)) el.style.removeProperty(k);
  for (const [k, v] of Object.entries(theme.vars)) el.style.setProperty(k, v);
  if (theme.buttons) el.dataset.btn = theme.buttons;
  else delete el.dataset.btn;
  if (theme.layout) el.dataset.layout = theme.layout;
  else delete el.dataset.layout;
}
