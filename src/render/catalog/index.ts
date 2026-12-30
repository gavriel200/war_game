/** Registry of all catalog categories, in the order the Design Lab shows them. */
import { HORSE_VARIANTS, RANCH_VARIANTS } from './horses';
import { GATE_VARIANTS, WALL_STYLES, WATCHTOWER_VARIANTS } from './defenses';
import { MILITIA_VARIANTS } from './militia';
import { THROWING_RANGE_VARIANTS, TRAINING_YARD_VARIANTS } from './militaryHalls';
import { BUILDER_VARIANTS } from './builders';
import { FALLEN_TREE_STYLES } from './fallenTrees';
import { RUIN_STYLES } from './ruins';
import { MARKET_VARIANTS } from './markets';
import { BARBARIAN_CAMP_VARIANTS } from './barbarianCamps';
import { SAFE_HOUSE_VARIANTS } from './safeHouses';
import { WAR_TENT_VARIANTS } from './warTents';
import { MOUNTAIN_ROCK_VARIANTS } from './mountainRocks';
import { QUARRY_VARIANTS } from './quarries';
import { ARCHER_VARIANTS, BAGPIPER_VARIANTS, BANNER_BEARER_VARIANTS, SHIELD_LOOK_VARIANTS } from './newUnits';
import { CART_VARIANTS } from './carts';
import { MUSIC_SETS, PLACE_SOUND_STYLES } from './sounds';
import { FENCE_STYLES } from './fences';
import { FORESTER_VARIANTS } from './foresters';
import { BUILDER_YARD_VARIANTS } from './builderYards';
import { SLEDGE_VARIANTS } from './sledges';
import { FOUNDATION_STYLES } from './foundations';
import { SCRIPTORIUM_VARIANTS } from './scriptoria';
import { TRENCH_STYLES } from './trenches';
import { FLORA_STYLES } from './flora';
import { GOLD_DEPOSIT_STYLES } from './goldDeposits';
import { MINER_VARIANTS } from './miners';
import { GROUND_STYLES } from './grounds';
import { MOUNTAIN_STYLES } from './mountains';
import { ROAD_STYLES } from './roads';
import { ROCK_STYLES } from './rocks';
import { WATER_STYLES } from './water';
import { FLAG_VARIANTS } from './flags';
import { SCOUT_VARIANTS } from './scouts';
import { FOG_STYLES } from './fog';
import { WORLD_COLORS } from './worldColors';
import { PEOPLE_STYLES } from './peopleStyles';
import { MOTION_STYLES } from './motionSets';
import { WORLD_LIFE } from './worldLife';
import { COTTAGE_STYLES } from './cottages';
import { FAR_FIGURE_STYLES } from './farFigures';
import { MAP_STYLES } from './mapStyles';
import { HUD_THEMES } from './hudThemes';
import { HAWK_VARIANTS } from './hawks';
import { STONE_DEPOSIT_STYLES } from './stoneDeposits';
import { STOREHOUSE_VARIANTS } from './storehouses';
import { WAREHOUSE_VARIANTS } from './warehouses';
import { GUILD_HALL_VARIANTS } from './guildHalls';
import { WALLWRIGHT_VARIANTS } from './wallwrights';
import { WOODCUTTERS_VARIANTS } from './woodcutters';
import { STOREHOUSE_LEVEL_STYLES } from './storehouseLevels';
import { TOWN_HALL_LEVEL_STYLES } from './townHallLevels';
import { TOWN_HALL_VARIANTS } from './townHalls';
import { TREE_STYLES } from './trees';
import type { CatalogCategory, MediaKind, VariantMeta } from './types';
import { STANCE_MARK_VARIANTS } from './stanceMarks';
import { WAIT_ICON_VARIANTS } from './waitIcons';
import { TOPIC_ICON_VARIANTS } from './topicIcons';
import { STUDY_DISPLAY_VARIANTS } from './studyDisplays';
import { ALERT_BANNER_VARIANTS } from './alertBanners';
import { ATTACK_MARKER_VARIANTS } from './attackMarkers';
import { WORKER_VARIANTS } from './workers';
import { WORKSHOP_VARIANTS } from './workshops';

