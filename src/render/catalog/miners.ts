/**
 * Miner options: workers retrained at the mining workshop. Same rig and
 * animations as the workers, with a pickaxe instead of the axe, dressed for
 * dirty work. The team color stays the main garment so they read as yours,
 * and each looks clearly different from the woodcutter at a glance.
 */
import { DEFAULT_PROPORTIONS, type HumanModel } from '../models/humanRig';
import { shade } from '../models/modelKit';
import type { VariantMeta } from './types';
import { person } from './workers';

export interface MinerVariant extends VariantMeta {
  build(teamColor: number): HumanModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LINEN = 0xd9cdb0;
const SOOTY = 0x5a5550;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;

export const MINER_VARIANTS: readonly MinerVariant[] = [
  {
    id: 'hooded-miner',
    name: 'Hooded Miner',
    description: 'Matches your Hooded Woodcutter: team hood and capelet, plus a heavy leather apron.',
    round: 1,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN_TAN,
        hair: 0x4a3020,
        hairStyle: 'short',
        beard: 0x4a3020,
        shirt: LINEN,
        sleeves: 'rolled',
        apron: LEATHER,
        capelet: team,
        hood: team,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER_DARK,
      }),
      DEFAULT_PROPORTIONS,
      'pickaxe',
    ),
  },
  {
    id: 'leather-cap-miner',
    name: 'Leather Cap Miner',
    description: 'Team tunic with rolled sleeves, sooty work apron, dark leather cap and a full beard.',
    round: 1,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN,
        hair: 0x2e241c,
        hairStyle: 'short',
        beard: 0x2e241c,
        shirt: team,
        sleeves: 'rolled',
        apron: SOOTY,
        trousers: 0x4a4436,
        boots: BOOT,
        belt: LEATHER,
        hat: { kind: 'knitCap', color: LEATHER_DARK },
      }),
      DEFAULT_PROPORTIONS,
      'pickaxe',
    ),
  },
  {
    id: 'gambeson-miner',
    name: 'Padded Miner',
    description: 'Quilted team gambeson against falling rock, linen coif. Sturdy and very medieval.',
    round: 1,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x5a3a22,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'long',
        quilted: true,
        tunicSkirt: shade(team, 0.85),
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        hat: { kind: 'coif', color: 0xd8cdb4 },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.185 },
      'pickaxe',
    ),
  },
  {
    id: 'vest-digger',
    name: 'Vest Digger',
    description: 'Broad, bare-armed digger: linen shirt, team vest, kerchief on the head.',
    round: 1,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x6b4426,
        hairStyle: 'short',
        beard: 0x6b4426,
        shirt: LINEN,
        sleeves: 'rolled',
        vest: team,
        trousers: 0x5a4a3a,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat: { kind: 'kerchief', color: shade(team, 0.75) },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.19, upperArm: 0.26 },
      'pickaxe',
    ),
  },
  {
    id: 'prospector',
    name: 'Prospector',
    description: 'Team tunic and hood over a gray shirt, gold-trimmed belt. A miner with some pride.',
    round: 1,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x8a5a32,
        hairStyle: 'short',
        shirt: 0x8a8580,
        sleeves: 'long',
        tunicSkirt: team,
        hood: team,
        trousers: 0x4d4436,
        boots: BOOT,
        belt: 0xb08a3a,
      }),
      DEFAULT_PROPORTIONS,
      'pickaxe',
    ),
  },
  {
    id: 'miner-basket',
    name: 'Miner with Stone Basket',
    description:
      'Round 3, jobs at a glance: a team shirt under a dark quilted work coat, a dented iron kettle hat, a sooty apron and a basket of stone on the back, the pick in hand.',
    round: 3,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x2a2018,
        hairStyle: 'short',
        beard: 0x2a2018,
        shirt: team,
        sleeves: 'long',
        quilted: true,
        apron: 0x3e3a34,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat: { kind: 'kettleHat', color: 0x6a6a6a },
        pack: { kind: 'stoneBasket', color: LEATHER },
      }),
      DEFAULT_PROPORTIONS,
      'pickaxe',
    ),
  },
];
