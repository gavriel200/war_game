/**
 * Dev-only playtest helpers.
 *
 * Console handle, e.g. in the browser console:
 *   game.world.players[0].stockpile.wood = 500
 *   game.issue({ type: 'stop', playerId: 0, unitIds: [...game.world.units.keys()] })
 *   game.loop.paused = true
 *
 * URL options (combine freely):
 *   ?demo=gather   send all workers to chop the nearest tree
 *   ?demo=mine     build a mining workshop by the gold, train one worker as a
 *                  miner and send them to mine gold (the others chop wood)
 *   ?demo=roads    lay the three road types, a trench and a fence instantly, plus a road site
 *   ?demo=site     the same workshop, stopped about halfway through construction
 *   ?demo=forest   a Forester's Lodge by the forest with a forester at work
 *   ?demo=trench   a dug trench: one worker walks along inside it, one crosses it
 *   ?demo=battle   your militia (clubmen, a spearman, slingers) by the hall, raiders marching in
 *   ?raids=1       raids switched on; the first band sets out 20 s in (then every few minutes)
 *   ?raids=0       no raids (a new game has them on by default)
 *   ?stress=300    300 extra units (workers gathering, your soldiers, raiders marching in) to measure performance
 *   ?far=pawns     far units as this far-figure look (lab Far-away People; ?far=0 off)
 *   ?gfx=low       graphics preset (high | medium | low; also in the Dev tab)
 *   ?debug=1       the debug overlay (fps, draw calls, triangles; the backquote key);
 *   ?debug=2       plus where the visible meshes are (building, node, unit, batches…)
 *   ?hud=iron-slate a HUD theme (lab HUD Theme) before it is picked
 *   ?life=lively-meadow, ?colors=storybook-tiles, ?people=storybook  World Life, World Colors,
 *                  People Style options before they are picked (designWithTrials)
 *   ?map=1         open the strategic map (Tab)
 *   ?fps=1         the FPS meter in the top bar
 *   ?batch=0       draw every model part on its own (no merging; to compare performance)
 *   ?tab=research  open a tab of the command dock (build | research | people | rules | dev)
 *   ?menu=1        open the game menu (1 | settings | controls | newgame) for screenshots
 *   ?give=300      add 300 of every resource (dev cheat, applied first)
 *   ?skip=40       fast-forward 40 seconds of game time before showing
 *   ?cam=-20,12,14 point the camera at x=-20, z=12 from 14 m away
 *   ?select=hall | workshop | forester | quarry | tree | worker   select something (tree = the one being gathered)
 *   ?nav=1         show the walkability overlay (same as N)
 *   ?map=frontier  play the big map (mountains, river) instead of the starter map
 *                  (read by main.ts, since the map is chosen before the game exists)
 */
import { type ActiveDesign, designFromChoices } from '../design/design';
import { type DesignChoices, emptyChoice } from '../design/choices';
import { CATALOG } from '../render/catalog';
import { setStance } from '../sim/stances';
import { COTTAGE_STYLES } from '../render/catalog/cottages';
import { PEOPLE_STYLES } from '../render/catalog/peopleStyles';
import { MOTION_STYLES } from '../render/catalog/motionSets';
import { WORLD_COLORS } from '../render/catalog/worldColors';
import { WORLD_LIFE } from '../render/catalog/worldLife';
import { isGraphicsQuality } from './graphicsQuality';
import { FAR_FIGURE_STYLES } from '../render/catalog/farFigures';
import { setRaids } from '../sim/systems/raids';
import { addStressLoad } from '../sim/stress';
import { autoBatchStats, setAutoBatching } from '../render/batching/autoBatch';
import { enqueueCommand } from '../sim/commands';
import { type MapLayoutId, secondsToTicks, type Surface, TICK_RATE } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import { lineCells, setSurface } from '../sim/ground';
import { refund } from '../sim/storage';
import { applyTrenchCosts } from '../sim/trenches';
import { findNearestNode, type World, spawnBuilding, spawnUnit } from '../sim/world';
import { stepWorld } from '../sim/simulation';
import { type Game, LOCAL_PLAYER } from './game';

declare global {
  interface Window {
    game?: Game;
  }
}

/** The map layout asked for with `?map=`, if it names one. */
export function mapLayoutFromUrl(search: string): MapLayoutId | undefined {
  const params = new URLSearchParams(search);
  const map = params.get('layout') ?? params.get('map');
  return map === 'starter' || map === 'frontier' || map === 'highlands' ? map : undefined;
}

export function installDevTools(game: Game): void {
  window.game = game;
  (window as Window & { autoBatchStats?: typeof autoBatchStats }).autoBatchStats = autoBatchStats;
  console.warn('[dev] `game` is available in the console (world, issue, loop, selection).');
  applyUrlOptions(game, new URLSearchParams(window.location.search));
}

