/**
 * A scripted player for the Wood Age: plays the starter map with the same
 * Commands a person would, from 3 workers to the town hall's fourth level
 * (the end of the Wood Age). It grows the village to its housing, builds
 * the research halls, studies a fixed list of topics with a learner each,
 * sends builders to every upgrade, and gets a few miners once Quarrying is
 * done.
 *
 * Used headless to measure pacing (sim/pacing.test.ts and `npm run pacing`):
 * when each key moment lands with the numbers in config.ts. It plays
 * briskly and never idles, so a person gets there later. It only reads the
 * World and issues Commands; deterministic (no randomness, insertion order).
 */
import { checkLinePlacement, checkPlacement } from '../buildingPlacement';
import { villageHall } from '../systems/raids';
import {
  lodgeSpot,
  roadEnds,
  roadLine,
  spotNear,
  storeSpot,
  type TownWall,
  townWall,
  towerSpots,
  trenchLines,
} from './townPlanner';
import type { Command } from '../commands';
import { BUILDING_DEFS, TICK_RATE, UNIT_DEFS } from '../config';
import type { Vec2 } from '../core/vec2';
import { canAfford, storageFree, storedTotal } from '../storage';
import { isUnlocked, researchedAt, TECH_DEFS, type TechId, techState } from '../tech';
import type { Building, BuildingKind, PlayerId, ResourceType, Unit } from '../types';
import { hasRoomFor } from '../housing';
import { findNearestNode, hallLevel, isInside, type World } from '../world';
import { researchSlots } from '../buildings';

/** Seconds into the game when each moment was first reached. */
export interface Milestones {
  lodge?: number;
  firstResearch?: number;
  builderYard?: number;
  secondStore?: number;
  hallLevel2?: number;
  quarrying?: number;
  workshop?: number;
  firstMiner?: number;
  hallLevel3?: number;
  masonry?: number;
  hallLevel4?: number;
  people10?: number;
  people20?: number;
}

export interface WoodAgeBot {
  readonly player: PlayerId;
  /** Buildings it has laid (or tried to lay) a road to. */
  roaded: number[];
  /** The wall it planned round the town, once fences are researched (townPlanner.townWall). */
  wall: TownWall | null;
  /** Trenches dug outside the wall (once). */
  trenched: boolean;
  /** Guard posts set at the gates (militia bots, once). */
  guarded: boolean;
  /** Also raises militia once the hall is at III: both halls, clubmen, spearmen, slingers. */
  readonly militia: boolean;
  readonly milestones: Milestones;
  /** Wood gathered over the game (sum of everything deposited). */
  woodGathered: number;
}

/** The topics it studies, in order of wish (each at its own building, when it's there). */
const TOPICS: readonly TechId[] = [
  'sharpAxes',
  'buildersGuild',
  'workersGuild',
  'joinery',
  'swiftFeet',
  'hallCellar',
  'builders',
  'sledges',
  'longhouse',
  'dirtRoads',
  'quarrying',
  'carpentry',
  'fellingSaws',
  'carryingFrames',
  'scaffolding',
  'ironPicks',
  'greatLonghouse',
  'masonry',
  'oreBaskets',
  'handcarts',
  // Defenses and horses once the levels are under way (they only take free slots).
  'fences',
  'gates',
  'watchtowers',
  'trenches',
  'wrangling',
  'packHorses',
];

/** Roads, defenses and horses wait for the hall's second level (they'd starve the opening). */
const LATER_TOPICS: readonly TechId[] = [
  'dirtRoads',
  'fences',
  'gates',
  'watchtowers',
  'trenches',
  'wrangling',
  'packHorses',
];

const TARGET_MINERS = 4;
const TARGET_BUILDERS = 2;

export function createWoodAgeBot(player: PlayerId, options: { militia?: boolean } = {}): WoodAgeBot {
  return {
    player,
    militia: options.militia ?? false,
    milestones: {},
    woodGathered: 0,
    roaded: [],
    wall: null,
    trenched: false,
    guarded: false,
  };
}

