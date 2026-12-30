/**
 * Builds the selection panel's view model from the World. Pure function, no
 * DOM, so it's unit-testable; the HUD renders whatever this returns.
 */
import { quarryOf, yardStone } from '../sim/quarry';
import { STANCE_ORDER, stanceAllowed, stanceOf } from '../sim/stances';
import { FORMATIONS, formationAllowed, sharedFormation } from '../sim/formations';
import { hawkBlocker } from '../sim/hawks';
import { hasTech } from '../sim/tech';
import { ranchRoom } from '../sim/systems/horses';
import { fellSeconds, isLoose, isStandingTree } from '../sim/systems/looseGoods';
import { buildingHp, buildingMaxHp, buildFraction, siteCost } from '../sim/buildings';
import {
  BUILDING_DEFS,
  FOREST,
  HOUSED_BY,
  type LevelDef,
  RESOURCE_TYPES,
  LOOSE_GOODS,
  MAX_TRAIN_QUEUE,
  RESOURCE_NODE_DEFS,
  secondsToTicks,
  TICK_RATE,
  UNIT_DEFS,
  MOVE_BUILDING,
  SAFE_HOUSE,
  safeHouseRoom,
} from '../sim/config';
import type {
  Building,
  BuildingKind,
  Cost,
  EntityId,
  FormationKind,
  PlayerId,
  ResourceNode,
  ResourceType,
  Unit,
  UnitKind,
  Gear,
  Stance,
} from '../sim/types';
import { getPlayer, isInside, type World } from '../sim/world';
import { hasRoomFor, housingCap, housingUsed } from '../sim/housing';
import { accepts, buildingCapacity, canAfford, playerStock, storageFree } from '../sim/storage';
import { carryCapacity, forestRest, isSeedTree } from '../sim/systems/gathering';
import { lodgeMaxTrees, treesInRange } from '../sim/systems/forestry';
import { canDemolish, researchSlots } from '../sim/buildings';
import { investedCost } from '../sim/dismantle';
import { scaleCost } from '../sim/cost';
import { moveBlocker } from '../sim/moveBuilding';
import {
  hallAllowsLevel,
  isUnlocked,
  playerStat,
  TECH_DEFS,
  TECH_IDS,
  type Unlock,
  type UnitStat,
  unitStat,
} from '../sim/tech';
import { buildingName, resourceName, siteName, unitKindName } from './describe';
import { villagerName } from './names';

export type ActivityKind =
  | 'idle'
  | 'waiting'
  | 'moving'
  | 'toWork'
  | 'chopping'
  | 'mining'
  | 'carrying'
  | 'building'
  | 'training'
  | 'fighting';

export interface Stat {
  label: string;
  value: string;
}

export interface UnitCard {
  id: EntityId;
  kind: UnitKind;
  name: string;
  teamColor: string;
  activity: ActivityKind;
  activityLabel: string;
  cargo: number;
  /** What the unit carries (for the icon), if anything. */
  cargoResource: ResourceType | null;
  capacity: number;
  /** Health left and whole (a bar on the card and the sheet). */
  hp: number;
  maxHp: number;
}

/** A health bar's numbers and what to say under it. */
export interface Health {
  hp: number;
  max: number;
  /** e.g. "repairing" or "right-click with builders to repair" ('' for none). */
  note: string;
}

export interface UnitDetail extends UnitCard {
  role: string;
  stats: Stat[];
  /** What the unit is working on, if anything. */
  workplace: string | null;
  /** A short tip on what this kind of unit can do. */
  hint: string;
  /** Builders: whether they go to sites by themselves (null for other kinds). */
  autoBuild: boolean | null;
  /** Scouts after Falconry: whether the hawk can go up now, and why not (null: no hawk). */
  hawk: { blocked: string | null } | null;
  /** Soldiers: the stance buttons (null for other kinds). */
  stances: StanceRow | null;
}

/** The stance buttons for soldiers (sim/stances.ts). */
export interface StanceRow {
  /** The stance they all keep, else null (mixed). */
  current: Stance | null;
  options: { stance: Stance; name: string; allowed: boolean; note: string }[];
}

const STANCE_TEXT: Record<Stance, { name: string; note: string }> = {
  aggressive: { name: 'Aggressive', note: 'Chase any enemy they see.' },
  defensive: {
    name: 'Defensive',
    note: 'Fight what comes near, then go back to their spot; no long chases.',
  },
  hold: { name: 'Hold Ground', note: 'Do nothing until ordered, even when hit.' },
};

/** The stance row for the soldiers among `units`, or null with none. */
function stanceRow(world: World, units: readonly Unit[]): StanceRow | null {
  const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
  const first = soldiers[0];
  if (!first) return null;
  const current = soldiers.every((u) => stanceOf(world, u) === stanceOf(world, first))
    ? stanceOf(world, first)
    : null;
  return {
    current,
    options: STANCE_ORDER.map((stance) => {
      const allowed = stanceAllowed(world, first.owner, stance);
      const t = STANCE_TEXT[stance];
      return {
        stance,
        name: t.name,
        allowed,
        note: allowed ? t.note : `${t.note} Research Stances (War Tent).`,
      };
    }),
  };
}

/** A unit the building can produce, e.g. "Worker for 50 gold". */
export interface TrainOffer {
  unit: UnitKind;
  label: string;
  cost: Cost;
  seconds: number;
  affordable: boolean;
  queueFull: boolean;
  /** No room left where this kind lives: what to build or upgrade for more (null if there's room). */
  noRoom: string | null;
}

export interface QueueItem {
  unit: UnitKind;
  label: string;
  /** 0–1; only the first item makes progress. */
  progress: number;
}