/** Steps until `done` (at most `maxSeconds` of game time). */
function stepUntil(world: World, done: () => boolean, maxSeconds: number): void {
  for (let i = 0; i < maxSeconds * TICK_RATE && !done(); i++) stepWorld(world);
}

/** Workshop by the gold, one miner trained and mining, the other workers chopping. */
function mineDemo(world: World, stopWhileBuilding = false): void {
  refund(world, LOCAL_PLAYER, { wood: 125 }); // the workshop and a miner's training
  const workers = [...world.units.values()].filter((u) => u.owner === LOCAL_PLAYER).map((u) => u.id);
  const [first] = workers;
  if (first === undefined) return;
  const gold = findNearestNode(world, 'gold', { x: 0, z: 0 }, Infinity);
  const site = gold
    ? { x: Math.round(gold.pos.x / 2) * 2 + 6, z: Math.round(gold.pos.z / 2) * 2 + 3 }
    : { x: -4, z: -9 };
  enqueueCommand(world, {
    type: 'placeBuilding',
    playerId: LOCAL_PLAYER,
    building: 'miningWorkshop',
    pos: site,
    unitIds: workers,
  });
  stepWorld(world);
  const workshop = [...world.buildings.values()].find((b) => b.kind === 'miningWorkshop');
  if (!workshop) return;
  if (stopWhileBuilding) {
    stepUntil(world, () => workshop.buildProgress > 220, 60);
    return;
  }
  stepUntil(world, () => workshop.complete, 60);
  enqueueCommand(world, {
    type: 'retrain',
    playerId: LOCAL_PLAYER,
    unitIds: [first],
    buildingId: workshop.id,
  });
  const tree = findNearestNode(world, 'wood', workshop.pos, Infinity);
  if (tree)
    enqueueCommand(world, {
      type: 'gather',
      playerId: LOCAL_PLAYER,
      unitIds: workers.slice(1),
      nodeId: tree.id,
    });
  stepUntil(world, () => world.units.get(first)?.kind === 'miner', 60);
  if (gold)
    enqueueCommand(world, { type: 'gather', playerId: LOCAL_PLAYER, unitIds: [first], nodeId: gold.id });
}

/** Dev: a Forester's Lodge on open ground in front of the hall, with a forester at work. */
function forestDemo(world: World): void {
  const lodge = spawnBuilding(world, 'forester', LOCAL_PLAYER, { x: 2, z: 11 });
  const worker = [...world.units.values()].find((u) => u.owner === LOCAL_PLAYER);
  if (worker)
    enqueueCommand(world, {
      type: 'tend',
      playerId: LOCAL_PLAYER,
      unitIds: [worker.id],
      buildingId: lodge.id,
    });
  stepUntil(world, () => false, 40);
}

/** Dev: your militia in front of the hall, a raider band marching on it from the east. */
function battleDemo(world: World): void {
  const kinds = ['clubman', 'clubman', 'spearman', 'slinger', 'slinger', 'javelineer'] as const;
  kinds.forEach((kind, i) =>
    spawnUnit(world, kind, LOCAL_PLAYER, { x: 8 + (i % 3) * 1.3, z: 9 + Math.floor(i / 3) * 1.4 }),
  );
  enqueueCommand(world, { type: 'devCheat', playerId: LOCAL_PLAYER, cheat: 'spawnRaiders' });
  stepUntil(world, () => false, 2);
}

/**
 * Dev (lab ▶ In the game for Stance Mark): three pairs of soldiers by the hall standing still in
 * Hold Ground (no mark), Defensive and Aggressive, all selected.
 */
function stanceDemo(game: Game): void {
  const { world } = game;
  world.players[LOCAL_PLAYER]?.techs.push('stances');
  const stances = ['hold', 'defensive', 'aggressive'] as const;
  const ids: number[] = [];
  stances.forEach((stance, i) => {
    const pair = [0, 1].map((j) =>
      spawnUnit(world, j === 0 ? 'spearman' : 'clubman', LOCAL_PLAYER, { x: 6 + i * 2.6, z: 9 + j * 1.4 }),
    );
    setStance(world, LOCAL_PLAYER, pair, stance);
    ids.push(...pair.map((u) => u.id));
  });
  game.selection.selectUnits(ids);
  game.camera.jumpTo({ x: 8.6, z: 9.7 }, 14);
}