/** Militia topics, studied first once the hall is at III (militia bots only). */
const MILITIA_TOPICS: readonly TechId[] = ['militia', 'throwers', 'spears'];

/** Looks at the world and returns this second's orders (call about once a second). */
export function think(bot: WoodAgeBot, world: World): Command[] {
  const me = bot.player;
  const out: Command[] = [];
  const mine = [...world.buildings.values()].filter((b) => b.owner === me);
  const hall = mine.find((b) => b.kind === 'townHall' && b.complete);
  if (!hall) return out;
  const units = [...world.units.values()].filter((u) => u.owner === me);
  record(bot, world, mine, units);
  /** Units given an order this second (not to be sent gathering on top of it). */
  const busy = new Set<number>();
  const workers = (): Unit[] =>
    units.filter(
      (u) =>
        u.kind === 'worker' &&
        !busy.has(u.id) &&
        u.task.kind !== 'study' &&
        u.task.kind !== 'train' &&
        u.task.kind !== 'build',
    );
  const has = (kind: BuildingKind) => mine.filter((b) => b.kind === kind);

  // ---- Buildings, in order: each goes down once it can be built; the nearest workers build it.
  const place = (kind: BuildingKind, near: Vec2, builders: number, store?: ResourceType, at?: Vec2): void => {
    const pos = at ?? findSpot(world, me, kind, near);
    if (!pos) return;
    const ids = nearest(workers(), pos, builders).map((u) => u.id);
    for (const id of ids) busy.add(id);
    out.push({
      type: 'placeBuilding',
      playerId: me,
      building: kind,
      pos,
      unitIds: ids,
      ...(store ? { store } : {}),
    });
  };
  // Line sites (roads, walls) are built by builders on their own: they don't hold up the next building.
  const sites = mine.filter((b) => !b.complete && !b.line);
  if (sites.length === 0) {
    const wood = storedTotal(world, me, 'wood');
    const want = (kind: BuildingKind): boolean =>
      has(kind).length === 0 && isBuildable(world, me, kind) && wood >= (BUILDING_DEFS[kind].cost.wood ?? 0);
    const stores = mine.filter((b) => b.kind === 'storehouse' && b.accepts?.includes('wood'));
    // The lodge at the edge of the nearest forest, so its forester works the trees.
    if (units.length >= 4 && want('forester'))
      place('forester', hall.pos, 2, undefined, lodgeSpot(world, me, hall));
    else if (units.length >= 5 && want('guildHall')) place('guildHall', hall.pos, 2);
    else if (want('builderYard')) place('builderYard', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('trainingYard')) place('trainingYard', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('throwingRange')) place('throwingRange', hall.pos, 2);
    else if (units.length >= 8 && stores.length < 2 && wood >= 60) {
      // A second wood store by the nearest grove the first store doesn't serve.
      // On the town's edge toward that grove (not out in the woods).
      const grove = findNearestNode(world, 'wood', { x: hall.pos.x - 20, z: hall.pos.z + 18 }, 60, true);
      if (grove) place('storehouse', grove.pos, 2, 'wood', storeSpot(world, me, hall, grove.pos));
    } else if (want('miningWorkshop')) place('miningWorkshop', hall.pos, 2);
    else if (storageFree(world, me, 'wood') < 60 && wood >= 60) {
      // Storage nearly full: another wood store by a grove.
      const grove = findNearestNode(
        world,
        'wood',
        { x: hall.pos.x + 22 * Math.sign((stores.length % 2) - 0.5), z: hall.pos.z - 25 },
        70,
        true,
      );
      if (grove) place('storehouse', grove.pos, 2, 'wood', storeSpot(world, me, hall, grove.pos));
    } else if (
      has('miningWorkshop').length > 0 &&
      !mine.some((b) => b.accepts?.includes('stone')) &&
      wood >= 60
    ) {
      const rock = findNearestNode(world, 'stone', hall.pos, 80);
      if (rock) place('storehouse', rock.pos, 2, 'stone', storeSpot(world, me, hall, rock.pos));
    } else if (
      hall.level >= 3 &&
      mine.some((b) => b.accepts?.includes('stone')) &&
      !mine.some((b) => b.accepts?.includes('gold')) &&
      wood >= 60
    ) {
      // Stores keep one resource: gold needs its own.
      const vein = findNearestNode(world, 'gold', hall.pos, 80);
      if (vein) place('storehouse', vein.pos, 2, 'gold', storeSpot(world, me, hall, vein.pos));
    } else if (want('ranch') && hall.level >= 2) {
      // The ranch on the town's edge toward the nearest herd.
      const herd = nearestPasture(world, hall.pos);
      place('ranch', herd, 2, undefined, spotToward(world, me, 'ranch', hall, herd));
    }
  }

  // ---- Research: each hall studies the first topic on the list it can; one learner each.
  for (const b of mine) {
    if (!b.complete || !BUILDING_DEFS[b.kind].researches || b.research.length >= researchSlots(b)) continue;
    const topics = bot.militia && hall.level >= 3 ? [...MILITIA_TOPICS, ...TOPICS] : TOPICS;
    const tech = topics.find(
      (t) =>
        (hall.level >= 2 || !LATER_TOPICS.includes(t)) &&
        researchedAt(t) === b.kind &&
        techState(world, me, t) === 'available' &&
        canAfford(world, me, TECH_DEFS[t].cost),
    );
    if (tech) out.push({ type: 'research', playerId: me, buildingId: b.id, tech });
  }
  for (const b of mine) {
    if (b.research.length === 0) continue;
    const learners = units.filter((u) => u.task.kind === 'study' && u.task.buildingId === b.id).length;
    if (learners >= b.research.length) continue;
    const pick = nearest(workers(), b.pos, b.research.length - learners);
    for (const u of pick) busy.add(u.id);
    if (pick.length > 0)
      out.push({ type: 'study', playerId: me, unitIds: pick.map((u) => u.id), buildingId: b.id });
  }

  // ---- The hall's next level as soon as it's researched; builders (or workers) go and build it.
  const next = BUILDING_DEFS.townHall.levels?.[hall.level - 1];
  if (next && !hall.upgrade && hall.level < 4 && next.unlock && isUnlocked(world, me, next.unlock))
    out.push({ type: 'upgrade', playerId: me, buildingId: hall.id });
  if (hall.upgrade) sendBuilders(units, hall, workers, busy, out, me);
  // Stores up a level when their resource is nearly full (and nothing else is being upgraded).
  for (const r of ['wood', 'stone'] as const) {
    if (storageFree(world, me, r) > 80 || mine.some((b) => b.upgrade && b.kind === 'storehouse')) continue;
    const store = mine.find(
      (b) => b.kind === 'storehouse' && b.complete && b.accepts?.includes(r) && b.level < 3,
    );
    const lv = store && BUILDING_DEFS.storehouse.levels?.[store.level - 1];
    if (store && lv?.unlock && isUnlocked(world, me, lv.unlock))
      out.push({ type: 'upgrade', playerId: me, buildingId: store.id });
  }
  for (const b of mine)
    if (b.kind === 'storehouse' && b.upgrade) sendBuilders(units, b, workers, busy, out, me);

  // ---- People: workers up to the housing; builders and miners once there's somewhere to train them.
  const yard = has('builderYard').find((b) => b.complete);
  const builders = units.filter((u) => u.kind === 'builder').length;
  if (yard && isUnlocked(world, me, 'builder') && builders < TARGET_BUILDERS && yard.queue.length === 0)
    out.push({ type: 'train', playerId: me, buildingId: yard.id, unit: 'builder' });
  // Militia: four melee men from the yard, two of them sent on to become slingers.
  const yardM = has('trainingYard').find((b) => b.complete);
  const rangeM = has('throwingRange').find((b) => b.complete);
  if (bot.militia && yardM && yardM.queue.length === 0) {
    const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0).length;
    const spears = isUnlocked(world, me, 'spears') && units.filter((u) => u.kind === 'spearman').length < 2;
    const kind = spears ? 'spearman' : 'clubman';
    if (soldiers < 6 && hasRoomFor(world, me, kind))
      out.push({ type: 'train', playerId: me, buildingId: yardM.id, unit: kind });
  }
  if (bot.militia && rangeM) {
    const slingers = units.filter(
      (u) => u.kind === 'slinger' || (u.task.kind === 'train' && u.task.buildingId === rangeM.id),
    ).length;
    const club = units.find((u) => u.kind === 'clubman' && u.task.kind === 'idle');
    if (slingers < 2 && club)
      out.push({ type: 'retrain', playerId: me, unitIds: [club.id], buildingId: rangeM.id });
  }
  const worker = BUILDING_DEFS.townHall.trains.find((t) => t.unit === 'worker');
  if (
    worker &&
    hall.queue.length === 0 &&
    hasRoomFor(world, me, 'worker') &&
    canAfford(world, me, worker.cost)
  )
    out.push({ type: 'train', playerId: me, buildingId: hall.id, unit: 'worker' });
  const shop = has('miningWorkshop').find((b) => b.complete);
  const stoneStore = mine.find((b) => b.complete && b.accepts?.includes('stone'));
  const miners = units.filter((u) => u.kind === 'miner').length;
  const retrain = BUILDING_DEFS.miningWorkshop.retrains[0];
  if (
    shop &&
    stoneStore &&
    retrain &&
    miners < TARGET_MINERS &&
    !units.some((u) => u.task.kind === 'train')
  ) {
    const pick = nearest(workers(), shop.pos, 1)[0];
    if (pick && canAfford(world, me, retrain.cost)) {
      out.push({ type: 'retrain', playerId: me, unitIds: [pick.id], buildingId: shop.id });
      busy.add(pick.id);
    }
  }

  // ---- Sledges once researched: one worker at a time goes to the hall to be fitted.
  const fit = BUILDING_DEFS.townHall.fits?.find((f) => f.gear === 'sledge');
  if (
    fit &&
    isUnlocked(world, me, 'sledges') &&
    canAfford(world, me, fit.cost) &&
    !units.some((u) => u.task.kind === 'train' && u.task.gear === 'sledge')
  ) {
    const pick = nearest(
      workers().filter((u) => u.gear === 'none' && u.task.kind === 'gather'),
      hall.pos,
      1,
    )[0];
    if (pick) {
      out.push({ type: 'fit', playerId: me, unitIds: [pick.id], buildingId: hall.id, gear: 'sledge' });
      busy.add(pick.id);
    }
  }

  // ---- The town: roads to its buildings, then a wall with gates, trenches and towers.
  townWorks(bot, world, hall, mine, units, out);

  // ---- Horses: a wrangler at the ranch; pack horses for two workers; a rider for militia bots.
  const ranch = has('ranch').find((b) => b.complete);
  if (ranch) {
    const wranglers = units.filter((u) => u.task.kind === 'wrangle').length;
    if (wranglers === 0) {
      const w = nearest(workers(), ranch.pos, 1)[0];
      if (w) {
        busy.add(w.id);
        out.push({ type: 'wrangle', playerId: me, unitIds: [w.id], buildingId: ranch.id });
      }
    }
    const pack = BUILDING_DEFS.ranch.fits?.find((f) => f.gear === 'horse');
    const packed = units.filter(
      (u) => u.gear === 'horse' || (u.task.kind === 'train' && u.task.gear === 'horse'),
    );
    if (
      pack &&
      isUnlocked(world, me, 'packHorses') &&
      ranch.horses >= 2 &&
      packed.length < 2 &&
      canAfford(world, me, pack.cost)
    ) {
      const w = nearest(
        workers().filter((u) => u.gear !== 'horse' && u.task.kind === 'gather'),
        ranch.pos,
        1,
      )[0];
      if (w) {
        busy.add(w.id);
        out.push({ type: 'fit', playerId: me, unitIds: [w.id], buildingId: ranch.id, gear: 'horse' });
      }
    }
    const riders = units.filter(
      (u) =>
        u.kind === 'rider' ||
        (u.task.kind === 'train' && u.task.buildingId === ranch.id && u.task.gear === null),
    );
    const club = units.find((u) => u.kind === 'clubman' && u.task.kind === 'idle');
    if (bot.militia && club && ranch.horses >= 1 && riders.length < 2)
      out.push({ type: 'retrain', playerId: me, unitIds: [club.id], buildingId: ranch.id });
  }

  // ---- Idle hands: workers chop near the hall, miners cut stone (gold for one once masonry is done).
  if (storedTotal(world, me, 'gold') >= 150)
    for (const u of units)
      if (u.kind === 'miner' && u.task.kind === 'gather' && u.task.resource === 'gold') {
        const rock = findNearestNode(world, 'stone', u.pos, 90);
        if (rock) out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: rock.id });
      }
  for (const u of units) {
    // Idle, or gone home to rest (the go-home rule): either way free hands to send out.
    if (busy.has(u.id) || !(u.task.kind === 'idle' || u.task.kind === 'rest')) continue;
    if (isInside(u) && u.task.kind !== 'rest') continue;
    if (u.kind === 'worker') {
      const tree = findNearestNode(world, 'wood', u.pos, 80, true);
      if (tree && storageFree(world, me, 'wood') > 0)
        out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: tree.id });
    } else if (u.kind === 'miner') {
      const goldMiners = units.filter((m) => m.task.kind === 'gather' && m.task.resource === 'gold').length;
      // Gold only a little (it isn't needed until stone buildings): it would fill the stone's store.
      const want: ResourceType =
        hallLevel(world, me) >= 3 && goldMiners === 0 && storedTotal(world, me, 'gold') < 100
          ? 'gold'
          : 'stone';
      const node = findNearestNode(world, want, u.pos, 90) ?? findNearestNode(world, 'stone', u.pos, 90);
      if (node) out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: node.id });
    }
  }
  return out;
}