export interface CategoryInfo {
  readonly id: CatalogCategory;
  readonly label: string;
  readonly description: string;
  readonly variants: readonly VariantMeta[];
  /** What the cards show (a 3D model when not set); see MediaKind. */
  readonly media?: MediaKind;
  /** The real game with an option tried, opened in the lab: `{id}` becomes the option's id. */
  readonly live?: string;
}

export const CATALOG: readonly CategoryInfo[] = [
  {
    id: 'townHall',
    label: 'Town Hall',
    description: 'Your first base building (level 1). Workers bring resources here.',
    variants: TOWN_HALL_VARIANTS,
  },
  {
    id: 'townHallLevels',
    label: 'Town Hall Growth',
    description:
      'How your hall grows with its upgrades. Left to right: level I, II, III (five levels on the Stone Rising · Watchtower: wood first, then stone). Level I keeps a staked plot to grow into; every few seconds the level I hall shows its upgrade under way (scaffolding).',
    variants: TOWN_HALL_LEVEL_STYLES,
  },
  {
    id: 'workshop',
    label: 'Mining Workshop',
    description: 'Built with wood. Workers train here to become miners; miners drop off stone and gold.',
    variants: WORKSHOP_VARIANTS,
  },
  {
    id: 'storehouse',
    label: 'Storehouse',
    description: 'Extra storage for chosen resources. Stored goods show as piles that grow.',
    variants: STOREHOUSE_VARIANTS,
  },
  {
    id: 'storehouseLevels',
    label: 'Storehouse Growth',
    description:
      'How a store looks after Storehouse Upgrades (II) and Great Storehouses (III). Left to right: level I, II, III; the level I store shows an upgrade under way every few seconds.',
    variants: STOREHOUSE_LEVEL_STYLES,
  },
  {
    id: 'forester',
    label: "Forester's Lodge",
    description:
      'The forester plants saplings around the lodge and tends the trees nearby so they grow faster.',
    variants: FORESTER_VARIANTS,
  },
  {
    id: 'builderYard',
    label: "Builder's Yard",
    description:
      'New: where building is studied (better levels for every building, fences, roads) and builders are trained. Timber, a hoist and tools.',
    variants: BUILDER_YARD_VARIANTS,
  },
  {
    id: 'scriptorium',
    label: 'Scriptorium',
    description:
      'A house of learning where scholars study more topics alongside the town hall. Towers (rounds 2 and 3) grow a storey with each level, left to right I, II, III; round 3 also turns from timber to stone. Round 4: houses of science in five levels (timber I–III, then stone), each level adding an instrument: sundials, armillary spheres, telescopes, a still, a dome.',
    variants: SCRIPTORIUM_VARIANTS,
  },
  {
    id: 'foundations',
    label: 'Building Grounds',
    description: 'The ground under and around every building: the yard it stands on.',
    variants: FOUNDATION_STYLES,
  },
  {
    id: 'worker',
    label: 'Workers',
    description: 'The villagers who chop wood and build. Try the animation buttons.',
    variants: WORKER_VARIANTS,
  },
  {
    id: 'sledge',
    label: 'Sledges',
    description:
      'New: once Sledges are researched, workers are fitted with one at the town hall and drag it behind: it carries nearly twice a load by hand (14 instead of 8). Shown empty and with logs, stones and gold.',
    variants: SLEDGE_VARIANTS,
  },
  {
    id: 'horse',
    label: 'Horses',
    description:
      'New: the horse used everywhere: wild herds, ranch paddocks, pack horses and under riders. Shown walking, standing, with packs, and with a rider.',
    variants: HORSE_VARIANTS,
  },
  {
    id: 'guildHall',
    label: "Workers' Guild",
    description:
      "New: the workers' own research hall (walking, carrying, sledges and carts, toughness). Left to right: levels I–V, with the tools of the trade out front.",
    variants: GUILD_HALL_VARIANTS,
  },
  {
    id: 'wallwright',
    label: "Wallwright's Yard",
    description:
      "New: the defenses building. Fences and walls, gates, trenches and watchtowers are studied here now (they were at the Builder's Yard). Five levels each, wood first.",
    variants: WALLWRIGHT_VARIANTS,
  },
  {
    id: 'woodcutters',
    label: "Woodcutters' Hall",
    description:
      "New: woodcutting research (sharp axes, felling saws, sawpits) moves here from the Forester's Lodge, which now only tends the woods. Left to right: levels I-V, wood first.",
    variants: WOODCUTTERS_VARIANTS,
  },
  {
    id: 'warehouse',
    label: 'General Storage',
    description:
      'New (researched: General Storage): one storage for wood, stone and gold together. Left to right: levels I–V, with goods piled as it fills (each kind gets its share of the piles).',
    variants: WAREHOUSE_VARIANTS,
  },
  {
    id: 'ranch',
    label: 'Horse Ranch',
    description:
      'New: a wrangler catches wild horses and brings them here; horses breed. Shown with six horses kept.',
    variants: RANCH_VARIANTS,
  },
  {
    id: 'walls',
    label: 'Wall Levels',
    description:
      'New: walls above your fence (tier I), left to right: II palisade, III with a wall-walk, IV on a stone footing (Masonry), V stone (Stonecraft). Each is laid over the one before at half price.',
    variants: WALL_STYLES,
  },
  {
    id: 'gate',
    label: 'Gates',
    description: 'New: placed over a wall, your people walk through. Shown in a palisade.',
    variants: GATE_VARIANTS,
  },
  {
    id: 'watchtower',
    label: 'Watchtowers',
    description:
      'New: throwers posted inside shoot from the top and reach further. Left to right: levels I–V, taller each time (and one more thrower), timber then stone.',
    variants: WATCHTOWER_VARIANTS,
  },
  {
    id: 'militia',
    label: 'Militia',
    description:
      'New: your first soldiers, one look for all four. Left to right: clubman and spearman (Training Yard), slinger and javelineer (Throwing Range).',
    variants: MILITIA_VARIANTS,
  },
  {
    id: 'trainingYard',
    label: 'Training Yard',
    description: 'New: trains clubmen and spearmen; soldiers drill here to fight better.',
    variants: TRAINING_YARD_VARIANTS,
  },
  {
    id: 'throwingRange',
    label: 'Throwing Range',
    description: 'New: militia sent here come out slingers or javelineers; throwers drill here.',
    variants: THROWING_RANGE_VARIANTS,
  },
  {
    id: 'miner',
    label: 'Miners',
    description: 'Workers trained at the mining workshop. They mine stone and gold with a pickaxe.',
    variants: MINER_VARIANTS,
  },
  {
    id: 'builder',
    label: 'Builders',
    description: 'Researched specialists from the town hall. They build with a hammer and haul materials.',
    variants: BUILDER_VARIANTS,
  },
  {
    id: 'scout',
    label: 'Scouts',
    description: 'New: light, fast lookouts from the town hall who see far and push back the fog of war.',
    variants: SCOUT_VARIANTS,
  },
  {
    id: 'hawk',
    label: 'Scout Hawk',
    description:
      'New: after Falconry a scout can release its hawk. It circles overhead while the scout stands still and sees much further.',
    variants: HAWK_VARIANTS,
  },
  {
    id: 'trees',
    label: 'Trees',
    description: 'Forest style. Each style mixes a few species.',
    variants: TREE_STYLES,
  },
  {
    id: 'fallenTrees',
    label: 'Fallen Trees',
    description:
      'A felled tree lies on the ground until its wood is carried off. Woodcutters clear fallen trees before cutting more.',
    variants: FALLEN_TREE_STYLES,
  },
  {
    id: 'ruins',
    label: 'Ruins',
    description:
      'New (your note: "a destroyed building leaves a ruin that shows what stood there"): what a building destroyed in battle leaves on its ground until it is rebuilt or weathers away (15 min). Its shape, stone or timber by what it was, and its trade sign. Left to right: a storehouse, a stone barracks yard, a watchtower.',
    variants: RUIN_STYLES,
  },
  {
    id: 'market',
    label: 'Market',
    description:
      'New, for trade between towns (docs/plans/rivals-diplomacy.md): where offers are posted and trade carts load. Not in the game yet: pick its look first.',
    variants: MARKET_VARIANTS,
  },
  {
    id: 'barbarianCamp',
    label: 'Barbarian Camp',
    description:
      'New (your note: barbarians "that don’t really build much: a small base, they gather stuff, they sometimes attack, and you get a bonus from killing them and taking their stored resources"): the small camps round the map where they keep their plunder. The heap grows with what a camp holds; burn it for a bounty and its goods.',
    variants: BARBARIAN_CAMP_VARIANTS,
  },
  {
    id: 'safeHouse',
    label: 'Safe House',
    description:
      'A shelter the bell sends villagers to (12; upgraded 20, then 30). Round 2 (your note: "add some evolutions to it and make it more distinct and understandable that it’s this"): levels I, II, III left to right, the last with people inside; all share the shelter sign over the door (a house with three people, lanterns). Round 1 (no levels): empty and sheltering. Until you pick, Stone Strongroom stands in the game.',
    variants: SAFE_HOUSE_VARIANTS,
  },
  {
    id: 'warTent',
    label: 'War Tent',
    description:
      'Where tactics are researched: the alarm bell, the war horn, every formation. Round 2, War Camp (your note on Command Pavilion: evolutions, bigger, one thing that makes it distinct, better details): levels I–V left to right, on a bigger plot. Round 1 (no levels): one model at every level. Until you pick, the first option stands in the game.',
    variants: WAR_TENT_VARIANTS,
  },
  {
    id: 'mountainRock',
    label: 'Mountain Rock',
    description:
      'New (your answers: a huge source of stone on the hills, 5,000 stone, mined at half speed by up to 8 miners, 2–4 on a map). Each is shown in four stages left to right as it is mined (whole, three quarters, half, nearly gone), eight miners at the first for scale.',
    variants: MOUNTAIN_ROCK_VARIANTS,
  },
  {
    id: 'quarry',
    label: 'Quarry',
    description:
      'Round 1, updated (your note: built more into the rock, people only while miners work, the rocks shown in the mountains): each yard runs into the rock on cut benches; the cards show three yards at a real mountain’s foot, the first idle (no miners, no people). From your answers: a small yard at the Mountain Rock’s foot with a crane, sledges and a shed; miners drop stone there and it stays until workers or carts take it to town). The stacks of cut stone grow with what the yard holds. Made by the rules from all your lab notes: one signature piece each, room to breathe, working people, your colour on cloth, no flags. Until you pick, Jib Crane Yard stands in the game.',
    variants: QUARRY_VARIANTS,
    live: '/?scenario=quarry&select=quarry&try=quarry:{id}',
  },
  {
    id: 'archer',
    label: 'Archer',
    media: 'moment',
    description:
      'New unit (your answers: retrained from slingers; every look has a tall bow nearly their height and a quiver of white-fletched arrows). Each card: shooting, the high area volley, walking and at ease, side by side and labelled. Not in the game yet: the unit comes once you pick.',
    variants: ARCHER_VARIANTS,
  },
  {
    id: 'bannerBearer',
    label: 'Banner Bearer',
    media: 'moment',
    description:
      'New unit (your answers: one per War Tent level, +10 % hits for soldiers round them; Rally brings everyone back to them). Each card: holding it planted, walking with it, waving it to rally, raising and planting it; the cloth ripples.',
    variants: BANNER_BEARER_VARIANTS,
  },
  {
    id: 'bagpiper',
    label: 'Bagpiper',
    media: 'moment',
    description:
      'New unit (your answers: everyone within about 10 m moves 10 % faster, workers too). Round 2: pipers in kilts, the pipes joined, hands still on the chanter; playing and marching.',
    variants: BAGPIPER_VARIANTS,
  },
  {
    id: 'shieldMen',
    label: 'Shield Carriers',
    media: 'moment',
    description:
      'Spearmen and clubmen with a shield, another choice next to the plain ones (your answers: dearer and slower to train; plain ones faster with less health). Each card: a shield spearman and a shield clubman on guard, striking over the rim, beside a plain one for comparison.',
    variants: SHIELD_LOOK_VARIANTS,
  },
  {
    id: 'cart',
    label: 'Cart',
    description:
      'New (your answers: pulled by people, 200 of anything; with horses after research, 400 and twice as fast; it can be attacked and spills its goods; it carries what a new town needs). Each card shows it empty pulled by two people, then with a mixed load (wood at the back, stone, gold sacks at the front), then full of logs behind two horses.',
    variants: CART_VARIANTS,
  },
  {
    id: 'stanceMark',
    label: 'Stance Mark',
    description:
      'New (your answer: "a small mark at their feet when selected… by default nothing, only if they are standing still and have one of the stances on"). Hold Ground is the default and shows nothing; Defensive shows a shield sign, Aggressive a sword. Each card: Hold, Defensive, Aggressive left to right, selected. ▶ In the game shows soldiers in each stance.',
    variants: STANCE_MARK_VARIANTS,
    live: '/?start=settled&demo=stance&try=stanceMark:{id}',
  },
  {
    id: 'attackMarker',
    label: 'Attack Area Mark',
    description:
      'New (your note on Attack area: "show examples in the lab"). Each card plays the order as a short moment: the spot is clicked (Z, or Attack in the panel, then a click), the mark appears, the soldiers march there in formation and fight the raiders they meet. The options are the mark left on the ground. ▶ In the game gives the order for real.',
    variants: ATTACK_MARKER_VARIANTS,
    media: 'moment',
    live: '/?start=settled&demo=battle&attackDemo=1&try=attackMarker:{id}',
  },
  {
    id: 'alertBanner',
    label: 'Under Attack Alert',
    description:
      'New (your note: "show examples in the lab"). How a fight out of view is announced, on top of the red edge arrow and the minimap mark. Each card plays it over a mock of the game screen every few seconds. ▶ In the game sounds it for real (with the warning sound).',
    variants: ALERT_BANNER_VARIANTS,
    media: 'flat',
    live: '/?scenario=militia&alertDemo=1&try=alertBanner:{id}',
  },
  {
    id: 'topicIcon',
    label: 'Topic Icons',
    description:
      'New (your playtest note: "add icon to everything that can be researched and then its icon when researching it"). Every research topic gets a picture, framed in its field’s color. Each card shows all 67 topics in that look and, big, the states: open, being studied (filling), paused (no one studying it: a pause badge, it stays where it stopped), done, locked.',
    variants: TOPIC_ICON_VARIANTS,
    media: 'flat',
  },
  {
    id: 'studyDisplay',
    label: 'Study Display',
    description:
      'New (your playtest note: "it should be visible if there is something being studied, what, and how long it will take"). Where the game shows each topic being studied, where, how far along and how long is left (or paused). Each card is a mock of the game screen with three studies going: one paused.',
    variants: STUDY_DISPLAY_VARIANTS,
    media: 'flat',
  },
  {
    id: 'waitIcon',
    label: 'Waiting Sign',
    description:
      'New (your note: "show several options in the lab, I\'ll choose there"). The sign over a worker waiting for a free tree or place, seen even when not selected. Each card shows it big and over a small crowd at a tree, at game size.',
    variants: WAIT_ICON_VARIANTS,
    media: 'flat',
  },
  {
    id: 'music',
    label: 'Music',
    media: 'sound',
    description:
      'Your note: "the music is amazing… add event music: on war we switch music". Each card lists every track of its set by mood (Peace: what plays now; War: when fighting comes near your town; Victory; Defeat): press ▶ on any track, click its bar to jump, or ⇄ to hear the change from calm to war as in the game. All CC0 (credits in public/music/CREDITS.md).',
    variants: MUSIC_SETS,
  },
  {
    id: 'placeSounds',
    label: 'Place Sounds',
    media: 'sound',
    description:
      'Your note: "add ambient sounds when zooming into specific places: town hall, workplaces, work yards, fighting, each its own". Close in on a place in the game and hear it. On each card, click a place to loop it (again to stop); the bar moves while it sounds. Real CC0 recordings (credits in public/sounds/CREDITS.md).',
    variants: PLACE_SOUND_STYLES,
  },
  {
    id: 'stone',
    label: 'Stone Deposits',
    description: 'Stone resource nodes (quarrying comes later). Must read as "resource" at a glance.',
    variants: STONE_DEPOSIT_STYLES,
  },
  {
    id: 'gold',
    label: 'Gold Deposits',
    description: 'Rock with gold in it, mined by miners. Must read as "gold" at a glance.',
    variants: GOLD_DEPOSIT_STYLES,
  },
  {
    id: 'ground',
    label: 'Ground',
    description: 'Terrain colors: grass, dirt and rock.',
    variants: GROUND_STYLES,
  },
  {
    id: 'roads',
    label: 'Roads & Paths',
    description: 'How worn paths and the dirt, plank and stone roads are painted on the ground.',
    variants: ROAD_STYLES,
  },
  {
    id: 'trenches',
    label: 'Trenches',
    description: 'Dug trenches: how their walls and floor look. Slow to cross, units climb down and up.',
    variants: TRENCH_STYLES,
  },
  {
    id: 'fences',
    label: 'Fences',
    description: 'Wooden fences laid as lines. Nobody walks through them.',
    variants: FENCE_STYLES,
  },
  {
    id: 'mountains',
    label: 'Mountains',
    description: 'How mountain rock, cliffs and peaks look (snow, strata, moss).',
    variants: MOUNTAIN_STYLES,
  },
  {
    id: 'water',
    label: 'Water',
    description: 'River water: color by depth, shore foam and ripples. Fords are the light shallow parts.',
    variants: WATER_STYLES,
  },
  {
    id: 'worldColors',
    label: 'World Colors',
    description:
      'New (from your reference art): one pick recolors every building at once (roofs, timber, plaster, thatch, stone) and sets the daylight. The preview is a small town in the models you picked.',
    variants: WORLD_COLORS,
  },
  {
    id: 'peopleStyle',
    label: 'People Style',
    description:
      'New (from your reference art): one pick proportions everyone (head, hands, overall size), so jobs and soldiers read at play zoom. The preview lines up your picked people beside a storehouse for scale.',
    variants: PEOPLE_STYLES,
  },
  {
    id: 'motion',
    label: 'Animation',
    description:
      'New (your note: "most important, better animations"): how everyone moves. Hand-keyed is ours; Motion Library plays motion-captured style clips (free, CC0) on our own skeleton. The preview shows your people walking, carrying, chopping, building, watering, picking up, resting and fighting, on a loop.',
    variants: MOTION_STYLES,
  },
  {
    id: 'worldLife',
    label: 'World Life',
    description:
      'New (your notes on World Colors and the ground): wind in the grass, bushes and trees, birds overhead, butterflies and drifting pollen around the view. The preview is a meadow corner with trees and a cottage.',
    variants: WORLD_LIFE,
  },
  {
    id: 'cottages',
    label: 'Town Houses',
    description:
      'New (your note: "small normal houses built with time around the buildings and along paths"): ordinary homes that grow up around every town, more as it grows, better with each town hall level. Cosmetic: nobody walks around them. Left to right: tiers 1-4.',
    variants: COTTAGE_STYLES,
  },
  {
    id: 'fog',
    label: 'Fog of War',
    description:
      'New: how land out of sight is veiled. Never-seen land is thickly covered; explored land out of sight is dimmed; around your units it is clear.',
    variants: FOG_STYLES,
  },
  {
    id: 'baseFlag',
    label: 'Base Flag',
    description:
      'The standard by the town hall that marks your base. #1 is the one the hall had; the new ones are cloth that sways, tall enough to clear the roof.',
    variants: FLAG_VARIANTS,
  },
  {
    id: 'farFigures',
    label: 'Far-away People',
    description:
      'New (for speed): what people turn into when the camera is far from them (past ~55 m, about 25 px tall). Each is one tiny shape drawn for a whole crowd at once, so hundreds of units cost a few draws. The full models stay up close; until you pick one, they are used at every distance.',
    variants: FAR_FIGURE_STYLES,
  },
  {
    id: 'strategicMap',
    label: 'Strategic Map',
    description:
      "New: zoom all the way out (or press Tab) and the land becomes a flat map you can command from: pan, select, right-click orders. This is how that map is painted. The 3D scene isn't drawn while it is open, so it is also the fastest view.",
    variants: MAP_STYLES,
  },
  {
    id: 'hudTheme',
    label: 'HUD Theme',
    media: 'flat',
    live: '/?hud={id}&scenario=hall3&select=hall',
    description:
      'New: the colors and panels of the whole game interface (top bar, selection panel, menus, tooltips). The layout and the new selection panel (live portrait, health bar, orders with hotkeys, group chips) are the same in all. Inspect one to try it in the game.',
    variants: HUD_THEMES,
  },
  {
    id: 'rocks',
    label: 'Rocks',
    description: 'Stones scattered across the landscape.',
    variants: ROCK_STYLES,
  },
  {
    id: 'flora',
    label: 'Grass & Flowers',
    description: 'Grass tufts, flowers and small plants on the ground.',
    variants: FLORA_STYLES,
  },
];

export function categoryInfo(id: CatalogCategory): CategoryInfo {
  const info = CATALOG.find((c) => c.id === id);
  if (!info) throw new Error(`Unknown catalog category: ${id}`);
  return info;
}
