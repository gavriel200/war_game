/**
 * Commands are the ONLY way anything outside the simulation changes it:
 * player input, AI players, and (later) network peers all produce Commands.
 * They are plain data, queued, and applied at the start of the next tick.
 */
import { minable, rockFor } from './quarry';
import { atBuildLimit } from './buildLimits';
import { setStance } from './stances';
import { formationOrder, takeFormation } from './formations';
import { checkLinePlacement, checkPlacement } from './buildingPlacement';
import { extraCost, lineCenter, lineFootprint, roadUpgradeShare } from './buildings';
import { polylineLength } from './ground';
import {
  BUILDING_DEFS,
  FOREST_RULES,
  POSTS,
  FORMATION_SPACING,
  MAX_TRAIN_QUEUE,
  RESOURCE_NODE_DEFS,
  RESOURCE_TYPES,
  UNIT_DEFS,
  RAIDS,
  type RaidTiming,
  WALLS,
} from './config';
import { dropGoods } from './systems/looseGoods';
import type { Vec2 } from './core/vec2';
import { wallWalkNear } from './walls';
import { peaceAge, relationOf, setRelation } from './relations';
import { bandPower } from './ai/military';
import { WILD } from './systems/horses';
import { canGather, createGatherTask } from './systems/gathering';
import { clampToPlayableArea } from './terrain';
import type {
  Stance,
  AlarmMode,
  RallyMode,
  BuildingKind,
  Cost,
  EntityId,
  FormationKind,
  Gear,
  PlayerId,
  Post,
  ResourceType,
  RouteMode,
  Unit,
  UnitKind,
} from './types';
import { pay, refund } from './storage';
import { hasRoomFor } from './housing';
import { callOut, onPost } from './systems/posts';
import { launchRaid, raidersId, setRaids, villageHall } from './systems/raids';
import { canDemolish, doorSpot, isSite, needsRepair, researchSlots } from './buildings';
import { emptyStockpile } from './storage';
import { dismantleBuilding } from './dismantle';
import { hornCall, standDown } from './systems/alarm';
import { sendOutLearner } from './systems/research';
import { garrisonOf, garrisonRoom } from './systems/combat';
import { refreshTrenchCosts } from './trenches';
import {
  buildableLevel,
  canBuild,
  hallAllowsLevel,
  isUnlocked,
  playerStat,
  researchedAt,
  TECH_DEFS,
  TECH_IDS,
  type TechId,
  techState,
  topicBuildingLevel,
} from './tech';
import { findNearestNode, removeBuilding, spawnBuilding, spawnUnit, type World } from './world';
import { moveBuilding } from './moveBuilding';
import { foundingAllows } from './founding';
import { releaseHawk } from './hawks';

export interface MoveCommand {
  type: 'move';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  target: Vec2;
  /** Default 'fastest' (uses roads). */
  route?: RouteMode;
  /** A formation faces this way (a right-drag sets it; else the way it marches). */
  facing?: Vec2;
  /** A formation's front this wide (m; a right-drag's length). */
  width?: number;
}

/** Soldiers take up a formation (null: none) and re-form where they stand (formations.ts). */
export interface SetFormationCommand {
  type: 'setFormation';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  formation: FormationKind | null;
}

/** Soldiers take a stance (stances.ts): how they meet enemies they see. */
export interface SetStanceCommand {
  type: 'setStance';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  stance: Stance;
}

/** Lay out a line structure (a road, a fence) through `points` as one construction site. */
export interface PlaceLineCommand {
  type: 'placeLine';
  playerId: PlayerId;
  building: BuildingKind;
  points: readonly Vec2[];
}

export interface GatherCommand {
  type: 'gather';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  nodeId: EntityId;
}

export interface StopCommand {
  type: 'stop';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
}

/**
 * Put down a construction site (a blueprint: nothing is paid until builders
 * bring the materials). `unitIds` (usually empty: the player assigns
 * builders later) are sent to build it.
 */
export interface PlaceBuildingCommand {
  type: 'placeBuilding';
  playerId: PlayerId;
  building: BuildingKind;
  pos: Vec2;
  unitIds: readonly EntityId[];
  /** Storehouses: the resource it will keep (Wood / Stone / Gold Store). */
  store?: ResourceType;
  /**
   * Build it straight at this level (default 1). Every level up to it must
   * be researched; the site costs and takes the sum of those levels.
   */
  level?: number;
  /** Steps of a full turn (0–255) it is placed at (Building.turn). */
  turn?: number;
}