/** A conversion the building offers, e.g. worker → miner. */
/** Gear a building fits units with (a sledge at the town hall). */
export interface FitOffer {
  gear: Gear;
  label: string;
  cost: Cost;
  seconds: number;
  /** The research it still needs (its name), or null. */
  locked: string | null;
  /** Units that could still be sent (the right kind, without it, not on the way). */
  candidates: number;
  /** How many already have it. */
  fitted: number;
  /** Units walking here or being fitted inside. */
  fitters: { id: EntityId; name: string; inside: boolean; progress: number }[];
}

export interface RetrainOffer {
  from: UnitKind;
  to: UnitKind;
  label: string;
  cost: Cost;
  seconds: number;
  /** Player's units of kind `from` that could be sent (not already on the way). */
  candidates: number;
  /** No room left for more of kind `to`: what to build or upgrade (null if there's room). */
  noRoom: string | null;
  /** Units walking here or training inside. */
  trainees: { id: EntityId; name: string; inside: boolean; progress: number }[];
}

export interface BuildingDetail {
  id: EntityId;
  /** Someone else's: shown for what it is (health, stores), with nothing to order. */
  enemy: boolean;
  kind: BuildingKind;
  name: string;
  teamColor: string;
  description: string;
  /** Null for roads and walls laid as lines. */
  health: Health | null;
  stats: Stat[];
  /** Set while under construction. */
  construction: {
    progress: number;
    builders: number;
    /** Each material: brought to the site so far / needed. */
    materials: { resource: ResourceType; delivered: number; needed: number }[];
    /** Materials missing and none in storage: builders wait. */
    starved: boolean;
  } | null;
  trains: TrainOffer[];
  queue: QueueItem[];
  retrains: RetrainOffer[];
  fits: FitOffer[];
  /** Storehouses: which resources it takes (toggles); null for other buildings. */
  filter: { resource: ResourceType; on: boolean }[] | null;
  /** Town halls: villagers sheltering inside from the bell (they can be called out); null for other buildings. */
  resting: number | null;
  /**
   * Who is in it now (user: "see who is in a building"): learners, trainees, drillers, a tower's
   * crew (climbing up too), people sheltering; empty for most.
   */
  inside: UnitCard[];
  /** Your own town hall: the banners you can fly over it and the one flying (null elsewhere). */
  banner: BannerChoice | null;
  /** Upgradable buildings: the level now and the next one (null at the top). */
  upgrade: {
    level: number;
    next: {
      level: number;
      cost: Cost;
      seconds: number;
      affordable: boolean;
      population: number;
      /** What the level brings, in words ("200 more room", "4 more villagers, new research"). */
      gives: string;
      /** The research it still needs (its name), or null if it can be ordered. */
      locked: string | null;
      /** The town hall level it waits for (nothing outgrows the hall), or null. */
      hallNeeded: number | null;
    } | null;
    /** 0–1 while upgrading, else null. */
    progress: number | null;
    /** While upgrading: builders on it, and each material brought / needed. */
    site: {
      builders: number;
      materials: { resource: ResourceType; delivered: number; needed: number }[];
      starved: boolean;
    } | null;
  } | null;
  /** Forester's Lodges: who works there, and the woods in range. */
  forestry: {
    foresters: { id: EntityId; name: string; doing: string }[];
    trees: number;
    maxTrees: number;
    growing: number;
    watered: number;
    canSend: boolean;
  } | null;
  /** Finished buildings that can be torn down: what comes back (null: can't be demolished). */
  demolish: { salvage: Cost; share: number } | null;
  /** Moving: what the builders bring, and why it can't move now (null: movable kinds only). */
  move: { cost: Cost; share: number; blocked: string | null } | null;
  /** Research buildings: the topic under way and who studies it. */
  study: {
    /** Topics under way here (each moves only while learners are inside). */
    topics: { name: string; progress: number }[];
    /** How many topics can be studied here at once. */
    slots: number;
    scholars: { id: EntityId; name: string; inside: boolean }[];
    /** Someone could be sent to study. */
    canSend: boolean;
  } | null;
}

export interface NodeDetail {
  id: EntityId;
  name: string;
  resource: ResourceType;
  /** Who can gather this ("Workers", "Miners"). */
  gatheredBy: string;
  amount: number;
  max: number;
  gatherers: number;
  /** A tree that is still growing (holds more wood later). */
  growing: boolean;
  /** Goods on the ground (a felled tree, a pile): taken first, rot if left. */
  loose: boolean;
  /** Seconds until loose goods start to rot (0 = rotting now); null if not loose. */
  rotsIn: number | null;
  /** A standing tree's felling progress (0–1); null otherwise. */
  felling: number | null;
  /** One of the last mature trees of its forest: woodcutters leave it standing so the forest regrows. */
  seedTree: boolean;
  /** The forest is resting: woodcutters come back once `of` mature trees stand (now `mature`). */
  resting: { mature: number; of: number } | null;
}

/** The formation buttons for a group with two or more soldiers (sim/formations.ts). */
export interface FormationRow {
  /** The formation they all keep, else null. */
  current: FormationKind | null;
  options: { kind: FormationKind; name: string; allowed: boolean; note: string }[];
}

const FORMATION_TEXT: Record<FormationKind, { name: string; note: string; needs: string }> = {
  line: {
    name: 'Line',
    note: 'Fighters in front, throwers behind them, riders on the wings.',
    needs: 'The Line (War Tent)',
  },
  column: {
    name: 'Column',
    note: 'Two abreast, fighters leading: for marching along roads.',
    needs: 'The Column (War Tent)',
  },
  loose: {
    name: 'Loose',
    note: 'A line spread out twice as wide: fewer marks for stones and javelins.',
    needs: 'Loose Order (War Tent)',
  },
  square: {
    name: 'Square',
    note: 'Fighters and riders all round the edge, throwers inside: against horsemen.',
    needs: 'The Square (War Tent)',
  },
  wedge: {
    name: 'Wedge',
    note: 'Riders at the point, fighters behind: to break a line.',
    needs: 'The Wedge (War Tent)',
  },
};