/** Dev: a bent trench in front of the hall; one worker walks along inside it, one crosses it. */
function trenchDemo(world: World): void {
  const points = [
    { x: -4, z: 9 },
    { x: 2, z: 11 },
    { x: 9, z: 8 },
  ];
  world.players[LOCAL_PLAYER]?.techs.push('trenches');
  const player = world.players[LOCAL_PLAYER];
  if (!player) return;
  player.devInstantBuild = true;
  enqueueCommand(world, { type: 'placeLine', playerId: LOCAL_PLAYER, building: 'trench', points });
  stepWorld(world);
  stepWorld(world);
  player.devInstantBuild = false;
  const [a, b] = [...world.units.values()];
  if (a) {
    a.pos = { x: -3.3, z: 9.3 };
    a.prevPos = { ...a.pos };
    enqueueCommand(world, {
      type: 'move',
      playerId: LOCAL_PLAYER,
      unitIds: [a.id],
      target: { x: 8.2, z: 8.4 },
    });
  }
  if (b)
    enqueueCommand(world, { type: 'move', playerId: LOCAL_PLAYER, unitIds: [b.id], target: { x: 0, z: 15 } });
}

/** Dev: the three road types laid instantly (as ground), and a road site to build. */
function roadsDemo(world: World): void {
  const roads: [Surface, Vec2, Vec2][] = [
    ['dirtRoad', { x: 4, z: 6 }, { x: 18, z: 6 }],
    ['woodRoad', { x: 4, z: 9 }, { x: 18, z: 9 }],
    ['stoneRoad', { x: 4, z: 12 }, { x: 18, z: 12 }],
  ];
  for (const [surface, a, b] of roads)
    for (const idx of lineCells(world.nav, a, b, 1.6)) setSurface(world, idx, surface);
  for (const idx of lineCells(world.nav, { x: 4, z: 15 }, { x: 18, z: 15 }, 1.2))
    setSurface(world, idx, 'trench');
  world.structures.push({ kind: 'trench', owner: LOCAL_PLAYER, from: { x: 4, z: 15 }, to: { x: 18, z: 15 } });
  applyTrenchCosts(world);
  const fence = { from: { x: 4, z: 18 }, to: { x: 18, z: 18 } };
  for (const idx of lineCells(world.nav, fence.from, fence.to, 1.0)) world.nav.blockers[idx] = 1;
  world.structures.push({ kind: 'fence', owner: LOCAL_PLAYER, ...fence });
  world.players[LOCAL_PLAYER]?.techs.push('dirtRoads', 'plankRoads', 'pavedRoads');
  enqueueCommand(world, {
    type: 'placeLine',
    playerId: LOCAL_PLAYER,
    building: 'roadDirt',
    points: [
      { x: -4, z: 6 },
      { x: -4, z: 14 },
      { x: 1, z: 18 },
    ],
  });
}

