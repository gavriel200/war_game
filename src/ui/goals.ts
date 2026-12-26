/**
 * First steps (gameplay review, 2026-12-26: "a new game opens on idle workers, 0 wood and no hint
 * of what to do first"): a short list of goals that teach the loop, each ticked off by what has
 * happened in the World. The HUD shows the next few; the list ends at the town hall's level II.
 * Pure (reads the World).
 */
import { storedTotal } from '../sim/storage';
import type { PlayerId } from '../sim/types';
import { hallLevel, type World } from '../sim/world';

export interface Goal {
  text: string;
  done: boolean;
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
  return [
    {
      text: 'Send your workers to chop wood: select them, right-click a tree',
      done: chopping || has('woodcutters', false),
    },
    {
      text: 'Gather 80 wood into the Wood Store',
      done: storedTotal(world, me, 'wood') >= 80 || has('woodcutters', false),
    },
    { text: "Build the Woodcutters' Hall (Build tab, B)", done: has('woodcutters') },
    { text: 'Train a fourth worker at the town hall', done: workers >= 4 },
    { text: 'Research a topic: send a worker into the hall to learn it', done: techs.length > 0 },
    { text: "Build a Builder's Yard and train a builder", done: units.some((u) => u.kind === 'builder') },
    { text: 'Upgrade the town hall to level II', done: hallLevel(world, me) >= 2 },
  ];
}