function formationRow(world: World, units: readonly Unit[]): FormationRow | null {
  const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
  if (soldiers.length < 2) return null;
  const owner = soldiers[0]?.owner ?? 0;
  return {
    current: sharedFormation(soldiers),
    options: FORMATIONS.map((kind) => {
      const t = FORMATION_TEXT[kind];
      const allowed = formationAllowed(world, owner, kind);
      return { kind, name: t.name, allowed, note: allowed ? t.note : `${t.note} Needs ${t.needs}.` };
    }),
  };
}

export type SelectionInfo =
  | { kind: 'none' }
  | {
      kind: 'group';
      title: string;
      units: UnitCard[];
      formations: FormationRow | null;
      stances: StanceRow | null;
    }
  | { kind: 'unit'; unit: UnitDetail }
  | { kind: 'building'; building: BuildingDetail }
  | { kind: 'node'; node: NodeDetail };

export interface SelectionInput {
  units: readonly EntityId[];
  building: EntityId | null;
  node: EntityId | null;
}

/** The banner picker's options (the flag looks, from the renderer) and the current one. */
export interface BannerChoice {
  options: readonly { id: string; name: string }[];
  current: string;
}

export interface InfoContext {
  /** Display name for a resource node ("Pine", "Stone deposit"), from the renderer. */
  nodeName: (id: EntityId) => string | undefined;
  /** The banner picker for `building` (the local player's town hall), if it has one. */
  banner?: (building: Building) => BannerChoice | null;
  /** Whose rules apply (the local player; 0 if not given). */
  player?: PlayerId;
}

export function buildSelectionInfo(world: World, sel: SelectionInput, ctx: InfoContext): SelectionInfo {
  const units = sel.units.map((id) => world.units.get(id)).filter((u): u is Unit => u !== undefined);
  if (units.length === 1 && units[0]) return { kind: 'unit', unit: unitDetail(world, units[0], ctx) };
  if (units.length > 1) {
    const first = units[0] as Unit;
    const sameKind = units.every((u) => u.kind === first.kind);
    const title = sameKind
      ? `${units.length} ${unitKindName(first.kind, units.length)}`
      : `${units.length} units`;
    return {
      kind: 'group',
      title,
      units: units.map((u) => unitCard(world, u)),
      formations: formationRow(world, units),
      stances: stanceRow(world, units),
    };
  }

  const building = sel.building === null ? undefined : world.buildings.get(sel.building);
  if (building) {
    const detail = buildingDetail(world, building);
    detail.banner = ctx.banner?.(building) ?? null;
    if (building.owner !== (ctx.player ?? 0)) return { kind: 'building', building: enemyView(detail) };
    return { kind: 'building', building: detail };
  }

  const node = sel.node === null ? undefined : world.nodes.get(sel.node);
  if (node) return { kind: 'node', node: nodeDetail(world, node, ctx) };

  return { kind: 'none' };
}

// ---------------------------------------------------------------- units

