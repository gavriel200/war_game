/**
 * Worker (villager) options. All are built on the anatomical human rig
 * (models/humanRig.ts) and dressed from an Outfit, so they share one set of
 * animations. The team color is always the main garment.
 *
 * Round 1 (simple blocky rig) was retired: the user asked for more
 * anatomically accurate people, which needed a new skeleton.
 */
import { dressHuman, type Outfit } from '../models/humanBody';
import { createHumanRig, DEFAULT_PROPORTIONS, type HumanModel, type HumanTool } from '../models/humanRig';
import { shade } from '../models/modelKit';
import type { VariantMeta } from './types';

import { DATA as VILLAGER } from '../prebuilt/data/peasant';
import { riggedPerson } from '../prebuilt/riggedPerson';

export interface WorkerVariant extends VariantMeta {
  build(teamColor: number): HumanModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LINEN = 0xd9cdb0;
const LEATHER = 0x6a4428;
const BOOT = 0x3b2a1e;

/** A person on the shared rig, dressed in `outfit`, working with `tool`. */
export function person(
  outfit: (team: number) => Outfit,
  proportions = DEFAULT_PROPORTIONS,
  tool: HumanTool = 'axe',
) {
  return (team: number): HumanModel => {
    const model = createHumanRig(proportions, tool);
    dressHuman(model, outfit(team));
    return model;
  };
}

export const WORKER_VARIANTS: readonly WorkerVariant[] = [
  {
    id: 'peasant-farmer',
    name: 'Peasant Farmer',
    description: 'Team-colored tunic over linen, leather belt and boots, wide straw hat.',
    round: 2,
    build: person((team) => ({
      build: 'normal',
      skin: SKIN,
      hair: 0x6b4426,
      hairStyle: 'short',
      shirt: team,
      sleeves: 'long',
      tunicSkirt: shade(team, 0.9),
      trousers: 0x5a4a3a,
      boots: BOOT,
      belt: LEATHER,
      hat: { kind: 'straw', color: 0xd9b765 },
    })),
  },
  {
    id: 'hooded-woodcutter',
    name: 'Hooded Woodcutter',
    description: 'Linen shirt with rolled sleeves, leather vest, team hood and capelet, beard.',
    round: 2,
    build: person((team) => ({
      build: 'normal',
      skin: SKIN_TAN,
      hair: 0x4a3020,
      hairStyle: 'short',
      beard: 0x4a3020,
      shirt: LINEN,
      sleeves: 'rolled',
      vest: 0x5e3d24,
      capelet: team,
      hood: team,
      trousers: 0x4a4a36,
      boots: BOOT,
      belt: 0x3e2a1a,
    })),
  },
  {
    id: 'village-woman',
    name: 'Village Woman',
    description: 'Long team-colored dress, linen apron and headscarf, braided hair.',
    round: 2,
    build: person(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x8a4a28,
        hairStyle: 'long',
        shirt: shade(team, 0.9),
        sleeves: 'long',
        dress: team,
        apron: 0xefe6d0,
        trousers: 0x5a4a3a,
        boots: 0x4a3426,
        belt: LEATHER,
        hat: { kind: 'kerchief', color: 0xece0c4 },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.155, thigh: 0.32, shin: 0.3, torso: 0.41 },
    ),
  },
  {
    id: 'sturdy-laborer',
    name: 'Sturdy Laborer',
    description: 'Broad-shouldered, rolled sleeves, leather work apron, knit cap and dark beard.',
    round: 2,
    build: person(
      (team) => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x2e241c,
        hairStyle: 'short',
        beard: 0x2e241c,
        shirt: team,
        sleeves: 'rolled',
        apron: 0x7a5434,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        hat: { kind: 'knitCap', color: 0x7a6a58 },
      }),
      { ...DEFAULT_PROPORTIONS, shoulderHalf: 0.19, upperArm: 0.26 },
    ),
  },
  {
    id: 'gambeson-peasant',
    name: 'Gambeson Peasant',
    description: 'Padded, quilted team gambeson with a linen coif. Most "medieval" of the set.',
    round: 2,
    build: person((team) => ({
      build: 'normal',
      skin: SKIN,
      hair: 0x5a3a22,
      hairStyle: 'short',
      shirt: team,
      sleeves: 'long',
      quilted: true,
      tunicSkirt: team,
      trousers: 0x4d4436,
      boots: BOOT,
      belt: LEATHER,
      hat: { kind: 'coif', color: 0xe6dcc6 },
    })),
  },
  {
    id: 'ready-villager',
    name: 'Ready-made Villager',
    description:
      'A ready-made villager with true-to-life proportions (Quaternius Universal Base Character in the Peasant outfit, free CC0): linen shirt, laced jerkin, wrapped trousers and boots, hair and beard, worn on our own skeleton with our axe and our animations. The tunic takes your team colour.',
    round: 5,
    build: (team) => riggedPerson(VILLAGER, team, 'axe', { head: 1, lift: 0.2, sat: 0.15 }),
  },
  {
    id: 'woodcutter-pack',
    name: 'Woodcutter with Log Frame',
    description:
      'Round 3, jobs at a glance (your notes: "tool, hat, pack and apron per job, team color on a big area"): a long team tunic down to the knees, a knit cap in team colors, a frame of split logs on the back and the axe: a woodcutter from across the map.',
    round: 3,
    build: person((team) => ({
      build: 'broad',
      skin: SKIN_TAN,
      hair: 0x6b4426,
      hairStyle: 'short',
      beard: 0x6b4426,
      shirt: team,
      sleeves: 'rolled',
      tunicSkirt: team,
      trousers: 0x5a4a3a,
      boots: BOOT,
      belt: LEATHER,
      hat: { kind: 'knitCap', color: team },
      pack: { kind: 'logs', color: LEATHER },
    })),
  },
];
