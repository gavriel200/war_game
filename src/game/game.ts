/**
 * Composition root: creates the World and wires simulation, rendering,
 * input and UI together. Owns the per-frame orchestration.
 */
import type { AttackMarkerVariant } from '../render/catalog/attackMarkers';
import { buildLimit, ownedCount } from '../sim/buildLimits';
import { ReachRings } from '../render/reachRings';
import { workforceView, type WorkforceView } from '../ui/workforce';
import { rulesView, type RulesView } from '../ui/rules';
import { Group, type Mesh, type Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CameraController } from '../input/cameraController';
import { InputController } from '../input/inputController';
import { Picker } from '../input/picking';
import { Selection } from '../input/selection';
import { createDecorations, hideOnSurfaces } from '../render/decorations';
import { Effects } from '../render/effects';
import { createSceneContext, type SceneContext, updateSun } from '../render/sceneSetup';
import { createTerrainMesh } from '../render/terrainView';
import { Highlighter } from '../render/highlight';
import { NAV_LEGEND, NavOverlay } from '../render/navOverlay';
import { FencesView } from '../render/fencesView';
import { TrenchesView } from '../render/trenchesView';
import { RangeRing } from '../render/views/rangeRing';
import { GroundChanges } from '../render/groundChanges';
import { GroundOverlay } from '../render/groundOverlay';
import { createFogVeil, FogOfWar, updateFogVeil } from '../render/fogOfWar';
import { moveBlocker } from '../sim/moveBuilding';
import { applyGroundDip } from '../render/terrainDip';
import { terrainDipAt } from '../render/groundDip';
import { PlacementGhost } from '../render/placementGhost';
import { WaterView } from '../render/waterView';
import { WorldView, RANGE_COLOR } from '../render/worldView';
import { type Command, enqueueCommand } from '../sim/commands';
import {
  BUILDING_DEFS,
  DEFAULT_MAP_LAYOUT,
  type MapLayoutId,
  RESOURCE_TYPES,
  secondsToTicks,
  TICK_SECONDS,
  FOREST_RULES,
  UNIT_DEFS,
} from '../sim/config';
import { createScenario } from '../sim/scenario';
import { BuildingPictures } from '../render/buildingPictures';
import { setMood, setMusicSet, setMusicVolume } from '../ui/music';
import {
  fightSound,
  type Place,
  setAmbienceVolume,
  setPlaceStyle,
  updateAmbience,
  type Weapon,
  workSound,
} from '../ui/ambience';
import { workBlows } from '../render/workBlows';
import { atWar } from '../sim/relations';
import type { StartKind } from '../sim/placement';
import { hasTown } from '../sim/founding';
import { stepWorld } from '../sim/simulation';
import { terrainHeight } from '../sim/terrain';
import type {
  Building,
  BuildingKind,
  EntityId,
  PlayerId,
  ResourceType,
  RouteMode,
  SimEvent,
  UnitKind,
} from '../sim/types';
import { getPlayer, hallLevel, isInside, populationCap, populationUsed, type World } from '../sim/world';
import { chooseBuilders, chooseScholar, chooseTrainee, scholarsAt } from '../input/orders';
import { canAfford, playerStock, storageCapacity } from '../sim/storage';
import { type BuildOffer, type DockTab, type ResearchView, roman } from '../ui/dock';
import {
  BRANCHES,
  bestBuildingLevel,
  buildableLevel,
  canBuild,
  isUnlocked,
  researchedAt,
  TECH_DEFS,
  TECH_IDS,
  type TechId,
  techState,
  hasFinished,
  type TechState,
  topicBuildingLevel,
} from '../sim/tech';
import { addCosts } from '../sim/cost';
import { placementCost, researchSlots, siteCost } from '../sim/buildings';
import { buildingName, costParts, resourceName, siteName, unitKindName } from '../ui/describe';
import { RESOURCE_ICONS } from '../ui/icons';
import { type AlertArrow, Hud, type MarkerLabel, type ResourceReading } from '../ui/hud';
import { computeHighlights, type Highlight } from '../ui/highlights';

/** Real seconds of play between autosaves. */
const AUTOSAVE_SECONDS = 180;

import { HighlightOverlay } from '../render/highlightOverlay';
import { ControlGroups } from '../input/controlGroups';
import { villagerName } from '../ui/names';
import type { PanelAction } from '../ui/selectionPanel';
import { Minimap } from '../ui/minimap';
import { StrategicMap } from '../ui/strategicMap';
import { PortraitRenderer } from '../render/portrait';
import { IncomeTracker } from '../ui/income';
import { applyHudTheme, HUD_THEMES } from '../render/catalog/hudThemes';
import { setColorSwap } from '../render/models/geometryKit';
import { setPeopleShape } from '../render/models/peopleShape';
import { setMotionSet } from '../render/models/motionClips';
import { advanceWind, setWindStrength } from '../render/wind';
import { AmbientLife } from '../render/ambientLife';
import { DayNight } from '../render/dayNight';
import { PostRoutes } from '../render/postRoutes';
import { firstSteps, type GoalFocus } from '../ui/goals';
import { firstTimeTips, guideEntries, guideFacts, guideQuestions, suggestions } from '../ui/guide';
import { suggestTownSite } from '../ui/townSite';
import type { HelpTab } from '../ui/helpPanel';
import { saveWorld } from '../sim/save';
import { deleteSave, listSaves, loadOnReload, type SaveKind, writeSave } from './saves';
import { hoverName } from '../ui/hoverName';
import { play, setVolume } from '../ui/sounds';
import { TownLife } from '../render/townLife';
import type { Vec2 } from '../sim/core/vec2';
import { activityOf, type BannerChoice, buildSelectionInfo, type SelectionInfo } from '../ui/selectionInfo';
import {
  bannerPicture,
  type ChargeStyle,
  SYMBOL_PLACES,
  FLAG_SYMBOLS,
  FLAG_PATTERNS,
  FLAG_VARIANTS,
  type FlagSymbol,
  type FlagVariant,
  symbolPicture,
  withSymbol,
} from '../render/catalog/flags';
import { DEFAULT_ARMS, loadArms, type PlayerArms, saveArms } from '../ui/arms';
import { loadRaidChoice, saveRaidChoice } from '../ui/raidChoice';
import type { ArmsMenu } from '../ui/gameMenu';
import { AlertTracker, edgeArrow } from '../ui/alerts';
import type { ActiveDesign } from '../design/design';
import { GAME_SPEEDS, GameLoop } from './gameLoop';
import { FrameStats, formatFrameReport } from '../ui/frameStats';
import type { FarFigureStyle } from '../render/catalog/farFigures';
import {
  type GraphicsQuality,
  GRAPHICS_QUALITIES,
  isGraphicsQuality,
  QUALITY_LABELS,
  GRAPHICS_NOTES,
  QUALITY_SETTINGS,
} from './graphicsQuality';
import { loadSettings, PAN_SPEED_FACTOR, type PlayerSettings, saveSettings } from '../ui/settings';
import { FACE_CUT } from '../render/catalog/mountainRocks';
import type { RockCut } from '../render/mountainRock';
import { rockFront } from '../sim/quarry';

/** Where the player's banner choice is remembered (this browser). */
const FPS_KEY = 'war-game.fps';
const GFX_KEY = 'war-game.graphics';

/** The human player's id. */
export const LOCAL_PLAYER: PlayerId = 0;

const UP = new Vector3(0, 1, 0);
/** Orders to units and buildings that click when given. */
const ORDER_SOUNDS: ReadonlySet<string> = new Set([
  'move',
  'attack',
  'attackMove',
  'gather',
  'build',
  'placeBuilding',
  'placeLine',
  'setPost',
  'manWall',
  'garrison',
]);
const FOOTPRINT_CORNERS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

function resourceReadings(
  world: World,
  rates: Record<ResourceType, number>,
): Record<ResourceType, ResourceReading> {
  const stockpile = playerStock(world, LOCAL_PLAYER);
  const read = (r: ResourceType): ResourceReading => ({
    amount: stockpile[r],
    capacity: storageCapacity(world, LOCAL_PLAYER, r),
    perMinute: rates[r],
  });
  return { wood: read('wood'), stone: read('stone'), gold: read('gold') };
}

const BUILDING_BLURBS: Record<BuildingKind, string> = {
  townHall: 'The heart of your settlement.',
  miningWorkshop: 'Train workers into miners, who mine stone and gold.',
  storehouse: 'Extra storage for one resource.',
  warehouse: 'A big store for wood, stone and gold together.',
  guildHall: "Research the workers' crafts: walking, carrying, sledges and carts.",
  wallwright: "Research the town's defenses: fences and walls, gates, trenches, watchtowers.",
  forester: 'Tends the woods: a worker sent here plants and waters trees nearby.',
  woodcutters: 'Research woodcutting: sharp axes, felling saws, sawpits.',
  builderYard: 'Researches building: levels II–V for every building, fences, roads. Trains builders.',
  trainingYard: 'Trains clubmen and spearmen (wood); researches melee; soldiers drill here to fight better.',
  throwingRange:
    'Militia sent here come out slingers or javelineers; researches ranged; throwers drill here.',
  scriptorium: 'Research that helps everyone: learning, healing, the seasons.',
  roadDirt: 'Free. A little faster to walk. Click each corner, right-click to lay it.',
  roadWood: 'Wood per meter. Faster to walk. Click each corner, right-click to lay it.',
  roadStone: 'Stone per meter. Fastest to walk. Click each corner, right-click to lay it.',
  trench: 'Free, slow to dig. Slows anyone crossing. Click each corner, right-click to lay it.',
  fence: 'Wood per meter. Blocks movement. Click each corner, right-click to lay it.',
  palisade: 'Sharpened logs, 3 wood per meter. Lay it over a fence to upgrade it at half price.',
  wallWalk: 'A palisade with a walkway, 5 wood per meter. Upgrades a palisade at half price.',
  stoneFootWall: 'A palisade on a stone footing, wood and stone per meter (Masonry).',
  stoneWall: 'A stone wall, 6 stone per meter (Stonecraft): the strongest.',
  gate: 'Place it over a wall: your people walk through.',
  ranch:
    'Send a worker to wrangle wild horses; two or more horses breed. Horses make pack horses and riders.',
  watchtower: 'Post throwers inside (right-click it with them): they shoot from the top and reach further.',
  safeHouse:
    'Your villagers run in here when the bell rings (12; upgrade for 20, then 30), safe behind very strong walls.',
  warTent: 'Tactics are learned here: the alarm bell and the war horn first.',
  quarry:
    'Place it by a Mountain Rock (one per rock): then miners can work the rock. Its stone stays in the yard until carried to town.',
};

/** What the Build tab offers, and whether the player can afford each (one card per store kind). */
function buildOffers(world: World): BuildOffer[] {
  // Founding (sim/founding.ts): until the town hall is placed, it is the only thing to build; while
  // it is going up, nothing (user, 2026-12-26: no new options until the base is finished).
  if (hasTown(world, LOCAL_PLAYER) && hallLevel(world, LOCAL_PLAYER) === 0) return [];
  if (!hasTown(world, LOCAL_PLAYER))
    return [
      {
        kind: 'townHall',
        name: buildingName('townHall'),
        description:
          'Found your town here. Chop wood and your worker carries it straight to the site. Keep away from other towns.',
        perMeter: false,
        group: 'Buildings',
        cost: BUILDING_DEFS.townHall.cost,
        affordable: true,
        lockedBy: null,
        lockedTech: null,
        levels: [],
      },
    ];
  return (Object.keys(BUILDING_DEFS) as BuildingKind[])
    .filter((kind) => BUILDING_DEFS[kind].buildable)
    .flatMap((kind) => {
      const unlock = BUILDING_DEFS[kind].unlock;
      const tech =
        unlock &&
        TECH_IDS.find((t) => TECH_DEFS[t].effects.some((e) => e.kind === 'unlock' && e.what === unlock));
      const line = BUILDING_DEFS[kind].line;
      const offer: BuildOffer = {
        kind,
        name: buildingName(kind),
        description: BUILDING_BLURBS[kind],
        perMeter: line !== undefined,
        group: !line
          ? kind === 'gate' || kind === 'watchtower'
            ? 'Defenses'
            : 'Buildings'
          : kind.startsWith('road')
            ? 'Roads'
            : 'Defenses',
        cost: line ? line.costPerMeter : placementCost(world, LOCAL_PLAYER, kind),
        affordable: canAfford(world, LOCAL_PLAYER, placementCost(world, LOCAL_PLAYER, kind)),
        lockedBy: canBuild(world, LOCAL_PLAYER, kind) ? null : tech ? TECH_DEFS[tech].name : 'research',
        lockedTech:
          !canBuild(world, LOCAL_PLAYER, kind) && tech ? { id: tech, branch: TECH_DEFS[tech].branch } : null,
        levels: line ? [] : levelOffers(world, kind),
        full: fullNote(world, kind),
      };
      // Only what can be built now, or is the next step (its research can be started now or is
      // under way); what lies further ahead stays out of the menu (user, group H).
      if (offer.lockedBy && tech) {
        const state = techState(world, LOCAL_PLAYER, tech);
        if (state !== 'available' && state !== 'researching') return [];
      }
      if (kind !== 'storehouse') return [offer];
      return RESOURCE_TYPES.map((r) => ({
        ...offer,
        name: siteName(kind, [r]),
        description: `Keeps ${resourceName(r).toLowerCase()}: room for ${BUILDING_DEFS.storehouse.storage[r] ?? 0}. ${r === 'wood' ? 'A new game starts with one: the town hall keeps nothing.' : 'Gatherers bring it here.'}`,
        group: 'Storage' as const,
        store: r,
      }));
    });
}

