/**
 * A scripted opening player: plays the first minutes of the starter map
 * with the same Commands a person would, following a fixed build order:
 * a wood store, the mining workshop, a stone & gold store, miners, more
 * workers, a first research and the town hall's second level.
 *
 * It's used headless to measure pacing (sim/pacing.test.ts): how long the
 * key moments take with the numbers in config.ts. It is the seed of the
 * real AI players (ROADMAP M3): it only reads the World and issues Commands.
 * Deterministic: no randomness, entities in insertion order.
 */
import { checkPlacement } from '../buildingPlacement';
import type { Command } from '../commands';
import { BUILDING_DEFS, TICK_RATE, UNIT_DEFS } from '../config';
import type { Vec2 } from '../core/vec2';
import { canAfford, storageFree, storedTotal } from '../storage';
import { TECH_DEFS, techState } from '../tech';
import type { Building, BuildingKind, PlayerId, ResourceType, Unit } from '../types';
import { findNearestNode, populationCap, populationUsed, type World } from '../world';

/** Seconds into the game when each moment was first reached. */
export interface Milestones {
  woodStore?: number;
  workshop?: number;
  mineStore?: number;
  firstMiner?: number;
  firstNewWorker?: number;
  firstResearch?: number;
  hallLevel2?: number;
}

export interface OpeningBot {
  readonly player: PlayerId;
  readonly milestones: Milestones;
  /** Units the bot started with (to tell trained ones apart). */
  readonly startUnits: number;
}

/** How many villagers it aims for, and miners among them. */
const TARGET_UNITS = 10;
const TARGET_MINERS = 3;
const FIRST_TECH = 'sharpAxes';

export function createOpeningBot(world: World, player: PlayerId): OpeningBot {
  let startUnits = 0;
  for (const u of world.units.values()) if (u.owner === player) startUnits++;
  return { player, milestones: {}, startUnits };
}

