/**
 * Builder options: researched specialists trained at the town hall. Same rig
 * and animations as everyone, with a hammer and a hammering swing, dressed
 * for the building site. Team color is the main garment, and each reads as
 * different from the woodcutter and the miner at a glance (tool belts,
 * aprons, caps).
 */
import { DEFAULT_PROPORTIONS, type HumanModel } from '../models/humanRig';
import { shade } from '../models/modelKit';
import type { VariantMeta } from './types';
import { person } from './workers';

export interface BuilderVariant extends VariantMeta {
  build(teamColor: number): HumanModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LINEN = 0xd9cdb0;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;

export const BUILDER_VARIANTS: readonly BuilderVariant[] = [
  {
    id: 'hooded-builder',
    name: 'Hooded Builder',
    description: 'Matches your Hooded Woodcutter: team hood and capelet over a long carpenter apron.',
    round: 1,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN_TAN,
        hair: 0x5a3a22,
        hairStyle: 'short',
        beard: 0x5a3a22,
        shirt: LINEN,
        sleeves: 'rolled',
        apron: 0xb08a5a,
        capelet: team,
        hood: team,
        trousers: 0x4a4436,
        boots: BOOT,
        belt: LEATHER_DARK,
      }),
      DEFAULT_PROPORTIONS,
      'hammer',
    ),
  },
  {
    id: 'carpenter',
    name: 'Carpenter',
    description: 'Team tunic, leather tool apron, straw hat against the sun on the rafters.',
    round: 1,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN,
        hair: 0x8a5a32,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'rolled',
        apron: LEATHER,
        trousers: 0x5a4a3a,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat: { kind: 'straw', color: 0xd9b765 },
      }),
      DEFAULT_PROPORTIONS,
      'hammer',
    ),
  },
  {
    id: 'mason',
    name: 'Mason',
    description: 'Broad stone mason in a pale smock with a team tunic hem and a linen coif.',
    round: 1,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x3e2e22,
        hairStyle: 'short',
        beard: 0x3e2e22,
        shirt: 0xcfc6b4,
        sleeves: 'long',
        tunicSkirt: team,
        trousers: 0x4d4436,
        boots: BOOT,
        belt: LEATHER,
        hat: { kind: 'coif', color: 0xe6dcc6 },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.185 },
      'hammer',
    ),
  },
  {
    id: 'guild-builder',
    name: 'Guild Builder',
    description: 'Quilted team gambeson of the builders’ guild, knit cap and a leather apron.',
    round: 1,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN,
        hair: 0x6b4426,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'long',
        quilted: true,
        apron: LEATHER,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat: { kind: 'knitCap', color: shade(team, 0.6) },
      }),
      DEFAULT_PROPORTIONS,
      'hammer',
    ),
  },
  {
    id: 'site-foreman',
    name: 'Site Foreman',
    description: 'Team vest over a linen shirt, kerchief, sturdy build: runs the building site.',
    round: 1,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x2e241c,
        hairStyle: 'short',
        beard: 0x2e241c,
        shirt: LINEN,
        sleeves: 'rolled',
        vest: team,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        hat: { kind: 'kerchief', color: 0x8a3a2a },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.19 },
      'hammer',
    ),
  },
  {
    id: 'builder-toolroll',
    name: 'Builder with Tool Roll',
    description:
      'Round 3, jobs at a glance: a team vest over a linen shirt, a long canvas apron, a team kerchief knotted on the head, a pouch of nails and a roll of tools with a mallet on the back.',
    round: 3,
    build: person(
      (team) => ({
        build: 'normal',
        skin: SKIN,
        hair: 0x8a6a3a,
        hairStyle: 'short',
        shirt: 0xd9cdb0,
        sleeves: 'rolled',
        vest: team,
        apron: 0xd8cbb0,
        trousers: 0x5a4a3a,
        boots: BOOT,
        belt: LEATHER,
        pouch: LEATHER,
        hat: { kind: 'kerchief', color: team },
        pack: { kind: 'toolRoll', color: LEATHER },
      }),
      DEFAULT_PROPORTIONS,
      'hammer',
    ),
  },
];