export function activityOf(world: World, unit: Unit): { activity: ActivityKind; label: string } {
  const task = unit.task;
  switch (task.kind) {
    case 'idle':
      if (unit.cargo && storageFree(world, unit.owner, unit.cargo.resource) <= 0) {
        return { activity: 'idle', label: 'Waiting: storage full' };
      }
      return { activity: 'idle', label: 'Idle' };
    case 'move':
      return { activity: 'moving', label: 'Moving' };
    case 'tend': {
      const label =
        task.phase === 'toLodge'
          ? "Going to the Forester's Lodge"
          : task.job === 'plant'
            ? task.phase === 'working'
              ? 'Planting a sapling'
              : 'Going to plant a sapling'
            : task.job === 'water'
              ? task.phase === 'working'
                ? 'Watering a young tree'
                : 'Going to water a young tree'
              : 'Resting by the lodge';
      return { activity: task.phase === 'working' ? 'building' : 'toWork', label };
    }
    case 'putAway':
      return { activity: 'carrying', label: `Putting ${unit.cargo?.resource ?? 'it'} away` };
    case 'gather': {
      const r = task.resource;
      const verb = r === 'wood' ? 'chop' : 'mine';
      // Gathering for a site (sent to build it with none in store): say which.
      const site = task.forSite === undefined ? undefined : world.buildings.get(task.forSite);
      if (site) {
        const what = buildingName(site.kind);
        if (task.phase === 'harvesting')
          return r === 'wood'
            ? { activity: 'chopping', label: `Chopping wood for the ${what}` }
            : { activity: 'mining', label: `Mining ${r} for the ${what}` };
        if (task.phase === 'toDropoff')
          return { activity: 'carrying', label: `Bringing ${r} to the ${what}` };
        return { activity: 'toWork', label: `Going to ${verb} ${r} for the ${what}` };
      }
      if (task.phase === 'harvesting') {
        return r === 'wood'
          ? { activity: 'chopping', label: 'Chopping wood' }
          : { activity: 'mining', label: `Mining ${r}` };
      }
      if (task.phase === 'toDropoff') return { activity: 'carrying', label: `Carrying ${r} home` };
      if (task.waiting)
        return {
          activity: 'waiting',
          label: `Waiting for a free ${r === 'wood' ? 'tree' : 'place'} (all taken)`,
        };
      return { activity: 'toWork', label: `Going to ${verb} ${r}` };
    }
    case 'build': {
      const site = world.buildings.get(task.buildingId);
      const what = site ? buildingName(site.kind) : 'a building';
      switch (task.phase) {
        case 'fetch':
          return { activity: 'toWork', label: `Fetching materials for ${what}` };
        case 'deliver':
          return {
            activity: 'carrying',
            label: `Bringing ${unit.cargo?.resource ?? 'materials'} to ${what}`,
          };
        case 'unload':
          return { activity: 'carrying', label: 'Putting cargo away first' };
        case 'wait':
          return { activity: 'idle', label: `Waiting for materials (${what})` };
        default: // 'work'
          return { activity: 'building', label: `Building ${what}` };
      }
    }
    case 'train': {
      const building = world.buildings.get(task.buildingId);
      if (task.gear !== null)
        return task.phase === 'training'
          ? {
              activity: 'training',
              label: `Being fitted with a ${task.gear === 'sledge' ? 'sledge' : 'pack horse'}`,
            }
          : { activity: 'toWork', label: 'Going to be fitted with new gear' };
      const option = building && BUILDING_DEFS[building.kind].retrains.find((r) => r.from === unit.kind);
      const to = option ? unitKindName(option.to).toLowerCase() : 'something new';
      return task.phase === 'training'
        ? { activity: 'training', label: `Training to be a ${to}` }
        : { activity: 'toWork', label: `Going to train as a ${to}` };
    }
    case 'study': {
      const b = world.buildings.get(task.buildingId);
      const where = b ? buildingName(b.kind) : 'a research building';
      return task.phase === 'studying'
        ? { activity: 'training', label: `Studying in the ${where} (research)` }
        : { activity: 'toWork', label: `Going to the ${where} to study` };
    }
    case 'attack': {
      const foe = world.units.get(task.targetId);
      const target = foe ? undefined : world.buildings.get(task.targetId);
      return {
        activity: 'fighting',
        label: foe
          ? `Fighting a ${unitKindName(foe.kind).toLowerCase()}`
          : target
            ? `Attacking the ${buildingName(target.kind)}`
            : 'Fighting',
      };
    }
    case 'breach':
      return { activity: 'fighting', label: 'Breaking through a wall' };
    case 'guard':
      return { activity: 'idle', label: 'On guard' };
    case 'patrol':
      return { activity: 'moving', label: 'On patrol' };
    case 'rest':
      return task.phase === 'inside'
        ? {
            activity: 'idle',
            label: `Sheltering in the ${world.buildings.get(task.buildingId)?.kind === 'safeHouse' ? 'Safe House' : 'town hall'} (the bell)`,
          }
        : { activity: 'moving', label: 'Running to shelter (the bell)' };
    case 'attackMove':
      return { activity: 'moving', label: 'Marching, ready to fight' };
    case 'wrangle':
      return {
        activity: task.phase === 'resting' ? 'idle' : 'toWork',
        label:
          task.phase === 'catching'
            ? 'Catching a wild horse'
            : task.phase === 'leading'
              ? 'Leading a horse home'
              : task.phase === 'resting'
                ? 'Resting by the ranch (full, or no horse about)'
                : 'Going after a wild horse',
      };
    case 'graze':
      return { activity: 'idle', label: task.heldBy !== null ? 'Caught' : 'Grazing' };
    case 'garrison':
      return task.phase === 'inside'
        ? { activity: 'fighting', label: 'Posted in a watchtower' }
        : { activity: 'toWork', label: 'Going up the watchtower' };
    case 'wallGuard':
      return task.phase === 'onWall'
        ? { activity: 'fighting', label: 'On guard on the wall-walk' }
        : { activity: 'toWork', label: 'Going up onto the wall' };
    case 'drill':
      return task.phase === 'drilling'
        ? { activity: 'training', label: 'Drilling (fights better with practice)' }
        : { activity: 'toWork', label: 'Going to drill' };
    case 'hawk':
      return { activity: 'fighting', label: 'On watch while the hawk circles' };
  }
}

function teamHex(world: World, playerId: number): string {
  return `#${getPlayer(world, playerId).color.toString(16).padStart(6, '0')}`;
}

/** The people in `building` now (a tower's crew while still climbing too). */
function occupants(world: World, building: Building): UnitCard[] {
  const out: UnitCard[] = [];
  for (const u of world.units.values()) {
    if (u.owner !== building.owner) continue;
    const t = u.task;
    if (!('buildingId' in t) || t.buildingId !== building.id) continue;
    if (isInside(u) || t.kind === 'garrison') out.push(unitCard(world, u));
  }
  return out;
}

function unitCard(world: World, unit: Unit): UnitCard {
  const { activity, label } = activityOf(world, unit);
  return {
    id: unit.id,
    kind: unit.kind,
    name: villagerName(unit.id, world.seed),
    teamColor: teamHex(world, unit.owner),
    activity,
    activityLabel: label,
    cargo: unit.cargo?.amount ?? 0,
    cargoResource: unit.cargo?.resource ?? null,
    capacity: carryCapacity(world, unit),
    hp: Math.max(0, Math.round(unit.hp)),
    maxHp: UNIT_DEFS[unit.kind].hp,
  };
}

const UNIT_HINTS: Record<UnitKind, string> = {
  worker:
    'Right-click a tree: chops through that forest · Right-click a blueprint: helps build (slowly), then back to work · Right-click a workshop to become a miner',
  miner: 'Right-click stone or gold: mines that field until it is empty',
  builder: 'Right-click a blueprint to build it · they bring the materials · Auto: they find work themselves',
  scout:
    'Right-click the map to send it out: it runs fast and sees furthest of anyone on foot, lifting the fog of war · it does not fight, keep it out of reach · on a guard post it rings the bell when it sees the enemy',
  clubman:
    'Cheap and many: catches and beats throwers hand to hand · loses to horsemen · right-click an enemy to fight it · idle soldiers fight what comes near · right-click the Training Yard to drill, the Throwing Range to become a slinger',
  spearman:
    'Beats horsemen (hits riders much harder) and throwers hand to hand · right-click an enemy to fight it · right-click the Throwing Range to become a javelineer (after Javelins)',
  slinger:
    'Thins out foot soldiers from behind a line, a wall or a tower · weak hand to hand (a knife, little health): keep it behind clubmen · the further the throw, the likelier it misses · from higher ground it reaches further and hits harder · hold Ctrl to see the reach',
  javelineer:
    'Hard hits at a shorter reach, more sure than a sling: hurts horses, beats horse slingers · weak hand to hand: keep it behind a line · loses to horsemen who catch it · hold Ctrl to see the reach',
  rider:
    'Beats slingers and javelineers (rides them down) and clubmen · loses to spearmen · right-click an enemy to charge it · drills at the Training Yard',
  horseSpearman:
    'Beats throwers and other horsemen · loses to spearmen on foot · right-click an enemy to charge it',
  horseSlinger:
    'Harries soldiers on foot: strike and ride off before they close in · loses to horsemen and spearmen',
  horseJavelineer: 'Rides in, throws hard, rides off: beats spearmen and horse slingers · loses to horsemen',
  mountedScout:
    'Right-click the map to send it out: the fastest rider, sees furthest · it does not fight · after Falconry, L releases its hawk',
  horse: 'A wild horse. Send a worker to a Horse Ranch to catch it.',
};

