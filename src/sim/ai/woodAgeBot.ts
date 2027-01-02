/**
 * A scripted player for the Wood Age: plays the starter map with the same
 * Commands a person would, from 3 workers to the town hall's fourth level
 * (the end of the Wood Age). It grows the village to its housing, builds
 * the research halls, studies a fixed list of topics with a learner each,
 * sends builders to every upgrade, and gets a few miners once Quarrying is
 * done.
 *
 * Being made into a sound player (it becomes the enemy AI later, see
 * docs/plans/player-brain.md): one order per unit per think (`claim`),
 * buildings by what they work (the lodge by the biggest forest, never a
 * silent fallback), nothing new outside the wall once it stands, towers
 * beside the gates, a melee reserve inside the gate toward the enemy,
 * riders patrolling outside the wall, a forester who tends, and woodcutters
 * who leave the seed trees standing.
 *
 * Used headless to measure pacing (sim/pacing.test.ts and `npm run pacing`):
 * when each key moment lands with the numbers in config.ts. It plays
 * briskly and never idles, so a person gets there later. It only reads the
 * World and issues Commands; deterministic (no randomness, insertion order).
 */
import { checkLinePlacement, checkPlacement } from '../buildingPlacement';
import { villageHall } from '../systems/raids';
import { bandPower, ids, isFighter, threatNear, unitPower } from './military';
import {
  covered,
  insideWall,
  lodgeSpot,
  OUTPOST_COVER,
  outposts,
  outpostTowerSpot,
  OUTSIDERS,
  patrolRound,
  reserveSpot,
  roadEnds,
  roadLine,
  storeSpot,
  type TownWall,
  townWall,
  towerSpots,
  trenchLines,
} from './townPlanner';
import type { Command } from '../commands';
import { BUILDING_DEFS, HORSES, RAIDS, TICK_RATE, UNIT_DEFS, WATCHTOWER } from '../config';
import { distanceSq, type Vec2 } from '../core/vec2';
import { canAfford, storageFree, storedTotal } from '../storage';
import {
  hallAllowsLevel,
  isUnlocked,
  researchedAt,
  TECH_DEFS,
  type TechId,
  techState,
  topicBuildingLevel,
} from '../tech';
import type { Building, BuildingKind, PlayerId, ResourceNode, ResourceType, Unit } from '../types';
import { hasRoomFor } from '../housing';
import { findNearestNode, hallLevel, isInside, type World } from '../world';
import { isSeedTree } from '../systems/gathering';
import { areaOf } from '../areas';
import { researchSlots } from '../buildings';
import { DEFENSE_DOCTRINE } from './doctrine';
import { atWar, peaceAge, relationOf } from '../relations';
import { WILD } from '../systems/horses';

/** Seconds into the game when each moment was first reached. */
export interface Milestones {
  woodHall?: number;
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
  hallLevel5?: number;
  people10?: number;
  people20?: number;
  /** The first fighter trained. */
  firstSoldier?: number;
  /** ARMY_READY fighters at once: enough to meet the first raid (sets the raid clock: RAIDS). */
  armyReady?: number;
}

/** Fighters that count as an army ready for the first raid (its band is 2: see RAIDS.bands). */
export const ARMY_READY = 3;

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
  /** Also attacks the enemy village once clearly stronger (the Assault scenario). */
  readonly offense: boolean;
  /** The strike force out against the enemy village, and its worth when it set out. */
  strike: { ids: number[]; power: number } | null;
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
  // Level V in stone (hall IV): the late game's use for gold (playtest 2027-01-02).
  'stonecraft',
  'oreBaskets',
  'handcarts',
  // Defenses and horses once the levels are under way (they only take free slots).
  'wallwrights',
  'fences',
  'gates',
  'watchtowers',
  'trenches',
  'wrangling',
  'packHorses',
  // The military topics last (defense round 3, 2027-01-02: they held most against late bands).
  'clubDrill',
  'slingCraft',
  'shields',
  'hardenedTips',
  'stakedTrenches',
];

/** Roads, defenses and horses wait for the hall's second level (they'd starve the opening). */
const LATER_TOPICS: readonly TechId[] = [
  'dirtRoads',
  'wallwrights',
  'fences',
  'gates',
  'watchtowers',
  'trenches',
  'wrangling',
  'packHorses',
];

const TARGET_MINERS = 4;
/** Trees this close to the hall are cleared, seed trees or not: the town grows there (m). */
const TOWN_CLEAR = 30;
/** The militia bot's army by role: melee on foot, throwers, riders. */
const MILITIA = { melee: 4, ranged: 2, mounted: 2 } as const;
const TARGET_BUILDERS = 2;

export function createWoodAgeBot(
  player: PlayerId,
  options: { militia?: boolean; offense?: boolean } = {},
): WoodAgeBot {
  return {
    player,
    militia: options.militia ?? false,
    offense: options.offense ?? false,
    strike: null,
    milestones: {},
    woodGathered: 0,
    roaded: [],
    wall: null,
    trenched: false,
    guarded: false,
  };
}

/** Militia topics, studied first once the hall is at III (militia bots only). */
// The bell and horn come from the War Tent (Warcraft at the hall, then its two topics).
const MILITIA_TOPICS: readonly TechId[] = [
  'warcraft',
  'alarmBell',
  'militia',
  'throwers',
  'spears',
  'warHorn',
];

