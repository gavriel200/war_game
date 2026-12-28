/**
 * Jump-in scenarios for testing: instead of starting from nothing, the game
 * can start from a real progression. The scripted Wood Age player
 * (ai/woodAgeBot.ts) plays the starter map with ordinary Commands until the
 * scenario's moment, so the state is clean and right (deterministic: the
 * same seed always gives the same town). Its people keep doing what they
 * were doing when you take over.
 *
 * Played in steps (`advance`) so a page can show progress meanwhile.
 */
import { setUpQuarry } from './quarry';
import { isUnlocked } from './tech';
import { createWoodAgeBot, think, type WoodAgeBot } from './ai/woodAgeBot';
import { enqueueCommand } from './commands';
import { secondsToTicks, UNIT_DEFS } from './config';
import { addHerds, createStartingScenario } from './scenario';
import { addEnemyVillage, setRaids } from './systems/raids';
import { stepWorld } from './simulation';
import type { Unit } from './types';
import type { World } from './world';

export type ScenarioId = 'start' | 'hall2' | 'hall3' | 'quarry' | 'militia' | 'siege' | 'assault' | 'woodEnd';

export interface ScenarioDef {
  id: ScenarioId;
  name: string;
  description: string;
  /** Rough game minutes it plays (for the progress bar). */
  minutes: number;
  /** Plays the bot's militia goals too (Training Yard, Throwing Range, soldiers). */
  militia?: boolean;
  /** Raids switched on when you take over (the first band a minute and a half later). */
  raids?: boolean;
  /** The bot also attacks the enemy village once clearly stronger (and the raids are on meanwhile). */
  offense?: boolean;
  done(bot: WoodAgeBot, world: World): boolean;
  /** Set up once it is reached, before you take over (a Quarry at work…). */
  after?(world: World): void;
}

export const SCENARIOS: readonly ScenarioDef[] = [
  {
    id: 'start',
    name: 'Fresh start',
    description: 'The normal start: a town hall, a wood store and three workers.',
    minutes: 0,
    done: () => true,
  },
  {
    id: 'hall2',
    name: 'Town hall II',
    description:
      "About 13 minutes in: lodge, Builder's Yard, a second store, ~9 people, the hall just reached level II.",
    minutes: 13,
    done: (bot) => bot.milestones.hallLevel2 !== undefined,
  },
  {
    id: 'hall3',
    name: 'Town hall III',
    description:
      'About 28 minutes in: Quarrying done, a mining workshop with miners, builders, ~20 people, the hall at level III.',
    minutes: 28,
    done: (bot) => bot.milestones.hallLevel3 !== undefined,
  },
  {
    id: 'quarry',
    name: 'Quarry',
    description:
      'The Town hall III town with a Mountain Rock nearby and a finished Quarry in front of it: the miners at work, some stone already in the yard (right-click the Quarry with workers to carry it).',
    minutes: 28,
    done: (bot) => bot.milestones.hallLevel3 !== undefined,
    after: (world) => {
      setUpQuarry(world, 0);
    },
  },
  {
    id: 'militia',
    name: 'Militia',
    description:
      'Town hall III with a Training Yard, a Throwing Range and a War Tent: clubmen, spearmen and slingers ready, the bell and horn learned (try the Dev tab: Raiders).',
    minutes: 36,
    militia: true,
    done: (bot, world) => {
      if (bot.milestones.hallLevel3 === undefined) return false;
      const soldiers = [...world.units.values()].filter((u) => u.owner === bot.player);
      // The bell and horn learned at the War Tent (user, 2026-12-27: locked until researched).
      return militiaReady(soldiers) && isUnlocked(world, bot.player, 'warHorn');
    },
  },
  {
    id: 'siege',
    name: 'Under attack',
    description:
      'The Militia town, with raids switched on: the first band sets out from the enemy village in the south-east 90 s after you take over, then more every few minutes, each one bigger.',
    minutes: 36,
    militia: true,
    raids: true,
    done: (bot, world) => {
      if (bot.milestones.hallLevel3 === undefined) return false;
      const soldiers = [...world.units.values()].filter((u) => u.owner === bot.player);
      // The bell and horn learned at the War Tent (user, 2026-12-27: locked until researched).
      return militiaReady(soldiers) && isUnlocked(world, bot.player, 'warHorn');
    },
  },
  {
    id: 'assault',
    name: 'Assault',
    description:
      'The scripted town raises its militia, then raids start: it beats them off and marches on the enemy village once clearly stronger. You take over as the strike force sets out.',
    minutes: 40,
    militia: true,
    raids: true,
    offense: true,
    done: (bot) => bot.strike !== null,
  },
  {
    id: 'woodEnd',
    name: 'End of the Wood Age',
    description:
      'About 50 minutes in: Masonry done and the hall at level IV, ~26 people, stone flowing; the town behind its wall with trenches toward the enemy, two watchtowers manned and soldiers at their posts.',
    minutes: 50,
    militia: true,
    // Defended the way a town should be (user: "the idea of hiding behind a wall, having trenches
    // to slow enemies, placing watchtowers and having people there"), whatever the seed.
    done: (bot, world) => bot.milestones.hallLevel4 !== undefined && defended(bot, world),
  },
];