function unitDetail(world: World, unit: Unit, ctx: InfoContext): UnitDetail {
  const def = UNIT_DEFS[unit.kind];
  const stat = (s: UnitStat): number => unitStat(world, unit.owner, unit.kind, s);
  let workplace: string | null = null;
  if (unit.task.kind === 'gather' && unit.task.nodeId !== null) {
    const node = world.nodes.get(unit.task.nodeId);
    if (node) {
      const resource = RESOURCE_NODE_DEFS[node.kind].resource;
      workplace = `${ctx.nodeName(node.id) ?? 'Resource'} · ${node.amount} ${resource} left`;
    }
  }
  const verb = def.gathers.includes('wood') ? 'Chops' : 'Mines';
  const stats: Stat[] = [{ label: 'Speed', value: `${stat('speed').toFixed(1)} m/s` }];
  if (def.gathers.length > 0) {
    stats.push(
      {
        label: 'Carries',
        value: `${carryCapacity(world, unit)}${unit.gear === 'none' ? ' by hand' : unit.gear === 'sledge' ? ' (sledge)' : ' (pack horse)'}`,
      },
      { label: verb, value: `${(1 / stat('gatherSeconds')).toFixed(1)}/s` },
    );
  }
  if (def.damage > 0) {
    // Weapon range is its own number, apart from sight (user, 2026-12-26): throwers reach further
    // downhill (combat.reachFrom), shown in the hint and by the reach rings.
    stats.push(
      { label: 'Damage', value: `${stat('damage').toFixed(0)} / ${def.attackSeconds.toFixed(1)} s` },
      { label: def.ranged ? 'Range' : 'Reach', value: `${stat('range').toFixed(1)} m` },
      { label: 'Sight', value: `${def.sight} m` },
    );
  }
  if (def.builds) {
    stats.push(
      { label: 'Builds', value: `×${stat('buildRate').toFixed(1)}` },
      { label: 'Hauls', value: `${Math.floor(stat('haulCapacity'))}` },
    );
  }
  return {
    ...unitCard(world, unit),
    role: unitKindName(unit.kind),
    stats,
    workplace,
    hint: UNIT_HINTS[unit.kind],
    stances: stanceRow(world, [unit]),
    autoBuild: unit.kind === 'builder' ? unit.autoBuild : null,
    hawk:
      (unit.kind === 'scout' || unit.kind === 'mountedScout') && hasTech(world, unit.owner, 'falconry')
        ? { blocked: hawkBlocker(world, unit) }
        : null,
  };
}

// ---------------------------------------------------------------- buildings & nodes

const GEAR_NAMES: Record<Gear, string> = { none: 'By hand', sledge: 'Sledge', horse: 'Pack horse' };

const BUILDING_DESCRIPTIONS: Record<BuildingKind, string> = {
  townHall:
    'The heart of your settlement. Trains workers (wood); researches the town (homes, the other halls, quarrying). Its levels open more research.',
  miningWorkshop: 'Train workers into miners here (they mine stone and gold). Researches mining.',
  storehouse: 'Storage for one resource (choose which below). General Storage keeps everything.',
  warehouse: 'Keeps wood, stone and gold together.',
  guildHall: "Learners here study the workers' crafts: walking, carrying, sledges and carts, toughness.",
  wallwright:
    "Learners here study the town's defenses: fences, palisades and wall-walks, gates, trenches and watchtowers. Upgrade it to study more at once.",
  scriptorium:
    'A house of learning: learners here study topics alongside the town hall. Send them in yourself; more learners go faster. Upgrade it to study more topics at once.',
  trainingYard:
    'The melee hall: trains clubmen, and spearmen once Wooden Spears are researched. Soldiers sent in drill and come out fighting better.',
  throwingRange:
    'The ranged hall: clubmen sent in come out slingers, spearmen javelineers (after Javelins). Throwers drill here. Aim falls with every metre of a throw; throwing downhill reaches further and hits harder.',
  builderYard:
    'Where building is studied: Joinery, Carpentry, Masonry and Stonecraft let every building rise a level; fences and roads too. Trains builders once researched.',
  forester:
    'Tends the woods: send a worker to work here and they plant saplings around the lodge and water young trees, which then grow twice as fast. Each level keeps more trees in range.',
  woodcutters:
    'Learners here study woodcutting: sharp axes, felling saws, sawpits. Upgrade it to study more at once.',
  roadDirt: 'A dirt road: walking on it is faster.',
  roadWood: 'A plank road: walking on it is much faster.',
  roadStone: 'A stone road: the fastest ground to walk on.',
  trench: 'A trench: crossing it means climbing down and up, which is slow.',
  fence: 'A wooden fence: nobody can walk through it.',
  palisade: 'A palisade of sharpened logs.',
  wallWalk: 'A palisade with a wall-walk behind it.',
  stoneFootWall: 'A palisade on a stone footing.',
  stoneWall: 'A stone wall.',
  gate: 'A gate: your people walk through the wall here, even while it is shut; to enemies it is wall to break.',
  ranch:
    'A worker sent here (right-click it) catches wild horses from the herds and leads them home. Two or more horses breed a foal every two minutes while there is room. Horses are spent on pack horses (workers, miners and builders carry three times as much) and on riders: any soldier or a scout sent here rides out faster and tougher (clubmen and scouts from the start, the others after Riding).',
  watchtower:
    'Throwers posted inside shoot from the top: the height adds reach, as throwing downhill does. Right-click it with slingers or javelineers; each level is taller and holds one more.',
  safeHouse:
    'When the bell rings, villagers run into the nearest Safe House with room instead of the hall, and stay there until the all-clear. Very strong walls keep them safe. Upgrade it for more room: 12, then 20 at level II, 30 at III.',
  quarry:
    'Its Mountain Rock is mined only while it stands. Miners leave the stone in its yard, where it stays until carried to town: right-click the Quarry with workers to send them carrying; the miners start carrying by themselves once the rock is used up.',
  warTent:
    'Tactics are researched here: first the Alarm Bell (villagers run to shelter when enemies come near), then the War Horn (C sends your soldiers at the enemy; the call to arms). Formations come later.',
};