/** Why no more of `kind` may be placed (as many stand as the hall's level allows), else null. */
function fullNote(world: World, kind: BuildingKind): string | null {
  const max = buildLimit(world, LOCAL_PLAYER, kind);
  if (max === null) return null;
  const have = ownedCount(world, LOCAL_PLAYER, kind);
  if (have < max) return null;
  const per = BUILDING_DEFS[kind].perHallLevel ?? 1;
  return `${have} of ${max}: ${per === 1 ? 'one' : per} per hall level`;
}

/** The higher levels `kind` can be built at straight away, with the whole cost of each. */
function levelOffers(world: World, kind: BuildingKind): BuildOffer['levels'] {
  const top = buildableLevel(world, LOCAL_PLAYER, kind);
  const def = BUILDING_DEFS[kind];
  const out: BuildOffer['levels'] = [];
  for (let level = 2; level <= top; level++) {
    const cost = addCosts(def.cost, ...(def.levels?.slice(0, level - 1) ?? []).map((l) => l.cost));
    out.push({ level, cost, affordable: canAfford(world, LOCAL_PLAYER, cost) });
  }
  return out;
}

/** The hall where research happens, if the player has a finished one. */
function researchHall(world: World): Building | undefined {
  return [...world.buildings.values()].find(
    (b) => b.owner === LOCAL_PLAYER && b.complete && BUILDING_DEFS[b.kind].researches,
  );
}

/** The Research tab's view of the tech tree. */
/** The hall's next level for the Research menu. */
function hallUpgrade(hall: Building | undefined, world: World): ResearchView['upgrade'] {
  const next = hall && BUILDING_DEFS[hall.kind].levels?.[hall.level - 1];
  if (!hall || !next) return { next: null, progress: null };
  return {
    next: {
      level: hall.level + 1,
      cost: next.cost,
      seconds: next.seconds,
      affordable: canAfford(world, LOCAL_PLAYER, next.cost),
    },
    progress: hall.upgrade ? Math.min(1, hall.upgrade.progress / secondsToTicks(next.seconds)) : null,
  };
}

/** The player's finished research buildings, the town hall first. */
function researchBuildings(world: World): Building[] {
  return [...world.buildings.values()]
    .filter((b) => b.owner === LOCAL_PLAYER && b.complete && BUILDING_DEFS[b.kind].researches)
    .sort((a, b) => Number(b.kind === 'townHall') - Number(a.kind === 'townHall'));
}

/** Why a topic of the field studied at `at` can't start now (null: a building has a free slot). */
function blockedAt(world: World, at: BuildingKind): string | null {
  const places = researchBuildings(world).filter((b) => b.kind === at);
  if (places.length === 0) return `Build a ${buildingName(at)} to study this`;
  return places.some((b) => b.research.length < researchSlots(b))
    ? null
    : `The ${buildingName(at)} is studying something else`;
}

/** A field's column note: its buildings' topics under way and learners inside. */
function branchNote(world: World, at: BuildingKind): string {
  const places = researchBuildings(world).filter((b) => b.kind === at);
  if (places.length === 0) return 'not built';
  const used = places.reduce((n, b) => n + b.research.length, 0);
  const total = places.reduce((n, b) => n + researchSlots(b), 0);
  const learners = places.reduce((n, b) => n + scholarsAt(world, b).filter((u) => isInside(u)).length, 0);
  return `${used}/${total} topics · ${learners} learner${learners === 1 ? '' : 's'}`;
}

function researchView(world: World): ResearchView {
  const hall = researchHall(world);
  const places = researchBuildings(world);
  const used = places.reduce((n, b) => n + b.research.length, 0);
  const total = places.reduce((n, b) => n + researchSlots(b), 0);
  const waiting = places.reduce(
    (n, b) => n + Math.max(0, b.research.length - scholarsAt(world, b).filter((u) => isInside(u)).length),
    0,
  );
  const slotOf = (id: TechId) => {
    for (const b of places) {
      const slot = b.research.find((r) => r.tech === id);
      if (slot) return { ...slot, stalled: !scholarsAt(world, b).some((u) => isInside(u)) };
    }
    return null;
  };
  return {
    canResearch: hall !== undefined,
    busy: used >= total,
    slots: { used, total },
    waiting,
    hallLevel: hall?.level ?? 0,
    upgrade: hallUpgrade(hall, world),
    branches: BRANCHES.map((b) => ({
      id: b.id,
      name: b.name,
      note: branchNote(world, b.at),
      // Its building's best level here (0: none stands yet): the line in the tree sits under it.
      level: bestBuildingLevel(world, LOCAL_PLAYER, b.at),
      // Every topic, the far-off ones too (shown greyed below the line).
      techs: TECH_IDS.filter((id) => TECH_DEFS[id].branch === b.id).map((id) => {
        const def = TECH_DEFS[id];
        const researching = slotOf(id);
        return {
          id,
          name: def.name,
          description: def.description,
          cost: def.cost,
          seconds: def.seconds,
          state: shownState(world, id, b.at),
          affordable: canAfford(world, LOCAL_PLAYER, def.cost),
          requires: def.requires.map((r) => TECH_DEFS[r].name),
          requireIds: [...def.requires],
          progress: researching ? researching.progress / secondsToTicks(def.seconds) : 0,
          stalled: researching?.stalled ?? false,
          hallLevel: def.hallLevel ?? 1,
          buildingLevel: topicBuildingLevel(id),
          building: b.name,
          blocked: blockedAt(world, b.at),
        };
      }),
    })),
  };
}

/**
 * A topic's state as the Research tab shows it: nothing opens at a building until one stands
 * finished (user, 2026-12-26: "the research tree shouldn't show new options… until the building
 * is ready"), so an open topic there waits for the building.
 */
function shownState(world: World, id: TechId, at: BuildingKind): TechState {
  const state = techState(world, LOCAL_PLAYER, id);
  return state === 'available' && !hasFinished(world, LOCAL_PLAYER, at) ? 'needsBuilding' : state;
}

/** What each fighter swings or throws, for the fight sounds (all wood and stone, no metal yet). */
const WEAPON_OF: Partial<Record<UnitKind, Weapon>> = {
  spearman: 'spear',
  horseSpearman: 'spear',
  slinger: 'sling',
  horseSlinger: 'sling',
  javelineer: 'javelin',
  horseJavelineer: 'javelin',
};

const PLACE_OF: Partial<Record<BuildingKind, Place>> = {
  woodcutters: 'wood',
  forester: 'wood',
  miningWorkshop: 'stone',
  builderYard: 'build',
  wallwright: 'build',
  guildHall: 'build',
  townHall: 'hall',
  scriptorium: 'hall',
  storehouse: 'hall',
  warehouse: 'hall',
  trainingYard: 'drill',
  throwingRange: 'drill',
  ranch: 'drill',
  watchtower: 'drill',
  gate: 'build',
};

/** Whether enemy fighters stand within `r` m of any of the player's buildings. */
function enemyNearTown(world: World, me: number, r: number): boolean {
  const mine = [...world.buildings.values()].filter((b) => b.owner === me && !b.line);
  for (const u of world.units.values()) {
    if (u.owner === me || UNIT_DEFS[u.kind].damage <= 0 || !atWar(world, u.owner, me)) continue;
    for (const b of mine) if ((u.pos.x - b.pos.x) ** 2 + (u.pos.z - b.pos.z) ** 2 < r * r) return true;
  }
  return false;
}

export class Game {
  readonly world: World;
  readonly loop: GameLoop;
  readonly selection = new Selection();
  private readonly ctx: SceneContext;
  private readonly view: WorldView;
  /** Guard posts and patrol rounds drawn on the ground (selected soldiers' posts, the Rules tab, setting one). */
  private readonly postRoutes = new PostRoutes();
  private readonly effects: Effects;
  /** Ordinary houses growing up around the towns (Town Houses pick). */
  private readonly townLife: TownLife;
  private dustClock = 0;
  private readonly siteWork = new Map<EntityId, number>();
  /** Birds, butterflies and motes around the view (World Life pick). */
  private readonly life: AmbientLife;
  /** null on maps without a river. */
  private readonly water: WaterView | null;
  private navOverlay: NavOverlay | null = null;
  private readonly terrainMesh: Mesh;
  private navRefreshTimer = 0;
  private readonly highlighter: Highlighter;
  private readonly highlightOverlay: HighlightOverlay;
  private readonly reachRings: ReachRings;
  private readonly groups = new ControlGroups();
  private ctrlHeld = false;
  /** Current Ctrl-highlight markers (null when not shown). */
  private marks: Highlight[] | null = null;
  private marksTimer = 0;
  private readonly minimap: Minimap;
  /** The flat command map (Tab, or zoom all the way out). */
  private readonly map: StrategicMap;
  /** Draws the selected unit or building live in the selection panel. */
  private readonly portrait: PortraitRenderer;
  private readonly portraitCenter = new Vector3();
  private readonly income = new IncomeTracker();
  /** Which idle villager `.` selects next. */
  private idleCursor = -1;
  /** The 3D camera's footprint when the map opened (drawn on it as "where you were"). */
  private mapView: Vec2[] = [];
  private readonly footprintRay = new Raycaster();
  private readonly footprintPlane = new Plane();
  private readonly footprintNdc = new Vector2();
  readonly camera: CameraController;
  private readonly input: InputController;
  private readonly picker: Picker;
  private readonly hud: Hud;
  private readonly pendingEvents: SimEvent[] = [];
  private readonly tmp = new Vector3();
  private fps = 60;
  private fpsMeter = false;
  private graphics: GraphicsQuality = 'high';
  private settings: PlayerSettings = loadSettings();
  private pausedBeforeMenu = false;
  /** The welcome card is open: the game waits until it is closed. */
  private welcomePause = false;
  private escFree = false;
  private frameStats = new FrameStats();
  /** Where the local player is under attack (minimap pulses, edge arrows). */
  private readonly alerts = new AlertTracker();
  /** Alerts already called out with a banner and a sound (each once, when out of view). */
  private readonly announcedAlerts = new Set<number>();
  /** What the local player sees (render-side); the Dev tab or ?fog=0 turns it off. */
  readonly fog: FogOfWar;
  private readonly fogVeil: Mesh;
  /**
   * The HUD's heavier view models (research tree, workforce, rules, build
   * offers, selection) are rebuilt about 5 times a second, not every frame:
   * at 60 Hz they were a steady cost and a source of GC pauses. A new
   * selection, a command or placing refreshes them at once.
   */
  private hudModels: {
    selection: SelectionInfo;
    buildOffers: BuildOffer[];
    research: ResearchView;
    workforce: WorkforceView;
    rules: RulesView;
  } | null = null;
  private hudModelsAge = 0;
  private hudModelsKey = '';
  /** Real seconds since start (for UI animation only). */
  private time = 0;
  private readonly lastStorageNotice: Record<ResourceType, number> = {
    wood: -Infinity,
    stone: -Infinity,
    gold: -Infinity,
  };
  private readonly teamHex: string;
  private readonly groundOverlay: GroundOverlay;
  private readonly fences: FencesView;
  private readonly trenches: TrenchesView;
  private readonly decorations: Group;
  private readonly groundChanges = new GroundChanges();
  /** How move orders choose their way (HUD switch, G). */
  private route: RouteMode = 'fastest';