/**
 * The militia is ready: 2 slingers and 4 melee, and every soldier on a post
 * (guarding, patrolling, in a tower), so the town you take over is defended
 * the way the bot planned it, not soldiers standing about.
 */
function militiaReady(units: readonly Unit[]): boolean {
  const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
  return (
    units.filter((u) => u.kind === 'slinger').length >= 2 &&
    units.filter((u) => u.kind === 'clubman' || u.kind === 'spearman').length >= 4 &&
    soldiers.every((u) => u.task.kind === 'guard' || u.task.kind === 'patrol' || u.task.kind === 'garrison')
  );
}

/**
 * The town is behind its wall: the wall laid and finished, trenches dug
 * toward the enemy, two watchtowers standing, and the militia at its posts
 * (throwers in the towers).
 */
function defended(bot: WoodAgeBot, world: World): boolean {
  if (!bot.wall || !bot.trenched) return false;
  const mine = [...world.buildings.values()].filter((b) => b.owner === bot.player);
  if (mine.some((b) => b.line && !b.complete)) return false;
  if (mine.filter((b) => b.kind === 'watchtower' && b.complete).length < 2) return false;
  const units = [...world.units.values()].filter((u) => u.owner === bot.player);
  return militiaReady(units) && units.some((u) => u.task.kind === 'garrison');
}

export function scenarioDef(id: string): ScenarioDef | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export interface ScenarioPlayer {
  readonly world: World;
  readonly def: ScenarioDef;
  /** Game seconds played so far. */
  readonly seconds: number;
  /** True once the scenario's moment is reached (or it ran out of time). */
  readonly finished: boolean;
  /** Plays up to `seconds` more game seconds; stops early when finished. */
  advance(seconds: number): void;
  /** Plays on past the finish, the bot still thinking (to watch what it does next, in checks). */
  playOn(seconds: number): void;
}

/** Longest a scenario plays before giving up (game minutes). */
const MAX_MINUTES = 90;

export function createScenarioPlayer(def: ScenarioDef, seed = 1): ScenarioPlayer {
  const world = createStartingScenario(seed);
  addHerds(world);
  addEnemyVillage(world);
  const bot = createWoodAgeBot(0, { militia: def.militia ?? false, offense: def.offense ?? false });
  let seconds = 0;
  let finished = def.done(bot, world);
  const perSecond = secondsToTicks(1);
  return {
    world,
    def,
    get seconds() {
      return seconds;
    },
    get finished() {
      return finished;
    },
    playOn(max: number) {
      for (let s = 0; s < max; s++) {
        for (const c of think(bot, world)) enqueueCommand(world, c);
        for (let t = 0; t < perSecond; t++) stepWorld(world);
        seconds++;
      }
    },
    advance(max: number) {
      for (let s = 0; s < max && !finished; s++) {
        for (const c of think(bot, world)) enqueueCommand(world, c);
        // An assault: raids start once the militia stands (a band before that burns an
        // undefended town), so the town fights them off before it strikes back.
        if (
          def.offense &&
          !world.raids.on &&
          militiaReady([...world.units.values()].filter((u) => u.owner === 0))
        ) {
          setRaids(world, 0, true);
          world.raids.next = world.tick + secondsToTicks(60);
        }
        for (let t = 0; t < perSecond; t++) stepWorld(world);
        seconds++;
        finished = def.done(bot, world) || seconds >= MAX_MINUTES * 60;
        if (finished) def.after?.(world);
        if (finished && def.raids) {
          setRaids(world, 0, true);
          world.raids.next = world.tick + secondsToTicks(90);
        }
      }
    },
  };
}