/** Keeps builders on an upgrade: both builders if there are any, else two or three workers. */
function sendBuilders(
  units: readonly Unit[],
  site: Building,
  workers: () => Unit[],
  busy: Set<number>,
  out: Command[],
  me: PlayerId,
): void {
  const on = units.filter((u) => u.task.kind === 'build' && u.task.buildingId === site.id).length;
  const want = units.length > 14 ? 3 : 2;
  if (on >= want) return;
  const free = units.filter(
    (u) => u.kind === 'builder' && (u.task.kind === 'idle' || u.task.kind === 'rest'),
  );
  const pick = [...free, ...nearest(workers(), site.pos, want - on - free.length)].slice(0, want - on);
  for (const u of pick) busy.add(u.id);
  if (pick.length > 0)
    out.push({ type: 'build', playerId: me, unitIds: pick.map((u) => u.id), buildingId: site.id });
}

/** The middle of the wild herd nearest to `from` (or `from` itself with none). */
function nearestPasture(world: World, from: Vec2): Vec2 {
  let best = from;
  let bestD = Infinity;
  for (const p of world.pastures) {
    const d = (p.center.x - from.x) ** 2 + (p.center.z - from.z) ** 2;
    if (d < bestD) {
      best = p.center;
      bestD = d;
    }
  }
  return best;
}