/** Send units to work on an unfinished building. */
export interface BuildCommand {
  type: 'build';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/** Order a new unit from a building (paid now, queued). */
export interface TrainCommand {
  type: 'train';
  playerId: PlayerId;
  buildingId: EntityId;
  unit: UnitKind;
}

/** Cancel the queued order at `index` (0 = the one in progress) and get its cost back. */
export interface CancelTrainCommand {
  type: 'cancelTrain';
  playerId: PlayerId;
  buildingId: EntityId;
  index: number;
}

/** Start researching a tech at a building of its field (TechDef.branch → BRANCHES.at); paid now. */
export interface ResearchCommand {
  type: 'research';
  playerId: PlayerId;
  buildingId: EntityId;
  tech: TechId;
}

/** Send workers into a research building to study (research only moves while one is inside). */
export interface StudyCommand {
  type: 'study';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/**
 * Takes learners out of a building's study (playtest, 2026-12-30: "need to be able to take
 * workers out from the research"): the last one sent first, or all. They go back to what they
 * were doing; the topics stay where they got to (paused while no one studies them).
 */
export interface LeaveStudyCommand {
  type: 'leaveStudy';
  playerId: PlayerId;
  buildingId: EntityId;
  all: boolean;
}

/**
 * Order the next level of a building (BuildingDef.levels). Nothing is paid
 * now: the building becomes a site for the upgrade, and builders bring the
 * materials and do the work (systems/construction.ts).
 */
export interface UpgradeCommand {
  type: 'upgrade';
  playerId: PlayerId;
  buildingId: EntityId;
}

/** Stop an upgrade: what was delivered for it goes back to storage. */
export interface CancelUpgradeCommand {
  type: 'cancelUpgrade';
  playerId: PlayerId;
  buildingId: EntityId;
}

/** Stop researching `tech` at a building and get its cost back. */
export interface CancelResearchCommand {
  type: 'cancelResearch';
  playerId: PlayerId;
  buildingId: EntityId;
  tech: TechId;
}

/** Remove an unfinished construction site; materials delivered so far go back to storage. */
export interface CancelBuildingCommand {
  type: 'cancelBuilding';
  playerId: PlayerId;
  buildingId: EntityId;
}

/**
 * Tear down a finished building (not the town hall): part of its cost comes
 * back (`playerStat` salvageShare), its store is moved out, units inside
 * come out (see sim/dismantle.ts).
 */
export interface DemolishCommand {
  type: 'demolish';
  playerId: PlayerId;
  buildingId: EntityId;
}

/** Packs a finished building up and moves it to `pos` (a site needing MOVE_BUILDING.share of it). */
export interface MoveBuildingCommand {
  type: 'moveBuilding';
  playerId: PlayerId;
  buildingId: EntityId;
  pos: Vec2;
  /** Turn at the new spot, in steps (default: as it stood). */
  turn?: number;
}

/** Choose which resources a storehouse takes (what's already inside stays). */
export interface SetStoreFilterCommand {
  type: 'setStoreFilter';
  playerId: PlayerId;
  buildingId: EntityId;
  accepts: readonly ResourceType[];
}

/** Set how woodcutters treat forests (see ForestRules); values are clamped to sensible ranges. */
export interface SetForestRulesCommand {
  type: 'setForestRules';
  playerId: PlayerId;
  keep: number;
  resumeAt: number;
}

/**
 * A standing order for soldiers (systems/posts.ts): guard the first point,
 * or patrol the points in a loop. The soldiers leave any post they were on.
 */
export interface SetPostCommand {
  type: 'setPost';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  post: 'guard' | 'patrol';
  points: readonly Vec2[];
  /** Guards: how far from the spot they go for enemies (default POSTS.guardRadius). */
  radius?: number;
}

/** Cancels a standing order: its soldiers stand where they are. */
export interface RemovePostCommand {
  type: 'removePost';
  playerId: PlayerId;
  postId: number;
}

/** Raids from the enemy village every few minutes against this player, on or off (systems/raids.ts). */
export interface SetRaidsCommand {
  type: 'setRaids';
  playerId: PlayerId;
  on: boolean;
  /** When the first band comes (default normal). */
  timing?: RaidTiming;
}

/** The call to arms rule (Player.rally). */
export interface SetRallyCommand {
  type: 'setRally';
  playerId: PlayerId;
  mode: RallyMode;
}

/**
 * Offer peace to `other` or declare war on it (sim/relations.ts). War is at once; an offer of
 * peace is taken by a town the brain plays unless it is much stronger, never by the raiders.
 */
export interface SetRelationCommand {
  type: 'setRelation';
  playerId: PlayerId;
  other: PlayerId;
  state: 'war' | 'peace' | 'alliance';
}

/** An AI town turns down peace when its fighters are this many times as strong as the asker's. */
const PEACE_REFUSAL = 1.5;
/** Ticks of peace before a brain-played town will ally (five minutes). */
const ALLIANCE_AFTER = 20 * 60 * 5;

/** Blow the horn (Player.horn): call soldiers out, or (`on: false`) send them back to their posts. */
export interface SoundHornCommand {
  type: 'soundHorn';
  playerId: PlayerId;
  on: boolean;
}

/** The alarm bell rule (Player.alarm). */
export interface SetAlarmCommand {
  type: 'setAlarm';
  playerId: PlayerId;
  mode: AlarmMode;
}

/** Calls the villagers sheltering in a town hall (the bell) out; `gather`: send them to cut wood straight away. */
export interface CallOutCommand {
  type: 'callOut';
  playerId: PlayerId;
  buildingId: EntityId;
  gather: boolean;
}

/** Developer cheat (dev builds only): add resources, ignoring storage caps. */
export interface DevGiveCommand {
  type: 'devGive';
  playerId: PlayerId;
  resources: Cost;
}

/**
 * Developer cheats (dev builds only): research everything; toggle instant
 * free building; toggle every topic, building and level open to research
 * and build (nothing researched, prerequisites and hall levels ignored).
 */
export interface DevCheatCommand {
  type: 'devCheat';
  playerId: PlayerId;
  cheat: 'researchAll' | 'instantBuild' | 'unlockAll' | 'spawnRaiders';
  /** For the toggles: on or off (default: flip). */
  on?: boolean;
}

/** Builders: go build any site by themselves when idle (on), or wait to be sent (off). */
export interface SetAutoBuildCommand {
  type: 'setAutoBuild';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  on: boolean;
}

/** Send workers to a Forester's Lodge to work there as foresters (they leave their job; it resumes after). */
export interface TendCommand {
  type: 'tend';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/** Units carrying something take it to storage (`buildingId`: that store if it takes it, else the nearest). */
export interface PutAwayCommand {
  type: 'putAway';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId | null;
}

/** Units carrying something put it down where they stand (a pile) and stop. */
export interface PutDownCommand {
  type: 'putDown';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
}

/** Scouts release their hawks (after Falconry): they stand still and see far for a while (HAWK). */
export interface ReleaseHawkCommand {
  type: 'releaseHawk';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
}

/**
 * Send units to a building to be fitted with gear (a sledge at the town
 * hall): paid now; they walk in, come out with it and go back to their job.
 * Units that already have it, or that the building can't fit, ignore it.
 */
export interface FitCommand {
  type: 'fit';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
  gear: Gear;
}

/** Soldiers fight this unit (an enemy's). Others ignore it. */
export interface AttackCommand {
  type: 'attack';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  targetId: EntityId;
}

/** Soldiers march to `target`, fighting any enemy met on the way. Others just walk there. */
export interface AttackMoveCommand {
  type: 'attackMove';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  target: Vec2;
  facing?: Vec2;
  width?: number;
}

/** Send workers to a Horse Ranch to wrangle wild horses (they leave their job; it resumes after). */
export interface WrangleCommand {
  type: 'wrangle';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/** Throwers go up into a watchtower (up to its garrison) and shoot from the top. Others ignore it. */
/** Soldiers go up onto the wall-walk nearest `at` and stand guard along it (WallGuardTask). */
export interface ManWallCommand {
  type: 'manWall';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  at: Vec2;
}

export interface GarrisonCommand {
  type: 'garrison';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/** Soldiers go into their hall (UnitDef.drillsAt) to drill until fully drilled. Others ignore it. */
export interface DrillCommand {
  type: 'drill';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

/** Send units to a building to be retrained there (workers → miners). Other kinds ignore it. */
export interface RetrainCommand {
  type: 'retrain';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  buildingId: EntityId;
}

export type Command =
  | MoveCommand
  | SetFormationCommand
  | SetStanceCommand
  | GatherCommand
  | StopCommand
  | PlaceBuildingCommand
  | BuildCommand
  | TrainCommand
  | CancelTrainCommand
  | RetrainCommand
  | FitCommand
  | AttackCommand
  | AttackMoveCommand
  | DrillCommand
  | GarrisonCommand
  | ManWallCommand
  | WrangleCommand
  | DevGiveCommand
  | DevCheatCommand
  | SetAutoBuildCommand
  | SetStoreFilterCommand
  | CancelBuildingCommand
  | DemolishCommand
  | MoveBuildingCommand
  | PutAwayCommand
  | PutDownCommand
  | ReleaseHawkCommand
  | SetForestRulesCommand
  | SetPostCommand
  | RemovePostCommand
  | SetAlarmCommand
  | SetRallyCommand
  | SoundHornCommand
  | SetRelationCommand
  | SetRaidsCommand
  | CallOutCommand
  | TendCommand
  | ResearchCommand
  | CancelResearchCommand
  | StudyCommand
  | LeaveStudyCommand
  | UpgradeCommand
  | CancelUpgradeCommand
  | PlaceLineCommand;

export function enqueueCommand(world: World, command: Command): void {
  world.commandQueue.push(command);
}

export function applyCommand(world: World, command: Command): void {
  // Building orders first: they don't need any units.
  switch (command.type) {
    case 'placeBuilding':
      placeBuilding(world, command);
      return;
    case 'placeLine':
      placeLine(world, command);
      return;
    case 'train':
      train(world, command);
      return;
    case 'cancelTrain':
      cancelTrain(world, command);
      return;
    case 'removePost': {
      const player = world.players[command.playerId];
      const post = player?.posts.find((p) => p.id === command.postId);
      if (!player || !post) return;
      for (const u of onPost(world, post)) {
        if (u.task.kind === 'attack') u.resume = null;
        else u.task = { kind: 'idle' };
        u.path = null;
      }
      player.posts = player.posts.filter((p) => p !== post);
      return;
    }
    case 'setRaids':
      setRaids(world, command.playerId, command.on, command.timing);
      return;
    case 'setAlarm': {
      const player = world.players[command.playerId];
      if (player) player.alarm = command.mode;
      return;
    }
    case 'setRally': {
      const player = world.players[command.playerId];
      if (player) player.rally = command.mode;
      return;
    }
    case 'setRelation': {
      const me = command.playerId;
      const other = command.other;
      const them = world.players[other];
      if (!them || other === me || them.name === RAIDS.name || them.name === WILD.name) return;
      // Answering "war" to an offer of peace refuses it.
      if (command.state === 'war') {
        const mine = world.players[me];
        if (mine) mine.offers = mine.offers.filter((x) => x !== other);
      }
      if (relationOf(world, me, other) === command.state) return;
      // Ending an alliance falls back to plain peace at once.
      if (command.state === 'peace' && relationOf(world, me, other) === 'alliance') {
        setRelation(world, me, other, 'peace');
        world.events.push({ type: 'relationChanged', a: me, b: other, state: 'peace' });
        return;
      }
      if (command.state === 'alliance') {
        // An alliance is asked of a town at peace: a brain-played one agrees after five minutes of
        // peace if the asker's fighters are at least half as strong as its own.
        if (relationOf(world, me, other) !== 'peace') return;
        const played = world.bots.some((b) => b.player === other);
        const power = (p: PlayerId): number =>
          bandPower(
            world,
            [...world.units.values()].filter((u) => u.owner === p),
          );
        if (played && (peaceAge(world, me, other) < ALLIANCE_AFTER || power(me) * 2 + 1 < power(other))) {
          world.events.push({ type: 'peaceRefused', playerId: me, other });
          return;
        }
        setRelation(world, me, other, 'alliance');
        world.events.push({ type: 'relationChanged', a: me, b: other, state: 'alliance' });
        return;
      }
      if (command.state === 'peace') {
        const mine = world.players[me];
        const offered = mine?.offers.includes(other) ?? false;
        const played = world.bots.some((b) => b.player === other);
        if (!offered && !played) {
          // To a player: an offer they answer (Rules tab), not peace at once.
          if (!them.offers.includes(me)) them.offers.push(me);
          world.events.push({ type: 'peaceOffered', from: me, to: other });
          return;
        }
        // A town the brain plays weighs it: it takes peace unless it is much the stronger.
        const power = (p: PlayerId): number =>
          bandPower(
            world,
            [...world.units.values()].filter((u) => u.owner === p),
          );
        if (!offered && played && power(other) > PEACE_REFUSAL * power(me) + 1) {
          world.events.push({ type: 'peaceRefused', playerId: me, other });
          return;
        }
      }
      // Whatever comes of it, pending offers between the two are settled.
      for (const p of [world.players[me], them])
        if (p) p.offers = p.offers.filter((x) => x !== me && x !== other);
      setRelation(world, me, other, command.state);
      world.events.push({ type: 'relationChanged', a: me, b: other, state: command.state });
      return;
    }
    case 'soundHorn': {
      const player = world.players[command.playerId];
      if (!player) return;
      // Researched at the War Tent (War Horn); standing down always works.
      if (command.on && !isUnlocked(world, command.playerId, 'warHorn')) return;
      player.horn = command.on;
      if (command.on) hornCall(world, player);
      else standDown(world, player);
      return;
    }
    case 'callOut': {
      const hall = world.buildings.get(command.buildingId);
      if (!hall || hall.owner !== command.playerId) return;
      for (const u of world.units.values()) {
        if (u.owner !== command.playerId || u.task.kind !== 'rest' || u.task.buildingId !== hall.id) continue;
        callOut(world, u);
        if (!command.gather || !UNIT_DEFS[u.kind].gathers.includes('wood')) continue;
        const tree = findNearestNode(world, 'wood', u.pos, 60, true);
        if (tree) u.task = createGatherTask(world, u, tree);
      }
      return;
    }
    case 'setForestRules': {
      const player = world.players[command.playerId];
      if (!player) return;
      const keep = Math.round(Math.min(FOREST_RULES.keep.max, Math.max(FOREST_RULES.keep.min, command.keep)));
      const resumeAt = Math.round(Math.min(FOREST_RULES.resumeAt.max, Math.max(keep + 1, command.resumeAt)));
      player.forestRules = { keep, resumeAt };
      return;
    }
    case 'devGive':
      refund(world, command.playerId, command.resources);
      return;
    case 'devCheat': {
      const player = world.players[command.playerId];
      if (!player) return;
      if (command.cheat === 'researchAll') {
        for (const tech of TECH_IDS) if (!player.techs.includes(tech)) player.techs.push(tech);
        refreshTrenchCosts(world, player.id);
        // And every building at its top level.
        for (const b of world.buildings.values()) {
          if (b.owner !== player.id) continue;
          b.level = 1 + (BUILDING_DEFS[b.kind].levels?.length ?? 0);
          b.upgrade = null;
        }
      } else if (command.cheat === 'spawnRaiders') {
        // From the enemy village when it stands (a raid now), else in from the east edge.
        if (villageHall(world)) {
          world.raids.target = player.id;
          launchRaid(world);
        } else spawnRaiders(world, player.id);
      } else if (command.cheat === 'unlockAll') {
        player.devUnlockAll = command.on ?? !player.devUnlockAll;
      } else {
        player.devInstantBuild = command.on ?? !player.devInstantBuild;
      }
      return;
    }
    case 'research': {
      const b = world.buildings.get(command.buildingId);
      if (!b || b.owner !== command.playerId || !b.complete || !BUILDING_DEFS[b.kind].researches) return;
      // Each field is studied at its own kind of building.
      if (researchedAt(command.tech) !== b.kind) return;
      if (b.research.length >= researchSlots(b)) return;
      if (techState(world, command.playerId, command.tech) !== 'available') return;
      // A topic that needs a higher building is studied at one that high.
      if (b.level < topicBuildingLevel(command.tech) && !world.players[command.playerId]?.devUnlockAll)
        return;
      if (!pay(world, command.playerId, TECH_DEFS[command.tech].cost, b)) return;
      b.research.push({ tech: command.tech, progress: 0 });
      return;
    }
    case 'cancelResearch': {
      const b = world.buildings.get(command.buildingId);
      const i = b ? b.research.findIndex((r) => r.tech === command.tech) : -1;
      if (!b || b.owner !== command.playerId || i < 0) return;
      refund(world, command.playerId, TECH_DEFS[command.tech].cost, b);
      b.research.splice(i, 1);
      return;
    }
    case 'upgrade': {
      const b = world.buildings.get(command.buildingId);
      const next = b && BUILDING_DEFS[b.kind].levels?.[b.level - 1];
      if (!b || !next || b.owner !== command.playerId || !b.complete || b.upgrade) return;
      if (next.unlock && !isUnlocked(world, command.playerId, next.unlock)) return;
      // Nothing outgrows the town hall (user, 2026-12-26: "the upgrade of buildings is blocked by
      // the level of the base"): level N waits for a level-N hall.
      if (!hallAllowsLevel(world, b, b.level + 1)) return;
      b.upgrade = { progress: 0 };
      b.delivered = emptyStockpile();
      return;
    }
    case 'cancelUpgrade': {
      const b = world.buildings.get(command.buildingId);
      if (!b || b.owner !== command.playerId || !b.upgrade) return;
      refund(world, command.playerId, b.delivered, b);
      b.delivered = emptyStockpile();
      b.upgrade = null;
      return;
    }
    case 'cancelBuilding': {
      const b = world.buildings.get(command.buildingId);
      // The town hall being founded can't be called off: it is the town.
      if (!b || b.owner !== command.playerId || b.complete || b.kind === 'townHall') return;
      removeBuilding(world, b);
      refund(world, command.playerId, b.delivered);
      return;
    }
    case 'demolish': {
      const b = world.buildings.get(command.buildingId);
      if (!b || !canDemolish(b) || b.owner !== command.playerId) return;
      dismantleBuilding(world, b, playerStat(world, b.owner, 'salvageShare'));
      world.events.push({
        type: 'buildingDemolished',
        playerId: b.owner,
        buildingId: b.id,
        pos: { ...b.pos },
      });
      return;
    }
    case 'releaseHawk': {
      for (const id of command.unitIds) {
        const u = world.units.get(id);
        if (u && u.owner === command.playerId) releaseHawk(world, u);
      }
      return;
    }
    case 'moveBuilding': {
      const b = world.buildings.get(command.buildingId);
      if (b && b.owner === command.playerId) moveBuilding(world, b, command.pos, command.turn ?? b.turn);
      return;
    }
    case 'setStoreFilter': {
      const b = world.buildings.get(command.buildingId);
      if (!b || b.owner !== command.playerId || b.kind !== 'storehouse') return;
      // A storehouse keeps exactly one resource (General Stores keep any).
      const keep = RESOURCE_TYPES.filter((r) => command.accepts.includes(r));
      if (keep.length !== 1) return;
      b.accepts = keep;
      return;
    }
    case 'leaveStudy': {
      const building = world.buildings.get(command.buildingId);
      if (!building || building.owner !== command.playerId) return;
      const learners = [...world.units.values()].filter(
        (u) => u.owner === command.playerId && u.task.kind === 'study' && u.task.buildingId === building.id,
      );
      for (const u of command.all ? learners : learners.slice(-1)) sendOutLearner(world, u, building);
      return;
    }
  }

  const units = ownedUnits(world, command.playerId, command.unitIds);
  if (units.length === 0) return;
  if (command.type === 'setAutoBuild') {
    for (const unit of units) if (UNIT_DEFS[unit.kind].builds) unit.autoBuild = command.on;
    return;
  }
  if (command.type === 'setStance') {
    setStance(world, command.playerId, units, command.stance);
    return;
  }
  if (command.type === 'setFormation') {
    takeFormation(world, command.playerId, units, command.formation);
    return;
  }
  if (command.type === 'putDown') {
    // Only those carrying something: they put it down and stop (a walk goes on).
    for (const unit of units) {
      if (!unit.cargo) continue;
      dropCargo(world, unit);
      unit.resume = null;
      if (unit.task.kind === 'move') continue;
      unit.task = { kind: 'idle' };
      unit.path = null;
    }
    return;
  }
  // A new direct order replaces any job a builder meant to go back to.
  if (
    command.type !== 'build' &&
    command.type !== 'study' &&
    command.type !== 'tend' &&
    command.type !== 'fit' &&
    command.type !== 'wrangle'
  )
    for (const unit of units) unit.resume = null;
  // Throwers leaving a watchtower come down at its door.
  for (const unit of units) {
    const t = unit.task;
    if (command.type === 'garrison' || t.kind !== 'garrison' || t.phase !== 'inside') continue;
    const tower = world.buildings.get(t.buildingId);
    if (tower) {
      const door = doorSpot(world, tower);
      unit.pos = { x: door.x, z: door.z };
      unit.prevPos = { x: door.x, z: door.z };
    }
  }
  // Something in hand that the new job doesn't use is put down where they stand.
  for (const unit of units) if (!keepsCargo(world, unit, command)) dropCargo(world, unit);

  switch (command.type) {
    case 'move': {
      const formed = formationOrder(
        world,
        command.playerId,
        units,
        command.target,
        command.facing,
        command.width,
      );
      if (formed) {
        for (const unit of units) {
          const target = clampToPlayableArea(world.terrain, formed.slots.get(unit.id) ?? command.target);
          unit.task = {
            kind: 'move',
            route: command.route ?? 'fastest',
            target,
            pace: formed.pace,
            face: formed.face,
          };
          unit.path = null;
        }
        return;
      }
      const offsets = formationOffsets(units.length, FORMATION_SPACING);
      units.forEach((unit, i) => {
        const offset = offsets[i] ?? { x: 0, z: 0 };
        unit.task = {
          kind: 'move',
          route: command.route ?? 'fastest',
          target: clampToPlayableArea(world.terrain, {
            x: command.target.x + offset.x,
            z: command.target.z + offset.z,
          }),
        };
      });
      return;
    }

    case 'gather': {
      const node = world.nodes.get(command.nodeId);
      if (!node) return;
      // A Mountain Rock needs a Quarry of theirs by it first.
      if (!minable(world, command.playerId, node)) {
        world.events.push({ type: 'needsQuarry', playerId: command.playerId, pos: { ...node.pos } });
        return;
      }
      for (const unit of units) {
        if (!canGather(unit, node)) continue;
        unit.task = createGatherTask(world, unit, node);
        unit.path = null; // a fresh order plans from where the unit is now
      }
      return;
    }

    case 'tend': {
      const lodge = world.buildings.get(command.buildingId);
      if (
        !lodge ||
        !lodge.complete ||
        lodge.owner !== command.playerId ||
        !BUILDING_DEFS[lodge.kind].forestry
      )
        return;
      for (const unit of units) {
        if (!UNIT_DEFS[unit.kind].tends) continue;
        if (unit.task.kind === 'gather') unit.resume = unit.task;
        unit.task = {
          kind: 'tend',
          buildingId: lodge.id,
          phase: 'toLodge',
          job: null,
          spot: null,
          nodeId: null,
          progress: 0,
        };
        unit.path = null;
      }
      return;
    }

    case 'putAway': {
      for (const unit of units) {
        if (!unit.cargo) continue;
        unit.task = { kind: 'putAway', buildingId: command.buildingId };
        unit.path = null;
      }
      return;
    }

    case 'stop': {
      for (const unit of units) {
        unit.task = { kind: 'idle' };
        unit.path = null;
      }
      return;
    }

    case 'build': {
      const building = world.buildings.get(command.buildingId);
      // A site, an upgrade, or a damaged building to repair.
      if (!building || building.owner !== command.playerId) return;
      if (!isSite(building) && !needsRepair(building)) return;
      assignBuilders(units, building.id);
      return;
    }

    case 'study': {
      const building = world.buildings.get(command.buildingId);
      if (!building || !building.complete || building.owner !== command.playerId) return;
      if (!BUILDING_DEFS[building.kind].researches) return;
      for (const unit of units) {
        if (!UNIT_DEFS[unit.kind].studies) continue;
        if (unit.task.kind === 'gather') unit.resume = unit.task;
        unit.task = { kind: 'study', buildingId: building.id, phase: 'toBuilding' };
        unit.path = null;
      }
      return;
    }

    case 'attack': {
      // A unit or a building of someone else.
      const target = world.units.get(command.targetId) ?? world.buildings.get(command.targetId);
      if (!target || target.owner === command.playerId) return;
      for (const unit of units) {
        if (UNIT_DEFS[unit.kind].damage <= 0) continue;
        unit.task = { kind: 'attack', targetId: target.id };
        unit.path = null;
      }
      return;
    }

    case 'attackMove': {
      const formed = formationOrder(
        world,
        command.playerId,
        units,
        command.target,
        command.facing,
        command.width,
      );
      if (formed) {
        for (const unit of units) {
          const target = clampToPlayableArea(world.terrain, formed.slots.get(unit.id) ?? command.target);
          unit.task =
            UNIT_DEFS[unit.kind].damage > 0
              ? { kind: 'attackMove', target, pace: formed.pace, face: formed.face }
              : { kind: 'move', target, route: 'fastest', pace: formed.pace, face: formed.face };
          unit.path = null;
        }
        return;
      }
      const offsets = formationOffsets(units.length, FORMATION_SPACING);
      units.forEach((unit, i) => {
        const offset = offsets[i] ?? { x: 0, z: 0 };
        const target = clampToPlayableArea(world.terrain, {
          x: command.target.x + offset.x,
          z: command.target.z + offset.z,
        });
        unit.task =
          UNIT_DEFS[unit.kind].damage > 0
            ? { kind: 'attackMove', target }
            : { kind: 'move', target, route: 'fastest' };
        unit.path = null;
      });
      return;
    }

    case 'setPost': {
      const player = world.players[command.playerId];
      // Fighters, and scouts as lookouts (they watch from a guard post: systems/alarm.ts).
      const soldiers = units.filter(
        (u) => UNIT_DEFS[u.kind].damage > 0 || (u.kind === 'scout' && command.post === 'guard'),
      );
      if (!player || soldiers.length === 0 || command.points.length === 0) return;
      const ids = new Set(soldiers.map((u) => u.id));
      // Off any post they were on (rules left with nobody go away).
      for (const p of player.posts) p.unitIds = p.unitIds.filter((id) => !ids.has(id));
      player.posts = player.posts.filter((p) => p.unitIds.length > 0);
      const points = command.points
        .slice(0, command.post === 'guard' ? 1 : POSTS.maxPatrolPoints)
        .map((p) => clampToPlayableArea(world.terrain, { x: p.x, z: p.z }));
      const radius = Math.max(3, Math.min(30, command.radius ?? POSTS.guardRadius));
      // The same order again (same kind, points and radius) joins the post already
      // there, so a guard reinforced one soldier at a time stays one rule.
      const same = player.posts.find(
        (p) =>
          p.kind === command.post &&
          p.radius === radius &&
          p.points.length === points.length &&
          p.points.every((q, i) => q.x === points[i]?.x && q.z === points[i]?.z),
      );
      const post: Post = same ?? {
        id: world.nextEntityId++,
        kind: command.post,
        points,
        radius,
        unitIds: [],
      };
      const first = post.unitIds.length;
      post.unitIds.push(...soldiers.map((u) => u.id));
      if (!same) player.posts.push(post);
      soldiers.forEach((u, n) => {
        const i = first + n;
        u.resume = null;
        u.path = null;
        // Patrols start spread over the round, so they don't all walk in a clump.
        u.task =
          post.kind === 'guard'
            ? { kind: 'guard', postId: post.id }
            : { kind: 'patrol', postId: post.id, index: i % points.length };
      });
      return;
    }

    case 'wrangle': {
      const ranch = world.buildings.get(command.buildingId);
      if (!ranch || !ranch.complete || ranch.owner !== command.playerId || ranch.kind !== 'ranch') return;
      for (const unit of units) {
        if (unit.kind !== 'worker') continue;
        if (unit.task.kind === 'gather') unit.resume = unit.task;
        unit.task = { kind: 'wrangle', buildingId: ranch.id, phase: 'toHorse', horseId: null, progress: 0 };
        unit.path = null;
      }
      return;
    }

    case 'garrison': {
      const tower = world.buildings.get(command.buildingId);
      if (!tower || !tower.complete || tower.owner !== command.playerId || tower.kind !== 'watchtower')
        return;
      let posted = garrisonOf(world, tower).length;
      for (const unit of units) {
        if (!UNIT_DEFS[unit.kind].ranged || posted >= garrisonRoom(tower)) continue;
        unit.task = { kind: 'garrison', buildingId: tower.id, phase: 'toBuilding' };
        unit.path = null;
        posted++;
      }
      return;
    }

    case 'manWall': {
      // Along the walk, either side of the point clicked, each from the side it stands on.
      const near = wallWalkNear(world, command.playerId, command.at, 4);
      if (!near) return;
      const { wall, point } = near;
      const dx = wall.to.x - wall.from.x;
      const dz = wall.to.z - wall.from.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const fighters = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
      fighters.forEach((unit, i) => {
        const k = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * WALLS.guardSpacing;
        const spot = { x: point.x + ux * k, z: point.z + uz * k };
        // The foot on the unit's own side of the wall.
        const side = (unit.pos.x - spot.x) * -uz + (unit.pos.z - spot.z) * ux >= 0 ? 1 : -1;
        const foot = { x: spot.x - uz * side * 1.1, z: spot.z + ux * side * 1.1 };
        unit.task = { kind: 'wallGuard', spot, foot, phase: 'toWall' };
        unit.resume = null;
        unit.path = null;
      });
      return;
    }

    case 'drill': {
      const hall = world.buildings.get(command.buildingId);
      if (!hall || !hall.complete || hall.owner !== command.playerId) return;
      for (const unit of units) {
        if (UNIT_DEFS[unit.kind].drillsAt !== hall.kind) continue;
        unit.task = { kind: 'drill', buildingId: hall.id, phase: 'toBuilding' };
        unit.path = null;
      }
      return;
    }

    case 'fit': {
      const building = world.buildings.get(command.buildingId);
      if (!building || !building.complete || building.owner !== command.playerId) return;
      for (const unit of units) {
        const option = BUILDING_DEFS[building.kind].fits?.find(
          (f) => f.gear === command.gear && f.units.includes(unit.kind),
        );
        if (!option || unit.gear === command.gear) continue;
        if (option.unlock && !isUnlocked(world, command.playerId, option.unlock)) continue;
        if ((option.horses ?? 0) > building.horses) continue;
        if (!pay(world, command.playerId, option.cost, building)) continue;
        building.horses -= option.horses ?? 0;
        if (unit.task.kind === 'gather') unit.resume = unit.task;
        unit.task = {
          kind: 'train',
          buildingId: building.id,
          phase: 'toBuilding',
          progress: 0,
          gear: command.gear,
        };
        unit.path = null;
      }
      return;
    }

    case 'retrain': {
      const building = world.buildings.get(command.buildingId);
      if (!building || !building.complete || building.owner !== command.playerId) return;
      for (const unit of units) {
        // Already on its way to be retrained: a second order would pay (and spend a horse) twice.
        if (unit.task.kind === 'train') continue;
        const option = BUILDING_DEFS[building.kind].retrains.find((r) => r.from === unit.kind);
        if (!option || (option.unlock && !isUnlocked(world, command.playerId, option.unlock))) continue;
        if ((option.horses ?? 0) > building.horses) continue;
        // Room where it will live as what it becomes.
        if (!hasRoomFor(world, command.playerId, option.to)) continue;
        if (!pay(world, command.playerId, option.cost, building)) continue;
        building.horses -= option.horses ?? 0;
        unit.task = { kind: 'train', buildingId: building.id, phase: 'toBuilding', progress: 0, gear: null };
        unit.path = null;
      }
      return;
    }
  }
}

function placeLine(world: World, c: PlaceLineCommand): void {
  const def = BUILDING_DEFS[c.building].line;
  if (!def || !canBuild(world, c.playerId, c.building)) return;
  if (checkLinePlacement(world, c.points, def.width, def.surface) !== 'ok') return;
  const points = c.points.map((p) => ({ x: p.x, z: p.z }));
  const center = lineCenter(points);
  spawnBuilding(world, c.building, c.playerId, center, false, {
    points,
    length: Math.ceil(polylineLength(points)),
    footprint: lineFootprint(points, def.width, center),
    upgradeShare: roadUpgradeShare(world, def, points),
  });
}

function placeBuilding(world: World, c: PlaceBuildingCommand): void {
  if (BUILDING_DEFS[c.building].line) return; // lines are placed with placeLine
  // The town hall is placed once, by the player founding the town (sim/founding.ts).
  const founding = c.building === 'townHall';
  if (
    !foundingAllows(world, c.playerId, c.building) ||
    (!founding && !canBuild(world, c.playerId, c.building)) ||
    atBuildLimit(world, c.playerId, c.building) ||
    checkPlacement(world, c.playerId, c.building, c.pos, c.turn ?? 0) !== 'ok'
  )
    return;
  const level = c.level ?? 1;
  if (level !== 1 && level > buildableLevel(world, c.playerId, c.building)) return;
  const extra = extraCost(world, c.playerId, c.building);
  const building = spawnBuilding(world, c.building, c.playerId, c.pos, false, null, c.turn ?? 0);
  building.level = level;
  if (Object.keys(extra).length > 0) building.extra = extra;
  if (c.building === 'quarry') {
    const rock = rockFor(world, c.pos);
    if (rock) building.rockId = rock.id;
  }
  if (c.building === 'storehouse')
    building.accepts = [c.store && BUILDING_DEFS.storehouse.dropOff.includes(c.store) ? c.store : 'wood'];
  assignBuilders(ownedUnits(world, c.playerId, c.unitIds), building.id);
}

/**
 * Puts units on construction duty at a site. Gatherers remember their job
 * and go back to it when the building is done.
 */
function assignBuilders(units: readonly Unit[], buildingId: EntityId): void {
  for (const unit of units) {
    if (!UNIT_DEFS[unit.kind].builds) continue;
    if (unit.task.kind === 'build' && unit.task.buildingId === buildingId) continue;
    if (unit.task.kind === 'gather') unit.resume = unit.task;
    else if (unit.task.kind !== 'build') unit.resume = null;
    unit.task = { kind: 'build', buildingId, phase: 'wait', sourceId: null };
    unit.path = null;
  }
}

function train(world: World, c: TrainCommand): void {
  const building = world.buildings.get(c.buildingId);
  if (!building || !building.complete || building.owner !== c.playerId) return;
  const option = BUILDING_DEFS[building.kind].trains.find((t) => t.unit === c.unit);
  if (!option || building.queue.length >= MAX_TRAIN_QUEUE) return;
  if (option.unlock && !isUnlocked(world, c.playerId, option.unlock)) return;
  // Room at the unit's own kind of building (sim/housing.ts).
  if (!hasRoomFor(world, c.playerId, c.unit)) return;
  if (!pay(world, c.playerId, option.cost, building)) return;
  building.queue.push(c.unit);
}

function cancelTrain(world: World, c: CancelTrainCommand): void {
  const building = world.buildings.get(c.buildingId);
  if (!building || building.owner !== c.playerId) return;
  const unit = building.queue[c.index];
  if (unit === undefined) return;
  const option = BUILDING_DEFS[building.kind].trains.find((t) => t.unit === unit);
  if (option) refund(world, c.playerId, option.cost, building);
  building.queue.splice(c.index, 1);
  if (c.index === 0) building.queueProgress = 0;
}

/**
 * Whether a unit keeps what it carries under a new order: putting it away,
 * gathering more of the same, or (gathering units) carrying on as they were.
 * Anything else (a move, a building job, study, training, stop) means
 * putting the load down first.
 */
function keepsCargo(world: World, unit: Unit, command: Command): boolean {
  const cargo = unit.cargo;
  if (!cargo) return true;
  if (command.type === 'putAway') return true;
  if (command.type === 'gather') {
    const node = world.nodes.get(command.nodeId);
    return node !== undefined && RESOURCE_NODE_DEFS[node.kind].resource === cargo.resource;
  }
  return false;
}

/** Puts a unit's load on the ground where it stands (a pile, merged with one close by). */
function dropCargo(world: World, unit: Unit): void {
  if (unit.cargo && unit.cargo.amount > 0) dropGoods(world, unit.cargo.resource, unit.cargo.amount, unit.pos);
  unit.cargo = null;
}

/** Units in `ids` that exist and belong to `playerId`, de-duplicated, in id order given. */
function ownedUnits(world: World, playerId: PlayerId, ids: readonly EntityId[]): Unit[] {
  const result: Unit[] = [];
  const seen = new Set<EntityId>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const unit = world.units.get(id);
    if (unit && unit.owner === playerId) result.push(unit);
  }
  return result;
}

/** Centered square-grid offsets for `count` units. */
export function formationOffsets(count: number, spacing: number): Vec2[] {
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const offsets: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    offsets.push({ x: (col - (cols - 1) / 2) * spacing, z: (row - (rows - 1) / 2) * spacing });
  }
  return offsets;
}

/**
 * Dev: a band of raiders (clubmen and slingers) appears at the map's east
 * edge and marches on `target`'s town hall, fighting whatever it meets.
 */
function spawnRaiders(world: World, target: PlayerId): void {
  const raiders = world.players[raidersId(world)];
  if (!raiders) return;
  const hall = [...world.buildings.values()].find((b) => b.owner === target && b.kind === 'townHall');
  const edge = world.terrain.playableHalfSize - 4;
  const from = { x: edge, z: (hall?.pos.z ?? 0) + 6 };
  const band: UnitKind[] = ['clubman', 'clubman', 'clubman', 'spearman', 'slinger', 'slinger'];
  band.forEach((kind, i) => {
    const u = spawnUnit(world, kind, raiders.id, {
      x: from.x - (i % 3) * 1.2,
      z: from.z + Math.floor(i / 3) * 1.2,
    });
    u.task = { kind: 'attackMove', target: hall ? { x: hall.pos.x, z: hall.pos.z + 6 } : { x: 0, z: 0 } };
  });
}