/**
 * Someone else's building (user, 2026-12-26: "no options to do stuff when selecting enemy
 * buildings, only see its value, data, health, and attack it"): what it is, its health and stores,
 * and no orders.
 */
function enemyView(d: BuildingDetail): BuildingDetail {
  return {
    ...d,
    enemy: true,
    description: 'Not yours. To attack it, select your soldiers and right-click it.',
    health: d.health ? { ...d.health, note: '' } : null,
    construction: d.construction ? { ...d.construction, builders: 0 } : null,
    trains: [],
    queue: [],
    retrains: [],
    fits: [],
    filter: null,
    resting: null,
    inside: [],
    banner: null,
    upgrade: null,
    study: null,
    forestry: null,
    demolish: null,
    move: null,
  };
}

function buildingDetail(world: World, building: Building): BuildingDetail {
  const def = BUILDING_DEFS[building.kind];
  const owner = building.owner;
  const units = [...world.units.values()].filter((u) => u.owner === owner);

  const stats: Stat[] = [];
  let health: Health | null = null;
  if (!building.line) {
    const max = Math.round(buildingMaxHp(building));
    const hp = Math.round(buildingHp(building));
    const repairing = [...world.units.values()].some(
      (u) => u.task.kind === 'build' && u.task.buildingId === building.id,
    );
    health = {
      hp,
      max,
      note:
        building.damage > 0 && building.complete
          ? repairing
            ? 'repairing'
            : 'right-click with builders to repair'
          : '',
    };
  }
  if (building.kind === 'safeHouse')
    stats.push({ label: 'Shelters', value: `${safeHouseRoom(building.level)} people` });
  if (building.kind === 'townHall' && building.complete)
    stats.push({ label: 'Shelters', value: `${SAFE_HOUSE.hallRoom} people` });
  for (const r of ['wood', 'stone', 'gold'] as const) {
    if (buildingCapacity(world, building, r) > 0 || building.store[r] > 0)
      stats.push({
        label: `${resourceName(r)} here`,
        value: `${building.store[r]} / ${buildingCapacity(world, building, r)}`,
      });
  }
  if (def.dropOff.length > 0)
    stats.push({ label: 'Drop-off for', value: def.dropOff.map(resourceName).join(', ') });

  if (!building.complete) {
    const { builders, materials, starved } = siteDetail(world, building, units);
    return {
      id: building.id,
      enemy: false,
      kind: building.kind,
      name: building.line
        ? `${buildingName(building.kind)} · ${building.line.length} m`
        : siteName(building.kind, building.accepts),
      teamColor: teamHex(world, owner),
      description:
        builders === 0
          ? 'Blueprint: send workers to build it (right-click it with workers, or + below).'
          : starved
            ? 'Waiting for materials: none in storage.'
            : 'Under construction: builders bring materials from storage, then build.',
      health,
      stats: [],
      construction: { progress: buildFraction(building), builders, materials, starved },
      trains: [],
      queue: [],
      retrains: [],
      fits: [],
      filter: null,
      resting: null,
      inside: [],
      banner: null,
      upgrade: null,
      study: null,
      forestry: null,
      demolish: null,
      move: null,
    };
  }

  const queueFull = building.queue.length >= MAX_TRAIN_QUEUE;
  const trains: TrainOffer[] = def.trains
    .filter((t) => t.unlock === undefined || isUnlocked(world, owner, t.unlock))
    .map((t) => ({
      unit: t.unit,
      label: unitKindName(t.unit),
      cost: t.cost,
      seconds: t.seconds,
      affordable: canAfford(world, owner, t.cost),
      queueFull,
      noRoom: roomHint(world, owner, t.unit),
    }));
  const queue: QueueItem[] = building.queue.map((unit, i) => {
    const option = def.trains.find((t) => t.unit === unit);
    const total = option ? secondsToTicks(option.seconds) : 1;
    return {
      unit,
      label: unitKindName(unit),
      progress: i === 0 ? Math.min(1, building.queueProgress / total) : 0,
    };
  });
  const retrains: RetrainOffer[] = def.retrains.map((r) => {
    const trainees = units
      .filter((u) => u.task.kind === 'train' && u.task.buildingId === building.id && u.task.gear === null)
      .map((u) => {
        const inside = u.task.kind === 'train' && u.task.phase === 'training';
        const progress = u.task.kind === 'train' ? u.task.progress / secondsToTicks(r.seconds) : 0;
        return { id: u.id, name: villagerName(u.id, world.seed), inside, progress: Math.min(1, progress) };
      });
    return {
      from: r.from,
      to: r.to,
      label: `${unitKindName(r.from)} → ${unitKindName(r.to)}`,
      cost: r.cost,
      seconds: r.seconds,
      candidates: units.filter((u) => u.kind === r.from && u.task.kind !== 'train').length,
      noRoom: roomHint(world, owner, r.to),
      trainees,
    };
  });
  const fits: FitOffer[] = (def.fits ?? []).map((f) => ({
    gear: f.gear,
    label: GEAR_NAMES[f.gear],
    cost: f.cost,
    seconds: f.seconds,
    locked: f.unlock && !isUnlocked(world, owner, f.unlock) ? unlockName(f.unlock) : null,
    candidates: units.filter(
      (u) =>
        f.units.includes(u.kind) && u.gear !== f.gear && !(u.task.kind === 'train' && u.task.gear === f.gear),
    ).length,
    fitted: units.filter((u) => u.gear === f.gear).length,
    fitters: units
      .filter((u) => u.task.kind === 'train' && u.task.buildingId === building.id && u.task.gear === f.gear)
      .map((u) => ({
        id: u.id,
        name: villagerName(u.id, world.seed),
        inside: u.task.kind === 'train' && u.task.phase === 'training',
        progress: u.task.kind === 'train' ? Math.min(1, u.task.progress / secondsToTicks(f.seconds)) : 0,
      })),
  }));
  const levels = def.levels;
  const nextLevel = levels?.[building.level - 1];
  const upgrade = levels
    ? {
        level: building.level,
        next: nextLevel
          ? {
              level: building.level + 1,
              cost: nextLevel.cost,
              seconds: nextLevel.seconds,
              affordable: canAfford(world, owner, nextLevel.cost),
              population: nextLevel.population,
              gives: levelGives(building, nextLevel),
              locked:
                nextLevel.unlock && !isUnlocked(world, owner, nextLevel.unlock)
                  ? unlockName(nextLevel.unlock)
                  : null,
              // Nothing outgrows the town hall: the hall level this one waits for, if any.
              hallNeeded: hallAllowsLevel(world, building, building.level + 1) ? null : building.level + 1,
            }
          : null,
        progress:
          building.upgrade && nextLevel
            ? Math.min(1, building.upgrade.progress / secondsToTicks(nextLevel.seconds))
            : null,
        site: building.upgrade ? siteDetail(world, building, units) : null,
      }
    : null;
  const study = def.researches
    ? {
        topics: building.research.map((r) => ({
          name: TECH_DEFS[r.tech].name,
          progress: Math.min(1, r.progress / secondsToTicks(TECH_DEFS[r.tech].seconds)),
        })),
        slots: researchSlots(building),
        scholars: units
          .filter((u) => u.task.kind === 'study' && u.task.buildingId === building.id)
          .map((u) => ({ id: u.id, name: villagerName(u.id, world.seed), inside: isInside(u) })),
        canSend: units.some(
          (u) => UNIT_DEFS[u.kind].studies && u.task.kind !== 'study' && u.task.kind !== 'train',
        ),
      }
    : null;
  if (building.kind === 'quarry') {
    const rock = building.rockId === undefined ? undefined : world.nodes.get(building.rockId);
    stats.push({ label: 'Stone in the yard', value: `${yardStone(world, building)}` });
    stats.push({ label: 'Its rock', value: rock ? `${rock.amount} stone left` : 'used up' });
  }
  if (building.kind === 'ranch') {
    const wranglers = units.filter(
      (u) => u.task.kind === 'wrangle' && u.task.buildingId === building.id,
    ).length;
    stats.push({
      label: 'Horses',
      value: `${building.horses}${building.foals.length ? ` + ${building.foals.length} foal${building.foals.length === 1 ? '' : 's'}` : ''} / ${ranchRoom(world, building)}`,
    });
    stats.push({
      label: 'Wranglers',
      value: wranglers === 0 ? 'none: right-click with workers' : `${wranglers}`,
    });
  }
  // Room for the units this kind of building houses (workers at the hall, miners at the workshop…).
  const housed = UNIT_KINDS_HOUSED_AT(building.kind);
  if (housed.length > 0 && building.complete) {
    const busy = units.filter((u) => u.task.kind === 'gather').length;
    stats.push({
      label: housingLabel(building.kind),
      value: `${housingUsed(world, owner, building.kind)} / ${housingCap(world, owner, building.kind)}${building.kind === 'townHall' ? ` (${busy} gathering)` : ''}`,
    });
  }

  return {
    id: building.id,
    enemy: false,
    kind: building.kind,
    name: siteName(building.kind, building.accepts),
    teamColor: teamHex(world, owner),
    description: BUILDING_DESCRIPTIONS[building.kind],
    health,
    stats,
    construction: null,
    upgrade,
    study,
    forestry: forestryDetail(world, building, units),
    demolish: canDemolish(building)
      ? {
          share: playerStat(world, owner, 'salvageShare'),
          salvage: scaleCost(investedCost(building), playerStat(world, owner, 'salvageShare')),
        }
      : null,
    move: (MOVE_BUILDING.fixed as readonly string[]).includes(building.kind)
      ? null
      : {
          share: MOVE_BUILDING.share,
          cost: scaleCost(siteCost(building), MOVE_BUILDING.share),
          blocked: moveBlocker(world, building),
        },
    trains,
    queue,
    retrains,
    fits,
    filter:
      building.kind === 'storehouse'
        ? (['wood', 'stone', 'gold'] as const).map((r) => ({ resource: r, on: accepts(building, r) }))
        : null,
    inside: occupants(world, building),
    resting:
      building.kind === 'townHall'
        ? units.filter((u) => u.task.kind === 'rest' && u.task.buildingId === building.id).length
        : null,
    banner: null,
  };
}

