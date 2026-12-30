/** Resolves design choices into concrete catalog variants. No JSON import here (safe for the lab). */
import {
  HORSE_VARIANTS,
  type HorseVariant,
  RANCH_VARIANTS,
  type RanchVariant,
} from '../render/catalog/horses';
import {
  GATE_VARIANTS,
  type GateVariant,
  WALL_STYLES,
  type WallStyle,
  WATCHTOWER_VARIANTS,
  type WatchtowerVariant,
} from '../render/catalog/defenses';
import { MILITIA_VARIANTS, type MilitiaVariant } from '../render/catalog/militia';
import {
  type HallVariant,
  THROWING_RANGE_VARIANTS,
  TRAINING_YARD_VARIANTS,
} from '../render/catalog/militaryHalls';
import { BUILDER_VARIANTS, type BuilderVariant } from '../render/catalog/builders';
import { FALLEN_TREE_STYLES, type FallenTreeStyle } from '../render/catalog/fallenTrees';
import { RUIN_STYLES, type RuinStyle } from '../render/catalog/ruins';
import { MARKET_VARIANTS, type MarketVariant } from '../render/catalog/markets';
import { BARBARIAN_CAMP_VARIANTS, type BarbarianCampVariant } from '../render/catalog/barbarianCamps';
import { SAFE_HOUSE_VARIANTS, type SafeHouseVariant } from '../render/catalog/safeHouses';
import { WAR_TENT_VARIANTS, type WarTentVariant } from '../render/catalog/warTents';
import { MOUNTAIN_ROCK_VARIANTS, type MountainRockVariant } from '../render/catalog/mountainRocks';
import { QUARRY_VARIANTS, type QuarryVariant } from '../render/catalog/quarries';
import { CART_VARIANTS, type CartVariant } from '../render/catalog/carts';
import {
  MUSIC_SETS,
  type MusicSet,
  PLACE_SOUND_STYLES,
  type PlaceSoundStyle,
} from '../render/catalog/sounds';
import { FENCE_STYLES, type FenceStyle } from '../render/catalog/fences';
import { FORESTER_VARIANTS, type ForesterVariant } from '../render/catalog/foresters';
import { BUILDER_YARD_VARIANTS, type BuilderYardVariant } from '../render/catalog/builderYards';
import { SLEDGE_VARIANTS, type SledgeVariant } from '../render/catalog/sledges';
import { FOUNDATION_STYLES, type FoundationStyle } from '../render/catalog/foundations';
import { SCRIPTORIUM_VARIANTS, type ScriptoriumVariant } from '../render/catalog/scriptoria';
import { TRENCH_STYLES, type TrenchStyle } from '../render/catalog/trenches';
import { FLORA_STYLES, type FloraStyle } from '../render/catalog/flora';
import { GOLD_DEPOSIT_STYLES, type GoldDepositStyle } from '../render/catalog/goldDeposits';
import { MINER_VARIANTS, type MinerVariant } from '../render/catalog/miners';
import { GROUND_STYLES, type GroundStyle } from '../render/catalog/grounds';
import { MOUNTAIN_STYLES, type MountainStyle } from '../render/catalog/mountains';
import { ROAD_STYLES, type RoadStyle } from '../render/catalog/roads';
import { ROCK_STYLES, type RockStyle } from '../render/catalog/rocks';
import { WATER_STYLES, type WaterStyle } from '../render/catalog/water';
import { FLAG_VARIANTS, type FlagVariant } from '../render/catalog/flags';
import { SCOUT_VARIANTS, type ScoutVariant } from '../render/catalog/scouts';
import { FOG_STYLES, type FogStyle } from '../render/catalog/fog';
import { FAR_FIGURE_STYLES, type FarFigureStyle } from '../render/catalog/farFigures';
import { MAP_STYLES, type MapStyle } from '../render/catalog/mapStyles';
import { HUD_THEMES, type HudTheme } from '../render/catalog/hudThemes';
import { STANCE_MARK_VARIANTS, type StanceMarkVariant } from '../render/catalog/stanceMarks';
import { WAIT_ICON_VARIANTS, type WaitIconVariant } from '../render/catalog/waitIcons';
import { ALERT_BANNER_VARIANTS, type AlertBannerVariant } from '../render/catalog/alertBanners';
import { ATTACK_MARKER_VARIANTS, type AttackMarkerVariant } from '../render/catalog/attackMarkers';
import { TOPIC_ICON_VARIANTS, type TopicIconVariant } from '../render/catalog/topicIcons';
import { STUDY_DISPLAY_VARIANTS, type StudyDisplayVariant } from '../render/catalog/studyDisplays';
import { WORLD_COLORS, type WorldColors } from '../render/catalog/worldColors';
import { PEOPLE_STYLES, type PeopleStyle } from '../render/catalog/peopleStyles';
import { MOTION_STYLES, type MotionStyle } from '../render/catalog/motionSets';
import { WORLD_LIFE, type WorldLife } from '../render/catalog/worldLife';
import { COTTAGE_STYLES, type CottageStyle } from '../render/catalog/cottages';
import { HAWK_VARIANTS, type HawkVariant } from '../render/catalog/hawks';
import { STONE_DEPOSIT_STYLES, type StoneDepositStyle } from '../render/catalog/stoneDeposits';
import { STOREHOUSE_VARIANTS, type StorehouseVariant } from '../render/catalog/storehouses';
import { WAREHOUSE_VARIANTS, type WarehouseVariant } from '../render/catalog/warehouses';
import { GUILD_HALL_VARIANTS, type GuildHallVariant } from '../render/catalog/guildHalls';
import { WALLWRIGHT_VARIANTS, type WallwrightVariant } from '../render/catalog/wallwrights';
import { WOODCUTTERS_VARIANTS, type WoodcuttersVariant } from '../render/catalog/woodcutters';
import { TOWN_HALL_VARIANTS, type TownHallVariant } from '../render/catalog/townHalls';
import { TOWN_HALL_LEVEL_STYLES } from '../render/catalog/townHallLevels';
import { STOREHOUSE_LEVEL_STYLES } from '../render/catalog/storehouseLevels';
import type { LevelStyle } from '../render/catalog/levelKit';
import { TREE_STYLES, type TreeStyle } from '../render/catalog/trees';
import { WORKER_VARIANTS, type WorkerVariant } from '../render/catalog/workers';
import { WORKSHOP_VARIANTS, type WorkshopVariant } from '../render/catalog/workshops';
import { type DesignChoices, resolveVariant } from './choices';

