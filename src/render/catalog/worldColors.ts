/**
 * World Colors (user, with reference art: "look neat, nice, indie, fun, nice
 * colors, distinct… less web-like AI slop, more a real RTS"): one pick that
 * recolors every building material at once (roofs, timber, logs, plaster,
 * thatch, stone) and sets the daylight. The swap happens where models are
 * painted (`setColorSwap` in models/geometryKit.ts), so every option applies
 * to every building without touching the models; team colors never change.
 */
import { PALETTE } from '../palette';
import {
  LOG_END,
  LOGS,
  PLASTER,
  SHINGLE,
  SHINGLE_DARK,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';
import type { VariantMeta } from './types';

/** Sun and sky fill (game: sceneSetup's lights; lab: every preview's lights). */
export interface Daylight {
  sun: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  skyTop: number;
  skyHorizon: number;
}

export interface WorldColors extends VariantMeta {
  /** Material color → its replacement. Empty = the models' own colors. */
  readonly swap: ReadonlyMap<number, number>;
  readonly light: Daylight;
}

/** Colors several catalogs repeat as their own constants (planks, thatch). */
const PLANKS = 0x9a6e44;
const THATCH = 0xc9a24e;

const CURRENT_LIGHT: Daylight = {
  sun: PALETTE.sun,
  sunIntensity: 2.6,
  hemiSky: PALETTE.hemiSky,
  hemiGround: PALETTE.hemiGround,
  hemiIntensity: 1.5,
  skyTop: PALETTE.skyTop,
  skyHorizon: PALETTE.skyHorizon,
};

/** The material slots every option fills. */
interface Materials {
  roof: number;
  roofDark: number;
  slate: number;
  thatch: number;
  timber: number;
  timberDark: number;
  timberFresh: number;
  logs: readonly [number, number, number];
  logEnd: number;
  planks: number;
  plaster: number;
  stone: number;
  stoneDark: number;
  stoneLight: number;
}

function swapFor(m: Materials): ReadonlyMap<number, number> {
  return new Map<number, number>([
    [SHINGLE, m.roof],
    [SHINGLE_DARK, m.roofDark],
    [SLATE, m.slate],
    [THATCH, m.thatch],
    [PALETTE.thatch, m.thatch],
    [PALETTE.thatchDark, m.roofDark],
    [TIMBER, m.timber],
    [TIMBER_DARK, m.timberDark],
    [PALETTE.woodDark, m.timberDark],
    [TIMBER_FRESH, m.timberFresh],
    [PALETTE.wood, m.planks],
    [LOGS[0], m.logs[0]],
    [LOGS[1], m.logs[1]],
    [LOGS[2], m.logs[2]],
    [LOG_END, m.logEnd],
    [PLANKS, m.planks],
    [PLASTER, m.plaster],
    [STONE, m.stone],
    [STONE_DARK, m.stoneDark],
    [STONE_LIGHT, m.stoneLight],
  ]);
}

export const WORLD_COLORS: readonly WorldColors[] = [
  {
    id: 'hearth-timber',
    name: 'Hearth & Timber',
    description:
      'The colors the models have now: dark shingle roofs, deep brown logs, grey stone, a soft noon light.',
    round: 1,
    swap: new Map(),
    light: CURRENT_LIGHT,
  },
  {
    id: 'storybook-tiles',
    name: 'Storybook Tiles',
    description:
      'Red clay tile roofs, warm orange timber and golden thatch over cream plaster, slate turned plum: the bright storybook village of a classic city-builder. Warm, strong noon light.',
    round: 1,
    swap: swapFor({
      roof: 0xb5452c,
      roofDark: 0x8c3322,
      slate: 0x6a5a78,
      thatch: 0xe3b553,
      timber: 0xb0652c,
      timberDark: 0x6a3a1c,
      timberFresh: 0xe0a868,
      logs: [0xa0642f, 0x8c5527, 0xb2733a],
      logEnd: 0xe8b878,
      planks: 0xc07a3c,
      plaster: 0xf3e4c0,
      stone: 0xa9a69f,
      stoneDark: 0x86847e,
      stoneLight: 0xc9c5bb,
    }),
    light: {
      sun: 0xfff0d2,
      sunIntensity: 3.0,
      hemiSky: 0xd6ecff,
      hemiGround: 0x7a8a4a,
      hemiIntensity: 1.7,
      skyTop: 0x4f97e0,
      skyHorizon: 0xd8ecf7,
    },
  },
  {
    id: 'terracotta-afternoon',
    name: 'Terracotta Afternoon',
    description:
      'Orange terracotta roofs, dark half-timber against pale plaster, sandy warm stone, in a golden afternoon light: the rich merchant town of a historical builder.',
    round: 1,
    swap: swapFor({
      roof: 0xc4683a,
      roofDark: 0x9a4c28,
      slate: 0x5e6a7a,
      thatch: 0xd9a85a,
      timber: 0x7e4a26,
      timberDark: 0x4a2a16,
      timberFresh: 0xd49a5e,
      logs: [0x8a5a33, 0x7a4e2c, 0x966339],
      logEnd: 0xdcaa70,
      planks: 0xa86d3e,
      plaster: 0xeedcb4,
      stone: 0xb3a590,
      stoneDark: 0x8f8370,
      stoneLight: 0xcdbfa6,
    }),
    light: {
      sun: 0xffe2b0,
      sunIntensity: 2.9,
      hemiSky: 0xcfe3ff,
      hemiGround: 0x806a40,
      hemiIntensity: 1.5,
      skyTop: 0x5a92cf,
      skyHorizon: 0xf0dcc0,
    },
  },
  {
    id: 'bright-indie',
    name: 'Bright Indie',
    description:
      'Clean and punchy: honey-gold thatch and bright orange wood, blue slate on stone buildings, light stone, a crisp white noon: every building pops off the grass like a hand-painted indie game.',
    round: 1,
    swap: swapFor({
      roof: 0x9a5e2c,
      roofDark: 0x744522,
      slate: 0x4f6e9a,
      thatch: 0xf0c25a,
      timber: 0xc27a3a,
      timberDark: 0x7a4520,
      timberFresh: 0xeab878,
      logs: [0xb6743a, 0xa0652f, 0xc98444],
      logEnd: 0xf0c486,
      planks: 0xd08c48,
      plaster: 0xf6ead0,
      stone: 0xb7b5ae,
      stoneDark: 0x8e8c86,
      stoneLight: 0xd4d1ca,
    }),
    light: {
      sun: 0xffffff,
      sunIntensity: 3.2,
      hemiSky: 0xdff0ff,
      hemiGround: 0x7a8c4e,
      hemiIntensity: 1.9,
      skyTop: 0x4a9be8,
      skyHorizon: 0xdcf0fb,
    },
  },
];