function forestryDetail(world: World, lodge: Building, units: readonly Unit[]): BuildingDetail['forestry'] {
  const def = BUILDING_DEFS[lodge.kind].forestry;
  if (!def) return null;
  const trees = treesInRange(world, lodge, def);
  return {
    foresters: units
      .filter((u) => u.task.kind === 'tend' && u.task.buildingId === lodge.id)
      .map((u) => ({ id: u.id, name: villagerName(u.id, world.seed), doing: activityOf(world, u).label })),
    trees: trees.length,
    maxTrees: lodgeMaxTrees(def, lodge.level),
    growing: trees.filter((t) => t.stage !== 'mature').length,
    watered: trees.filter((t) => t.watered > 0).length,
    canSend: units.some((u) => UNIT_DEFS[u.kind].tends && u.task.kind !== 'tend'),
  };
}

/** What an upgrade brings, in words. */
function levelGives(building: Building, level: LevelDef): string {
  const parts: string[] = [];
  const room = RESOURCE_TYPES.map((r) => level.storage?.[r] ?? 0).find((n) => n > 0);
  if (room) parts.push(`${room} more room for each thing it keeps`);
  if (level.population > 0) parts.push(`room for ${level.population} more villagers`);
  if (building.kind === 'townHall') parts.push('new research');
  return parts.join(', ') || 'a bigger building';
}

