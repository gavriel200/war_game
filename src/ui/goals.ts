/**
 * First steps (gameplay review, 2026-12-26: "a new game opens on idle workers, 0 wood and no hint
 * of what to do first"): a short list of goals that teach the loop, each ticked off by what has
 * happened in the World. The HUD shows the next few; the list ends at the town hall's level II.
 * Pure (reads the World).
 */
import { BUILDING_DEFS } from '../sim/config';
import { storedTotal } from '../sim/storage';
import type { BuildingKind, PlayerId, ResourceType } from '../sim/types';
import { hallLevel, type World } from '../sim/world';

/**
 * What "Show me" does for a goal (the game resolves it): pick the hall's spot, look at an idle
 * worker, the nearest tree or the town hall, or start placing a building.
 */
export type GoalFocus =
  | { kind: 'spot' } // opens the Build tab
  | { kind: 'worker' }
  | { kind: 'tree' }
  | { kind: 'hall' }
  | { kind: 'build'; building: BuildingKind; store?: ResourceType }
  /** The next idle villager (as the full stop key). */
  | { kind: 'idle' }
  /** A dock tab. */
  | { kind: 'tab'; tab: 'build' | 'research' | 'people' | 'rules' }
  /** The suggested spot for the town (ui/townSite.ts). */
  | { kind: 'site' }
  /** Your building of this kind (selected, camera on it); the Build tab while there is none. */
  | { kind: 'find'; building: BuildingKind };

export interface Goal {
  text: string;
  done: boolean;
  /** Why it matters, or how: shown under the goal being worked on. */
  why?: string;
  show?: GoalFocus;
}

/** The first-steps goals for `me`, in order, each with whether it is done. */
export function firstSteps(world: World, me: PlayerId): Goal[] {
  const units = [...world.units.values()].filter((u) => u.owner === me);
  const buildings = [...world.buildings.values()].filter((b) => b.owner === me);
  const has = (kind: string, done = true): boolean =>
    buildings.some((b) => b.kind === kind && (!done || b.complete));
  const techs = world.players[me]?.techs ?? [];
  const chopping = units.some((u) => u.task.kind === 'gather' && u.task.resource === 'wood');
  const workers = units.filter((u) => u.kind === 'worker').length;
  // Founding (user, 2026-12-26: "start with only one worker… the steps recommended on the side as
  // tasks, for the next task"; then "it should make the player [place the base] so he can choose
  // the place… should guide him nice with things to do"). A settled start has these done already.
  const hall = buildings.find((b) => b.kind === 'townHall');
  const placed = hall !== undefined;
  const founded = hall?.complete ?? false;
  const hallWood = hall && !hall.complete ? hall.delivered.wood : founded ? Infinity : 0;
  const hallNeeds = BUILDING_DEFS.townHall.cost.wood ?? 0;
  return [
    {
      text: 'Choose where your town will stand: Build tab (B), Town Hall, then click a spot',
      why: 'A good spot is marked on the land (open, flat, near trees and grey stone). Send your scout ahead (select it, right-click far away) to see more. You found only one town.',
      done: placed,
      show: { kind: 'site' },
    },
    {
      text: 'Chop wood: select your worker (click it), then right-click a tree',
      why: 'Wood builds everything at first. Your worker carries each load straight to the town hall site.',
      done: chopping || hallWood > 0 || founded,
      show: { kind: 'worker' },
    },
    {
      text: `Bring ${hallNeeds} wood to the town hall site (${Math.min(hallWood, hallNeeds)}/${hallNeeds})`,
      why: 'Keep your worker chopping: the trees closest to the site are the quickest.',
      done: hallWood >= hallNeeds || founded,
      show: { kind: 'tree' },
    },
    {
      text: 'Your worker builds the town hall once the wood is in',
      why: 'The hall trains workers, holds your research and is the heart of the town: if it falls, you lose.',
      done: founded,
      show: { kind: 'hall' },
    },
    {
      text: 'Build a Wood Store (Build tab, B) and keep chopping: the wood goes into it',
      why: 'The town hall keeps nothing itself. Put the store near the trees: shorter walks, faster wood.',
      done: has('storehouse'),
      show: { kind: 'build', building: 'storehouse', store: 'wood' },
    },
    {
      text: 'Train two more workers at the town hall (click it)',
      why: 'More hands, more wood. Each worker costs 40 wood: the price is on its button.',
      done: workers >= 3,
      show: { kind: 'hall' },
    },
    {
      text: 'Send your workers to chop wood: select them, right-click a tree',
      why: 'Drag a box around several workers to select them all at once.',
      done: (chopping && workers >= 3) || has('woodcutters', false),
      show: { kind: 'worker' },
    },
    {
      text: 'Gather 80 wood into the Wood Store',
      done: storedTotal(world, me, 'wood') >= 80 || has('woodcutters', false),
      show: { kind: 'tree' },
    },
    {
      text: "Build the Woodcutters' Hall (Build tab, B)",
      why: 'It trains woodcutters, who chop faster than workers.',
      done: has('woodcutters'),
      show: { kind: 'build', building: 'woodcutters' },
    },
    { text: 'Train a fourth worker at the town hall', done: workers >= 4, show: { kind: 'hall' } },
    {
      text: 'Research a topic: send a worker into the hall to learn it',
      why: 'The Research tab (T) shows what your town can learn: new buildings, better tools.',
      done: techs.length > 0,
      show: { kind: 'hall' },
    },
    {
      text: "Build a Builder's Yard and train a builder",
      why: 'Builders raise buildings much faster than workers.',
      done: units.some((u) => u.kind === 'builder'),
      show: { kind: 'build', building: 'builderYard' },
    },
    {
      text: 'Upgrade the town hall to level II',
      why: 'A bigger hall opens new research and buildings, and the town around it grows.',
      done: hallLevel(world, me) >= 2,
      show: { kind: 'hall' },
    },
  ];
}