function applyUrlOptions(game: Game, params: URLSearchParams): void {
  const { world } = game;

  const give = Number(params.get('give') ?? 0);
  if (give > 0) refund(world, LOCAL_PLAYER, { wood: give, stone: give, gold: give });
  if (params.get('demo') === 'mine') mineDemo(world);
  if (params.get('demo') === 'site') mineDemo(world, true);
  if (params.get('demo') === 'roads') roadsDemo(world);
  if (params.get('demo') === 'forest') forestDemo(world);
  if (params.get('demo') === 'trench') trenchDemo(world);
  if (params.get('demo') === 'battle') battleDemo(world);
  if (params.get('demo') === 'stance') stanceDemo(game);
  // Lab ▶ In the game: the picked alert sounds every few seconds; soldiers sent to attack an area.
  if (params.get('alertDemo') === '1') game.demoAlerts();
  if (params.get('attackDemo') === '1') setTimeout(() => game.demoAttackArea(), 1500);
  if (params.get('raids') === '1') {
    setRaids(world, LOCAL_PLAYER, true);
    world.raids.next = world.tick + secondsToTicks(20);
  }
  if (params.get('highlight') === '1') game.showHighlights(true);
  if (params.get('daynight') === '1') game.forceDayNight();
  if (params.get('fog') === '0') game.setFog(false);
  if (params.get('fps') === '1') game.setFpsMeter(true);
  const townSpeed = Number(params.get('townSpeed'));
  if (townSpeed > 0) game.setTownSpeed(townSpeed);
  if (params.get('debug') === '1' || params.get('debug') === '2')
    game.toggleDebugOverlay(params.get('debug') === '2');
  if (params.get('map') === '1') game.openMap();
  const hud = params.get('hud');
  if (hud) game.setHudTheme(hud);
  const gfx = params.get('gfx');
  if (isGraphicsQuality(gfx)) game.setGraphicsQuality(gfx);
  const far = params.get('far');
  if (far)
    game.setFarFigures(
      far === '0' ? null : (FAR_FIGURE_STYLES.find((s) => s.id === far) ?? FAR_FIGURE_STYLES[0] ?? null),
    );
  if (params.get('batch') === '0') setAutoBatching(false);
  const stress = Number(params.get('stress') ?? 0);
  if (stress > 0) addStressLoad(world, stress, LOCAL_PLAYER);

  if (params.get('demo') === 'gather') {
    const workers = [...world.units.values()].filter((u) => u.owner === LOCAL_PLAYER);
    const first = workers[0];
    const tree = first && findNearestNode(world, 'wood', first.pos, Infinity);
    if (tree) {
      game.issue({
        type: 'gather',
        playerId: LOCAL_PLAYER,
        unitIds: workers.map((u) => u.id),
        nodeId: tree.id,
      });
      game.selection.selectUnits(workers.map((u) => u.id));
    }
  }

  const skipSeconds = Number(params.get('skip') ?? 0);
  for (let i = 0; i < skipSeconds * TICK_RATE; i++) stepWorld(world);

  const select = params.get('select');
  if (select === 'hall') {
    const hall = [...world.buildings.values()].find((b) => b.owner === LOCAL_PLAYER);
    if (hall) game.selection.selectBuilding(hall.id);
  } else if (select === 'tree') {
    const unit = [...world.units.values()][0];
    const target = unit?.task.kind === 'gather' ? unit.task.nodeId : null;
    const tree = target ?? [...world.nodes.keys()][0];
    if (tree !== undefined) game.selection.selectNode(tree);
  } else if (select === 'forester') {
    const lodge = [...world.buildings.values()].find((b) => b.kind === 'forester');
    if (lodge) game.selection.selectBuilding(lodge.id);
  } else if (select === 'workshop') {
    const workshop = [...world.buildings.values()].find((b) => b.kind === 'miningWorkshop');
    if (workshop) game.selection.selectBuilding(workshop.id);
  } else if (select === 'quarry') {
    const quarry = [...world.buildings.values()].find((b) => b.kind === 'quarry' && b.owner === LOCAL_PLAYER);
    if (quarry) {
      game.selection.selectBuilding(quarry.id);
      game.camera.jumpTo(quarry.pos, 26);
    }
  } else if (select === 'worker') {
    const unit = [...world.units.values()].find((u) => u.owner === LOCAL_PLAYER);
    if (unit) game.selection.selectUnits([unit.id]);
  }

  if (params.get('nav') === '1') game.toggleNavOverlay();
  const tab = params.get('tab');
  // ?tab=research&sub=building opens one field's topics (screenshots of a branch).
  const sub = params.get('sub');
  if (tab === 'research' && sub) game.openResearch(sub);
  else if (tab === 'build' || tab === 'research' || tab === 'people' || tab === 'rules' || tab === 'dev')
    game.openDockTab(tab);
  // ?help=next|guide|questions|notes|controls opens the Help panel on that tab (screenshots).
  const help = params.get('help');
  if (help === 'next' || help === 'guide' || help === 'questions' || help === 'notes' || help === 'controls')
    game.openHelp(help);
  const menu = params.get('menu');
  if (menu) game.openGameMenu(menu === '1' ? undefined : menu);

  const cam = params.get('cam')?.split(',').map(Number);
  if (cam && cam.length >= 2 && cam.every(Number.isFinite)) {
    game.camera.jumpTo({ x: cam[0] ?? 0, z: cam[1] ?? 0 }, cam[2]);
  }
}

/**
 * Dev: the design with lab options tried before they are picked
 * (`?life=`, `?colors=`, `?people=`); these shape models when they are built,
 * so they apply before the game is made. Unknown ids are ignored.
 */
export function designWithTrials(design: ActiveDesign, search: string): ActiveDesign {
  const params = new URLSearchParams(search);
  const life = WORLD_LIFE.find((v) => v.id === params.get('life'));
  const colors = WORLD_COLORS.find((v) => v.id === params.get('colors'));
  const people = PEOPLE_STYLES.find((v) => v.id === params.get('people'));
  const motion = MOTION_STYLES.find((v) => v.id === params.get('motion'));
  const houses = COTTAGE_STYLES.find((v) => v.id === params.get('houses'));
  // ?try=<category>:<option id>[,…]: any lab option tried in the game (the lab's ▶ In the game).
  const categories: DesignChoices['categories'] = {};
  for (const pair of params.getAll('try').flatMap((v) => v.split(','))) {
    const [cat, id] = pair.split(':');
    const info = CATALOG.find((c) => c.id === cat);
    if (info && id) categories[info.id] = { ...emptyChoice(), selected: id };
  }
  const tried = designFromChoices({ version: 1, categories });
  const overrides: Partial<ActiveDesign> = {};
  for (const key of Object.keys(categories))
    if (key in tried) Object.assign(overrides, { [key]: tried[key as keyof ActiveDesign] });
  return {
    ...design,
    ...overrides,
    ...(life ? { worldLife: life } : {}),
    ...(colors ? { worldColors: colors } : {}),
    ...(people ? { peopleStyle: people } : {}),
    ...(motion ? { motion } : {}),
    ...(houses ? { cottages: houses } : {}),
  };
}
