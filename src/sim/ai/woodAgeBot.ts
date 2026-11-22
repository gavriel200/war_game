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
import { checkPlacement } from '../buildingPlacement';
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
  /** Also raises militia once the hall is at III: both halls, clubmen, spearmen, slingers. */
  readonly militia: boolean;
  readonly milestones: Milestones;
  /** Wood gathered over the game (sum of everything deposited). */
  woodGathered: number;
}

/** The topics it studies, in order of wish (each at its own building, when it's there). */
const TOPICS: readonly TechId[] = [
  'workersGuild',
  'sharpAxes',
  'buildersGuild',
  'joinery',
  'swiftFeet',
  'hallCellar',
  'builders',
  'sledges',
  'longhouse',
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
];

const TARGET_MINERS = 4;
const TARGET_BUILDERS = 2;

export function createWoodAgeBot(player: PlayerId, options: { militia?: boolean } = {}): WoodAgeBot {
  return { player, militia: options.militia ?? false, milestones: {}, woodGathered: 0 };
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
  const place = (kind: BuildingKind, near: Vec2, builders: number, store?: ResourceType): void => {
    const pos = findSpot(world, me, kind, near);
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
  const sites = mine.filter((b) => !b.complete);
  if (sites.length === 0) {
    const wood = storedTotal(world, me, 'wood');
    const want = (kind: BuildingKind): boolean =>
      has(kind).length === 0 && isBuildable(world, me, kind) && wood >= (BUILDING_DEFS[kind].cost.wood ?? 0);
    const stores = mine.filter((b) => b.kind === 'storehouse' && b.accepts?.includes('wood'));
    if (units.length >= 4 && want('forester')) place('forester', hall.pos, 2);
    else if (units.length >= 5 && want('guildHall')) place('guildHall', hall.pos, 2);
    else if (want('builderYard')) place('builderYard', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('trainingYard')) place('trainingYard', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('throwingRange')) place('throwingRange', hall.pos, 2);
    else if (units.length >= 8 && stores.length < 2 && wood >= 60) {
      // A second wood store by the nearest grove the first store doesn't serve.
      const grove = findNearestNode(world, 'wood', { x: hall.pos.x - 20, z: hall.pos.z + 18 }, 60, true);
      if (grove) place('storehouse', grove.pos, 2, 'wood');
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
      if (grove) place('storehouse', grove.pos, 2, 'wood');
    } else if (
      has('miningWorkshop').length > 0 &&
      !mine.some((b) => b.accepts?.includes('stone')) &&
      wood >= 60
    ) {
      const rock = findNearestNode(world, 'stone', hall.pos, 80);
      if (rock) place('storehouse', rock.pos, 2, 'stone');
    } else if (
      hall.level >= 3 &&
      mine.some((b) => b.accepts?.includes('stone')) &&
      !mine.some((b) => b.accepts?.includes('gold')) &&
      wood >= 60
    ) {
      // Stores keep one resource: gold needs its own.
      const vein = findNearestNode(world, 'gold', hall.pos, 80);
      if (vein) place('storehouse', vein.pos, 2, 'gold');
    }
  }

  // ---- Research: each hall studies the first topic on the list it can; one learner each.
  for (const b of mine) {
    if (!b.complete || !BUILDING_DEFS[b.kind].researches || b.research.length >= researchSlots(b)) continue;
    const topics = bot.militia && hall.level >= 3 ? [...MILITIA_TOPICS, ...TOPICS] : TOPICS;
    const tech = topics.find(
      (t) =>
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
