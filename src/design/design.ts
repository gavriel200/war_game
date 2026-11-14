/** Resolves design choices into concrete catalog variants. No JSON import here (safe for the lab). */
import { FLORA_STYLES, type FloraStyle } from '../render/catalog/flora';
import { GROUND_STYLES, type GroundStyle } from '../render/catalog/grounds';
import { ROCK_STYLES, type RockStyle } from '../render/catalog/rocks';
import { STONE_DEPOSIT_STYLES, type StoneDepositStyle } from '../render/catalog/stoneDeposits';
import { TOWN_HALL_VARIANTS, type TownHallVariant } from '../render/catalog/townHalls';
import { TREE_STYLES, type TreeStyle } from '../render/catalog/trees';
import { WORKER_VARIANTS, type WorkerVariant } from '../render/catalog/workers';
import { type DesignChoices, resolveVariant } from './choices';

export interface ActiveDesign {
  townHall: TownHallVariant;
  worker: WorkerVariant;
  trees: TreeStyle;
  stone: StoneDepositStyle;
  ground: GroundStyle;
  rocks: RockStyle;
  flora: FloraStyle;
}

export function designFromChoices(choices: DesignChoices): ActiveDesign {
  const pick = (c: keyof DesignChoices['categories']) => choices.categories[c]?.selected;
  return {
    townHall: resolveVariant(TOWN_HALL_VARIANTS, pick('townHall')),
    worker: resolveVariant(WORKER_VARIANTS, pick('worker')),
    trees: resolveVariant(TREE_STYLES, pick('trees')),
    stone: resolveVariant(STONE_DEPOSIT_STYLES, pick('stone')),
    ground: resolveVariant(GROUND_STYLES, pick('ground')),
    rocks: resolveVariant(ROCK_STYLES, pick('rocks')),
    flora: resolveVariant(FLORA_STYLES, pick('flora')),
  };
}