/** Looks at the world and returns this second's orders (call about once a second). */
export function think(bot: OpeningBot, world: World): Command[] {
  const me = bot.player;
  const out: Command[] = [];
  const mine = [...world.buildings.values()].filter((b) => b.owner === me);
  const hall = mine.find((b) => b.kind === 'townHall');
  if (!hall) return out;
  const units = [...world.units.values()].filter((u) => u.owner === me);
  record(bot, world, mine, units);

  const has = (kind: BuildingKind, store?: ResourceType) =>
    mine.find((b) => b.kind === kind && (store === undefined || b.accepts?.includes(store)));
  const woodStore = has('storehouse', 'wood');
  const workshop = has('miningWorkshop');
  const mineStore = has('storehouse', 'stone');
  /** Units given an order this second (not to be sent gathering on top of it). */
  const busy = new Set<number>();

  // Build order: each site goes down once there's wood for it; the nearest workers build it.
  const place = (kind: BuildingKind, builders: number, store?: ResourceType): void => {
    if (!canAfford(world, me, BUILDING_DEFS[kind].cost)) return;
    const pos = findSpot(world, me, kind, hall.pos);
    if (!pos) return;
    const ids = nearest(
      units.filter((u) => u.kind === 'worker'),
      pos,
      builders,
    ).map((u) => u.id);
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
  if (!woodStore) place('storehouse', 1, 'wood');
  else if (!workshop && woodStore.complete) place('miningWorkshop', 2);
  else if (!mineStore && workshop) place('storehouse', 1, 'stone');
  if (mineStore?.complete && mineStore.accepts?.length === 1)
    out.push({ type: 'setStoreFilter', playerId: me, buildingId: mineStore.id, accepts: ['stone', 'gold'] });

  // Miners from the workshop.
  const miners = units.filter((u) => u.kind === 'miner').length;
  const training = units.some((u) => u.task.kind === 'train');
  const retrain = workshop && BUILDING_DEFS.miningWorkshop.retrains[0];
  if (workshop?.complete && mineStore?.complete && retrain && miners < TARGET_MINERS && !training) {
    const workers = units.filter(
      (u) => u.kind === 'worker' && (u.task.kind === 'gather' || u.task.kind === 'idle'),
    );
    const pick = nearest(workers, workshop.pos, 1)[0];
    if (pick && workers.length > 2 && canAfford(world, me, retrain.cost)) {
      out.push({ type: 'retrain', playerId: me, unitIds: [pick.id], buildingId: workshop.id });
      busy.add(pick.id);
    }
  }

  // More workers from the hall.
  const option = BUILDING_DEFS.townHall.trains.find((t) => t.unit === 'worker');
  if (
    option &&
    mineStore?.complete &&
    hall.queue.length === 0 &&
    units.length < TARGET_UNITS &&
    populationUsed(world, me) < populationCap(world, me) &&
    canAfford(world, me, option.cost)
  )
    out.push({ type: 'train', playerId: me, buildingId: hall.id, unit: 'worker' });

  // A first research, with a worker studying it.
  if (
    units.length >= 5 &&
    hall.research.length === 0 &&
    techState(world, me, FIRST_TECH) === 'available' &&
    canAfford(world, me, TECH_DEFS[FIRST_TECH].cost)
  ) {
    out.push({ type: 'research', playerId: me, buildingId: hall.id, tech: FIRST_TECH });
    const scholar = nearest(
      units.filter((u) => UNIT_DEFS[u.kind].studies),
      hall.pos,
      1,
    )[0];
    if (scholar) {
      out.push({ type: 'study', playerId: me, unitIds: [scholar.id], buildingId: hall.id });
      busy.add(scholar.id);
    }
  }

  // Research paused with nobody studying: send someone back in.
  if (hall.research.length > 0 && !units.some((u) => u.task.kind === 'study')) {
    const scholar = nearest(
      units.filter((u) => UNIT_DEFS[u.kind].studies && !busy.has(u.id) && u.task.kind !== 'train'),
      hall.pos,
      1,
    )[0];
    if (scholar) {
      out.push({ type: 'study', playerId: me, unitIds: [scholar.id], buildingId: hall.id });
      busy.add(scholar.id);
    }
  }

  // The hall's second level once the village has grown.
  const next = BUILDING_DEFS.townHall.levels?.[hall.level - 1];
  if (next && hall.level === 1 && !hall.upgrade && units.length >= 7 && canAfford(world, me, next.cost))
    out.push({ type: 'upgrade', playerId: me, buildingId: hall.id });
  // An upgrade only moves while builders work on it: two workers go.
  if (hall.upgrade && !units.some((u) => u.task.kind === 'build' && u.task.buildingId === hall.id)) {
    const ids = nearest(
      units.filter(
        (u) => u.kind === 'worker' && !busy.has(u.id) && u.task.kind !== 'study' && u.task.kind !== 'train',
      ),
      hall.pos,
      2,
    ).map((u) => u.id);
    for (const id of ids) busy.add(id);
    if (ids.length > 0) out.push({ type: 'build', playerId: me, unitIds: ids, buildingId: hall.id });
  }

  // Idle hands gather: workers chop, miners mine what's shorter.
  for (const u of units) {
    if (u.kind !== 'worker' || u.task.kind !== 'idle' || busy.has(u.id)) continue;
    const tree = findNearestNode(world, 'wood', hall.pos, 60, true);
    if (tree && storageFree(world, me, 'wood') > 0)
      out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: tree.id });
  }
  // Miners mine whichever there's less of (gold first on a tie), switching when one runs well ahead.
  const gold = storedTotal(world, me, 'gold');
  const stone = storedTotal(world, me, 'stone');
  const want: ResourceType = gold <= stone ? 'gold' : 'stone';
  for (const u of units.filter((x) => x.kind === 'miner')) {
    const on = u.task.kind === 'gather' ? u.task.resource : null;
    const ahead = on === 'gold' ? gold - stone : on === 'stone' ? stone - gold : 0;
    if (on !== null && ahead < 40) continue;
    if (u.task.kind !== 'idle' && u.task.kind !== 'gather') continue;
    const node = findNearestNode(world, want, hall.pos, 60) ?? findNearestNode(world, 'stone', hall.pos, 60);
    if (node) out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: node.id });
  }
  return out;
}

function record(bot: OpeningBot, world: World, mine: readonly Building[], units: readonly Unit[]): void {
  const m = bot.milestones;
  const t = world.tick / TICK_RATE;
  const done = (kind: BuildingKind, store?: ResourceType) =>
    mine.some((b) => b.kind === kind && b.complete && (store === undefined || b.accepts?.includes(store)));
  if (m.woodStore === undefined && done('storehouse', 'wood')) m.woodStore = t;
  if (m.workshop === undefined && done('miningWorkshop')) m.workshop = t;
  if (m.mineStore === undefined && done('storehouse', 'stone')) m.mineStore = t;
  if (m.firstMiner === undefined && units.some((u) => u.kind === 'miner')) m.firstMiner = t;
  if (m.firstNewWorker === undefined && units.filter((u) => u.kind !== 'builder').length > bot.startUnits)
    m.firstNewWorker = t;
  if (m.firstResearch === undefined && (world.players[bot.player]?.techs.length ?? 0) > 0)
    m.firstResearch = t;
  if (m.hallLevel2 === undefined && mine.some((b) => b.kind === 'townHall' && b.level >= 2)) m.hallLevel2 = t;
}

function nearest(units: readonly Unit[], to: Vec2, count: number): Unit[] {
  return [...units].sort((a, b) => dist2(a.pos, to) - dist2(b.pos, to) || a.id - b.id).slice(0, count);
}

const dist2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** A free spot for `kind` in square rings around `center`, nearest ring first (none: undefined). */
function findSpot(world: World, me: PlayerId, kind: BuildingKind, center: Vec2): Vec2 | undefined {
  for (let d = 7; d <= 20; d++) {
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