  constructor(
    private readonly container: HTMLElement,
    design: ActiveDesign,
    options: { seed?: number; layout?: MapLayoutId; world?: World; start?: StartKind } = {},
  ) {
    // World Colors: every model built from here on is painted with the pick's materials.
    setColorSwap(design.worldColors.swap);
    setPeopleShape(design.peopleStyle.shape);
    setMotionSet(design.motion.set);
    setWindStrength(design.worldLife.wind);
    // A jump-in scenario hands over a world already played (sim/scenarios.ts).
    // Your color (New game page) is the player's from the start: buildings, people, banner.
    this.world =
      options.world ??
      createScenario(
        options.layout ?? DEFAULT_MAP_LAYOUT,
        options.seed ?? 1,
        (loadArms() ?? DEFAULT_ARMS).color,
        options.start ?? 'founding',
      );
    this.ctx = createSceneContext(container, design.worldColors.light);
    this.dayNight = new DayNight(this.ctx.scene, this.ctx.sun, this.ctx.hemi, this.ctx.sky, this.ctx.day);
    this.highlighter = new Highlighter(
      this.ctx.renderer,
      this.ctx.scene,
      this.ctx.camera,
      container,
      getPlayer(this.world, LOCAL_PLAYER).color,
    );
    const canvas = this.ctx.renderer.domElement;

    // A Mountain Face is cut into the mountain: its rock leaves the cut open for it.
    const cuts: RockCut[] = design.mountainRock.cutsMountain
      ? [...this.world.nodes.values()]
          .filter((n) => n.kind === 'mountainRock')
          .map((n) => {
            const f = rockFront(this.world, n);
            return { x: n.pos.x, z: n.pos.z, yaw: Math.atan2(f.x, f.z), ...FACE_CUT };
          })
      : [];
    const terrainMesh = createTerrainMesh(this.world.terrain, design, undefined, cuts);
    this.terrainMesh = terrainMesh;
    this.water = this.world.terrain.river ? new WaterView(this.world.terrain, design.water) : null;
    this.decorations = createDecorations(this.world, design);
    this.ctx.scene.add(terrainMesh, this.decorations);
    if (this.water) this.ctx.scene.add(this.water.mesh);
    this.view = new WorldView(this.ctx.scene, this.world, design);
    this.ctx.scene.add(this.postRoutes.root);
    this.initBanners(design.baseFlag);
    this.effects = new Effects(this.ctx.scene, this.world.terrain);
    this.life = new AmbientLife(design.worldLife, (x, z) => terrainHeight(this.world.terrain, x, z));
    this.ctx.scene.add(this.life.root);
    // Work sounds land with the swings that make them (the unit views report each blow).
    workBlows.listener = (blow, x, z) => {
      if (this.fog.enabled && !this.fog.seen(x, z)) return;
      workSound(blow, this.loudnessAt(x, z));
    };
    this.townLife = new TownLife(design.cottages);
    this.townLife.onDust = (x, z, r) => {
      if (!this.fog.enabled || this.fog.seen(x, z)) this.effects.dustCloud({ x, z }, r, 5);
    };
    this.ctx.scene.add(this.townLife.root);
    const team = getPlayer(this.world, LOCAL_PLAYER).color;
    this.teamHex = `#${team.toString(16).padStart(6, '0')}`;
    this.pictures = new BuildingPictures(design, team);
    setMusicSet(design.music);
    setPlaceStyle(design.placeSounds);
    this.hud = new Hud(
      container,
      {
        onUnitCard: (id, shift) => {
          if (shift) this.selection.toggleUnit(id);
          else this.selection.selectUnits([id]);
        },
        onAction: (action) => this.onPanelAction(action),
        onSelectUnits: (ids) => this.selection.selectUnits([...ids]),
        onBuildPick: (kind, store, level) => {
          this.input.startPlacement(kind, store ?? null, level ?? 1);
        },
        onGoalShow: (focus) => this.showGoal(focus),
        onDevGive: (resources) => this.issue({ type: 'devGive', playerId: LOCAL_PLAYER, resources }),
        onForestRules: (rules) => this.issue({ type: 'setForestRules', playerId: LOCAL_PLAYER, ...rules }),
        onRemovePost: (postId) => this.issue({ type: 'removePost', playerId: LOCAL_PLAYER, postId }),
        onRaids: (on) => this.issue({ type: 'setRaids', playerId: LOCAL_PLAYER, on }),
        onAlarm: (mode) => this.issue({ type: 'setAlarm', playerId: LOCAL_PLAYER, mode }),
        onHorn: (on) => this.issue({ type: 'soundHorn', playerId: LOCAL_PLAYER, on }),
        onRelation: (other, state) =>
          this.issue({ type: 'setRelation', playerId: LOCAL_PLAYER, other, state }),
        onGraphics: (id) => {
          if (isGraphicsQuality(id)) this.setGraphicsQuality(id);
        },
        onMenuOpen: () => this.openGameMenu(),
        menu: {
          onClose: () => this.closeGameMenu(),
          onNewGame: (arms, raids) => {
            saveArms(arms);
            saveRaidChoice(raids);
            window.location.reload();
          },
          armsMenu: (arms) => this.armsMenu(arms, false),
          onSettings: (s) => this.applySettings(s),
          onGraphics: (id) => {
            if (isGraphicsQuality(id)) this.setGraphicsQuality(id);
          },
          onFps: (on) => this.setFpsMeter(on),
          onSave: (id) => void this.saveGame('manual', id),
          onLoad: (id) => loadOnReload(id),
          onDeleteSave: (id) => {
            deleteSave(id).then(
              () => this.refreshSaves(),
              () => undefined,
            );
          },
        },
        onTownSpeed: (speed) => this.setTownSpeed(speed),
        onDevCheat: (cheat) => {
          if (cheat === 'fog') {
            this.setFog(!this.fog.enabled);
            return;
          }
          if (cheat === 'fps') {
            this.setFpsMeter(!this.fpsMeter);
            return;
          }
          const me = this.world.players[LOCAL_PLAYER];
          this.issue(
            cheat === 'researchAll' || cheat === 'spawnRaiders'
              ? { type: 'devCheat', playerId: LOCAL_PLAYER, cheat }
              : {
                  type: 'devCheat',
                  playerId: LOCAL_PLAYER,
                  cheat,
                  on: cheat === 'unlockAll' ? !me?.devUnlockAll : !me?.devInstantBuild,
                },
          );
        },
        onResearch: (tech) => {
          // The first building of the topic's field with a free slot.
          const at = researchedAt(tech);
          const place = researchBuildings(this.world).find(
            (b) => b.kind === at && b.research.length < researchSlots(b),
          );
          if (!place) {
            this.hud.notify(
              `Study ${TECH_DEFS[tech].name} at a ${buildingName(at)}: ${researchBuildings(this.world).some((b) => b.kind === at) ? 'it is busy' : 'build one first'}`,
              'warn',
            );
            return;
          }
          this.issue({ type: 'research', playerId: LOCAL_PLAYER, buildingId: place.id, tech });
          // Nobody goes by themselves: the player sends learners (more learners, faster).
          if (scholarsAt(this.world, place).length === 0)
            this.hud.notify(
              `${TECH_DEFS[tech].name}: send learners in (select workers, right-click the building, or + Learner)`,
              'info',
            );
        },
        onRouteToggle: () => this.toggleRoute(),
        onResearchFocus: (branch) => this.focusResearch(branch),
        onAlertJump: (id) => {
          const alert = this.alerts.alerts.find((a) => a.id === id);
          if (alert) this.camera.jumpTo(alert.pos);
        },
        onSpeed: (speed) => {
          if (speed === 0) this.loop.paused = !this.loop.paused;
          else {
            this.loop.paused = false;
            this.loop.setSpeedIndex(GAME_SPEEDS.indexOf(speed as (typeof GAME_SPEEDS)[number]));
          }
        },
        onGroupPick: (n) => this.selectGroup(n),
        onUpgradeHall: () => {
          const hall = researchHall(this.world);
          if (hall) this.issue({ type: 'upgrade', playerId: LOCAL_PLAYER, buildingId: hall.id });
        },
        onCancelResearch: (tech) => {
          const place = researchBuildings(this.world).find((b) => b.research.some((r) => r.tech === tech));
          if (place)
            this.issue({ type: 'cancelResearch', playerId: LOCAL_PLAYER, buildingId: place.id, tech });
        },
      },
      import.meta.env.DEV,
    );
    applyHudTheme(document.documentElement, design.hudTheme);
    let fpsSaved = false;
    try {
      fpsSaved = localStorage.getItem(FPS_KEY) === '1';
    } catch {
      // Storage blocked: start with the meter off.
    }
    if (fpsSaved) this.setFpsMeter(true);
    let gfxSaved: string | null = null;
    try {
      gfxSaved = localStorage.getItem(GFX_KEY);
    } catch {
      // Storage blocked: high quality.
    }
    if (isGraphicsQuality(gfxSaved) && gfxSaved !== 'high') this.setGraphicsQuality(gfxSaved);
    const ghost = new PlacementGhost(this.ctx.scene, this.world.terrain, (kind, store) => {
      switch (kind) {
        case 'townHall': {
          const hall = design.townHall.build(team).root;
          hall.add(design.townHallLevels.build(team).root);
          return hall;
        }
        case 'miningWorkshop':
          return design.workshop.build(team).root;
        case 'scriptorium':
          return design.scriptorium.build(team).root;
        case 'builderYard':
          return design.builderYard.build(team).root;
        case 'gate':
          return design.gate.build(team).root;
        case 'ranch':
          return design.ranch.build(team, design.horse).root;
        case 'watchtower':
          return design.watchtower.build(team).root;
        case 'trainingYard':
          return design.trainingYard.build(team).root;
        case 'throwingRange':
          return design.throwingRange.build(team).root;
        case 'forester': {
          // While placing, show how far the forester will work.
          const group = new Group();
          group.add(design.forester.build(team).root);
          const range = new RangeRing(BUILDING_DEFS.forester.forestry?.radius ?? 9, RANGE_COLOR);
          range.visible = true;
          group.add(range.root);
          return group;
        }
        case 'warehouse':
          return design.warehouse.build(team).root;
        case 'guildHall':
          return design.guildHall.build(team).root;
        case 'wallwright':
          return design.wallwright.build(team).root;
        case 'woodcutters':
          return design.woodcutters.build(team).root;
        case 'storehouse': {
          const model = design.storehouse.build(team);
          model.setFocus?.(store ? [store] : [...RESOURCE_TYPES]);
          model.root.add(design.storehouseLevels.build(team).root);
          return model.root;
        }
        default:
          return new Group(); // lines preview as a strip instead
      }
    });

    this.camera = new CameraController(this.ctx.camera, canvas, this.world.terrain);
    this.camera.jumpTo(this.homePosition());

    this.minimap = new Minimap(container, this.world, design, {
      onNavigate: (pos) => this.camera.jumpTo(pos),
      onCommand: (pos) => {
        if (this.selection.unitCount === 0) return;
        this.issue({
          type: 'move',
          playerId: LOCAL_PLAYER,
          unitIds: this.selection.unitIds(),
          target: pos,
          route: this.route,
        });
        this.effects.movePing(pos);
      },
    });

    this.map = new StrategicMap(canvas, this.world, design, LOCAL_PLAYER, () => this.fog, {
      onExit: (at) => this.closeMap(at),
    });
    this.camera.onZoomOutPastLimit = () => this.openMap(true);
    this.portrait = new PortraitRenderer(this.ctx.renderer, this.ctx.scene);
    this.picker = new Picker(this.ctx.camera, canvas, this.view, terrainMesh);
    this.input = new InputController({
      canvas,
      world: this.world,
      playerId: LOCAL_PLAYER,
      picker: this.picker,
      selection: this.selection,
      effects: this.effects,
      issue: (command) => this.issue(command),
      showSelectBox: (rect) => this.hud.showSelectBox(rect),
      ghost,
      routeMode: () => this.route,
      // Placing ends (right-click / Esc): back to the Build menu, where Esc returns to the game.
      onPlacementExit: () => this.hud.dock.show('build'),
      menuOpen: () => this.hud.dock.open !== null || this.hud.gameMenu.isOpen,
      attackMarker: (p) => this.showAttackMarker(p),
    });
    // A new town to found: suggest a spot and say how to begin (user, 2026-12-28).
    const founding = ![...this.world.buildings.values()].some(
      (b) => b.owner === LOCAL_PLAYER && b.kind === 'townHall',
    );
    if (founding) {
      const first = [...this.world.units.values()].find((u) => u.owner === LOCAL_PLAYER);
      this.townSite = first ? suggestTownSite(this.world, LOCAL_PLAYER, first.pos) : null;
      // Not on the very first launch: the New game page (your arms) comes first, and Begin starts
      // the game afresh, welcome card and all.
      if (this.world.tick < secondsToTicks(5) && loadArms() !== null) {
        // The game waits while the welcome card is read (user, 2026-12-28).
        const shown = this.hud.showWelcome(
          this.townSite ? () => this.showGoal({ kind: 'site' }) : null,
          () => {
            this.loop.paused = false;
          },
        );
        this.welcomePause = shown;
      }
    }
    this.attackMarkerLook = design.attackMarker;
    this.hud.setAlertStyle(design.alertBanner.style);
    this.hud.setWaitIcon(design.waitIcon);
    this.groundOverlay = new GroundOverlay(this.ctx.scene, this.world, design.roads, design.trenches);
    this.fog = new FogOfWar(this.world.terrain.playableHalfSize, LOCAL_PLAYER);
    this.fog.update(this.world, 0, true);
    this.fogVeil = createFogVeil(this.terrainMesh, this.fog, design.fog);
    this.ctx.scene.add(this.fogVeil);
    this.fences = new FencesView(this.ctx.scene, design.fences, design.walls);
    this.trenches = new TrenchesView(this.ctx.scene, design.trenches);

    // Esc opens the game menu only when it had nothing else to do (the input
    // controller's own Esc handler runs first and would clear the evidence).
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Escape')
          this.escFree =
            this.hud.dock.open === null &&
            this.input.placing === null &&
            this.input.postHint === null &&
            this.selection.kind === 'none';
      },
      { capture: true },
    );
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.applySettings(this.settings);
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Control') this.ctrlHeld = false;
    });
    window.addEventListener('blur', () => {
      this.ctrlHeld = false;
    });
    this.highlightOverlay = new HighlightOverlay(this.ctx.scene, this.world.terrain);
    this.reachRings = new ReachRings(this.ctx.scene);
    this.loop = new GameLoop(
      () => this.tick(),
      (alpha, dt) => this.frame(alpha, dt),
    );
    if (this.welcomePause) this.loop.paused = true;
  }

  start(): void {
    this.loop.start();
  }

  /** The camera's footprint on the ground: 4 screen corners projected to the focus height. */
  private viewFootprint(): Vec2[] {
    const plane = this.footprintPlane.set(UP, -this.camera.focus.y);
    const corners: Vec2[] = [];
    for (const [x, y] of FOOTPRINT_CORNERS) {
      this.footprintRay.setFromCamera(this.footprintNdc.set(x, y), this.ctx.camera);
      const ray = this.footprintRay.ray;
      const hit = ray.intersectPlane(plane, this.tmp);
      // Corners above the horizon: clamp to a far point in that direction.
      const p = hit ?? ray.at(260, this.tmp);
      corners.push({ x: p.x, z: p.z });
    }
    return corners;
  }

  /** Shows/hides the walkability overlay (N). */
  toggleNavOverlay(): void {
    if (!this.navOverlay) {
      this.navOverlay = new NavOverlay(this.world.nav, this.world.terrain);
      this.ctx.scene.add(this.navOverlay.getMesh());
    }
    const on = this.navOverlay.toggle();
    // The carved mountain rock is decoration over the sim's height field;
    // hide it so the overlay shows the ground units actually walk on.
    const rock = this.terrainMesh.getObjectByName('mountain-rock');
    if (rock) rock.visible = !on;
    this.hud.showLegend('Walkability (N)', on ? NAV_LEGEND : null);
  }

  /** The live line under the placement hint: what, how long, what it costs, or why not. */
  private placingInfo(): string | null {
    if (this.input.postHint) return this.input.postHint;
    const kind = this.input.placing;
    const p = this.input.placementPreview;
    if (!kind || !p) return null;
    const def = BUILDING_DEFS[kind];
    const name = `<b>${siteName(kind, this.input.placingStoreResource ? [this.input.placingStoreResource] : null)}</b>`;
    const why: Record<string, string> = {
      blocked: 'Something is in the way',
      outOfBounds: 'Off the map',
      tooShort: 'Too short',
      tooLong: 'Too long (max 120 m in one go)',
      tooClose: 'Too close to another town',
      noRock: 'Place it by a Mountain Rock no Quarry works yet',
      atLimit:
        kind === 'townHall'
          ? 'Your town is already founded'
          : `You have all you may (${ownedCount(this.world, LOCAL_PLAYER, kind)} of ${
              buildLimit(this.world, LOCAL_PLAYER, kind) ?? 0
            }): cancel one to place it elsewhere`,
    };
    if (def.line) {
      if (!p.started)
        return `${name}<span>Click where it starts</span>${p.result !== 'ok' ? `<span class="bad">${why[p.result] ?? ''}</span>` : ''}`;
      const length = Math.ceil(p.length ?? 0);
      const cost = costParts(p.cost ?? {})
        .map(([r, n]) => `${RESOURCE_ICONS[r]}${n}`)
        .join(' ');
      const upgrade =
        p.upgradeShare > 0
          ? ` · <span class="good">upgrade: ${Math.round(p.upgradeShare * 100)}% half price</span>`
          : '';
      return `${name}<span>${length} m · ${cost || 'free'}${upgrade}</span>${p.result !== 'ok' ? `<span class="bad">${why[p.result] ?? ''}</span>` : '<span class="muted">Click to add a corner · Right-click or Enter lays it</span>'}`;
    }
    const founding =
      kind === 'townHall' && p.result === 'ok'
        ? '<span class="muted">Your town will stand here: click to found it · Q / E turn it</span>'
        : p.result === 'ok'
          ? '<span class="muted">Q / E turn it</span>'
          : '';
    return `${name}${p.result !== 'ok' ? `<span class="bad">${why[p.result] ?? ''}</span>` : founding}`;
  }

  private toggleRoute(): void {
    this.route = this.route === 'fastest' ? 'direct' : 'fastest';
  }

  /** Opens a tab of the command dock (dev URL `?tab=`). */
  /** Opens Research at one field (`branch`: its TechBranch id). */
  openResearch(branch: string): void {
    this.hud.dock.showResearch(branch);
  }

  openDockTab(tab: DockTab): void {
    if (this.hud.dock.open !== tab) this.hud.dock.toggle(tab);
  }

  /** Entry point for all player/AI actions into the simulation. */
  issue(command: Command): void {
    if (command.type === 'soundHorn' && command.on && !isUnlocked(this.world, command.playerId, 'warHorn')) {
      this.hud.notify('No war horn yet: research War Horn at the War Tent', 'info');
      return;
    }
    enqueueCommand(this.world, command);
    this.hudModelsAge = Infinity; // show its effect on the next frame
    // An order heard: a click; the war horn its own call.
    if (command.type === 'soundHorn') play(command.on ? 'horn' : 'click');
    else if (ORDER_SOUNDS.has(command.type)) play('click');
  }

  private tick(): void {
    stepWorld(this.world);
    for (const event of this.world.events) this.pendingEvents.push(event);
  }

  private frame(alpha: number, dt: number): void {
    this.time += dt;
    if (this.map.open) {
      this.mapFrame(dt);
      return;
    }
    this.camera.turnKeysTaken = this.input.turnKeysTaken;
    this.camera.update(dt);
    this.input.update();
    this.selection.prune(this.world);

    this.view.sync(this.world, {
      alpha,
      dt,
      time: this.time,
      camera: this.ctx.camera,
      selection: this.selection,
      hover: this.input.hover,
      fog: this.fog,
      viewDistance: this.camera.viewDistance,
    });
    this.effects.update(dt);
    this.siteDust(dt);
    this.updatePostRoutes();
    this.updateHoverName(dt);
    this.updateSound(dt);
    this.updateTaskIcons();
    this.goalsClock += dt;
    // Autosave every few minutes of play (one slot, replaced each time).
    if (!this.loop.paused && this.world.tick > 0) {
      this.sinceAutosave += dt;
      if (this.sinceAutosave >= AUTOSAVE_SECONDS) {
        this.sinceAutosave = 0;
        void this.saveGame('auto');
      }
    }
    if (this.goalsClock >= 1) {
      this.goalsClock = 0;
      // First steps, then what to do next (ui/guide.ts): the tutorial goes on all game.
      const steps = firstSteps(this.world, LOCAL_PLAYER);
      const facts = guideFacts(this.world, LOCAL_PLAYER);
      const next = suggestions(facts);
      const step = steps.find((g) => !g.done);
      if (step) this.hud.setGoals(steps);
      else this.hud.setGoals(next.slice(0, 3), 'next');
      this.hud.help.update({
        next: step ? [step, ...next] : next,
        entries: guideEntries(facts),
        questions: guideQuestions(facts),
      });
      this.hud.showFirstTips(firstTimeTips(facts));
    }
    this.updateSiteMarker();
    advanceWind(dt);
    this.life.update(dt, this.camera.focus);
    this.townLife.update(this.world, this.fog.enabled ? this.fog : null);
    const groundChange = this.groundChanges.poll(this.world);
    this.groundOverlay.update(groundChange);
    this.fences.update(this.world);
    this.trenches.update(this.world);
    if (groundChange) {
      if (groundChange.dug) applyGroundDip(this.terrainMesh, this.world, terrainDipAt);
      hideOnSurfaces(this.decorations, this.world, groundChange);
    }
    this.water?.update(this.time);
    this.fog.update(this.world, dt);
    updateFogVeil(this.fogVeil, this.fog, this.time);
    this.handleEvents();
    // Keep the dev walkability map current (buildings, used-up deposits).
    this.navRefreshTimer -= dt;
    if (this.navOverlay?.visible && this.navRefreshTimer <= 0) {
      this.navRefreshTimer = 1;
      this.navOverlay.refresh();
    }

    const sunAt = this.dayNight.update(this.world.tick * TICK_SECONDS);
    updateSun(this.ctx.sun, this.camera.focus, this.camera.viewDistance, sunAt ?? undefined);
    this.ctx.sky.position.copy(this.ctx.camera.position);
    this.highlighter.setTargets(this.view.highlightTargets(this.selection, this.input.hover));
    // Count the whole frame (the scene, then the outline and the copy to the canvas),
    // not just the last pass: the debug overlay's draw calls read this.
    const info = this.ctx.renderer.info;
    info.autoReset = false;
    info.reset();
    this.highlighter.render();
    this.renderPortrait();

    this.updateHighlights(dt);
    this.updateReach();
    this.updateHud(dt);
    this.minimap.update(dt, {
      world: this.world,
      selectedUnits: this.selection.units,
      view: this.viewFootprint(),
      alerts: this.alerts.alerts,
      time: this.time,
      localPlayer: LOCAL_PLAYER,
      fog: this.fog,
    });
    this.updateAlertArrows();
  }

  /**
   * A frame with the strategic map open: the sim, input, fog and HUD run;
   * nothing 3D is posed or drawn (the map covers it), the cheapest view.
   */
  private readonly taskScratch = new Vector3();
  private readonly taskIcons: { x: number; y: number; activity: string; label: string; text: boolean }[] = [];

  /** A small icon over each selected person (up to 12) saying what they are doing. */
  private updateTaskIcons(): void {
    const list = this.taskIcons;
    list.length = 0;
    // Up to four people selected: their icons say it in words too.
    const words = this.selection.units.size <= 4;
    for (const id of this.selection.unitIds()) {
      if (list.length >= 12) break;
      const u = this.world.units.get(id);
      if (!u || u.owner !== LOCAL_PLAYER) continue;
      const anchor = this.view.unitAnchor(id, this.taskScratch);
      if (!anchor) continue;
      anchor.y += 0.6;
      const at = this.picker.worldToScreen(anchor);
      if (!at) continue;
      const { activity, label } = activityOf(this.world, u);
      list.push({ x: at.x, y: at.y, activity, label, text: words });
    }
    // Workers waiting for a free tree or deposit show their hourglass even unselected (user,
    // 2026-12-27), so a crowded grove is seen at a glance.
    for (const u of this.world.units.values()) {
      if (list.length >= 24) break;
      if (u.owner !== LOCAL_PLAYER || u.task.kind !== 'gather' || !u.task.waiting) continue;
      if (this.selection.units.has(u.id)) continue;
      const anchor = this.view.unitAnchor(u.id, this.taskScratch);
      if (!anchor) continue;
      anchor.y += 0.6;
      const at = this.picker.worldToScreen(anchor);
      if (!at) continue;
      const { activity, label } = activityOf(this.world, u);
      list.push({ x: at.x, y: at.y, activity, label, text: false });
    }
    this.hud.setTaskIcons(list);
  }

  /** Day and night (render/dayNight.ts): a setting, off by default; `?daynight=1` forces it. */
  private dayNight!: DayNight;
  dayNightForced = false;

  /** Seconds since the first-steps goals were last checked. */
  private goalsClock = 1;

  /** The game's end, once shown (it is shown once; the player may keep playing). */
  private outcomeShown = false;

  /**
   * Victory or defeat (gameplay review: "no way to win or lose"): when a town hall falls, the
   * local player wins if no rival town hall stands, and loses if none of theirs does.
   */
  private checkOutcome(): void {
    if (this.outcomeShown) return;
    let mine = 0;
    let rivals = 0;
    for (const b of this.world.buildings.values()) {
      if (b.kind !== 'townHall') continue;
      if (b.owner === LOCAL_PLAYER) mine++;
      else rivals++;
    }
    if (mine > 0 && rivals > 0) return;
    this.outcomeShown = true;
    this.loop.paused = true;
    setMood(mine === 0 ? 'defeat' : 'victory');
    this.hud.showOutcome(
      mine === 0
        ? { win: false, title: 'Defeat', body: 'Your town hall has fallen.' }
        : { win: true, title: 'Victory', body: 'No rival town hall still stands: the land is yours.' },
      () => {
        this.loop.paused = false;
      },
      () => this.openGameMenu('newgame'),
    );
  }

  /** How long the cursor has rested on the same thing, and which. */
  private hoverKey = '';
  private hoverFor = 0;

  /** The hover name: shown once the cursor has rested on a unit, building or resource 0.35 s. */
  private updateHoverName(dt: number): void {
    const h = this.input.hover;
    const at = this.input.pointerOnView;
    const key = h && at && !this.input.placing ? `${h.kind}:${h.id}` : '';
    if (key !== this.hoverKey) {
      this.hoverKey = key;
      this.hoverFor = 0;
    } else this.hoverFor += dt;
    if (!h || !at || key === '' || this.hoverFor < 0.35 || this.hud.dock.open) {
      this.hud.setHoverName(null);
      return;
    }
    const kind = h.kind === 'unit' || h.kind === 'building' ? h.kind : 'node';
    this.hud.setHoverName(
      hoverName(this.world, { kind, id: h.id }, (id) => this.view.nodeName(id)),
      at.x,
      at.y,
    );
  }

  /** Which posts to draw: those of the selected soldiers; all while Ctrl is held (with the reach rings). */
  private updatePostRoutes(): void {
    const posts = this.world.players[LOCAL_PLAYER]?.posts ?? [];
    const selected = new Set(this.selection.unitIds());
    const show = new Set<number>();
    for (const p of posts) if (p.unitIds.some((id) => selected.has(id))) show.add(p.id);
    this.postRoutes.update(this.world, LOCAL_PLAYER, show, this.ctrlHeld, this.input.postPreview);
  }

  /**
   * Dust off the building sites (user, ninth lab batch: "in general add particle effects of dust
   * clouds on building too"): every so often a little cloud rolls up at each visible site where
   * work went on since the last look.
   */
  private siteDust(dt: number): void {
    this.dustClock += dt;
    if (this.dustClock < 0.8) return;
    this.dustClock = 0;
    for (const b of this.world.buildings.values()) {
      if (b.complete && !b.upgrade) {
        this.siteWork.delete(b.id);
        continue;
      }
      const work = b.complete ? (b.upgrade?.progress ?? 0) : b.buildProgress;
      const last = this.siteWork.get(b.id);
      this.siteWork.set(b.id, work);
      if (last === undefined || work <= last) continue;
      const at = b.line ? b.line.points[Math.floor(Math.random() * b.line.points.length)] : b.pos;
      if (!at || (this.fog.enabled && !this.fog.seen(at.x, at.z))) continue;
      const r = b.line ? 0.8 : 1.2 + Math.random();
      const a = Math.random() * Math.PI * 2;
      this.effects.dustCloud({ x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r }, 0.7, 3);
    }
  }

  private mapFrame(dt: number): void {
    this.input.update();
    this.selection.prune(this.world);
    this.fog.update(this.world, dt);
    this.handleEvents();
    this.alerts.update(this.world.tick * TICK_SECONDS);
    this.map.setBottomInset(this.hud.bottomCover);
    this.map.update(dt, {
      localPlayer: LOCAL_PLAYER,
      selected: this.selection.units,
      hover: this.input.hover,
      view: this.mapView,
      alerts: this.alerts.alerts,
      time: this.time,
    });
    this.updateHud(dt);
  }

  /** The selected unit, building or resource, live in the panel's portrait circle. */
  private renderPortrait(): void {
    const el = this.hud.portraitElement();
    if (!el) return;
    const s = this.selection;
    const subject =
      s.unitCount === 1
        ? ({ kind: 'unit', id: s.unitIds()[0] ?? -1 } as const)
        : s.building !== null
          ? ({ kind: 'building', id: s.building } as const)
          : s.node !== null
            ? ({ kind: 'node', id: s.node } as const)
            : null;
    const target = subject ? this.view.portraitTarget(subject.kind, subject.id) : null;
    el.classList.toggle('live', target !== null);
    if (!target || !subject) return;
    let live = el.querySelector<HTMLCanvasElement>('canvas.portrait-live');
    if (!live) {
      live = document.createElement('canvas');
      live.className = 'portrait-live';
      el.appendChild(live);
    }
    // Frame it by what it is: a person's middle, a building's footprint.
    const center = this.portraitCenter.copy(target.root.position);
    let radius: number;
    if (subject.kind === 'unit') {
      const u = this.world.units.get(subject.id);
      const mounted =
        u !== undefined &&
        ['rider', 'horseSpearman', 'horseSlinger', 'horseJavelineer', 'mountedScout', 'horse'].includes(
          u.kind,
        );
      center.y += mounted ? 1.5 : 1.05;
      radius = mounted ? 1.3 : 0.75;
    } else if (subject.kind === 'building') {
      const b = this.world.buildings.get(subject.id);
      // Models outgrow their footprint radius as they level up (annexes, towers).
      radius = b ? BUILDING_DEFS[b.kind].radius * (1.4 + b.level * 0.2) : 3;
      center.y += radius * 0.55;
    } else {
      radius = 1.8;
      center.y += 1.6;
    }
    this.portrait.render(target.root, subject.kind, live, target.facing, this.time, { center, radius });
  }

  /**
   * Opens the strategic map (Tab: the whole land; zooming out past the 3D limit, `fromZoom`: at its
   * closest zoom over where the camera looks, the way back in mirrors it).
   */
  openMap(fromZoom = false): void {
    if (this.map.open) return;
    // Corners past the horizon reach far off the land: hold the outline to the map.
    const h = this.world.terrain.playableHalfSize;
    this.mapView = this.viewFootprint().map((p) => ({
      x: Math.max(-h, Math.min(h, p.x)),
      z: Math.max(-h, Math.min(h, p.z)),
    }));
    this.map.show(fromZoom ? { x: this.camera.focus.x, z: this.camera.focus.z } : undefined);
    this.input.usePicker(this.map);
    this.camera.enabled = false;
    this.minimap.root.classList.add('hidden');
    this.hud.setAlertArrows([]);
    this.hud.setMarkers(null);
    this.marks = null;
    // Everything drawn over 3D people goes (user, 2026-12-26: the activity icons stayed in the middle
    // of the map); the map frame never updates them, so they'd hang there frozen.
    this.hud.setTaskIcons([]);
    this.hud.setHoverName(null);
    this.reachRings.hide();
  }

  /** Back to 3D, looking at `at` from as far out as 3D goes (where zooming out opened the map). */
  closeMap(at?: Vec2): void {
    if (!this.map.open) return;
    this.map.hide();
    this.input.usePicker(this.picker);
    this.camera.enabled = true;
    if (at) this.camera.jumpTo(at, Infinity);
    this.minimap.root.classList.remove('hidden');
  }

  /** Throwers' reach on the ground: all of yours while Ctrl is held, else the selected ones. */
  private updateReach(): void {
    const all = this.ctrlHeld && !this.hud.dock.open;
    const units = [...this.world.units.values()].filter(
      (u) => u.owner === LOCAL_PLAYER && !isInside(u) && (all || this.selection.units.has(u.id)),
    );
    if (units.length === 0) this.reachRings.hide();
    else this.reachRings.update(this.world, units);
  }

  /** While Ctrl is held: rings and labels on what needs attention (recomputed a few times a second). */
  private updateHighlights(dt: number): void {
    if (!this.ctrlHeld || this.hud.dock.open) {
      if (this.marks) {
        this.marks = null;
        this.highlightOverlay.update(null, 0);
        this.hud.setMarkers(null);
      }
      return;
    }
    this.marksTimer -= dt;
    if (!this.marks || this.marksTimer <= 0) {
      this.marksTimer = 0.25;
      // Nothing from land never seen (user: Ctrl showed what is out of sight).
      this.marks = computeHighlights(this.world, LOCAL_PLAYER).filter(
        (m) => !this.fog.enabled || this.fog.wasSeen(m.pos.x, m.pos.z),
      );
    }
    this.highlightOverlay.update(this.marks, 0.5 + 0.5 * Math.sin(this.time * 4));
    const labels: MarkerLabel[] = [];
    for (const m of this.marks) {
      if (!m.label) continue;
      const y = terrainHeight(this.world.terrain, m.pos.x, m.pos.z) + 1.2;
      const screen = this.picker.worldToScreen(this.tmp.set(m.pos.x, y, m.pos.z));
      // Only what is on screen (user, 2026-12-26: "Ctrl still shows stuff off screen").
      if (
        screen &&
        screen.x >= 0 &&
        screen.y >= 0 &&
        screen.x <= window.innerWidth &&
        screen.y <= window.innerHeight
      )
        labels.push({ x: screen.x, y: screen.y, text: m.label, kind: m.kind });
    }
    this.hud.setMarkers(labels);
  }

  /** Shows the Ctrl highlights as if Ctrl were held (dev URL `?highlight=1`). */
  /** Dev: day and night on whatever the setting says (`?daynight=1`). */
  forceDayNight(): void {
    this.dayNightForced = true;
    this.dayNight.enabled = true;
  }

  showHighlights(on: boolean): void {
    this.ctrlHeld = on;
  }

  /** Selects control group `n`; a quick second press jumps the camera to it. */
  private selectGroup(n: number): void {
    const ids = this.groups.get(n, this.world);
    if (ids.length === 0) return;
    this.selection.selectUnits(ids);
    if (!this.groups.tap(n, this.time)) return;
    let x = 0;
    let z = 0;
    for (const id of ids) {
      const u = this.world.units.get(id);
      x += u?.pos.x ?? 0;
      z += u?.pos.z ?? 0;
    }
    this.camera.jumpTo({ x: x / ids.length, z: z / ids.length });
  }

  /** Buttons in the selection panel (train, cancel, send a worker to retrain). */
  private onPanelAction(action: PanelAction): void {
    switch (action.kind) {
      case 'selectOnly':
        this.selection.selectUnits(action.unitIds);
        break;
      case 'stop':
        this.issue({ type: 'stop', playerId: LOCAL_PLAYER, unitIds: action.unitIds });
        break;
      case 'stance':
        this.issue({
          type: 'setStance',
          playerId: LOCAL_PLAYER,
          unitIds: action.unitIds,
          stance: action.stance,
        });
        break;
      case 'formation':
        this.issue({
          type: 'setFormation',
          playerId: LOCAL_PLAYER,
          unitIds: action.unitIds,
          formation: action.formation,
        });
        break;
      case 'train':
        // Each one is paid as it's queued; the sim stops at a full queue or empty purse.
        for (let i = 0; i < action.count; i++)
          this.issue({
            type: 'train',
            playerId: LOCAL_PLAYER,
            buildingId: action.buildingId,
            unit: action.unit,
          });
        return;
      case 'post':
        this.input.startPost(action.post, action.unitIds);
        return;
      case 'attackArea':
        this.input.startAttackArea(action.unitIds);
        return;
      case 'callOut':
        this.issue({
          type: 'callOut',
          playerId: LOCAL_PLAYER,
          buildingId: action.buildingId,
          gather: action.gather,
        });
        return;
      case 'upgrade': {
        this.issue({ type: 'upgrade', playerId: LOCAL_PLAYER, buildingId: action.buildingId });
        const b = this.world.buildings.get(action.buildingId);
        if (b)
          this.hud.notify(`${buildingName(b.kind)}: send builders to do the upgrade (+ Builder)`, 'info');
        return;
      }
      case 'cancelUpgrade':
        this.issue({ type: 'cancelUpgrade', playerId: LOCAL_PLAYER, buildingId: action.buildingId });
        return;
      case 'openResearch': {
        const b = this.world.buildings.get(action.buildingId);
        const branch = b ? BRANCHES.find((x) => x.at === b.kind)?.id : undefined;
        if (branch) this.hud.dock.showResearch(branch);
        return;
      }
      case 'sendScholar': {
        const hall = this.world.buildings.get(action.buildingId);
        const scholar = hall ? chooseScholar(this.world, LOCAL_PLAYER, hall) : null;
        if (hall && scholar !== null)
          this.issue({ type: 'study', playerId: LOCAL_PLAYER, unitIds: [scholar], buildingId: hall.id });
        return;
      }
      case 'leaveStudy':
        this.issue({
          type: 'leaveStudy',
          playerId: LOCAL_PLAYER,
          buildingId: action.buildingId,
          all: action.all,
        });
        return;
      case 'autoBuild':
        this.issue({ type: 'setAutoBuild', playerId: LOCAL_PLAYER, unitIds: [action.unitId], on: action.on });
        return;
      case 'cancelTrain':
        this.issue({
          type: 'cancelTrain',
          playerId: LOCAL_PLAYER,
          buildingId: action.buildingId,
          index: action.index,
        });
        return;
      case 'addBuilder': {
        const site = this.world.buildings.get(action.buildingId);
        if (!site) return;
        // Not someone already on this site.
        const free = [...this.world.units.values()].filter(
          (u) => !(u.task.kind === 'build' && u.task.buildingId === site.id),
        );
        const ids = chooseBuilders(
          this.world,
          LOCAL_PLAYER,
          [],
          site.pos,
          free.map((u) => u.id),
        );
        if (ids.length > 0)
          this.issue({ type: 'build', playerId: LOCAL_PLAYER, unitIds: ids, buildingId: site.id });
        return;
      }
      case 'sendForester': {
        const lodge = this.world.buildings.get(action.buildingId);
        if (!lodge) return;
        // The nearest worker that isn't already a forester, idle ones first.
        const candidates = [...this.world.units.values()].filter(
          (u) =>
            u.owner === LOCAL_PLAYER && UNIT_DEFS[u.kind].tends && u.task.kind !== 'tend' && !isInside(u),
        );
        candidates.sort(
          (a, b) =>
            Number(b.task.kind === 'idle') - Number(a.task.kind === 'idle') ||
            (a.pos.x - lodge.pos.x) ** 2 +
              (a.pos.z - lodge.pos.z) ** 2 -
              ((b.pos.x - lodge.pos.x) ** 2 + (b.pos.z - lodge.pos.z) ** 2),
        );
        const pick = candidates[0];
        if (pick)
          this.issue({ type: 'tend', playerId: LOCAL_PLAYER, unitIds: [pick.id], buildingId: lodge.id });
        return;
      }
      case 'putAway':
        this.issue({ type: 'putAway', playerId: LOCAL_PLAYER, unitIds: action.unitIds, buildingId: null });
        return;
      case 'putDown':
        this.issue({ type: 'putDown', playerId: LOCAL_PLAYER, unitIds: action.unitIds });
        return;
      case 'banner':
        this.setBanner(action.id);
        return;
      case 'releaseHawk':
        this.issue({ type: 'releaseHawk', playerId: LOCAL_PLAYER, unitIds: action.unitIds });
        return;
      case 'demolish':
        this.issue({ type: 'demolish', playerId: LOCAL_PLAYER, buildingId: action.buildingId });
        return;
      case 'move': {
        const b = this.world.buildings.get(action.buildingId);
        if (b) this.input.startMove(b.id, b.kind);
        return;
      }
      case 'cancelBuilding':
        this.issue({ type: 'cancelBuilding', playerId: LOCAL_PLAYER, buildingId: action.buildingId });
        return;
      case 'toggleStore': {
        // A store keeps one resource: picking another switches it (what's inside stays).
        const b = this.world.buildings.get(action.buildingId);
        if (!b) return;
        this.issue({
          type: 'setStoreFilter',
          playerId: LOCAL_PLAYER,
          buildingId: b.id,
          accepts: [action.resource],
        });
        return;
      }
      case 'fit': {
        const building = this.world.buildings.get(action.buildingId);
        const option = building && BUILDING_DEFS[building.kind].fits?.find((f) => f.gear === action.gear);
        if (!building || !option) return;
        // The nearest one without it, idle ones first.
        const candidates = [...this.world.units.values()].filter(
          (u) =>
            u.owner === LOCAL_PLAYER &&
            option.units.includes(u.kind) &&
            u.gear !== action.gear &&
            u.task.kind !== 'train' &&
            !isInside(u),
        );
        candidates.sort(
          (a, b) =>
            Number(b.task.kind === 'idle') - Number(a.task.kind === 'idle') ||
            (a.pos.x - building.pos.x) ** 2 +
              (a.pos.z - building.pos.z) ** 2 -
              ((b.pos.x - building.pos.x) ** 2 + (b.pos.z - building.pos.z) ** 2),
        );
        const pick = candidates[0];
        if (pick)
          this.issue({
            type: 'fit',
            playerId: LOCAL_PLAYER,
            unitIds: [pick.id],
            buildingId: building.id,
            gear: action.gear,
          });
        return;
      }
      case 'retrain': {
        const building = this.world.buildings.get(action.buildingId);
        const unitId = building ? chooseTrainee(this.world, LOCAL_PLAYER, building) : null;
        if (building && unitId !== null) {
          this.issue({ type: 'retrain', playerId: LOCAL_PLAYER, unitIds: [unitId], buildingId: building.id });
        }
        return;
      }
    }
  }

  private handleEvents(): void {
    const now = this.world.tick * TICK_SECONDS;
    for (const event of this.pendingEvents) {
      if (event.type === 'attack' && this.attacksLocal(event.attackerId, event.targetId)) {
        this.alerts.report(event.at, now);
        this.lastFight = this.time;
      }
      if (event.type === 'attack') {
        this.fights[this.fightIndex] = { x: event.at.x, z: event.at.z, time: this.time };
        this.fightIndex = (this.fightIndex + 1) % this.fights.length;
      }
      if (event.type === 'buildingDestroyed' && event.playerId === LOCAL_PLAYER)
        this.alerts.report(event.pos, now, 'lost');
      if (event.type === 'wallBreached' && event.playerId === LOCAL_PLAYER)
        this.alerts.report(event.pos, now, 'breach');
      if (event.type === 'unitDied' && event.playerId === LOCAL_PLAYER && this.alerts.alerts.length > 0)
        this.alerts.report(event.pos, now, 'lost');
      if (event.type === 'attack') {
        this.hearBlow(event.attackerId, event.hit, event.flight, event.at);
        if (event.ranged) {
          const attacker = this.world.units.get(event.attackerId);
          this.effects.missile(
            event.from,
            event.at,
            event.flight,
            attacker?.kind === 'javelineer',
            event.hit,
          );
        } else this.effects.puff(event.at, 0.9, 0xc85a3a);
      }
      if (event.type === 'raidLaunched' && event.target === LOCAL_PLAYER)
        this.hud.notify(
          `<b>Raiders!</b> A band of ${event.size} has set out from the village in the south-east (raid ${event.wave})`,
          'warn',
        );
      if (event.type === 'buildingDestroyed' && event.kind === 'townHall') this.checkOutcome();
      if (event.type === 'bounty' && event.playerId === LOCAL_PLAYER) {
        const paid = (['wood', 'stone', 'gold'] as const)
          .filter((r) => (event.goods[r] ?? 0) > 0)
          .map((r) => `${RESOURCE_ICONS[r]} ${event.goods[r] ?? 0}`)
          .join(' ');
        this.hud.notify(
          `<b>${event.kind === 'townHall' ? 'The barbarian village is burned!' : 'A barbarian camp is burned!'}</b> Bounty ${paid}; their goods lie there to carry off`,
          'done',
        );
        play('done');
      }
      if (
        (event.type === 'buildingComplete' || event.type === 'researchComplete') &&
        event.playerId === LOCAL_PLAYER
      )
        play('done');
      if (event.type === 'buildingDestroyed') {
        this.effects.puff(event.pos, 1.2, 0x8a7a62);
        this.effects.puff({ x: event.pos.x + 0.8, z: event.pos.z - 0.6 }, 0.6, 0x6a5a48);
        if (event.playerId === LOCAL_PLAYER)
          this.hud.notify(`Your <b>${buildingName(event.kind)}</b> was destroyed`, 'warn');
      }
      if (event.type === 'relationChanged' && (event.a === LOCAL_PLAYER || event.b === LOCAL_PLAYER)) {
        const other = this.world.players[event.a === LOCAL_PLAYER ? event.b : event.a]?.name ?? 'A town';
        this.hud.notify(
          event.state === 'peace'
            ? `<b>Peace</b> with ${other}`
            : event.state === 'alliance'
              ? `<b>Alliance</b> with ${other}: you share sight`
              : `<b>War</b> with ${other}`,
          event.state === 'peace' ? 'info' : 'warn',
        );
      }
      if (event.type === 'peaceOffered' && event.to === LOCAL_PLAYER)
        this.hud.notify(
          `<b>${this.world.players[event.from]?.name ?? 'A town'}</b> offers peace: answer in the Rules tab (U)`,
          'info',
        );
      if (event.type === 'peaceRefused' && event.playerId === LOCAL_PLAYER)
        this.hud.notify(`${this.world.players[event.other]?.name ?? 'They'} turned you down`, 'warn');
      if (event.type === 'wallBreached') {
        this.effects.puff(event.pos, 0.8, 0x8a7a62);
        if (event.playerId === LOCAL_PLAYER)
          this.hud.notify('The enemy has broken through a <b>wall</b>!', 'warn');
      }
      if (event.type === 'alarm' && event.playerId === LOCAL_PLAYER)
        this.hud.notify(
          event.ringing
            ? `<b>The alarm bell rings!</b> ${event.sheltered} villagers run inside`
            : `<b>All clear:</b> ${event.sheltered} villagers go back to work`,
          event.ringing ? 'warn' : 'info',
        );
      if (event.type === 'gateClosed' && event.playerId === LOCAL_PLAYER && event.closed)
        this.hud.notify('Enemies near: a <b>gate</b> is shut', 'warn');
      if (event.type === 'unitDied' && event.playerId === LOCAL_PLAYER) {
        this.hud.notify(
          `${unitKindName(event.kind)} <b>${villagerName(event.unitId, this.world.seed)}</b> has fallen`,
          'warn',
        );
      }
      if (event.type === 'resourceDeposited' && event.playerId === LOCAL_PLAYER) {
        this.income.add(this.world.tick * TICK_SECONDS, event.resource, event.amount);
        const y = terrainHeight(this.world.terrain, event.pos.x, event.pos.z) + 2;
        const screen = this.picker.worldToScreen(this.tmp.set(event.pos.x, y, event.pos.z));
        // Not over the map: it would float where the 3D view had the spot.
        if (screen && !this.map.open)
          this.hud.resourcePopup(screen.x, screen.y, event.resource, event.amount);
      }
      if (event.type === 'needsQuarry' && event.playerId === LOCAL_PLAYER) {
        this.hud.notify('A Mountain Rock is mined only with a <b>Quarry</b> by it: build one first');
        continue;
      }
      if (event.type === 'storageFull' && event.playerId === LOCAL_PLAYER) {
        // Several gatherers stop at once; one notice is enough.
        if (this.time - this.lastStorageNotice[event.resource] > 6) {
          this.lastStorageNotice[event.resource] = this.time;
          const r = event.resource;
          const anyStore = [...this.world.buildings.values()].some(
            (b) => b.owner === LOCAL_PLAYER && b.complete && BUILDING_DEFS[b.kind].dropOff.includes(r),
          );
          // With no store at all the loads just stay on the ground (user, 2026-12-26: "you don't
          // have to show a message for that").
          if (anyStore)
            this.hud.notify(
              `${RESOURCE_ICONS[r]} ${resourceName(r)} storage full: gathering stopped`,
              'warn',
            );
        }
      }
      if (event.type === 'researchComplete' && event.playerId === LOCAL_PLAYER) {
        this.hud.notify(`Research done: <b>${TECH_DEFS[event.tech].name}</b>`, 'research');
      }
      if (event.type === 'upgradeComplete' && event.playerId === LOCAL_PLAYER) {
        const building = this.world.buildings.get(event.buildingId);
        if (building)
          this.hud.notify(
            `<b>${buildingName(building.kind)}</b> is now level ${roman(event.level)}: new research open`,
            'done',
          );
      }
      if (event.type === 'buildingComplete' && event.playerId === LOCAL_PLAYER) {
        const building = this.world.buildings.get(event.buildingId);
        if (building?.kind === 'townHall') {
          // The town founded (a new game's first building): a celebration over the hall.
          this.effects.celebrate(building.pos, 8, getPlayer(this.world, building.owner).color);
          this.hud.notify('<b>Your town is founded!</b> Next: a Wood Store to keep what you gather', 'done');
          play('horn');
        } else if (building && !building.line)
          this.hud.notify(`<b>${buildingName(building.kind)}</b> finished`, 'done');
      }
      if (event.type === 'unitReady' && event.playerId === LOCAL_PLAYER) {
        const name = villagerName(event.unitId, this.world.seed);
        const kind = unitKindName(event.kind).toLowerCase();
        this.hud.notify(
          event.retrained ? `<b>${name}</b> is now a ${kind}` : `New ${kind}: <b>${name}</b>`,
          'unit',
        );
      }
    }
    this.pendingEvents.length = 0;
  }

  /** When the local player last fought (game-clock seconds), and recent blows anywhere. */
  private lastFight = -Infinity;
  private readonly fights: { x: number; z: number; time: number }[] = Array.from({ length: 24 }, () => ({
    x: 0,
    z: 0,
    time: -Infinity,
  }));
  private fightIndex = 0;
  private soundCheck = 0;
  private place: Place | null = null;

  /**
   * Music by what happens (user: "on war we switch music"): war while enemy fighters are near
   * the town or our people fight, peace after a quiet spell; and the sounds of the place the
   * camera is close to (user: "ambient when zooming into specific places").
   */
  private updateSound(dt: number): void {
    this.soundCheck -= dt;
    if (this.soundCheck <= 0) {
      this.soundCheck = 0.5;
      if (!this.outcomeShown) {
        const near = enemyNearTown(this.world, LOCAL_PLAYER, 28);
        if (near || this.time - this.lastFight < 8) setMood('war');
        else if (this.time - this.lastFight > 15) setMood('peace');
      }
      this.place = this.placeInView();
    }
    const d = this.camera.viewDistance;
    const closeness = 1 - Math.max(0, Math.min(1, (d - 18) / 30));
    updateAmbience(dt, closeness > 0.05 ? this.place : null, closeness);
  }

  /**
   * A blow or throw near the camera, heard as it happens (user: "when there is a fight just play
   * what is being done live"): louder the nearer it is and the closer the camera is zoomed in.
   */
  private hearBlow(attackerId: number, landed: boolean, flight: number, at: Vec2): void {
    const loud = this.loudnessAt(at.x, at.z);
    if (loud <= 0.02 || (this.fog.enabled && !this.fog.seen(at.x, at.z))) return;
    const kind = this.world.units.get(attackerId)?.kind;
    fightSound((kind && WEAPON_OF[kind]) ?? 'club', landed, flight, loud);
  }

  /**
   * A site sounds busy only once everything it needs is there and someone is building (user:
   * "the sound of building should only play when all the resources are there and someone is
   * already doing the building").
   */
  private buildersAtWork(site: Building): boolean {
    const cost = siteCost(site);
    for (const r of RESOURCE_TYPES) if ((site.delivered[r] ?? 0) < (cost[r] ?? 0)) return false;
    for (const u of this.world.units.values())
      if (u.task.kind === 'build' && u.task.buildingId === site.id && u.task.phase === 'work') return true;
    return false;
  }

  /** How loud (0–1) a sound at (x, z) is: near the camera's focus and zoomed in close. */
  private loudnessAt(x: number, z: number): number {
    const f = this.camera.focus;
    const d = Math.hypot(x - f.x, z - f.z);
    const zoom = 1 - Math.max(0, Math.min(1, (this.camera.viewDistance - 22) / 40));
    return zoom * Math.max(0, 1 - d / 24);
  }

  /** The place under the camera: a fight, else the building at its focus. */
  private placeInView(): Place | null {
    const f = this.camera.focus;
    for (const b of this.fights)
      if (this.time - b.time < 3 && (b.x - f.x) ** 2 + (b.z - f.z) ** 2 < 14 * 14) return 'battle';
    let best: Building | null = null;
    let bestD = 12 * 12;
    for (const b of this.world.buildings.values()) {
      if (b.line) continue;
      const d = (b.pos.x - f.x) ** 2 + (b.pos.z - f.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (!best) return null;
    if (!best.complete || best.upgrade) return this.buildersAtWork(best) ? 'build' : null;
    return PLACE_OF[best.kind] ?? null;
  }

  /** Pictures of the picked buildings for the Build tab, and the style sheet that shows them. */
  private readonly pictures: BuildingPictures;
  private readonly pictureStyle = document.head.appendChild(document.createElement('style'));
  private pictureVersion = -1;
  private readonly pictured = new Set<BuildingKind>();

  /** Makes the next building picture, and adds the ready ones to the style sheet. */
  private updatePictures(): void {
    this.pictures.request(this.hudModels?.buildOffers.map((o) => o.kind) ?? []);
    this.pictures.step();
    if (this.pictures.version === this.pictureVersion) return;
    this.pictureVersion = this.pictures.version;
    const rules: string[] = [];
    for (const o of this.hudModels?.buildOffers ?? []) {
      const url = this.pictures.get(o.kind);
      if (!url || this.pictured.has(o.kind)) continue;
      this.pictured.add(o.kind);
      rules.push(`.pic-${o.kind}{background-image:url(${url})}`);
    }
    if (rules.length) this.pictureStyle.textContent += rules.join('\n');
  }

  private updateHud(dt: number): void {
    this.updatePictures();
    const units = this.selection.unitIds();
    const key = `${units.join(',')}|${this.selection.building}|${this.selection.node}|${this.input.placing}`;
    this.hudModelsAge += dt;
    if (!this.hudModels || this.hudModelsAge >= 0.2 || key !== this.hudModelsKey) {
      this.hudModelsAge = 0;
      this.hudModelsKey = key;
      this.hudModels = {
        selection: buildSelectionInfo(
          this.world,
          { units, building: this.selection.building, node: this.selection.node },
          { nodeName: (id) => this.view.nodeName(id), banner: (b) => this.bannerChoice(b) },
        ),
        buildOffers: buildOffers(this.world),
        research: researchView(this.world),
        workforce: workforceView(this.world, LOCAL_PLAYER),
        rules: rulesView(this.world, LOCAL_PLAYER),
      };
    }
    const { selection, research, workforce, rules } = this.hudModels;

    this.hud.update({
      resources: resourceReadings(this.world, this.income.perMinute(this.world.tick * TICK_SECONDS)),
      gameSeconds: this.world.tick * TICK_SECONDS,
      speed: this.loop.speed,
      effectiveSpeed: this.loop.effectiveSpeed,
      paused: this.loop.paused,
      selection,
      buildOffers: this.hudModels.buildOffers,
      placing: this.input.placing,
      placingStore: this.input.placingStoreResource,
      teamColor: this.teamHex,
      population: {
        used: populationUsed(this.world, LOCAL_PLAYER),
        cap: populationCap(this.world, LOCAL_PLAYER),
      },
      research,
      horn: {
        on: this.world.players[LOCAL_PLAYER]?.horn ?? false,
        called: this.world.players[LOCAL_PLAYER]?.called.length ?? 0,
        learned: isUnlocked(this.world, LOCAL_PLAYER, 'warHorn'),
      },
      pictures: this.pictured,
      route: this.route,
      placingInfo: this.placingInfo(),
      devInstantBuild: this.world.players[LOCAL_PLAYER]?.devInstantBuild ?? false,
      fogOn: this.fog.enabled,
      fpsOn: this.fpsMeter,
      graphics: {
        current: this.graphics,
        options: GRAPHICS_QUALITIES.map((id) => ({ id, label: QUALITY_LABELS[id] })),
      },
      townSpeed: this.townLife.speed,
      devUnlockAll: this.world.players[LOCAL_PLAYER]?.devUnlockAll ?? false,
      workforce,
      forestRules: this.world.players[LOCAL_PLAYER]?.forestRules ?? FOREST_RULES.default,
      rules,
      groups: this.groups.summary(this.world),
    });

    if (this.fpsMeter) {
      const report = this.frameStats.add(dt);
      if (report) this.hud.setFps(formatFrameReport(report));
    }
    if (this.hud.debugVisible) {
      this.fps += (1 / Math.max(dt, 1e-3) - this.fps) * 0.05;
      const info = this.ctx.renderer.info.render;
      this.hud.setDebugText(
        [
          `fps        ${this.fps.toFixed(0)}`,
          `sim ms     ${this.loop.lastSimMs.toFixed(2)}`,
          `tick       ${this.world.tick}`,
          `draw calls ${info.calls}`,
          `triangles  ${info.triangles}`,
          `units      ${this.world.units.size}`,
          `trees      ${this.world.nodes.size}`,
          ...(this.meshReportOn ? this.meshReport() : []),
        ].join('\n'),
      );
    }
  }

  /** Your arms: banner, color and symbol (New game page; the banner also on the hall's panel). */
  private arms: PlayerArms = DEFAULT_ARMS;
  /** No arms chosen yet in this browser: the New game page greets you (first launch). */
  private firstArms = false;

  /** The banner flying over the local player's halls: the chosen one with the chosen symbol. */
  private get banner(): string {
    return this.arms.flag;
  }

  /**
   * Banners (user: "make several options and the player can choose"): yours
   * is your arms' (remembered in this browser), at first the lab's Base Flag
   * pick; every other player flies a different one.
   */
  private initBanners(fallback: FlagVariant): void {
    const saved = loadArms();
    this.firstArms = saved === null;
    const arms = saved ?? DEFAULT_ARMS;
    const mine = FLAG_VARIANTS.find((f) => f.id === arms.flag) ?? fallback;
    this.arms = { ...arms, flag: mine.id };
    const others = FLAG_VARIANTS.filter((f) => f.id !== mine.id);
    this.world.players.forEach((p, i) => {
      const flag =
        p.id === LOCAL_PLAYER
          ? withSymbol(mine, this.symbol(this.arms.symbol), this.chargeStyle(this.arms))
          : others[i % Math.max(1, others.length)];
      if (flag) this.view.setFlag(this.world, p.id, flag);
    });
    this.showArmsInHud();
  }

  /** The player's colour and banner for the HUD's ornaments (pennants, crest: ui/hud.css). */
  private showArmsInHud(): void {
    const team = this.world.players[LOCAL_PLAYER]?.color ?? 0x3a6fd8;
    const root = document.documentElement.style;
    root.setProperty('--team', `#${team.toString(16).padStart(6, '0')}`);
    const flag = FLAG_VARIANTS.find((f) => f.id === this.arms.flag);
    const picture = flag
      ? bannerPicture(flag, team, this.symbol(this.arms.symbol), this.chargeStyle(this.arms))
      : '';
    if (picture) root.setProperty('--crest', `url(${picture})`);
  }

  private symbol(id: string): FlagSymbol {
    return FLAG_SYMBOLS.find((s) => s.id === id)?.id ?? 'own';
  }

  /** The symbol's color, place and size from `arms`. */
  private chargeStyle(arms: PlayerArms): ChargeStyle {
    return {
      tint: arms.symbolTint ?? undefined,
      place: SYMBOL_PLACES.find((p) => p.id === arms.symbolPlace)?.id ?? 'own',
      scale: arms.symbolSize,
      pattern: arms.pattern,
    };
  }

  /** The hall panel's banner switch: changes it now and remembers it for the next game. */
  private setBanner(id: string): void {
    const flag = FLAG_VARIANTS.find((f) => f.id === id);
    if (!flag) return;
    this.arms = { ...this.arms, flag: id };
    this.view.setFlag(
      this.world,
      LOCAL_PLAYER,
      withSymbol(flag, this.symbol(this.arms.symbol), this.chargeStyle(this.arms)),
    );
    saveArms(this.arms);
    this.showArmsInHud();
    this.hudModels = null;
  }

  /** The New game page for `arms`: the banner laid flat and the symbols on its color. */
  private armsMenu(arms: PlayerArms, first: boolean): ArmsMenu {
    const flag = FLAG_VARIANTS.find((f) => f.id === arms.flag) ?? FLAG_VARIANTS[0];
    const symbol = this.symbol(arms.symbol);
    return {
      arms,
      first,
      flags: FLAG_VARIANTS.map((f) => ({ id: f.id, name: f.name })),
      symbols: FLAG_SYMBOLS.map((s) => ({
        id: s.id,
        name: s.name,
        icon:
          s.id === 'own'
            ? flag
              ? bannerPicture(flag, arms.color, 'own', { tint: arms.symbolTint ?? undefined })
              : ''
            : symbolPicture(s.id, arms.color, arms.symbolTint ?? undefined),
      })),
      // Each pattern pictured on this banner, with no symbol so the field reads.
      patterns: [{ id: 'own', name: "The banner's own" }, ...FLAG_PATTERNS].map((f) => ({
        id: f.id,
        name: f.name,
        icon: flag ? bannerPicture(flag, arms.color, 'none', { pattern: f.id }) : '',
      })),
      places: SYMBOL_PLACES,
      preview: flag ? bannerPicture(flag, arms.color, symbol, this.chargeStyle(arms)) : '',
    };
  }

  private bannerChoice(b: Building): BannerChoice | null {
    if (b.kind !== 'townHall' || b.owner !== LOCAL_PLAYER || !b.complete) return null;
    return { options: FLAG_VARIANTS.map((f) => ({ id: f.id, name: f.name })), current: this.banner };
  }

  /** Where the camera was before research flew it to a building (restored when the panel closes). */
  private cameraBeforeResearch: { x: number; z: number; distance: number } | null = null;

  /**
   * Research shows `branch`'s topics: fly the camera to that building and
   * select it (its panel has + Learner). The instance chosen: one studying,
   * else the highest level, else the nearest. With none built, the town
   * hall. Null: back to where the camera was.
   */
  private focusResearch(branch: string | null): void {
    if (branch === null) {
      const back = this.cameraBeforeResearch;
      this.cameraBeforeResearch = null;
      if (back) this.camera.flyTo(back);
      return;
    }
    const kind = BRANCHES.find((b) => b.id === branch)?.at;
    const focus = this.camera.focus;
    const near = (b: Building): number => (b.pos.x - focus.x) ** 2 + (b.pos.z - focus.z) ** 2;
    const mine = [...this.world.buildings.values()].filter((b) => b.owner === LOCAL_PLAYER && b.complete);
    const candidates = mine
      .filter((b) => b.kind === kind)
      .sort((a, b) => b.research.length - a.research.length || b.level - a.level || near(a) - near(b));
    const target = candidates[0] ?? mine.find((b) => b.kind === 'townHall');
    if (!target) return;
    this.cameraBeforeResearch ??= { x: focus.x, z: focus.z, distance: this.camera.viewDistance };
    this.camera.flyTo(target.pos);
    this.selection.selectBuilding(target.id);
  }

  /** Shows or hides the fog of war (dev). */
  /** How fast the small town around the hall grows (dev: ?townSpeed=, the Dev tab). */
  setTownSpeed(speed: number): void {
    this.townLife.speed = speed;
  }

  /** The graphics preset (game/graphicsQuality.ts); remembered in this browser. */
  setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphics = quality;
    const q = QUALITY_SETTINGS[quality];
    const ratio = Math.min(window.devicePixelRatio, 2) * q.resolution;
    this.ctx.renderer.setPixelRatio(ratio);
    this.ctx.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.highlighter.setQuality(q.samples, q.halfFloat, ratio, this.container);
    this.view.setFarDistance(q.farEnter, q.farLeave);
    try {
      if (quality === 'high') localStorage.removeItem(GFX_KEY);
      else localStorage.setItem(GFX_KEY, quality);
    } catch {
      // Storage blocked: the choice just won't be remembered.
    }
  }

  /** Dev: draw far units in this look (`?far=<id>`) before one is picked in the lab. */
  setFarFigures(style: FarFigureStyle | null): void {
    this.view.setFarFigures(style);
  }

  /** Dev: try a HUD theme (`?hud=<id>`) before it is picked in the lab. */
  setHudTheme(id: string): void {
    const theme = HUD_THEMES.find((t) => t.id === id);
    if (theme) applyHudTheme(document.documentElement, theme);
  }

  /** Dev FPS meter in the top bar; remembered in this browser. */
  setFpsMeter(on: boolean): void {
    this.fpsMeter = on;
    this.frameStats = new FrameStats();
    this.hud.setFps(on ? '…' : null);
    try {
      if (on) localStorage.setItem(FPS_KEY, '1');
      else localStorage.removeItem(FPS_KEY);
    } catch {
      // Storage blocked: the meter just won't be remembered.
    }
  }

  setFog(on: boolean): void {
    this.fog.enabled = on;
    this.fog.update(this.world, 0, true);
  }

  /** Whether an attack hits the local player (unit or building) from someone else. */
  private attacksLocal(attackerId: EntityId, targetId: EntityId): boolean {
    const target = this.world.units.get(targetId) ?? this.world.buildings.get(targetId);
    if (!target || target.owner !== LOCAL_PLAYER) return false;
    const attacker = this.world.units.get(attackerId) ?? this.world.buildings.get(attackerId);
    return !attacker || attacker.owner !== LOCAL_PLAYER;
  }

  /** Edge arrows for alerts outside the view (pooled in the HUD). */
  private attackMarkerLook!: AttackMarkerVariant;

  /** The picked mark where soldiers were sent to attack an area. */
  private showAttackMarker(p: Vec2): void {
    this.effects.attackMarker(p, this.attackMarkerLook, getPlayer(this.world, LOCAL_PLAYER).color);
  }

  /** Opens the Help panel on `tab` (dev: ?help=). */
  openHelp(tab: HelpTab): void {
    this.goalsClock = 1;
    this.hud.help.toggle(tab);
  }

  /** Dev (lab ▶ In the game, Under Attack Alert): the alert called out every six seconds. */
  demoAlerts(): void {
    const sides = ['right', 'left', 'top'] as const;
    let n = 0;
    const fire = (): void => {
      const what = ['You are under attack!', 'Your wall is breached!', 'Under attack: losses!'][n % 3] ?? '';
      this.hud.alert(what, 'Follow the red arrow, or click it to go there', sides[n % 3]);
      n++;
    };
    setTimeout(fire, 1200);
    setInterval(fire, 6000);
  }

  /**
   * Dev (lab ▶ In the game, Attack Area Mark): every soldier of yours is sent to attack the area
   * where the nearest enemy is, as Z and a click would.
   */
  demoAttackArea(): void {
    const mine = [...this.world.units.values()].filter(
      (u) => u.owner === LOCAL_PLAYER && UNIT_DEFS[u.kind].damage > 0,
    );
    const first = mine[0];
    if (!first) return;
    let best: Vec2 | null = null;
    let bestD = Infinity;
    for (const u of this.world.units.values()) {
      if (u.owner === LOCAL_PLAYER || UNIT_DEFS[u.kind].damage <= 0) continue;
      const d = (u.pos.x - first.pos.x) ** 2 + (u.pos.z - first.pos.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { x: (u.pos.x + first.pos.x) / 2, z: (u.pos.z + first.pos.z) / 2 };
      }
    }
    const target = best ?? { x: first.pos.x + 12, z: first.pos.z };
    this.selection.selectUnits(mine.map((u) => u.id));
    this.showAttackMarker(target);
    this.camera.jumpTo(target, 26);
    this.issue({ type: 'attackMove', playerId: LOCAL_PLAYER, unitIds: mine.map((u) => u.id), target });
  }

  private updateAlertArrows(): void {
    this.alerts.update(this.world.tick * TICK_SECONDS);
    if (this.announcedAlerts.size > 32) {
      const live = new Set(this.alerts.alerts.map((a) => a.id));
      for (const id of this.announcedAlerts) if (!live.has(id)) this.announcedAlerts.delete(id);
    }
    const r = this.ctx.renderer.domElement.getBoundingClientRect();
    const arrows: AlertArrow[] = [];
    const focus = this.camera.focus;
    for (const a of this.alerts.alerts) {
      const y = terrainHeight(this.world.terrain, a.pos.x, a.pos.z) + 1;
      const v = this.tmp.set(a.pos.x, y, a.pos.z).project(this.ctx.camera);
      // Behind the camera the projection mirrors: flip it so the arrow still points the right way.
      const sx = v.z > 1 ? -v.x : v.x;
      const sy = v.z > 1 ? -v.y : v.y;
      const x = ((sx + 1) / 2) * r.width;
      const yy = ((1 - sy) / 2) * r.height;
      // Behind the camera it's off screen whatever the projection says: push it far out.
      const k = v.z > 1 ? 1e3 : 1;
      const cx = r.width / 2;
      const cy = r.height / 2;
      const edge = edgeArrow(cx + (x - cx) * k, cy + (yy - cy) * k, r.width, r.height, 48);
      if (!edge) continue;
      // A fight out of view is called out once (user, 2026-12-27: "an alert, a sound, maybe a
      // banner: under attack"); the warning notice plays the alert sound.
      if (!this.announcedAlerts.has(a.id)) {
        this.announcedAlerts.add(a.id);
        const what =
          a.kind === 'breach'
            ? 'Your wall is breached!'
            : a.kind === 'lost'
              ? 'Under attack: losses!'
              : 'You are under attack!';
        const side = Math.abs(sx) > Math.abs(sy) ? (sx < 0 ? 'left' : 'right') : sy > 0 ? 'top' : 'bottom';
        this.hud.alert(what, 'Follow the red arrow, or click it to go there', side);
      }
      const d = Math.round(Math.hypot(a.pos.x - focus.x, a.pos.z - focus.z));
      arrows.push({
        id: a.id,
        x: r.left + edge.x,
        y: r.top + edge.y,
        angle: edge.angle,
        label: `${d} m`,
        kind: a.kind,
      });
      if (arrows.length >= 4) break;
    }
    this.hud.setAlertArrows(arrows);
  }

  /**
   * First steps' "Show me" (user, 2026-12-26: "should guide him nice with things to do"): takes
   * the player to what the goal is about: the Build tab to found the town, an idle worker, the nearest tree,
   * the hall, or placing the building it asks for.
   */
  private showGoal(focus: GoalFocus): void {
    const mine = [...this.world.units.values()].filter((u) => u.owner === LOCAL_PLAYER);
    const hall = [...this.world.buildings.values()].find(
      (b) => b.owner === LOCAL_PLAYER && b.kind === 'townHall',
    );
    const worker =
      mine.find((u) => u.kind === 'worker' && u.task.kind === 'idle') ??
      mine.find((u) => u.kind === 'worker');
    switch (focus.kind) {
      case 'spot':
        // The Build tab, where the Town Hall card is (user, 2026-12-26: "a button to go right to
        // the build tab").
        this.hud.dock.show('build');
        return;
      case 'worker':
        if (!worker) return;
        this.selection.selectUnits([worker.id]);
        this.camera.jumpTo(worker.pos);
        return;
      case 'tree': {
        const from = hall?.pos ?? worker?.pos ?? this.homePosition();
        let best: { x: number; z: number } | null = null;
        let bestD = Infinity;
        for (const n of this.world.nodes.values()) {
          if (n.kind !== 'tree') continue;
          const d = (n.pos.x - from.x) ** 2 + (n.pos.z - from.z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = n.pos;
          }
        }
        if (worker) this.selection.selectUnits([worker.id]);
        if (best) {
          this.camera.jumpTo(best);
          this.effects.movePing(best);
        }
        return;
      }
      case 'hall':
        if (!hall) return;
        this.selection.selectBuilding(hall.id);
        this.camera.jumpTo(hall.pos);
        return;
      case 'build':
        this.hud.dock.show('build');
        return;
      case 'find': {
        const b = [...this.world.buildings.values()].find(
          (x) => x.owner === LOCAL_PLAYER && x.kind === focus.building,
        );
        if (!b) {
          this.hud.dock.show('build');
          return;
        }
        this.selection.selectBuilding(b.id);
        this.camera.flyTo(b.pos);
        return;
      }
      case 'idle':
        this.selectNextIdle();
        return;
      case 'tab':
        this.hud.dock.show(focus.tab);
        return;
      case 'site':
        if (!this.townSite) {
          this.hud.dock.show('build');
          return;
        }
        this.camera.flyTo(this.townSite);
        this.effects.gatherPing(this.townSite);
        return;
    }
  }

  /** Next idle villager: select it and look at it (classic RTS, the full stop key). */
  private selectNextIdle(): void {
    const idle = [...this.world.units.values()].filter(
      (u) =>
        u.owner === LOCAL_PLAYER && u.task.kind === 'idle' && UNIT_DEFS[u.kind].damage === 0 && !isInside(u),
    );
    if (idle.length === 0) return;
    this.idleCursor = (this.idleCursor + 1) % idle.length;
    const u = idle[this.idleCursor];
    if (!u) return;
    this.selection.selectUnits([u.id]);
    if (this.map.open) this.closeMap(u.pos);
    else this.camera.flyTo(u.pos);
  }

  /** A good spot for the town while founding (ui/townSite.ts), found once at the start. */
  private townSite: Vec2 | null = null;

  /** Pins the suggested town spot while no hall is placed (once placed, it is gone for good). */
  private updateSiteMarker(): void {
    const site = this.townSite;
    if (!site) return;
    const placed = [...this.world.buildings.values()].some(
      (b) => b.owner === LOCAL_PLAYER && b.kind === 'townHall',
    );
    if (placed) {
      this.townSite = null;
      this.hud.setSiteMarker(null);
      return;
    }
    const y = terrainHeight(this.world.terrain, site.x, site.z) + 4;
    this.hud.setSiteMarker(this.picker.worldToScreen(this.tmp.set(site.x, y, site.z)));
  }

  private homePosition(): { x: number; z: number } {
    const hall = [...this.world.buildings.values()].find((b) => b.owner === LOCAL_PLAYER);
    if (hall) return hall.pos;
    // Founding: no hall yet, so start over the first unit.
    const unit = [...this.world.units.values()].find((u) => u.owner === LOCAL_PLAYER);
    return unit ? unit.pos : { x: 0, z: 0 };
  }

  /** Dev: shows the debug overlay (fps, draw calls, triangles), as the backquote key does. */
  toggleDebugOverlay(detail = false): void {
    this.hud.toggleDebug();
    this.meshReportOn = detail;
  }

  /** Dev (`?debug=2`): where the visible meshes are, by group under the world, most first. */
  private meshReportOn = false;
  private meshReport(): string[] {
    const counts = new Map<string, number>();
    const walk = (o: Object3D, label: string, depth: number): void => {
      if (!o.visible) return;
      const kind = o.userData['pickKind'] as string | undefined;
      const here = kind ?? (depth <= 2 ? o.name || o.type : label);
      if ((o as Mesh).isMesh) counts.set(here, (counts.get(here) ?? 0) + 1);
      for (const c of o.children) walk(c, here, depth + 1);
    };
    walk(this.ctx.scene, 'scene', 0);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([k, n]) => `${k.slice(0, 11).padEnd(11)}${n}`);
  }

  /** First launch (no arms chosen yet): opens on the New game page to choose them. */
  greetIfNew(): void {
    if (this.firstArms) this.openGameMenu('newgame');
  }

  /** Opens the game menu (pause screen); the game is paused while it is open. */
  openGameMenu(page?: string): void {
    if (this.hud.gameMenu.isOpen) return;
    this.input.cancelPlacement();
    this.hud.dock.close();
    this.pausedBeforeMenu = this.loop.paused;
    this.loop.paused = true;
    this.camera.suspended = true;
    this.hud.gameMenu.open({
      settings: this.settings,
      graphics: this.graphics,
      graphicsOptions: GRAPHICS_QUALITIES.map((id) => ({
        id,
        label: QUALITY_LABELS[id],
        note: GRAPHICS_NOTES[id],
      })),
      fps: this.fpsMeter,
      arms: this.armsMenu(this.arms, this.firstArms),
      raids: loadRaidChoice(),
      saves: null,
    });
    if (page) this.hud.gameMenu.showPage(page);
    this.refreshSaves();
  }

  /** Reads the saves for the menu's Save and Load pages. */
  private refreshSaves(): void {
    listSaves().then(
      (list) => this.hud.gameMenu.setSaves(list),
      () => this.hud.gameMenu.setSaves([]),
    );
  }

  /**
   * Saves the game (user, 2026-12-26: "make a concept of saves in the game"): the whole world
   * (sim/save.ts), the camera and the land explored, into `id` (or a new save).
   */
  async saveGame(kind: SaveKind, id: string | null = null): Promise<void> {
    const text = saveWorld(this.world, {
      camera: this.camera.view,
      explored: this.fog.exploredCells(),
    });
    const hall = hallLevel(this.world, LOCAL_PLAYER);
    const people = [...this.world.units.values()].filter((u) => u.owner === LOCAL_PLAYER).length;
    const name = `${hall > 0 ? `Town hall ${roman(hall)}` : 'Founding'} · ${people} people`;
    try {
      await writeSave(
        {
          id: id ?? (kind === 'manual' ? `save-${Date.now()}` : kind),
          kind,
          name,
          savedAt: Date.now(),
          gameSeconds: this.world.tick * TICK_SECONDS,
        },
        text,
      );
      if (kind !== 'auto') this.hud.notify('Game saved', 'done');
    } catch {
      this.hud.notify('The game could not be saved here', 'warn');
    }
    if (this.hud.gameMenu.isOpen) this.refreshSaves();
  }

  /** Back to a loaded save's camera and explored land (main.ts, after `loadWorld`). */
  restoreSaved(extra: Record<string, unknown>): void {
    const cam = extra['camera'] as Parameters<CameraController['restoreView']>[0] | undefined;
    if (cam) this.camera.restoreView(cam);
    const explored = extra['explored'];
    if (explored instanceof Uint8Array) this.fog.restoreExplored(explored);
    this.hud.notify('Game loaded', 'done');
  }

  /** Seconds of play since the last autosave. */
  private sinceAutosave = 0;

  closeGameMenu(): void {
    this.hud.gameMenu.close();
    this.loop.paused = this.pausedBeforeMenu;
    this.camera.suspended = false;
  }

  /** Player settings from the game menu: interface and camera (remembered in this browser). */
  private applySettings(s: PlayerSettings): void {
    this.settings = s;
    setVolume(s.volume);
    setMusicVolume(s.music);
    setAmbienceVolume(s.volume);
    this.dayNight.enabled = s.dayNight || this.dayNightForced;
    saveSettings(s);
    this.hud.applySettings(s);
    this.camera.edgePan = s.edgePan;
    this.camera.panSpeed = PAN_SPEED_FACTOR[s.panSpeed];
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.hud.gameMenu.isOpen) {
      // The menu owns the keyboard: Esc steps back, F10 closes.
      if (e.code === 'Escape') this.hud.gameMenu.back();
      else if (e.code === 'F10') this.closeGameMenu();
      e.preventDefault();
      return;
    }
    if (e.code === 'F10' || (e.code === 'Escape' && this.escFree && !this.map.open)) {
      e.preventDefault();
      this.openGameMenu();
      return;
    }
    if (e.code === 'Escape' && this.hud.dock.open) {
      this.hud.dock.close();
      return;
    }
    if (e.key === 'Control') this.ctrlHeld = true;
    // Control groups: Ctrl (or Alt) + number saves, Shift adds, the number alone selects.
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    // Build open: the number places that card (B, 1 = the first building).
    if (digit && this.hud.dock.open === 'build') {
      this.hud.dock.pickBuildHotkey(Number(digit));
      return;
    }
    if (digit && !this.hud.dock.open) {
      const n = Number(digit);
      if (e.ctrlKey || e.altKey) {
        const ids = this.selection.unitIds();
        if (e.shiftKey) this.groups.add(n, ids);
        else this.groups.set(n, ids);
        e.preventDefault();
      } else {
        this.selectGroup(n);
      }
      return;
    }
    switch (e.code) {
      case 'Period':
        this.selectNextIdle();
        break;
      case 'Tab':
        e.preventDefault();
        if (this.map.open) this.closeMap();
        else this.openMap();
        break;
      case 'Space':
        this.loop.paused = !this.loop.paused;
        e.preventDefault();
        break;
      case 'Equal':
      case 'NumpadAdd':
        this.loop.faster();
        break;
      case 'Minus':
      case 'NumpadSubtract':
        this.loop.slower();
        break;
      case 'Backspace': {
        const alert = this.alerts.latest();
        if (alert) this.camera.jumpTo(alert.pos);
        break;
      }
      case 'KeyH':
        this.camera.flyTo(this.homePosition());
        this.camera.resetTilt();
        break;
      case 'F1':
        this.hud.toggleHelp();
        e.preventDefault();
        break;
      case 'F6':
        // Quick save (one slot; the Load game page lists it).
        void this.saveGame('quick');
        e.preventDefault();
        break;
      case 'Backquote':
        this.hud.toggleDebug();
        break;
      case 'KeyN':
        this.toggleNavOverlay();
        break;
      case 'KeyL': {
        // Selected scouts release their hawks.
        const scouts = [...this.selection.units].filter((id) => {
          const k = this.world.units.get(id)?.kind;
          return k === 'scout' || k === 'mountedScout';
        });
        if (scouts.length > 0) this.issue({ type: 'releaseHawk', playerId: LOCAL_PLAYER, unitIds: scouts });
        break;
      }
      case 'KeyG':
        this.toggleRoute();
        break;
      case 'KeyM': {
        // Move the selected building (pick its new spot).
        const b =
          this.selection.building === null ? undefined : this.world.buildings.get(this.selection.building);
        if (b && b.owner === LOCAL_PLAYER && moveBlocker(this.world, b) === null)
          this.input.startMove(b.id, b.kind);
        break;
      }
      case 'KeyT': {
        this.input.cancelPlacement();
        // With a research building selected, open its topics; else the last ones shown.
        const b =
          this.selection.building === null ? undefined : this.world.buildings.get(this.selection.building);
        const branch = b && b.owner === LOCAL_PLAYER ? BRANCHES.find((x) => x.at === b.kind)?.id : undefined;
        if (branch) this.hud.dock.showResearch(branch);
        else this.hud.dock.toggle('research');
        break;
      }
      case 'KeyB':
        this.input.cancelPlacement();
        this.hud.dock.toggle('build');
        break;
      case 'KeyU':
        this.input.cancelPlacement();
        this.hud.dock.toggle('rules');
        break;
      case 'KeyP':
        this.input.cancelPlacement();
        this.hud.dock.toggle('people');
        break;
    }
  }
}