export interface ActiveDesign {
  townHall: TownHallVariant;
  townHallLevels: LevelStyle;
  storehouseLevels: LevelStyle;
  workshop: WorkshopVariant;
  storehouse: StorehouseVariant;
  warehouse: WarehouseVariant;
  guildHall: GuildHallVariant;
  wallwright: WallwrightVariant;
  woodcutters: WoodcuttersVariant;
  forester: ForesterVariant;
  builderYard: BuilderYardVariant;
  sledge: SledgeVariant;
  militia: MilitiaVariant;
  walls: WallStyle;
  horse: HorseVariant;
  ranch: RanchVariant;
  gate: GateVariant;
  watchtower: WatchtowerVariant;
  trainingYard: HallVariant;
  throwingRange: HallVariant;
  foundations: FoundationStyle;
  scriptorium: ScriptoriumVariant;
  worker: WorkerVariant;
  miner: MinerVariant;
  builder: BuilderVariant;
  gold: GoldDepositStyle;
  trees: TreeStyle;
  fallenTrees: FallenTreeStyle;
  ruins: RuinStyle;
  market: MarketVariant;
  barbarianCamp: BarbarianCampVariant;
  safeHouse: SafeHouseVariant;
  warTent: WarTentVariant;
  mountainRock: MountainRockVariant;
  quarry: QuarryVariant;
  cart: CartVariant;
  music: MusicSet;
  placeSounds: PlaceSoundStyle;
  stone: StoneDepositStyle;
  ground: GroundStyle;
  roads: RoadStyle;
  fences: FenceStyle;
  trenches: TrenchStyle;
  mountains: MountainStyle;
  water: WaterStyle;
  rocks: RockStyle;
  flora: FloraStyle;
  fog: FogStyle;
  hawk: HawkVariant;
  scout: ScoutVariant;
  baseFlag: FlagVariant;
  /**
   * How units look from far (catalog/farFigures.ts). Null until the user
   * picks one in the lab: until then every unit keeps its full model.
   */
  farFigures: FarFigureStyle | null;
  /** The strategic map's look (catalog/mapStyles.ts); the first until one is picked. */
  strategicMap: MapStyle;
  /** The HUD's colors and panels (catalog/hudThemes.ts); Dark Oak until picked. */
  hudTheme: HudTheme;
  /** Building materials' colors and the daylight (catalog/worldColors.ts); Hearth & Timber until picked. */
  worldColors: WorldColors;
  /** Everyone's proportions (catalog/peopleStyles.ts); True to Life until picked. */
  peopleStyle: PeopleStyle;
  /** How people move (catalog/motionSets.ts); Hand-keyed until picked. */
  motion: MotionStyle;
  /** Wind and ambient life (catalog/worldLife.ts); Still until picked. */
  worldLife: WorldLife;
  /** The ordinary houses that grow up around towns (catalog/cottages.ts). */
  cottages: CottageStyle;
  /** The mark at a selected, idle soldier's feet showing a stance other than the default. */
  stanceMark: StanceMarkVariant;
  /** The sign over workers waiting for a free place. */
  waitIcon: WaitIconVariant;
  /** How a fight out of view is announced. */
  alertBanner: AlertBannerVariant;
  /** The mark where soldiers were sent to attack an area. */
  attackMarker: AttackMarkerVariant;
  /** How research topics' icons look. */
  topicIcon: TopicIconVariant;
  /** Where what is being studied shows. */
  studyDisplay: StudyDisplayVariant;
}

