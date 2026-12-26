/**
 * Scout options (user: "add scout unit"; then "they should be with no
 * weapon, just have better range for visibility"): a light, fast lookout
 * trained at the town hall who sees far. Same rig as the workers, slim
 * build, travel clothes, a walking staff or empty hands, never a weapon;
 * the team color stays prominent so a lone scout far from town still reads
 * as yours. After Falconry their hawk circles overhead (catalog/hawks.ts).
 */
import { DEFAULT_PROPORTIONS, type HumanModel } from '../models/humanRig';
import type { VariantMeta } from './types';
import { person } from './workers';

import { DATA as RANGER } from '../prebuilt/data/rangerUe';
import { riggedPerson } from '../prebuilt/riggedPerson';

export interface ScoutVariant extends VariantMeta {
  build(teamColor: number): HumanModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;
const GREEN_CLOTH = 0x4f5f3a;
const BROWN_CLOTH = 0x6b5034;

/** Lean and long-legged: built for distance. */
const SLIM = { ...DEFAULT_PROPORTIONS };

export const SCOUT_VARIANTS: readonly ScoutVariant[] = [
  {
    id: 'hooded-ranger',
    name: 'Hooded Ranger',
    description:
      'A woodland ranger: team hood and capelet over a green tunic, leg wraps and a tall walking staff.',
    round: 2,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN_TAN,
        hair: 0x3a2a1e,
        hairStyle: 'short',
        shirt: GREEN_CLOTH,
        sleeves: 'long',
        tunicSkirt: GREEN_CLOTH,
        capelet: team,
        hood: team,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER_DARK,
        legWraps: 0xb8a888,
        pouch: LEATHER,
      }),
      SLIM,
      'staff',
    ),
  },
  {
    id: 'outrider',
    name: 'Outrider',
    description:
      'Team tunic and leather bracers, bare head, long hair tied back, hands free and travelling light.',
    round: 2,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x8a5a2e,
        hairStyle: 'long',
        shirt: team,
        sleeves: 'rolled',
        tunicSkirt: team,
        trousers: BROWN_CLOTH,
        boots: BOOT,
        belt: LEATHER,
        bracers: LEATHER_DARK,
        pouch: LEATHER,
      }),
      SLIM,
      'none',
    ),
  },
  {
    id: 'pathfinder',
    name: 'Pathfinder',
    description:
      'A trail-worn pathfinder in a brown travel cloak with a team capelet and a knit cap, leaning on a staff.',
    round: 2,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN_TAN,
        hair: 0x2e241c,
        hairStyle: 'short',
        beard: 0x2e241c,
        shirt: BROWN_CLOTH,
        sleeves: 'long',
        vest: LEATHER,
        capelet: team,
        hat: { kind: 'knitCap', color: team },
        trousers: 0x4a4038,
        boots: BOOT,
        belt: LEATHER_DARK,
        legWraps: 0x8a7a60,
      }),
      SLIM,
      'staff',
    ),
  },
  {
    id: 'quilted-lookout',
    name: 'Quilted Lookout',
    description:
      'A padded team gambeson and a coif: a little sturdier looking, hands free with a pouch for messages.',
    round: 2,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x4a3020,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'long',
        quilted: true,
        hat: { kind: 'coif', color: 0xd9cdb0 },
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        pouch: LEATHER_DARK,
      }),
      SLIM,
      'none',
    ),
  },
  {
    id: 'ready-hooded-ranger',
    name: 'Ready-made Ranger',
    description:
      'A ready-made scout with true-to-life proportions (Quaternius Universal Base Character in the Ranger outfit, free CC0): a deep hood in your team colour, leather jerkin with belts, a pauldron, bracers, knee pads and tall boots, on our own skeleton with our animations, staff and hawk.',
    round: 4,
    build: (team) => riggedPerson(RANGER, team, 'staff', { head: 1, lift: 0.2, sat: 0.15 }),
  },
  {
    id: 'scout-bedroll',
    name: 'Scout with Bedroll',
    description:
      'Round 3, jobs at a glance: a long team cloak with its hood up and a fur collar, leg wraps, a bedroll and quiver across the back and a walking staff: someone who sleeps out on the road.',
    round: 3,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x3a2a1e,
        hairStyle: 'short',
        shirt: BROWN_CLOTH,
        sleeves: 'long',
        tunicSkirt: team,
        capelet: team,
        hood: team,
        furCollar: 0x8a7a62,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER_DARK,
        legWraps: 0xb8a888,
        pack: { kind: 'bedroll', color: team },
      }),
      SLIM,
      'staff',
    ),
  },
];