/** A spot for `kind` on the town's edge toward `target` (like a store's). */
function spotToward(
  world: World,
  me: PlayerId,
  kind: BuildingKind,
  hall: Building,
  target: Vec2,
): Vec2 | undefined {
  const d = Math.sqrt((target.x - hall.pos.x) ** 2 + (target.z - hall.pos.z) ** 2);
  for (let t = Math.min(24, d - 5); t >= 9; t -= 2) {
    const p = {
      x: hall.pos.x + ((target.x - hall.pos.x) / d) * t,
      z: hall.pos.z + ((target.z - hall.pos.z) / d) * t,
    };
    const spot = spotNear(world, me, kind, p, 0, 3);
    if (spot) return spot;
  }
  return undefined;
}

/**
 * Roads, then (from hall III, fences researched) a wall round the town with
 * gates on its north and south sides, trenches outside it toward the enemy
 * and watchtowers at its corners toward the enemy; militia bots post
 * guards at the gates and throwers in the towers. One step a second, and
 * only while no line is waiting to be built (builders do them by themselves).
 */
function townWorks(
  bot: WoodAgeBot,
  world: World,
  hall: Building,
  mine: readonly Building[],
  units: readonly Unit[],
  out: Command[],
): void {
  const me = bot.player;
  const lineSites = mine.filter((b) => b.line && !b.complete).length;
  // Roads: one at a time, from the hall's door to each building's door along the walked way.
  // (Only once there are builders: they lay roads by themselves.)
  const builders = units.some((u) => u.kind === 'builder');
  if (isUnlocked(world, me, 'dirtRoads') && builders && lineSites === 0) {
    const next = mine.find(
      (b) =>
        b.complete &&
        !b.line &&
        b !== hall &&
        b.kind !== 'gate' &&
        b.kind !== 'watchtower' &&
        !bot.roaded.includes(b.id),
    );
    if (next) {
      bot.roaded.push(next.id);
      const [a, z] = roadEnds(world, hall, next);
      const points = roadLine(world, a, z);
      if (points) out.push({ type: 'placeLine', playerId: me, building: 'roadDirt', points });
      return;
    }
  }
  if (hall.level < 3) return;
  const threat = villageHall(world)?.pos ?? world.terrain.camps[0] ?? { x: 60, z: -60 };
  if (!bot.wall && builders && isUnlocked(world, me, 'fences') && lineSites === 0) {
    const wall = townWall(world, me, hall);
    if (wall) {
      bot.wall = wall;
      for (const side of wall.sides)
        out.push({ type: 'placeLine', playerId: me, building: 'fence', points: side });
    }
    return;
  }
  const wall = bot.wall;
  if (!wall) return;
  // Gates once the wall stands where they go.
  if (isUnlocked(world, me, 'gates')) {
    for (const g of wall.gates) {
      const there = mine.some(
        (b) => b.kind === 'gate' && Math.abs(b.pos.x - g.x) < 2 && Math.abs(b.pos.z - g.z) < 2,
      );
      if (!there && checkPlacement(world, me, 'gate', g) === 'ok') {
        out.push({ type: 'placeBuilding', playerId: me, building: 'gate', pos: g, unitIds: [] });
        return;
      }
    }
  }
  if (!bot.trenched && isUnlocked(world, me, 'trenches') && lineSites === 0) {
    bot.trenched = true;
    for (const line of trenchLines(wall, threat))
      if (checkLinePlacement(world, line, BUILDING_DEFS.trench.line?.width ?? 1.2, 'trench') === 'ok')
        out.push({ type: 'placeLine', playerId: me, building: 'trench', points: line });
    return;
  }
  const towers = mine.filter((b) => b.kind === 'watchtower');
  if (isUnlocked(world, me, 'watchtowers') && towers.length < 2 && towers.every((t) => t.complete)) {
    const spot = towerSpots(world, me, wall, threat)[0];
    if (spot && storedTotal(world, me, 'wood') >= (BUILDING_DEFS.watchtower.cost.wood ?? 0))
      out.push({ type: 'placeBuilding', playerId: me, building: 'watchtower', pos: spot, unitIds: [] });
    return;
  }
  if (!bot.militia) return;
  // Throwers up the towers, guards at the gates.
  for (const t of towers) {
    if (!t.complete) continue;
    const posted = units.filter((u) => u.task.kind === 'garrison' && u.task.buildingId === t.id).length;
    const thrower = units.find(
      (u) => (u.kind === 'slinger' || u.kind === 'javelineer') && u.task.kind === 'idle',
    );
    if (posted < 1 && thrower)
      out.push({ type: 'garrison', playerId: me, unitIds: [thrower.id], buildingId: t.id });
  }
  const gates = mine.filter((b) => b.kind === 'gate' && b.complete);
  if (!bot.guarded && gates.length > 0) {
    const melee = units.filter(
      (u) => (u.kind === 'clubman' || u.kind === 'spearman') && u.task.kind === 'idle',
    );
    if (melee.length >= 2) {
      bot.guarded = true;
      gates.forEach((g, i) => {
        const pair = melee.slice(i * 2, i * 2 + 2).map((u) => u.id);
        if (pair.length > 0)
          out.push({
            type: 'setPost',
            playerId: me,
            unitIds: pair,
            post: 'guard',
            points: [{ x: g.pos.x, z: g.pos.z + (g.pos.z > hall.pos.z ? -2.5 : 2.5) }],
          });
      });
    }
  }
}