/** Looks at the world and returns this second's orders (call about once a second). */
export function think(bot: WoodAgeBot, world: World): Command[] {
  const me = bot.player;
  const out: Command[] = [];
  const mine = [...world.buildings.values()].filter((b) => b.owner === me);
  const hall = mine.find((b) => b.kind === 'townHall' && b.complete);
  if (!hall) return out;
  const units = [...world.units.values()].filter((u) => u.owner === me);
  record(bot, world, mine, units);
  diplomacy(world, me, units, out);
  // The call to arms as the trials found best (ai/doctrine.ts), once it has an army.
  const rally = DEFENSE_DOCTRINE.rally;
  if (bot.militia && world.players[me]?.rally !== rally)
    out.push({ type: 'setRally', playerId: me, mode: rally });
  /** Units given an order this second (not to be sent gathering on top of it). */
  const busy = new Set<number>();
  /** Trees given a woodcutter this second (the orders apply next tick). */
  const chopClaimed = new Set<number>();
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
  /** Whether a spot suits a town building: inside the wall once it stands (lodge and ranch excepted). */
  const inTown =
    (kind: BuildingKind) =>
    (p: Vec2): boolean =>
      !bot.wall || OUTSIDERS.includes(kind) || insideWall(bot.wall, kind, p);
  /**
   * Lays `kind`: at `at` when a planner chose the spot (`strict`: then a
   * missing spot means skip, not "anywhere near the hall"), else the
   * nearest free spot round `near` that suits the town.
   */
  const place = (
    kind: BuildingKind,
    near: Vec2,
    builders: number,
    store?: ResourceType,
    at?: Vec2,
    strict = false,
  ): void => {
    // On its own ruin if it fell there (rebuilt where it stood).
    const ruin = world.ruins.find(
      (r) => r.owner === me && r.kind === kind && checkPlacement(world, me, kind, r.pos) === 'ok',
    );
    const pos = ruin?.pos ?? at ?? (strict ? undefined : findSpot(world, me, kind, near, inTown(kind)));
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
  // A site nobody works on any more gets the nearest two again (playtest 2027-01-02: a rival's
  // store site lay abandoned and held up every later building for 45 min).
  for (const site of sites) {
    const manned = units.some(
      (u) =>
        (u.task.kind === 'build' && u.task.buildingId === site.id) ||
        (u.task.kind === 'gather' && u.task.forSite === site.id),
    );
    if (manned) continue;
    const ids = nearest(workers(), site.pos, 2).map((u) => u.id);
    for (const id of ids) busy.add(id);
    if (ids.length > 0) out.push({ type: 'build', playerId: me, unitIds: ids, buildingId: site.id });
  }
  if (sites.length === 0) {
    const wood = storedTotal(world, me, 'wood');
    const want = (kind: BuildingKind): boolean =>
      has(kind).length === 0 && isBuildable(world, me, kind) && wood >= (BUILDING_DEFS[kind].cost.wood ?? 0);
    const stores = mine.filter((b) => b.kind === 'storehouse' && b.accepts?.includes('wood'));
    // Woodcutting is studied first (axes, saws): the Woodcutters' Hall by the town hall.
    if (units.length >= 4 && want('woodcutters')) place('woodcutters', hall.pos, 2);
    else if (units.length >= 5 && want('guildHall')) place('guildHall', hall.pos, 2);
    else if (want('builderYard')) place('builderYard', hall.pos, 2);
    // Defenses are studied at their own yard (walls, gates, trenches, towers); from hall III so
    // the yard's wood doesn't hold up Quarrying (the pacing window).
    // The lodge at the edge of the nearest forest from hall III, when its forester starts
    // work (the near groves are thinning by then).
    else if (hall.level >= 3 && want('forester'))
      place('forester', hall.pos, 2, undefined, lodgeSpot(world, me, hall), true);
    // The War Tent before the walls: the bell keeps villagers alive while the militia is raised.
    else if (bot.militia && hall.level >= 3 && want('warTent')) place('warTent', hall.pos, 2);
    else if (hall.level >= 3 && want('wallwright')) place('wallwright', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('trainingYard')) place('trainingYard', hall.pos, 2);
    else if (bot.militia && hall.level >= 3 && want('throwingRange')) place('throwingRange', hall.pos, 2);
    // An attacking town outgrows one yard's room (soldiers live at their halls): up to three.
    else if (
      bot.offense &&
      has('trainingYard').length > 0 &&
      has('trainingYard').length < MAX_YARDS &&
      !hasRoomFor(world, me, 'clubman') &&
      wood >= (BUILDING_DEFS.trainingYard.cost.wood ?? 0)
    )
      place('trainingYard', hall.pos, 2);
    else if (units.length >= 8 && stores.length < 2 && wood >= 60) {
      // A second wood store by the nearest grove the first store doesn't serve.
      // On the town's edge toward that grove (not out in the woods).
      const grove = findNearestNode(world, 'wood', { x: hall.pos.x - 20, z: hall.pos.z + 18 }, 60, true);
      if (grove)
        place(
          'storehouse',
          grove.pos,
          2,
          'wood',
          storeSpot(world, me, hall, grove.pos, 25, inTown('storehouse')),
          true,
        );
    } else if (want('miningWorkshop')) place('miningWorkshop', hall.pos, 2);
    else if (storageFree(world, me, 'wood') < 60 && wood >= 60 && stores.length < 3) {
      // Storage nearly full: another wood store by a grove.
      const grove = findNearestNode(
        world,
        'wood',
        { x: hall.pos.x + 22 * Math.sign((stores.length % 2) - 0.5), z: hall.pos.z - 25 },
        70,
        true,
      );
      if (grove)
        place(
          'storehouse',
          grove.pos,
          2,
          'wood',
          storeSpot(world, me, hall, grove.pos, 25, inTown('storehouse')),
          true,
        );
    } else if (
      has('miningWorkshop').length > 0 &&
      !mine.some((b) => b.accepts?.includes('stone')) &&
      wood >= 60
    ) {
      const rock = findNearestNode(world, 'stone', hall.pos, 80);
      if (rock)
        place(
          'storehouse',
          rock.pos,
          2,
          'stone',
          // At the quarry, even outside the wall: an outpost tower covers it.
          storeSpot(world, me, hall, rock.pos, 30),
          true,
        );
    } else if (
      hall.level >= 3 &&
      mine.some((b) => b.accepts?.includes('stone')) &&
      !mine.some((b) => b.accepts?.includes('gold')) &&
      wood >= 60
    ) {
      // Stores keep one resource: gold needs its own.
      const vein = findNearestNode(world, 'gold', hall.pos, 80);
      if (vein) place('storehouse', vein.pos, 2, 'gold', storeSpot(world, me, hall, vein.pos, 30), true);
    } else if (want('ranch') && hall.level >= 3 && bot.wall) {
      // The ranch inside the walls (laid first around the town's core, so a big pen doesn't
      // push the wall out into the woods), on the side toward the nearest herd.
      const herd = nearestPasture(world, hall.pos);
      const d = Math.max(1, Math.sqrt((herd.x - hall.pos.x) ** 2 + (herd.z - hall.pos.z) ** 2));
      const toward = {
        x: hall.pos.x + ((herd.x - hall.pos.x) / d) * 14,
        z: hall.pos.z + ((herd.z - hall.pos.z) / d) * 14,
      };
      place('ranch', toward, 2);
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
  if (next && !hall.upgrade && hall.level < 5 && next.unlock && isUnlocked(world, me, next.unlock))
    out.push({ type: 'upgrade', playerId: me, buildingId: hall.id });
  if (hall.upgrade) sendBuilders(units, hall, workers, busy, out, me);
  // Stores up a level when their resource is nearly full (and nothing else is being upgraded).
  for (const r of ['wood', 'stone'] as const) {
    if (storageFree(world, me, r) > 80 || mine.some((b) => b.upgrade && b.kind === 'storehouse')) continue;
    const store = mine.find(
      (b) => b.kind === 'storehouse' && b.complete && b.accepts?.includes(r) && b.level < 5,
    );
    const lv = store && BUILDING_DEFS.storehouse.levels?.[store.level - 1];
    if (store && lv?.unlock && isUnlocked(world, me, lv.unlock))
      out.push({ type: 'upgrade', playerId: me, buildingId: store.id });
  }
  for (const b of mine)
    if (b.kind === 'storehouse' && b.upgrade) sendBuilders(units, b, workers, busy, out, me);
  // Research halls up a level when a topic it wants there waits on the hall's level (a topic needs
  // its building as high as the town hall level it asks for); one such upgrade at a time.
  const researchUpgrade = mine.find((b) => b.upgrade && b.kind !== 'townHall' && b.kind !== 'storehouse');
  if (researchUpgrade) sendBuilders(units, researchUpgrade, workers, busy, out, me);
  else {
    const wanted = bot.militia && hall.level >= 3 ? [...MILITIA_TOPICS, ...TOPICS] : TOPICS;
    for (const b of mine) {
      if (!b.complete || b.upgrade || !BUILDING_DEFS[b.kind].researches || b.kind === 'townHall') continue;
      const lv = BUILDING_DEFS[b.kind].levels?.[b.level - 1];
      if (!lv || (lv.unlock && !isUnlocked(world, me, lv.unlock)) || !hallAllowsLevel(world, b, b.level + 1))
        continue;
      const waiting = wanted.some(
        (t) =>
          researchedAt(t) === b.kind &&
          techState(world, me, t) === 'needsBuilding' &&
          topicBuildingLevel(t) > b.level,
      );
      if (!waiting) continue;
      out.push({ type: 'upgrade', playerId: me, buildingId: b.id });
      break;
    }
  }

  // ---- People: workers up to the housing; builders and miners once there's somewhere to train them.
  const yard = has('builderYard').find((b) => b.complete);
  const builders = units.filter((u) => u.kind === 'builder').length;
  if (yard && isUnlocked(world, me, 'builder') && builders < TARGET_BUILDERS && yard.queue.length === 0)
    out.push({ type: 'train', playerId: me, buildingId: yard.id, unit: 'builder' });
  // Militia: four melee men from the yard, two of them sent on to become slingers.
  const yardM = has('trainingYard').find((b) => b.complete);
  const rangeM = has('throwingRange').find((b) => b.complete);
  if (bot.militia && yardM && yardM.queue.length === 0) {
    // By role: 4 melee stay on foot, plus a clubman for every slinger or rider still
    // to come (they are retrained from clubmen). Counting all soldiers as one number
    // let conversions eat the melee line, and the militia goal was never met.
    const melee = units.filter((u) => u.kind === 'clubman' || u.kind === 'spearman').length;
    const ranged = units.filter((u) => u.kind === 'slinger' || u.kind === 'javelineer').length;
    const mounted = units.filter((u) => u.kind === 'rider' || u.kind === 'horseSpearman').length;
    const ranchUp = has('ranch').some((b) => b.complete);
    const toConvert =
      Math.max(0, rangedWanted(bot, mine) - ranged) + (ranchUp ? Math.max(0, MILITIA.mounted - mounted) : 0);
    // Spearmen once known (defense round 3, 2027-01-02: a spear-heavy reserve held the hall against
    // late bands in 90% of battles, all clubmen 45%), but clubmen while some are still to be
    // retrained as slingers or riders.
    const clubmen = units.filter((u) => u.kind === 'clubman').length;
    const spears = isUnlocked(world, me, 'spears') && clubmen >= toConvert;
    const kind = spears ? 'spearman' : 'clubman';
    // An attacking town keeps raising melee for the strike force (the village's own grows with every wave).
    const extra = bot.offense ? STRIKE_EXTRA_MELEE : 0;
    // The melee line grows with the hall (playtest 2027-01-02: with a fixed 4 the town lost 6-13
    // people to every raid after 75 min): 4 at III, 8 at IV, 10 at V.
    const grown = hall.level >= 5 ? 6 : hall.level >= 4 ? 4 : 0;
    if (melee < MILITIA.melee + grown + toConvert + extra && hasRoomFor(world, me, kind))
      out.push({ type: 'train', playerId: me, buildingId: yardM.id, unit: kind });
  }
  if (bot.militia && rangeM) {
    const slingers = units.filter(
      (u) => u.kind === 'slinger' || (u.task.kind === 'train' && u.task.buildingId === rangeM.id),
    ).length;
    const club = freeClubman(units, busy);
    if (slingers < rangedWanted(bot, mine) && club) {
      busy.add(club.id);
      out.push({ type: 'retrain', playerId: me, unitIds: [club.id], buildingId: rangeM.id });
    }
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

  // ---- A forester at the lodge: plants and waters (the lodge alone does nothing).
  // From hall III, when the near groves are thinning: before that every hand is on wood.
  const lodge = has('forester').find((b) => b.complete);
  if (lodge && hall.level >= 3 && !units.some((u) => u.task.kind === 'tend')) {
    const w = nearest(workers(), lodge.pos, 1)[0];
    if (w) {
      busy.add(w.id);
      out.push({ type: 'tend', playerId: me, unitIds: [w.id], buildingId: lodge.id });
    }
  }

  // ---- The town: roads to its buildings, then a wall with gates, trenches and towers.
  townWorks(bot, world, hall, mine, units, out);
  if (bot.militia) {
    warCouncil(bot, world, mine, units, busy, out);
    defend(bot, world, hall, mine, units, busy, out);
  }

  // ---- Horses: a wrangler at the ranch; pack horses for two workers; a rider for militia bots.
  const ranch = has('ranch').find((b) => b.complete);
  if (ranch) {
    const wranglers = units.filter((u) => u.task.kind === 'wrangle').length;
    if (wranglers === 0 && ranch.horses < (HORSES.ranchRoom[ranch.level - 1] ?? 6)) {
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
    const club = freeClubman(units, busy);
    if (bot.militia && club && ranch.horses >= 1 && riders.length < MILITIA.mounted) {
      busy.add(club.id);
      out.push({ type: 'retrain', playerId: me, unitIds: [club.id], buildingId: ranch.id });
    }
    // A full ranch needs no wrangler: back to work (it is called again when there's room).
    const room = HORSES.ranchRoom[ranch.level - 1] ?? 6;
    if (ranch.horses >= room)
      for (const u of units)
        if (u.task.kind === 'wrangle' && u.task.buildingId === ranch.id && !busy.has(u.id)) {
          busy.add(u.id);
          const tree = rulesTree(world, me, u.pos, hall.pos, 160, chopClaimed);
          if (tree) {
            chopClaimed.add(tree.id);
            out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: tree.id });
          }
        }
  }

  // ---- Idle hands: workers chop near the hall, miners cut stone (gold for one once masonry is done).
  // Back to stone once there's enough gold, but only while stone has room (playtest 2027-01-02).
  if (storedTotal(world, me, 'gold') >= 150 && storageFree(world, me, 'stone') > 0)
    for (const u of units)
      if (u.kind === 'miner' && u.task.kind === 'gather' && u.task.resource === 'gold') {
        const rock = findNearestNode(world, 'stone', u.pos, 90);
        if (rock) out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: rock.id });
      }
  for (const u of units) {
    // Idle hands outside (those sheltering from the bell stay in until the all-clear).
    if (busy.has(u.id) || u.task.kind !== 'idle' || isInside(u)) continue;
    if (u.kind === 'worker') {
      const tree = rulesTree(world, me, u.pos, hall.pos, 160, chopClaimed);
      if (tree && storageFree(world, me, 'wood') > 0) {
        chopClaimed.add(tree.id);
        out.push({ type: 'gather', playerId: me, unitIds: [u.id], nodeId: tree.id });
      }
    } else if (u.kind === 'miner') {
      const goldMiners = units.filter((m) => m.task.kind === 'gather' && m.task.resource === 'gold').length;
      // Gold only a little (it isn't needed until stone buildings): it would fill the stone's store.
      // A full stone store sends them to gold (playtest 2027-01-02: four miners stood idle by full
      // stores with gold at 0); with both full they wait.
      const stoneRoom = storageFree(world, me, 'stone') > 0;
      const goldRoom = storageFree(world, me, 'gold') > 0;
      // Not before the army: gold makes dearer things affordable that pull wood from the militia
      // (the switch cost seed 1 48 s on its first soldiers).
      const armyFirst = bot.militia && bot.milestones.armyReady === undefined;
      if (!stoneRoom && (!goldRoom || armyFirst)) continue;
      const want: ResourceType =
        !stoneRoom ||
        (goldRoom && hallLevel(world, me) >= 3 && goldMiners === 0 && storedTotal(world, me, 'gold') < 100)
          ? 'gold'
          : 'stone';
      const node =
        findNearestNode(world, want, u.pos, 90) ??
        (stoneRoom ? findNearestNode(world, 'stone', u.pos, 90) : null);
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
  const free = units.filter((u) => u.kind === 'builder' && u.task.kind === 'idle');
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
      (b) => b.complete && !b.line && b !== hall && b.kind !== 'watchtower' && !bot.roaded.includes(b.id),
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
  // More gates where the work goes out (user: "more gates when needed"): a gate on the north or
  // south wall nearest where three or more gatherers work outside on that side, up to MAX_GATES.
  if (isUnlocked(world, me, 'gates') && lineSites === 0) {
    const gates = mine.filter((b) => b.kind === 'gate');
    const spot = workGate(world, wall, units, gates);
    if (spot && gates.length < MAX_GATES && checkPlacement(world, me, 'gate', spot) === 'ok') {
      out.push({ type: 'placeBuilding', playerId: me, building: 'gate', pos: spot, unitIds: [] });
      return;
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
  if (
    isUnlocked(world, me, 'watchtowers') &&
    towers.length < DEFENSE_DOCTRINE.gateTowers &&
    towers.every((t) => t.complete)
  ) {
    const spot = towerSpots(
      world,
      me,
      wall,
      threat,
      towers.map((t) => t.pos),
    )[0];
    if (spot && storedTotal(world, me, 'wood') >= (BUILDING_DEFS.watchtower.cost.wood ?? 0))
      out.push({ type: 'placeBuilding', playerId: me, building: 'watchtower', pos: spot, unitIds: [] });
    return;
  }
  // Then a tower beside each building outside the wall (a few at most), one at a time.
  if (
    isUnlocked(world, me, 'watchtowers') &&
    towers.every((t) => t.complete) &&
    outpostTowers(bot, mine) < MAX_OUTPOST_TOWERS &&
    storedTotal(world, me, 'wood') >= (BUILDING_DEFS.watchtower.cost.wood ?? 0)
  ) {
    for (const b of outposts(wall, mine)) {
      if (covered(b, mine)) continue;
      const spot = outpostTowerSpot(world, me, b, threat);
      if (spot) {
        out.push({ type: 'placeBuilding', playerId: me, building: 'watchtower', pos: spot, unitIds: [] });
        return;
      }
    }
  }
}

/** How often (ticks) a town weighs its neighbours, and its thresholds (fighters' strength ratios). */
const DIPLOMACY_EVERY = 20 * 30;
const SUE_FOR_PEACE = 1.5;
const BREAK_PEACE = 2.5;
const PEACE_BEFORE_BREAKING = 20 * 60 * 15;

/**
 * Peace and war (docs/plans/rivals-diplomacy.md): every half minute a town weighs each other town.
 * It takes an offer of peace unless it is much the stronger; at war with a much stronger town it
 * offers peace; at peace for a quarter of an hour with a much weaker one, it goes to war.
 * The raiders and the wild herds are never asked.
 */
function diplomacy(world: World, me: PlayerId, units: readonly Unit[], out: Command[]): void {
  // Once in each half minute of game time (thinks come once a second, at any tick in it).
  if (Math.floor(world.tick / 20) % (DIPLOMACY_EVERY / 20) !== 0) return;
  const mine = bandPower(world, units);
  const self = world.players[me];
  for (const other of world.players) {
    if (other.id === me || other.name === RAIDS.name || other.name === WILD.name) continue;
    if (![...world.buildings.values()].some((b) => b.owner === other.id && b.kind === 'townHall')) continue;
    const theirs = bandPower(
      world,
      [...world.units.values()].filter((u) => u.owner === other.id),
    );
    if (atWar(world, me, other.id)) {
      const offered = self?.offers.includes(other.id) ?? false;
      if ((offered && mine <= BREAK_PEACE * theirs + 1) || theirs > SUE_FOR_PEACE * mine + 1) {
        if (!offered && other.offers.includes(me)) continue;
        out.push({ type: 'setRelation', playerId: me, other: other.id, state: 'peace' });
      }
    } else if (
      relationOf(world, me, other.id) === 'peace' &&
      peaceAge(world, me, other.id) > PEACE_BEFORE_BREAKING &&
      mine > BREAK_PEACE * theirs + 1
    )
      out.push({ type: 'setRelation', playerId: me, other: other.id, state: 'war' });
  }
}

/** Most gates a town's wall gets (two at first, more where work goes out). */
const MAX_GATES = 4;

/**
 * Where another gate would save the most walking: on the north or south wall (gates sit on
 * east-west walls), over against where three or more of the town's gatherers work outside on that
 * side, if no gate stands within 10 m of it there already.
 */
export function workGate(
  world: World,
  wall: TownWall,
  units: readonly Unit[],
  gates: readonly Building[],
): Vec2 | undefined {
  const cz = (wall.minZ + wall.maxZ) / 2;
  const north: number[] = [];
  const south: number[] = [];
  for (const u of units) {
    if (u.task.kind !== 'gather' || u.task.nodeId === null) continue;
    const node = world.nodes.get(u.task.nodeId);
    if (!node) continue;
    const p = node.pos;
    if (p.x > wall.minX && p.x < wall.maxX && p.z > wall.minZ && p.z < wall.maxZ) continue;
    (p.z >= cz ? north : south).push(p.x);
  }
  for (const [xs, z] of [
    [north, wall.maxZ],
    [south, wall.minZ],
  ] as const) {
    if (xs.length < 3) continue;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const x = Math.round(Math.max(wall.minX + 3, Math.min(wall.maxX - 3, mean)));
    if (gates.some((g) => Math.abs(g.pos.z - z) < 2 && Math.abs(g.pos.x - x) < 10)) continue;
    return { x, z };
  }
  return undefined;
}

/** The wall kind of each tier (WALL_TIERS order). */
const WALL_KINDS = ['fence', 'palisade', 'wallWalk', 'stoneFootWall', 'stoneWall'] as const;

/**
 * After an attack, once quiet (user: "rebuild after an attack: broken fences and gates first, then
 * the rest"): one thing a second, while nothing else is going up: mend a breach with a wall of its
 * tier (or the best it can build), then rebuild fallen gates, then towers, then the rest, each on
 * its ruin, when the wood is there.
 */
function rebuild(world: World, me: PlayerId, mine: readonly Building[], out: Command[]): void {
  if (mine.some((b) => !b.complete && b.kind !== 'roadDirt')) return;
  for (const br of world.breaches) {
    if (br.owner !== me) continue;
    let kind: (typeof WALL_KINDS)[number] | undefined = WALL_KINDS[br.tier - 1];
    if (!kind || !isBuildable(world, me, kind)) kind = 'fence';
    if (!isBuildable(world, me, kind)) continue;
    const points = [br.from, br.to];
    if (checkLinePlacement(world, points, BUILDING_DEFS[kind].line?.width ?? 0.6, kind) !== 'ok') continue;
    out.push({ type: 'placeLine', playerId: me, building: kind, points });
    return;
  }
  const order = (k: BuildingKind): number => (k === 'gate' ? 0 : k === 'watchtower' ? 1 : 2);
  const ruins = world.ruins.filter((r) => r.owner === me).sort((a, b) => order(a.kind) - order(b.kind));
  for (const r of ruins) {
    if (!isBuildable(world, me, r.kind) || !canAfford(world, me, BUILDING_DEFS[r.kind].cost)) continue;
    if (checkPlacement(world, me, r.kind, r.pos) !== 'ok') continue;
    out.push({ type: 'placeBuilding', playerId: me, building: r.kind, pos: { ...r.pos }, unitIds: [] });
    return;
  }
}

/** Towers out by the buildings beyond the wall, at most. */
const MAX_OUTPOST_TOWERS = 2;

/** Watchtowers standing outside the wall (covering outlying buildings). */
function outpostTowers(bot: WoodAgeBot, mine: readonly Building[]): number {
  const wall = bot.wall;
  if (!wall) return 0;
  return mine.filter((b) => b.kind === 'watchtower' && !insideWall(wall, 'watchtower', b.pos, 0)).length;
}

/** Throwers wanted: the militia's, plus one for each outpost tower (they man it). */
function rangedWanted(bot: WoodAgeBot, mine: readonly Building[]): number {
  // Every tower manned by its crew (the doctrine's biggest lever), as many as it holds.
  const crews = mine
    .filter((b) => b.kind === 'watchtower')
    .reduce((n, t) => n + Math.min(DEFENSE_DOCTRINE.towerCrew, WATCHTOWER.garrison[t.level - 1] ?? 1), 0);
  return Math.max(MILITIA.ranged + outpostTowers(bot, mine), crews);
}

/**
 * Soldiers where they count (user: "warriors placed in strategic places"):
 * throwers fill the towers; melee (and throwers without tower room) form a
 * reserve inside the gate toward the enemy (before the wall: between the
 * hall and the enemy), its radius covering that side; riders patrol a round
 * outside the wall (or round the town), seeing bands coming first. Clubmen
 * still wanted as slingers or riders stay free. Re-done whenever soldiers
 * are idle again (new ones, after a fight's lost post, after losses).
 */
function defend(
  bot: WoodAgeBot,
  world: World,
  hall: Building,
  mine: readonly Building[],
  units: readonly Unit[],
  busy: Set<number>,
  out: Command[],
): void {
  const me = bot.player;
  const wall = bot.wall;
  const threat = villageHall(world)?.pos ?? world.terrain.camps[0] ?? { x: 60, z: -60 };
  // Throwers fill the towers (each holds its garrison).
  const towers = mine.filter((b) => b.kind === 'watchtower');
  for (const t of towers) {
    if (!t.complete) continue;
    const room = Math.min(DEFENSE_DOCTRINE.towerCrew, WATCHTOWER.garrison[t.level - 1] ?? 1);
    const posted = units.filter((u) => u.task.kind === 'garrison' && u.task.buildingId === t.id).length;
    const thrower = units.find(
      (u) => (u.kind === 'slinger' || u.kind === 'javelineer') && u.task.kind === 'idle' && !busy.has(u.id),
    );
    if (posted < room && thrower) {
      busy.add(thrower.id);
      out.push({ type: 'garrison', playerId: me, unitIds: [thrower.id], buildingId: t.id });
    }
  }
  // Melee: a reserve inside the gate toward the enemy, its radius covering that
  // side of the wall, so it meets a band at the gate or answers a breach there.
  // Re-posted whenever soldiers are free again (new ones, or after losses).
  // Throwers with no tower room stand with the reserve.
  const melee = units.filter(
    (u) =>
      (u.kind === 'clubman' || u.kind === 'spearman' || u.kind === 'slinger' || u.kind === 'javelineer') &&
      u.task.kind === 'idle' &&
      !busy.has(u.id),
  );
  // Clubmen still wanted as slingers or riders stay free to be retrained.
  const becoming = (kind: BuildingKind): number =>
    units.filter((u) => {
      const t = u.task;
      return (
        t.kind === 'train' && t.gear === null && mine.some((b) => b.id === t.buildingId && b.kind === kind)
      );
    }).length;
  const ranged = units.filter((u) => u.kind === 'slinger' || u.kind === 'javelineer').length;
  const mounted = units.filter((u) => u.kind === 'rider' || u.kind === 'horseSpearman').length;
  const hasDone = (kind: BuildingKind): boolean => mine.some((b) => b.kind === kind && b.complete);
  let hold =
    (hasDone('throwingRange')
      ? Math.max(0, rangedWanted(bot, mine) - ranged - becoming('throwingRange'))
      : 0) + (hasDone('ranch') ? Math.max(0, MILITIA.mounted - mounted - becoming('ranch')) : 0);
  const keep = melee.filter((u) => {
    if (u.kind === 'clubman' && hold > 0) {
      hold--;
      return false;
    }
    return true;
  });
  if (keep.length > 0) {
    bot.guarded = true;
    for (const u of keep) busy.add(u.id);
    out.push({
      type: 'setPost',
      playerId: me,
      unitIds: keep.map((u) => u.id),
      post: 'guard',
      points: [wall ? reserveSpot(wall, hall, threat) : toward(hall.pos, threat, 8)],
      // Together, and not drawn far out (ai/doctrine.ts: chasing far did worse in the trials).
      radius: wall ? Math.min(DEFENSE_DOCTRINE.reserveReach, Math.max(12, (wall.maxX - wall.minX) / 2)) : 14,
    });
  }
  // An outlying building with no tower yet: one soldier from the reserve guards it.
  if (wall) {
    for (const b of outposts(wall, mine)) {
      if (covered(b, mine)) continue;
      const guarded = (world.players[me]?.posts ?? []).some(
        (p) => p.kind === 'guard' && p.points.some((q) => Math.hypot(q.x - b.pos.x, q.z - b.pos.z) < 4),
      );
      if (guarded) continue;
      const soldier = units.find(
        (u) =>
          (u.kind === 'clubman' || u.kind === 'spearman') &&
          !busy.has(u.id) &&
          (u.task.kind === 'idle' || u.task.kind === 'guard'),
      );
      if (!soldier) break;
      busy.add(soldier.id);
      out.push({
        type: 'setPost',
        playerId: me,
        unitIds: [soldier.id],
        post: 'guard',
        points: [toward(b.pos, threat, BUILDING_DEFS[b.kind].radius + 2)],
        radius: OUTPOST_COVER,
      });
    }
  }
  // Riders: a round outside the wall, starting toward the enemy: they see a band
  // coming (most sight, fastest) and fight what they meet.
  const riders = units.filter(
    (u) => (u.kind === 'rider' || u.kind === 'horseSpearman') && u.task.kind === 'idle' && !busy.has(u.id),
  );
  if (riders.length > 0) {
    for (const u of riders) busy.add(u.id);
    out.push({
      type: 'setPost',
      playerId: me,
      unitIds: riders.map((u) => u.id),
      post: 'patrol',
      points: patrolRound(wall ?? townSquare(hall.pos, 16), threat),
    });
  }
}

/** Enemy fighters this close to the town's buildings (m) are a raid to meet. */
const THREAT_RADIUS = 20;
/** Training Yards an attacking town builds at most (each houses its soldiers). */
const MAX_YARDS = 3;
/** Melee an attacking town trains beyond its militia, for the strike force. */
const STRIKE_EXTRA_MELEE = 12;
/** The strike force sets out when its worth is this many times the village's defenders'. */
const STRIKE_ODDS = 2;
/** â€¦and has at least this many fighters. */
const STRIKE_MIN = 8;
/**
 * Throwers in a tower count this many times over: they shoot from the
 * height and can't be struck back until the tower falls (a first assault
 * was wiped out by two towers it hadn't counted).
 */
const TOWER_WORTH = 3;
/** It falls back once down to this share of its worth. */
const STRIKE_RETREAT = 0.4;

/**
 * The town's war council (user: AI "guarding / attacking"; player-brain.md):
 * - a raid near the town: the reserve (posted melee) goes out to meet it,
 *   instead of each guard waiting for the band to walk into its radius;
 * - quiet again: builders repair what was damaged (and soldiers go back to
 *   their posts by `defend`);
 * - offense bots: once clearly stronger than the village's defenders, every
 *   free soldier marches on the enemy hall; badly beaten, they come home.
 */
function warCouncil(
  bot: WoodAgeBot,
  world: World,
  mine: readonly Building[],
  units: readonly Unit[],
  busy: Set<number>,
  out: Command[],
): void {
  const me = bot.player;
  const threat = threatNear(world, me, THREAT_RADIUS);
  const soldiers = units.filter((u) => isFighter(u) && !isInside(u) && u.task.kind !== 'garrison');
  if (threat) {
    const responders = soldiers.filter(
      (u) => !busy.has(u.id) && u.task.kind !== 'attack' && !bot.strike?.ids.includes(u.id),
    );
    if (responders.length > 0) {
      for (const u of responders) busy.add(u.id);
      out.push({ type: 'attackMove', playerId: me, unitIds: ids(responders), target: threat.center });
    }
    return;
  }
  // Quiet: repair the damage, one builder (or worker) per building.
  for (const b of mine) {
    if (!b.complete || b.line || b.damage <= 0) continue;
    if (units.some((u) => u.task.kind === 'build' && u.task.buildingId === b.id)) continue;
    const fixer = nearest(
      units.filter(
        (u) => (u.kind === 'builder' || u.kind === 'worker') && !busy.has(u.id) && u.task.kind !== 'study',
      ),
      b.pos,
      1,
    )[0];
    if (!fixer) break;
    busy.add(fixer.id);
    out.push({ type: 'build', playerId: me, unitIds: [fixer.id], buildingId: b.id });
  }
  rebuild(world, me, mine, out);
  if (!bot.offense) return;
  // The nearest town hall of anyone it is at war with (the raiders' village, or a rival town).
  const home = mine.find((b) => b.kind === 'townHall') ?? mine[0];
  const village = home ? nearestEnemyHall(world, me, home.pos) : undefined;
  if (!village) {
    bot.strike = null;
    return;
  }
  if (bot.strike) {
    const alive = bot.strike.ids
      .map((id) => world.units.get(id))
      .filter((u): u is Unit => u !== undefined && u.hp > 0);
    bot.strike.ids = ids(alive);
    // Strikers are the strike's alone: `defend` (run after) posted the idle ones home on guard in
    // the same second the strike sent them at the next building (playtest 2027-01-02: six stood
    // guard for the rest of the game, the strike never ended and none other began).
    for (const u of alive) busy.add(u.id);
    if (alive.length === 0) {
      bot.strike = null;
      return;
    }
    if (bandPower(world, alive) < bot.strike.power * STRIKE_RETREAT) {
      // Beaten: home, where `defend` posts them again.
      out.push({
        type: 'move',
        playerId: me,
        unitIds: ids(alive),
        target: hallFront(mine),
        route: 'fastest',
      });
      bot.strike = null;
      return;
    }
    // At the village, nobody left to fight in the open: break its towers (they shoot), then
    // its other buildings, the hall last. Marching on the hall's middle left them standing about.
    const idle = alive.filter(
      (u) => u.task.kind === 'idle' || u.task.kind === 'attackMove' || u.task.kind === 'guard',
    );
    if (idle.length === 0) return;
    const near = idle.filter((u) => distanceSq(u.pos, village.pos) < 35 * 35);
    const far = idle.filter((u) => u.task.kind !== 'attackMove' && distanceSq(u.pos, village.pos) >= 35 * 35);
    if (far.length > 0)
      out.push({ type: 'attackMove', playerId: me, unitIds: ids(far), target: village.pos });
    const target = villageTarget(world, village);
    if (near.length > 0 && target)
      out.push({ type: 'attack', playerId: me, unitIds: ids(near), targetId: target.id });
    return;
  }
  const defenders = [...world.units.values()].filter(
    (u) => u.owner === village.owner && isFighter(u) && distanceSq(u.pos, village.pos) < 30 * 30,
  );
  // Throwers in towers stay home; everyone else can go.
  const force = soldiers.filter((u) => !busy.has(u.id));
  const power = bandPower(world, force);
  const held = defenders.reduce((sum, u) => sum + unitPower(world, u) * (isInside(u) ? TOWER_WORTH : 1), 0);
  if (force.length >= STRIKE_MIN && power >= held * STRIKE_ODDS) {
    for (const u of force) busy.add(u.id);
    bot.strike = { ids: ids(force), power };
    out.push({ type: 'attackMove', playerId: me, unitIds: ids(force), target: village.pos });
  }
}

/** The nearest town hall of a player `me` is at war with (never the wild herds'). */
function nearestEnemyHall(world: World, me: PlayerId, from: Vec2): Building | undefined {
  let best: Building | undefined;
  let bestSq = Infinity;
  for (const b of world.buildings.values()) {
    if (b.kind !== 'townHall' || !atWar(world, me, b.owner)) continue;
    if (world.players[b.owner]?.name === WILD.name) continue;
    const d = distanceSq(b.pos, from);
    if (d < bestSq || (d === bestSq && best && b.id < best.id)) {
      best = b;
      bestSq = d;
    }
  }
  return best;
}

/** The enemy village's building to break next: a tower, then the nearest other, the hall last. */
function villageTarget(world: World, village: Building): Building | undefined {
  const theirs = [...world.buildings.values()].filter(
    (b) => b.owner === village.owner && !b.line && distanceSq(b.pos, village.pos) < 40 * 40,
  );
  const rank = (b: Building): number => (b.kind === 'watchtower' ? 0 : b.kind === 'townHall' ? 2 : 1);
  return theirs.sort(
    (a, b) =>
      rank(a) - rank(b) || distanceSq(a.pos, village.pos) - distanceSq(b.pos, village.pos) || a.id - b.id,
  )[0];
}

/** Where soldiers coming home gather: in front of the town hall. */
function hallFront(mine: readonly Building[]): Vec2 {
  const hall = mine.find((b) => b.kind === 'townHall');
  return hall ? { x: hall.pos.x, z: hall.pos.z + 7 } : { x: 0, z: 7 };
}

/** The point `d` m from `from` toward `to`. */
function toward(from: Vec2, to: Vec2, d: number): Vec2 {
  const len = Math.sqrt(dist2(from, to));
  const t = len > 0 ? Math.min(1, d / len) : 0;
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
}

/** A square `half` m round `c`, shaped like a wall plan (for a patrol before there's a wall). */
function townSquare(c: Vec2, half: number): TownWall {
  return { minX: c.x - half, maxX: c.x + half, minZ: c.z - half, maxZ: c.z + half, sides: [], gates: [] };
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
  if (m.woodHall === undefined && done('woodcutters') > 0) m.woodHall = t;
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
  if (m.hallLevel5 === undefined && level >= 5) m.hallLevel5 = t;
  if (m.people10 === undefined && people >= 10) m.people10 = t;
  if (m.people20 === undefined && people >= 20) m.people20 = t;
  const fighters = units.filter((u) => UNIT_DEFS[u.kind].damage > 0).length;
  if (m.firstSoldier === undefined && fighters > 0) m.firstSoldier = t;
  if (m.armyReady === undefined && fighters >= ARMY_READY) m.armyReady = t;
}

function nearest(units: readonly Unit[], to: Vec2, count: number): Unit[] {
  if (count <= 0) return [];
  return [...units].sort((a, b) => dist2(a.pos, to) - dist2(b.pos, to) || a.id - b.id).slice(0, count);
}

const dist2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** A free spot for `kind` in square rings around `center`, nearest ring first (none: undefined). */
function findSpot(
  world: World,
  me: PlayerId,
  kind: BuildingKind,
  center: Vec2,
  ok: (p: Vec2) => boolean = () => true,
): Vec2 | undefined {
  for (let d = 6; d <= 30; d++) {
    for (let i = -d; i <= d; i += 2) {
      for (const p of [
        { x: center.x + i, z: center.z + d },
        { x: center.x + d, z: center.z + i },
        { x: center.x - d, z: center.z - i },
        { x: center.x - i, z: center.z - d },
      ])
        if (ok(p) && checkPlacement(world, me, kind, p) === 'ok') return p;
    }
  }
  return undefined;
}

/** An idle clubman nobody has given an order this think (one order per unit). */
/**
 * A clubman to retrain: an idle one, else one from a guard post. Clubmen
 * posted before the Throwing Range (or ranch) stood never came free, and
 * with them counted toward the conversions no new ones were trained: the
 * militia never got its slingers (the Militia scenario ran to its cap).
 */
function freeClubman(units: readonly Unit[], busy: ReadonlySet<number>): Unit | undefined {
  const free = (u: Unit): boolean => u.kind === 'clubman' && !busy.has(u.id);
  return (
    units.find((u) => free(u) && u.task.kind === 'idle') ??
    units.find((u) => free(u) && u.task.kind === 'guard')
  );
}

/**
 * The nearest tree a woodcutter may fell by the player's forest rules: a
 * mature tree that isn't one of its forest's seed trees (nor in a resting
 * forest). A direct order fells anything, so the bot must choose like the
 * woodcutters do, or it cuts its groves bare and they never come back.
 */
function rulesTree(
  world: World,
  me: PlayerId,
  from: Vec2,
  hall: Vec2 | null,
  range = 160,
  claimed: ReadonlySet<number> = new Set(),
): ResourceNode | undefined {
  // A tree takes one woodcutter: skip those someone of ours is on or walking to (playtest
  // 2027-01-02: nine were sent to one tree that none of them could reach).
  const taken = new Set<number>(claimed);
  for (const u of world.units.values())
    if (u.owner === me && u.task.kind === 'gather' && u.task.nodeId !== null) taken.add(u.task.nodeId);
  const near = [...world.nodes.values()]
    .filter(
      (n) =>
        n.kind === 'tree' &&
        !n.felled &&
        n.stage === 'mature' &&
        !taken.has(n.id) &&
        dist2(n.pos, from) <= range * range,
    )
    .sort((a, b) => dist2(a.pos, from) - dist2(b.pos, from) || a.id - b.id);
  // Seed trees cluster in cut forests: skip a whole forest once one of its trees is a seed tree.
  const skipped = new Set<number>();
  for (const n of near) {
    if (skipped.has(n.id)) continue;
    // The town's own ground is cleared (it's where the town and its wall go).
    if (hall && dist2(n.pos, hall) <= TOWN_CLEAR * TOWN_CLEAR) return n;
    if (!isSeedTree(world, n, me)) return n;
    for (const t of areaOf(world, n)) skipped.add(t.id);
  }
  // Only seed trees left near: wood lying on the ground (felled trunks, piles) is still fair game.
  let best: ResourceNode | undefined;
  for (const n of world.nodes.values()) {
    const loose = (n.kind === 'tree' && n.felled) || n.kind === 'woodPile';
    if (loose && dist2(n.pos, from) <= range * range && (!best || dist2(n.pos, from) < dist2(best.pos, from)))
      best = n;
  }
  return best;
}