/** The name of the research that unlocks `what`. */
function unlockName(what: Unlock): string {
  const id = TECH_IDS.find((t) => TECH_DEFS[t].effects.some((e) => e.kind === 'unlock' && e.what === what));
  return id ? TECH_DEFS[id].name : 'research';
}

function nodeDetail(world: World, node: ResourceNode, ctx: InfoContext): NodeDetail {
  let gatherers = 0;
  for (const u of world.units.values()) {
    if (u.task.kind === 'gather' && u.task.nodeId === node.id) gatherers++;
  }
  const resource = RESOURCE_NODE_DEFS[node.kind].resource;
  const kinds = (Object.keys(UNIT_DEFS) as UnitKind[]).filter((k) => UNIT_DEFS[k].gathers.includes(resource));
  const base = ctx.nodeName(node.id) ?? 'Resource';
  const tree = node.kind === 'tree';
  const name = node.felled
    ? `Felled ${base.toLowerCase()}`
    : tree && node.stage === 'sapling'
      ? `${base} sapling`
      : tree && node.stage === 'young'
        ? `Young ${base.toLowerCase()}`
        : base;
  const loose = isLoose(node);
  const linger = node.felled ? LOOSE_GOODS.lingerSeconds.felled : LOOSE_GOODS.lingerSeconds.pile;
  return {
    id: node.id,
    name,
    growing: tree && !node.felled && node.stage !== 'mature',
    loose,
    rotsIn: loose ? Math.max(0, linger - node.idleTicks / TICK_RATE) : null,
    felling: isStandingTree(node) ? Math.min(1, node.work / fellSeconds(node)) : null,
    seedTree: isSeedTree(world, node, ctx.player ?? 0),
    resting: (() => {
      if (node.kind !== 'tree') return null;
      const rest = forestRest(world, node);
      const rules = world.players[ctx.player ?? 0]?.forestRules;
      return rest.resting && rules ? { mature: rest.mature, of: rules.resumeAt } : null;
    })(),
    resource,
    gatheredBy:
      (kinds.map((k) => unitKindName(k, 2)).join(' and ') || 'Nobody') +
      (node.kind === 'mountainRock' && !quarryOf(world, ctx.player ?? 0, node)
        ? ', once a Quarry stands by it'
        : ''),
    amount: node.amount,
    max: tree ? FOREST.yield[node.stage] : loose ? node.amount : RESOURCE_NODE_DEFS[node.kind].amount,
    gatherers,
  };
}

/** A site's builders and materials (construction, or an upgrade under way). */
function siteDetail(
  world: World,
  building: Building,
  units: readonly Unit[],
): {
  builders: number;
  materials: { resource: ResourceType; delivered: number; needed: number }[];
  starved: boolean;
} {
  const builders = units.filter((u) => u.task.kind === 'build' && u.task.buildingId === building.id).length;
  const cost = siteCost(building);
  const materials = (['wood', 'stone', 'gold'] as const)
    .filter((r) => (cost[r] ?? 0) > 0)
    .map((r) => ({ resource: r, delivered: building.delivered[r], needed: cost[r] ?? 0 }));
  const stock = playerStock(world, building.owner);
  const starved = materials.some((m) => m.delivered < m.needed && stock[m.resource] <= 0);
  return { builders, materials, starved };
}

/** The unit kinds a kind of building houses. */
function UNIT_KINDS_HOUSED_AT(kind: BuildingKind): UnitKind[] {
  return (Object.keys(HOUSED_BY) as UnitKind[]).filter((u) => HOUSED_BY[u] === kind);
}

/** "Workers", "Miners", "Melee soldiers"…: who lives at a kind of building. */
export function housingLabel(kind: BuildingKind): string {
  switch (kind) {
    case 'townHall':
      return 'Workers';
    case 'miningWorkshop':
      return 'Miners';
    case 'builderYard':
      return 'Builders';
    case 'trainingYard':
      return 'Melee soldiers';
    case 'throwingRange':
      return 'Throwers';
    case 'ranch':
      return 'Riders';
    default:
      return 'People';
  }
}

/** Why there's no room for another `unit` (what to build or upgrade), or null when there is. */
export function roomHint(world: World, owner: PlayerId, unit: UnitKind): string | null {
  if (hasRoomFor(world, owner, unit)) return null;
  const home = HOUSED_BY[unit];
  if (home === null) return null;
  const name = buildingName(home);
  return `No room for more ${housingLabel(home).toLowerCase()}: upgrade the ${name} or build another`;
}