export function designFromChoices(choices: DesignChoices): ActiveDesign {
  const pick = (c: keyof DesignChoices['categories']) => choices.categories[c]?.selected;
  return {
    townHall: resolveVariant(TOWN_HALL_VARIANTS, pick('townHall')),
    townHallLevels: resolveVariant(TOWN_HALL_LEVEL_STYLES, pick('townHallLevels')),
    storehouseLevels: resolveVariant(STOREHOUSE_LEVEL_STYLES, pick('storehouseLevels')),
    workshop: resolveVariant(WORKSHOP_VARIANTS, pick('workshop')),
    storehouse: resolveVariant(STOREHOUSE_VARIANTS, pick('storehouse')),
    warehouse: resolveVariant(WAREHOUSE_VARIANTS, pick('warehouse')),
    guildHall: resolveVariant(GUILD_HALL_VARIANTS, pick('guildHall')),
    wallwright: resolveVariant(WALLWRIGHT_VARIANTS, pick('wallwright')),
    woodcutters: resolveVariant(WOODCUTTERS_VARIANTS, pick('woodcutters')),
    forester: resolveVariant(FORESTER_VARIANTS, pick('forester')),
    builderYard: resolveVariant(BUILDER_YARD_VARIANTS, pick('builderYard')),
    sledge: resolveVariant(SLEDGE_VARIANTS, pick('sledge')),
    militia: resolveVariant(MILITIA_VARIANTS, pick('militia')),
    walls: resolveVariant(WALL_STYLES, pick('walls')),
    horse: resolveVariant(HORSE_VARIANTS, pick('horse')),
    ranch: resolveVariant(RANCH_VARIANTS, pick('ranch')),
    gate: resolveVariant(GATE_VARIANTS, pick('gate')),
    watchtower: resolveVariant(WATCHTOWER_VARIANTS, pick('watchtower')),
    trainingYard: resolveVariant(TRAINING_YARD_VARIANTS, pick('trainingYard')),
    throwingRange: resolveVariant(THROWING_RANGE_VARIANTS, pick('throwingRange')),
    foundations: resolveVariant(FOUNDATION_STYLES, pick('foundations')),
    scriptorium: resolveVariant(SCRIPTORIUM_VARIANTS, pick('scriptorium')),
    worker: resolveVariant(WORKER_VARIANTS, pick('worker')),
    miner: resolveVariant(MINER_VARIANTS, pick('miner')),
    builder: resolveVariant(BUILDER_VARIANTS, pick('builder')),
    gold: resolveVariant(GOLD_DEPOSIT_STYLES, pick('gold')),
    trees: resolveVariant(TREE_STYLES, pick('trees')),
    fallenTrees: resolveVariant(FALLEN_TREE_STYLES, pick('fallenTrees')),
    ruins: resolveVariant(RUIN_STYLES, pick('ruins')),
    market: resolveVariant(MARKET_VARIANTS, pick('market')),
    barbarianCamp: resolveVariant(BARBARIAN_CAMP_VARIANTS, pick('barbarianCamp')),
    safeHouse: resolveVariant(SAFE_HOUSE_VARIANTS, pick('safeHouse')),
    warTent: resolveVariant(WAR_TENT_VARIANTS, pick('warTent')),
    mountainRock: resolveVariant(MOUNTAIN_ROCK_VARIANTS, pick('mountainRock')),
    quarry: resolveVariant(QUARRY_VARIANTS, pick('quarry')),
    cart: resolveVariant(CART_VARIANTS, pick('cart')),
    music: resolveVariant(MUSIC_SETS, pick('music')),
    placeSounds: resolveVariant(PLACE_SOUND_STYLES, pick('placeSounds')),
    stone: resolveVariant(STONE_DEPOSIT_STYLES, pick('stone')),
    ground: resolveVariant(GROUND_STYLES, pick('ground')),
    roads: resolveVariant(ROAD_STYLES, pick('roads')),
    fences: resolveVariant(FENCE_STYLES, pick('fences')),
    trenches: resolveVariant(TRENCH_STYLES, pick('trenches')),
    mountains: resolveVariant(MOUNTAIN_STYLES, pick('mountains')),
    water: resolveVariant(WATER_STYLES, pick('water')),
    rocks: resolveVariant(ROCK_STYLES, pick('rocks')),
    flora: resolveVariant(FLORA_STYLES, pick('flora')),
    fog: resolveVariant(FOG_STYLES, pick('fog')),
    hawk: resolveVariant(HAWK_VARIANTS, pick('hawk')),
    scout: resolveVariant(SCOUT_VARIANTS, pick('scout')),
    baseFlag: resolveVariant(FLAG_VARIANTS, pick('baseFlag')),
    farFigures: pick('farFigures') ? resolveVariant(FAR_FIGURE_STYLES, pick('farFigures')) : null,
    strategicMap: resolveVariant(MAP_STYLES, pick('strategicMap')),
    hudTheme: resolveVariant(HUD_THEMES, pick('hudTheme')),
    worldColors: resolveVariant(WORLD_COLORS, pick('worldColors')),
    peopleStyle: resolveVariant(PEOPLE_STYLES, pick('peopleStyle')),
    motion: resolveVariant(MOTION_STYLES, pick('motion')),
    worldLife: resolveVariant(WORLD_LIFE, pick('worldLife')),
    cottages: resolveVariant(COTTAGE_STYLES, pick('cottages')),
    stanceMark: resolveVariant(STANCE_MARK_VARIANTS, pick('stanceMark')),
    waitIcon: resolveVariant(WAIT_ICON_VARIANTS, pick('waitIcon')),
    alertBanner: resolveVariant(ALERT_BANNER_VARIANTS, pick('alertBanner')),
    attackMarker: resolveVariant(ATTACK_MARKER_VARIANTS, pick('attackMarker')),
    topicIcon: resolveVariant(TOPIC_ICON_VARIANTS, pick('topicIcon')),
    studyDisplay: resolveVariant(STUDY_DISPLAY_VARIANTS, pick('studyDisplay')),
  };
}