function isBuildable(world: World, me: PlayerId, kind: BuildingKind): boolean {
  const unlock = BUILDING_DEFS[kind].unlock;
  return unlock === undefined || isUnlocked(world, me, unlock);
}

function record(bot: WoodAgeBot, world: World, mine: readonly Building[], units: readonly Unit[]): void {
  const m = bot.milestones;
  const t = world.tick / TICK_RATE;
  const done = (kind: BuildingKind) => mine.filter((b) => b.kind === kind && b.complete).length;
  const level = Math.max(0, ...mine.filter((b) => b.kind === 'townHall').map((b) => b.level));
  const techs = world.players[bot.player]?.techs ?? [];
  const people = units.length;
  if (m.lodge === undefined && done('forester') > 0) m.lodge = t;
  if (m.firstResearch === undefined && techs.length > 0) m.firstResearch = t;
  if (m.builderYard === undefined && done('builderYard') > 0) m.builderYard = t;
  if (m.secondStore === undefined && done('storehouse') > 1) m.secondStore = t;
  if (m.hallLevel2 === undefined && level >= 2) m.hallLevel2 = t;
  if (m.quarrying === undefined && techs.includes('quarrying')) m.quarrying = t;
  if (m.workshop === undefined && done('miningWorkshop') > 0) m.workshop = t;
  if (m.firstMiner === undefined && units.some((u) => u.kind === 'miner')) m.firstMiner = t;
  if (m.hallLevel3 === undefined && level >= 3) m.hallLevel3 = t;
  if (m.masonry === undefined && techs.includes('masonry')) m.masonry = t;
  if (m.hallLevel4 === undefined && level >= 4) m.hallLevel4 = t;
  if (m.people10 === undefined && people >= 10) m.people10 = t;
  if (m.people20 === undefined && people >= 20) m.people20 = t;
}

function nearest(units: readonly Unit[], to: Vec2, count: number): Unit[] {
  if (count <= 0) return [];
  return [...units].sort((a, b) => dist2(a.pos, to) - dist2(b.pos, to) || a.id - b.id).slice(0, count);
}

const dist2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** A free spot for `kind` in square rings around `center`, nearest ring first (none: undefined). */
function findSpot(world: World, me: PlayerId, kind: BuildingKind, center: Vec2): Vec2 | undefined {
  for (let d = 6; d <= 30; d++) {
    for (let i = -d; i <= d; i += 2) {
      for (const p of [
        { x: center.x + i, z: center.z + d },
        { x: center.x + d, z: center.z + i },
        { x: center.x - d, z: center.z - i },
        { x: center.x - i, z: center.z - d },
      ])
        if (checkPlacement(world, me, kind, p) === 'ok') return p;
    }
  }
  return undefined;
}
