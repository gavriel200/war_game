/**
 * Builds a small 3D showcase scene for one catalog variant: the model on a
 * round stand of grass, lit like the game, with a camera framing it.
 */
import { HORSE_VARIANTS, type HorseModel, RANCH_VARIANTS } from '../render/catalog/horses';
import { GATE_VARIANTS, WALL_STYLES, WATCHTOWER_VARIANTS } from '../render/catalog/defenses';
import { GEAR_TIERS, MILITIA_KINDS, MILITIA_VARIANTS, type MilitiaKind } from '../render/catalog/militia';
import { THROWING_RANGE_VARIANTS, TRAINING_YARD_VARIANTS } from '../render/catalog/militaryHalls';
import {
  Box3,
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  Sphere,
  Vector3,
} from 'three';
import { resolveVariant } from '../design/choices';
import type { ActiveDesign } from '../design/design';
import { FALLEN_TREE_STYLES, type FallenTreeStyle } from '../render/catalog/fallenTrees';
import { RUIN_STYLES } from '../render/catalog/ruins';
import { MARKET_VARIANTS } from '../render/catalog/markets';
import { BARBARIAN_CAMP_VARIANTS } from '../render/catalog/barbarianCamps';
import { SAFE_HOUSE_VARIANTS } from '../render/catalog/safeHouses';
import { WAR_TENT_VARIANTS } from '../render/catalog/warTents';
import {
  BIG_STONE_IDS,
  FACE_CUT,
  MOUNTAIN_ROCK_VARIANTS,
  type MountainRockVariant,
} from '../render/catalog/mountainRocks';
import { QUARRY_VARIANTS, type QuarryVariant } from '../render/catalog/quarries';
import {
  ARCHER_VARIANTS,
  BAGPIPER_VARIANTS,
  BANNER_BEARER_VARIANTS,
  SHIELD_LOOK_VARIANTS,
  haulPose,
  reach,
  type UnitLookModel,
} from '../render/catalog/newUnits';
import { STANCE_MARK_VARIANTS } from '../render/catalog/stanceMarks';
import { ATTACK_MARKER_VARIANTS, type AttackMarkerVariant } from '../render/catalog/attackMarkers';
import { SelectionRing } from '../render/views/selectionRing';
import { CART_VARIANTS, type CartModel } from '../render/catalog/carts';
import { MUSIC_SETS, PLACE_SOUND_STYLES } from '../render/catalog/sounds';
import { FENCE_STYLES } from '../render/catalog/fences';
import { FORESTER_VARIANTS } from '../render/catalog/foresters';
import { BUILDER_YARD_VARIANTS } from '../render/catalog/builderYards';
import { SLEDGE_VARIANTS, type SledgeModel } from '../render/catalog/sledges';
import { FOUNDATION_STYLES } from '../render/catalog/foundations';
import { SCRIPTORIUM_VARIANTS } from '../render/catalog/scriptoria';
import { footprintBox } from '../render/views/foundation';
import { HallDrill } from '../render/views/hallDrill';
import { TreeView } from '../render/views/treeView';
import { TrenchesView } from '../render/trenchesView';
import { spawnResourceNode } from '../sim/world';
import { FOREST } from '../sim/config';
import { createMissileMesh, placeMissile } from '../render/effects';
import { flatMaterial } from '../render/models/modelKit';
import { TRENCH_STYLES, type TrenchStyle } from '../render/catalog/trenches';
import { applyGroundDip } from '../render/terrainDip';
import { terrainDipAt, TRENCH_DEPTH } from '../render/groundDip';
import { FLORA_STYLES } from '../render/catalog/flora';
import { GOLD_DEPOSIT_STYLES, GOLD_MATERIAL, type GoldDepositStyle } from '../render/catalog/goldDeposits';
import { BUILDER_VARIANTS } from '../render/catalog/builders';
import { MINER_VARIANTS } from '../render/catalog/miners';
import { WORKSHOP_VARIANTS } from '../render/catalog/workshops';
import { STOREHOUSE_VARIANTS } from '../render/catalog/storehouses';
import { WAREHOUSE_VARIANTS } from '../render/catalog/warehouses';
import { GUILD_HALL_VARIANTS } from '../render/catalog/guildHalls';
import { GROUND_STYLES } from '../render/catalog/grounds';
import { MOUNTAIN_STYLES, type MountainStyle } from '../render/catalog/mountains';
import { ROAD_STYLES } from '../render/catalog/roads';
import { GroundOverlay } from '../render/groundOverlay';
import type { Surface } from '../sim/config';
import type { Vec2 } from '../sim/core/vec2';
import { lineCells, setSurface } from '../sim/ground';
import { createWorld } from '../sim/world';
import { ROCK_STYLES } from '../render/catalog/rocks';
import { WATER_STYLES, type WaterStyle } from '../render/catalog/water';
import { FLAG_VARIANTS } from '../render/catalog/flags';
import { HALL_FLAG_SPOT } from '../render/catalog/townHallLevels';
import { SCOUT_VARIANTS } from '../render/catalog/scouts';
import { FAR_FIGURE_STYLES, FAR_ROLES } from '../render/catalog/farFigures';
import { MAP_STYLES } from '../render/catalog/mapStyles';
import { SAMPLE_TECHS_BY_LEVEL, WALLWRIGHT_VARIANTS } from '../render/catalog/wallwrights';
import { WOODCUTTERS_VARIANTS } from '../render/catalog/woodcutters';
import { MapPainter } from '../ui/mapPainter';
import { addHerds, createStartingScenario } from '../sim/scenario';
import { addEnemyVillage } from '../sim/systems/raids';
import { animateHawk, HAWK_VARIANTS, keepOnFist, seatOnFist } from '../render/catalog/hawks';
import { FOG_STYLES, type FogStyle } from '../render/catalog/fog';
import { createFogVeil, FogOfWar, updateFogVeil } from '../render/fogOfWar';
import { WaterView } from '../render/waterView';
import { STONE_DEPOSIT_STYLES, type StoneDepositStyle } from '../render/catalog/stoneDeposits';
import { TOWN_HALL_VARIANTS } from '../render/catalog/townHalls';
import { TOWN_HALL_LEVEL_STYLES } from '../render/catalog/townHallLevels';
import { STOREHOUSE_LEVEL_STYLES } from '../render/catalog/storehouseLevels';
import { TREE_STYLES, type TreeStyle } from '../render/catalog/trees';
import type { CatalogCategory } from '../render/catalog/types';
import { WORKER_VARIANTS } from '../render/catalog/workers';
import { FULL_MAP_AREA, scatterGroundDetail } from '../render/decorations';
import {
  PAINTED_FLAT,
  PAINTED_SMOOTH,
  PAINTED_TREE_FLAT,
  PAINTED_TREE_SMOOTH,
} from '../render/models/geometryKit';
import {
  animateHuman,
  attackAction,
  BLOW_TURN,
  CHOP_STANCE_YAW,
  type HumanAction,
} from '../render/models/humanAnimation';
import type { HumanModel, HumanTool } from '../render/models/humanRig';
import { mergeParts, painted } from '../render/models/geometryKit';
import { UNIT_DEFS } from '../sim/config';
import { WORLD_COLORS, type Daylight } from '../render/catalog/worldColors';
import { PEOPLE_STYLES } from '../render/catalog/peopleStyles';
import { MOTION_STYLES } from '../render/catalog/motionSets';
import { currentMotionSet, type MotionSet, setMotionSet } from '../render/models/motionClips';
import { WORLD_LIFE } from '../render/catalog/worldLife';
import { COTTAGE_STYLES, type CottageStyle } from '../render/catalog/cottages';
import { TownLife } from '../render/townLife';
import { createTestWorld } from '../sim/testUtils';
import { lineCenter, lineFootprint } from '../sim/buildings';
import { spawnBuilding } from '../sim/world';
import { farSource } from '../render/farSource';
import { AmbientLife } from '../render/ambientLife';
import { setWindStrength } from '../render/wind';
import { currentPeopleShape, setPeopleShape } from '../render/models/peopleShape';
import { currentColorSwap, setColorSwap } from '../render/models/geometryKit';
import { PALETTE } from '../render/palette';
import { createTerrainMesh } from '../render/terrainView';
import { stumpGeometry, treeGeometry } from '../render/views/treeView';
import { createTerrainSpec, riverCenterZ, terrainHeight } from '../sim/terrain';
import { ROCK_FACE_FOOT_Z, rockFaceGeometry } from './rockFace';
import { QUARRY } from '../sim/config';
import { type RockSite, rockSite } from '../sim/quarry';
import { type RockCut, rockSurfaceHeight } from '../render/mountainRock';

export type WorkerPoseMode = 'idle' | 'walk' | 'chop' | 'carry';

/** Live settings the previews read every frame. */
export interface PreviewSettings {
  teamColor: number;
  pose: WorkerPoseMode;
  turntable: boolean;
  /** Town Houses: the town growing over time, or each hall level's finished town side by side. */
  townView: 'growing' | 'full' | 'hall';
  /** Current picks in other categories (for the stand, grass, etc.). */
  design: ActiveDesign;
}

export interface PreviewScene {
  scene: Scene;
  camera: PerspectiveCamera;
  /** What the camera looks at (for orbit controls). */
  target: Vector3;
  update(dt: number, time: number): void;
  /** A scripted moment's caption, set by `update` as it plays (the lab draws it over the view). */
  caption?: string;
}

/** Flora previews show more plants than the game so each item is visible. */
export const FLORA_PREVIEW_DENSITY_BOOST = 6;

export function buildPreview(category: CatalogCategory, variantId: string, s: PreviewSettings): PreviewScene {
  switch (category) {
    case 'townHall': {
      const model = resolveVariant(TOWN_HALL_VARIANTS, variantId).build(s.teamColor);
      model.setWoodStock(120);
      return showcase(s, model.root, 6.5);
    }
    case 'workshop': {
      const shop = resolveVariant(WORKSHOP_VARIANTS, variantId);
      if (shop.levels)
        return levelRow(s, 5.8, shop.levels, () => {
          const m = shop.build(s.teamColor);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const model = shop.build(s.teamColor);
      const group = new Group();
      group.add(model.root);
      // A worker by the door for scale.
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(1.0, 0, 2.3);
      scale.root.rotation.y = -0.4;
      group.add(scale.root);
      return showcase(s, group, 4.2);
    }
    case 'townHallLevels': {
      const style = resolveVariant(TOWN_HALL_LEVEL_STYLES, variantId);
      return levelRow(s, 9.6, style.levels ?? 3, () => {
        const hall = s.design.townHall.build(s.teamColor);
        hall.setWoodStock(120);
        const levels = style.build(s.teamColor);
        hall.root.add(levels.root);
        const flag = s.design.baseFlag.build(s.teamColor);
        flag.root.position.set(HALL_FLAG_SPOT.x, 0, HALL_FLAG_SPOT.z);
        hall.root.add(flag.root);
        return {
          root: hall.root,
          setLevel: (lv: number, up: boolean) => {
            levels.setLevel(lv, up);
            flag.setLevel(lv);
          },
        };
      });
    }
    case 'baseFlag': {
      // The flag at its spot by your hall (in your chosen look, at level III), swaying.
      const variant = resolveVariant(FLAG_VARIANTS, variantId);
      const hall = s.design.townHall.build(s.teamColor);
      hall.setWoodStock(120);
      const levels = s.design.townHallLevels.build(s.teamColor);
      levels.setLevel(3, false);
      hall.root.add(levels.root);
      const flag = variant.build(s.teamColor);
      flag.setLevel(3);
      flag.root.position.set(HALL_FLAG_SPOT.x, 0, HALL_FLAG_SPOT.z);
      hall.root.add(flag.root);
      const group = new Group();
      group.add(hall.root);
      return withUpdate(showcase(s, group, 9), (_dt, time) => flag.animate(time));
    }
    case 'storehouseLevels': {
      const style = resolveVariant(STOREHOUSE_LEVEL_STYLES, variantId);
      return levelRow(s, 4.8, style.levels ?? 3, () => {
        const store = s.design.storehouse.build(s.teamColor);
        store.setFocus?.(['wood']);
        store.setStock({ wood: 220, stone: 0, gold: 0 }, { wood: 300, stone: 0, gold: 0 });
        const levels = style.build(s.teamColor);
        levels.setFocus?.(['wood']);
        store.root.add(levels.root);
        return { root: store.root, setLevel: levels.setLevel };
      });
    }
    case 'horse': {
      // Front: a herd showing the coats (walking and standing). Back: a rider in
      // the saddle, a pack horse, and horses pulling your sledge at each tier.
      const variant = resolveVariant(HORSE_VARIANTS, variantId);
      const group = new Group();
      const moving: { m: HorseModel; o: number }[] = [];
      for (let i = 0; i < 6; i++) {
        const h = variant.build(s.teamColor, i);
        h.root.position.set((i - 2.5) * 1.15, 0, 1.6 + (i % 2) * 0.5);
        h.root.rotation.y = i % 2 ? 0.5 : -0.3;
        h.animate(0, false);
        if (i % 3 === 0) moving.push({ m: h, o: i * 0.3 });
        group.add(h.root);
      }
      const mount = variant.build(s.teamColor, 1);
      mount.root.position.set(-3.0, 0, -0.6);
      const rider = s.design.militia.build(s.teamColor, 'spearman');
      animateHuman(rider, { action: 'idle', walkPhase: 0, swing: 0, time: 1, mounted: true });
      rider.root.position.set(-3.0, mount.saddle - rider.hipHeight, -0.6);
      const pack = variant.build(s.teamColor, 4);
      pack.setPacks(true);
      pack.root.position.set(-1.6, 0, -0.6);
      group.add(mount.root, rider.root, pack.root);
      moving.push({ m: mount, o: 0.5 }, { m: pack, o: 0.8 });
      // Your sledge pick, or (until one that improves is picked) the first that does.
      const sledgeLook = s.design.sledge.levels
        ? s.design.sledge
        : (SLEDGE_VARIANTS.find((v) => v.levels) ?? s.design.sledge);
      const tiers = sledgeLook.levels ?? 1;
      for (let t = 1; t <= tiers; t++) {
        const holder = new Group();
        const h = variant.build(s.teamColor, t + 1);
        h.setHarness?.(true);
        const sledge = sledgeLook.build(s.teamColor);
        sledge.setTier?.(t);
        sledge.setLoad('wood');
        // The sledge's front sits a step behind the horse's rump.
        sledge.root.position.z += -0.15;
        holder.add(h.root, sledge.root);
        holder.position.set(-0.2 + t * 1.3, 0, -0.9);
        group.add(holder);
        moving.push({ m: h, o: t * 0.2 });
      }
      return withUpdate(showcase(s, group, 4.4), (_dt, time) => {
        for (const { m, o } of moving) m.animate(time * 0.8 + o, true);
      });
    }
    case 'ranch': {
      const variant = resolveVariant(RANCH_VARIANTS, variantId);
      if (variant.levels)
        return levelRow(s, 12.4, variant.levels, () => {
          const m = variant.build(s.teamColor, s.design.horse);
          m.setHorses(4);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const model = variant.build(s.teamColor, s.design.horse);
      model.setHorses(6);
      return showcase(s, model.root, 5.2);
    }
    case 'walls': {
      // A stretch of each tier (II–V) side by side, with your fence (I) first, each named.
      const style = resolveVariant(WALL_STYLES, variantId);
      return wallLadder(s, 0, (len, seed, tier) =>
        tier === 1 ? s.design.fences.build(len, seed) : style.build(len, seed, tier),
      );
    }
    case 'gate': {
      // Each level in the wall tier it matches (I in your fence, II–V in that wall).
      const variant = resolveVariant(GATE_VARIANTS, variantId);
      return levelRow(s, 6.4, variant.levels ?? 1, () => {
        const group = new Group();
        const gate = variant.build(s.teamColor);
        group.add(gate.root);
        const walls: Object3D[][] = [];
        for (let tier = 1; tier <= 5; tier++) {
          const pieces: Object3D[] = [];
          for (const side of [-1, 1]) {
            const wall = new Mesh(
              tier === 1 ? s.design.fences.build(2.5, side + 3) : s.design.walls.build(2.5, side + 3, tier),
              PAINTED_FLAT,
            );
            // Panels run along +z: turn them to run along x, out from the gate.
            wall.rotation.y = side * (Math.PI / 2);
            wall.position.set(side * 1.3, 0, 0);
            group.add(wall);
            pieces.push(wall);
          }
          walls.push(pieces);
        }
        return {
          root: group,
          setLevel: (level, up) => {
            gate.setLevel?.(level, up);
            walls.forEach((w, i) => w.forEach((m) => (m.visible = i === level - 1)));
          },
        };
      });
    }
    case 'watchtower': {
      const variant = resolveVariant(WATCHTOWER_VARIANTS, variantId);
      // `?signal=1` shows the signal fire lit (it burns in game while the watch sees the enemy).
      const lit =
        typeof location !== 'undefined' && new URLSearchParams(location.search).get('signal') === '1';
      return levelRow(s, 4.3, 5, () => {
        const m = variant.build(s.teamColor);
        m.setSignal?.(lit);
        return m;
      });
    }
    case 'militia': {
      // Each kind in its attack (club, spear, javelin, sling), offset so they don't move in step.
      // The throwers' stones and javelins fly at straw targets (user: "show me the projectile fly").
      const variant = resolveVariant(MILITIA_VARIANTS, variantId);
      const group = new Group();
      const TARGET_Z = 4.2;
      const soldiers = MILITIA_KINDS.map((kind, i) => {
        const m = variant.build(s.teamColor, kind);
        // The melee men carry their Wicker Shields upgrade here, so its look can be judged too.
        if (m.shield) m.shield.visible = true;
        const x = (i - 1.5) * 0.9;
        m.root.position.set(x, 0, -1.2);
        group.add(m.root);
        const ranged = kind === 'slinger' || kind === 'javelineer';
        let missile: Mesh | null = null;
        if (ranged) {
          missile = createMissileMesh(kind === 'javelineer');
          group.add(missile);
          group.add(strawTarget(x, TARGET_Z));
        }
        return { m, x, missile, rate: ranged ? 0.45 : 0.7 };
      });
      // A rank behind them, each man his own way of moving (user: "small variants of
      // animations"): at ease for a while (some with the weapon grounded), then marching on the spot.
      const rank = Array.from({ length: 8 }, (_, i) => {
        const m = variant.build(s.teamColor, MILITIA_KINDS[i % 4] ?? 'clubman');
        if (m.shield) m.shield.visible = true;
        m.root.position.set((i - 3.5) * 0.75, 0, -2.7 - (i % 2) * 0.25);
        group.add(m.root);
        return m;
      });
      // The look's gear tiers (armour upgrades to come), each kind at Leather and at Mail, labelled.
      const tiered: HumanModel[] = [];
      for (let tier = 2; tier <= (variant.tiers ?? 1); tier++)
        MILITIA_KINDS.forEach((kind, i) => {
          const m = variant.build(s.teamColor, kind, tier);
          if (m.shield) m.shield.visible = true;
          const x = (i - 1.5) * 0.9 + (tier - 2.5) * 4.2;
          m.root.position.set(x, 0, 1.4);
          group.add(m.root);
          tiered.push(m);
          if (i === 0) {
            const label = textSprite(`Gear: ${GEAR_TIERS[tier - 1] ?? tier}`, 'armour upgrade');
            label.position.set(x + 1.35, 0.05, 2.1);
            group.add(label);
          }
        });
      return withUpdate(showcase(s, group, 4.6), (_dt, time) => {
        tiered.forEach((m, i) =>
          animateHuman(m, {
            action: 'idle',
            walkPhase: 0,
            swing: 0,
            time: time + i * 2.3,
            style: (i * 0.37) % 1,
          }),
        );
        const marching = time % 12 > 7;
        rank.forEach((m, i) =>
          animateHuman(m, {
            action: marching ? 'walk' : 'idle',
            walkPhase: time * 1.1 + i * 0.13,
            swing: 0,
            time: time + i * 3.7,
            style: (i * 0.6180339887) % 1,
          }),
        );
        soldiers.forEach(({ m, x, missile, rate }, i) => {
          const swing = (time * rate + i * 0.27) % 1;
          animateHuman(m, { action: attackAction(m.tool), walkPhase: 0, swing, time: time + i });
          if (!missile) return;
          // Let go at 0/1; in the air for the first part of the cycle.
          const flight = 0.22;
          missile.visible = swing < flight;
          if (missile.visible)
            placeMissile(
              missile,
              { x: x + 0.15, y: 1.6, z: -0.9 },
              { x, y: 0.9, z: TARGET_Z - 0.2 },
              0.6,
              swing / flight,
            );
        });
      });
    }
    case 'trainingYard':
    case 'throwingRange': {
      // Every level with soldiers drilling (as while someone trains there).
      const list = category === 'trainingYard' ? TRAINING_YARD_VARIANTS : THROWING_RANGE_VARIANTS;
      const variant = resolveVariant(list, variantId);
      const drills: HallDrill[] = [];
      const make = (): { root: Group; setLevel: (l: number, up: boolean) => void } => {
        const model = variant.build(s.teamColor);
        const drill = new HallDrill(model.drill ?? [], s.design.militia, s.teamColor);
        model.root.add(drill.root);
        drills.push(drill);
        return { root: model.root, setLevel: (l, up) => model.setLevel?.(l, up) };
      };
      const preview = variant.levels
        ? levelRow(s, 11.6, variant.levels, make)
        : showcase(s, make().root, 4.6);
      // Each level shows its trainees further along: recruits at I, drilled men by V, shields from IV.
      const kinds: readonly MilitiaKind[] =
        category === 'trainingYard'
          ? ['clubman', 'spearman', 'clubman']
          : ['slinger', 'javelineer', 'slinger'];
      return withUpdate(preview, (_dt, time) =>
        drills.forEach((d, i) =>
          d.update(
            kinds.map((kind) => ({ kind, skill: Math.min(1, i / 4) })),
            time + i * 0.4,
            i >= 3,
          ),
        ),
      );
    }
    case 'sledge': {
      const variant = resolveVariant(SLEDGE_VARIANTS, variantId);
      // Sledges that improve: tier I–III in a row, each pulled by a worker with a load of logs.
      // Shown moving (lab note, 2026-12-30: "should show relevant animations"): each hauler walks,
      // pulling his load along a short track that loops.
      const haulers: { holder: Group; worker: HumanModel; sledge: SledgeModel }[] = [];
      if (variant.levels) {
        const row = levelRow(s, 2.6, variant.levels, () => {
          const root = new Group();
          const holder = new Group();
          const sledge = variant.build(s.teamColor);
          sledge.setLoad('wood');
          const worker = s.design.worker.build(s.teamColor);
          animateHuman(worker, { action: 'walk', walkPhase: 0.3, swing: 0, time: 1 });
          haulPose(worker);
          holder.add(sledge.root, worker.root);
          root.add(holder);
          haulers.push({ holder, worker, sledge });
          return { root, setLevel: (l) => sledge.setTier?.(l) };
        });
        return withUpdate(row, (_dt, time) => {
          haulers.forEach(({ holder, worker, sledge }, i) => {
            holder.position.z = ((time * 0.8 + i * 0.7) % 2.4) - 1.2;
            sledge.roll?.(time * 0.8 + i * 0.7);
            animateHuman(worker, { action: 'walk', walkPhase: time * 1.2 + i, swing: 0, time });
            haulPose(worker);
          });
        });
      }
      // A worker pulling it, then the sledge with each load, side by side.
      const group = new Group();
      const loads = [null, 'wood', 'stone', 'gold'] as const;
      loads.forEach((load, i) => {
        const sledge = variant.build(s.teamColor);
        sledge.setLoad(load);
        const holder = new Group();
        holder.add(sledge.root);
        if (i === 1) {
          const worker = s.design.worker.build(s.teamColor);
          animateHuman(worker, { action: 'walk', walkPhase: 0.3, swing: 0, time: 1 });
          haulPose(worker);
          holder.add(worker.root);
        }
        holder.position.set((i - 1.5) * 1.6, 0, 0);
        holder.rotation.y = -Math.PI / 2;
        group.add(holder);
      });
      return showcase(s, group, 4.2);
    }
    case 'builderYard': {
      const yard = resolveVariant(BUILDER_YARD_VARIANTS, variantId);
      if (yard.levels)
        return levelRow(s, 8.0, yard.levels, () => {
          const m = yard.build(s.teamColor);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const model = yard.build(s.teamColor);
      const group = new Group();
      group.add(model.root);
      const scale = s.design.builder.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(2.4, 0, 1.8);
      scale.root.rotation.y = -0.8;
      group.add(scale.root);
      return showcase(s, group, 4.5);
    }
    case 'scriptorium': {
      const variant = resolveVariant(SCRIPTORIUM_VARIANTS, variantId);
      if (variant.build(s.teamColor).setLevel) {
        return levelRow(s, 7.6, variant.levels ?? 3, () => {
          const m = variant.build(s.teamColor);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      }
      const model = variant.build(s.teamColor);
      const group = new Group();
      group.add(model.root);
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(2.6, 0, 1.6);
      scale.root.rotation.y = -0.9;
      group.add(scale.root);
      return showcase(s, group, 4.5);
    }
    case 'foundations': {
      // Your storehouse (with its growth pick) on this yard at every level:
      // yards that improve with the building show it.
      const style = resolveVariant(FOUNDATION_STYLES, variantId);
      return levelRow(s, 5.2, s.design.storehouseLevels.levels ?? 3, () => {
        const store = s.design.storehouse.build(s.teamColor);
        store.setFocus?.(['wood']);
        store.setStock({ wood: 200, stone: 0, gold: 0 }, { wood: 300, stone: 0, gold: 0 });
        const levels = s.design.storehouseLevels.build(s.teamColor);
        store.root.add(levels.root);
        const yards = [1, 2, 3, 4, 5].map((level) => style.build(footprintBox('storehouse'), 7, level));
        store.root.add(...yards);
        return {
          root: store.root,
          setLevel: (level, up) => {
            levels.setLevel(level, up);
            yards.forEach((y, i) => (y.visible = i === level - 1));
          },
        };
      });
    }
    case 'forester': {
      const lodge = resolveVariant(FORESTER_VARIANTS, variantId);
      if (lodge.levels)
        return levelRow(s, 5.6, lodge.levels, () => {
          const m = lodge.build(s.teamColor);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const model = lodge.build(s.teamColor);
      const group = new Group();
      group.add(model.root);
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(2.4, 0, 1.6);
      scale.root.rotation.y = -0.9;
      group.add(scale.root);
      return showcase(s, group, 4.2);
    }
    case 'guildHall': {
      const variant = resolveVariant(GUILD_HALL_VARIANTS, variantId);
      return levelRow(s, 8.0, 5, () => variant.build(s.teamColor));
    }
    case 'wallwright': {
      // Yards that follow research show each level with a little more of it learned.
      const variant = resolveVariant(WALLWRIGHT_VARIANTS, variantId);
      return levelRow(s, 8.4, 5, () => {
        const m = variant.build(s.teamColor);
        return {
          root: m.root,
          setLevel: (l, up) => {
            m.setLevel(l, up);
            m.setTechs?.(SAMPLE_TECHS_BY_LEVEL[l - 1] ?? []);
          },
        };
      });
    }
    case 'woodcutters': {
      const variant = resolveVariant(WOODCUTTERS_VARIANTS, variantId);
      return levelRow(s, 8.2, 5, () => variant.build(s.teamColor));
    }
    case 'warehouse': {
      // Five levels, each fuller than the last (all three goods), so the piles show.
      const variant = resolveVariant(WAREHOUSE_VARIANTS, variantId);
      return levelRow(s, 8.8, 5, () => {
        const m = variant.build(s.teamColor);
        return {
          root: m.root,
          setLevel: (l, up) => {
            m.setLevel(l, up);
            const cap = 200 + ([0, 100, 250, 450, 750][l - 1] ?? 0);
            const fill = cap * (0.35 + l * 0.12);
            m.setStock(
              { wood: fill, stone: fill * 0.8, gold: fill * 0.5 },
              { wood: cap, stone: cap, gold: cap },
            );
          },
        };
      });
    }
    case 'storehouse': {
      const store = resolveVariant(STOREHOUSE_VARIANTS, variantId);
      if (store.levels)
        return levelRow(s, 5.6, store.levels, () => {
          const m = store.build(s.teamColor);
          return {
            root: m.root,
            setLevel: (l, up) => {
              m.setLevel?.(l, up);
              const fill = 60 + l * 45;
              m.setStock(
                { wood: fill, stone: fill * 0.7, gold: fill * 0.4 },
                { wood: 300, stone: 300, gold: 300 },
              );
            },
          };
        });
      const model = store.build(s.teamColor);
      // Cycles Wood → Stone → Gold Store every 3 s, fairly full, so the
      // resource-specific props and piles all show.
      const kinds = ['wood', 'stone', 'gold'] as const;
      const show = (r: (typeof kinds)[number]): void => {
        model.setFocus?.([r]);
        model.setStock(
          { wood: r === 'wood' ? 220 : 0, stone: r === 'stone' ? 220 : 0, gold: r === 'gold' ? 220 : 0 },
          { wood: r === 'wood' ? 300 : 0, stone: r === 'stone' ? 300 : 0, gold: r === 'gold' ? 300 : 0 },
        );
      };
      show('wood');
      const group = new Group();
      group.add(model.root);
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(1.6, 0, 2.3);
      scale.root.rotation.y = -0.4;
      group.add(scale.root);
      return withUpdate(showcase(s, group, 4.2), (_dt, time) =>
        show(kinds[Math.floor(time / 3) % 3] ?? 'wood'),
      );
    }
    case 'worker':
    case 'miner':
    case 'builder': {
      const miner = category === 'miner';
      const builder = category === 'builder';
      const model = (
        miner
          ? resolveVariant(MINER_VARIANTS, variantId)
          : builder
            ? resolveVariant(BUILDER_VARIANTS, variantId)
            : resolveVariant(WORKER_VARIANTS, variantId)
      ).build(s.teamColor);
      const group = new Group();
      group.add(model.root, miner ? miningRock(s.design.gold) : builder ? plankWall() : choppingTrunk());
      // Side-on view so the walk and the swing read clearly.
      const preview = showcase(s, group, 1.9, 0.28, 1, 1.35);
      // Orbit and zoom around the person (not the person + target bounds).
      const offset = preview.camera.position.clone().sub(preview.target);
      preview.target.set(0, model.hipHeight, 0);
      preview.camera.position.copy(preview.target).add(offset);
      preview.camera.lookAt(preview.target);
      return withUpdate(preview, (_dt, time) => animateWorker(model, s.pose, time, category));
    }
    case 'scout': {
      // A scout striding (walk) or looking about (idle), side on.
      const model = resolveVariant(SCOUT_VARIANTS, variantId).build(s.teamColor);
      const group = new Group();
      group.add(model.root);
      const preview = showcase(s, group, 1.9, 0.28, 1, 1.35);
      const offset = preview.camera.position.clone().sub(preview.target);
      preview.target.set(0, model.hipHeight, 0);
      preview.camera.position.copy(preview.target).add(offset);
      preview.camera.lookAt(preview.target);
      return withUpdate(preview, (_dt, time) =>
        animateHuman(model, {
          action: s.pose === 'idle' ? 'idle' : 'walk',
          walkPhase: time * 1.6,
          swing: 0,
          time,
        }),
      );
    }
    case 'farFigures': {
      // Every role in a row, yours in front and an enemy's behind, with a
      // full worker at the end of the row for scale and comparison.
      const style = resolveVariant(FAR_FIGURE_STYLES, variantId);
      const group = new Group();
      const rows: [number, number][] = [
        [s.teamColor, 0],
        [0xb83a2e, -2.6],
      ];
      for (const [team, z] of rows) {
        const teamMaterial = PAINTED_FLAT.clone();
        teamMaterial.color.setHex(team);
        const source = farSource(s.design);
        FAR_ROLES.forEach((role, i) => {
          const figure = style.build(role, source);
          const x = (i - (FAR_ROLES.length - 1) / 2) * 1.05;
          for (const [geometry, material] of [
            [figure.plain, PAINTED_FLAT],
            [figure.team, teamMaterial],
          ] as const) {
            const mesh = new Mesh(geometry, material);
            mesh.position.set(x, 0, z);
            mesh.rotation.y = Math.PI; // facing the camera
            mesh.castShadow = true;
            group.add(mesh);
          }
        });
      }
      const full = s.design.worker.build(s.teamColor);
      animateHuman(full, { action: 'idle', walkPhase: 0, swing: 0, time: 0 });
      full.root.position.set(((FAR_ROLES.length + 1) / 2) * 1.05, 0, 0);
      group.add(full.root);
      return showcase(s, group, 9, 0.75, 1, 0.35);
    }
    case 'hudTheme':
    case 'waitIcon':
    case 'topicIcon':
    case 'studyDisplay':
    case 'alertBanner': {
      // HTML, not 3D: the lab shows these with hudPreview.ts. An empty stage keeps the switch whole.
      const scene = new Scene();
      const camera = new PerspectiveCamera(40, 1, 0.1, 10);
      return { scene, camera, target: new Vector3(), update() {} };
    }
    case 'strategicMap': {
      // A real starting map (your town, the forests, the enemy village)
      // painted in the style, seen flat from above.
      const style = resolveVariant(MAP_STYLES, variantId);
      // One world for every style's preview (each used to build its own: a long stall on opening).
      const world = mapPreviewWorld();
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      // Painting the land takes a few hundred ms: done on a later frame, one preview at a time.
      let painter: MapPainter | null = null;
      const half = world.terrain.playableHalfSize;
      const hall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall');
      const view = { cx: 0, cz: 0, scale: size / (half * 2), width: size, height: size };
      const scene = new Scene();
      scene.background = new Color(0x1b1611);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      const plane = new Mesh(new PlaneGeometry(10, 10), new MeshBasicMaterial({ map: texture }));
      plane.rotation.x = -Math.PI / 2;
      scene.add(plane);
      const camera = new PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 13.5, 0.001);
      const target = new Vector3(0, 0, 0);
      camera.lookAt(target);
      let since = Infinity;
      const paint = (time: number): void => {
        if (!ctx || !painter) return;
        const selected = new Set(
          [...world.units.values()]
            .filter((u) => u.owner === 0)
            .slice(0, 2)
            .map((u) => u.id),
        );
        painter.paint(ctx, view, {
          world,
          localPlayer: 0,
          selected,
          hover: null,
          view: hall
            ? [
                { x: hall.pos.x - 14, z: hall.pos.z - 10 },
                { x: hall.pos.x + 14, z: hall.pos.z - 10 },
                { x: hall.pos.x + 20, z: hall.pos.z + 12 },
                { x: hall.pos.x - 20, z: hall.pos.z + 12 },
              ]
            : [],
          alerts: hall
            ? [
                {
                  id: 1,
                  pos: { x: hall.pos.x + 30, z: hall.pos.z - 20 },
                  kind: 'attack',
                  hits: 3,
                  since: 0,
                  last: time,
                },
              ]
            : [],
          time,
        });
        texture.needsUpdate = true;
      };
      return {
        scene,
        camera,
        target,
        update(dt, time) {
          if (!painter) {
            if (!mapPaintSlotFree()) return;
            painter = new MapPainter(world, s.design, style);
            since = Infinity;
          }
          // A few repaints a second are enough (the alert pulses); each one re-uploads the
          // whole 1024 px texture, and four previews doing it ten times a second froze the lab.
          since += dt;
          if (since < 0.33) return;
          since = 0;
          paint(time);
        },
      };
    }
    case 'hawk': {
      // Lab note, 2026-12-30: "more animations of all, not just the flying bird: letting it go and
      // walking with it". A falconer walking with the hawk on his fist; one who lets it fly every
      // 8 s (the fist raised, the bird up and round in a loop and back down onto the fist); the
      // same look circling overhead in another plumage; a row of perched coats.
      const hawk = resolveVariant(HAWK_VARIANTS, variantId);
      const group = new Group();
      // Walking with it.
      const walker = s.design.scout.build(s.teamColor);
      const walkBird = hawk.build(0);
      walkBird.perch(true);
      seatOnFist(walkBird, walker.lHand);
      walker.root.position.set(1.6, 0, 0.2);
      group.add(walker.root);
      // Letting it fly.
      const falconer = s.design.scout.build(s.teamColor);
      const onFist = hawk.build(0);
      onFist.perch(true);
      seatOnFist(onFist, falconer.lHand);
      group.add(falconer.root);
      const loose = hawk.build(0);
      loose.perch(false);
      loose.root.visible = false;
      group.add(loose.root);
      const flier = hawk.build(1);
      group.add(flier.root);
      for (let coat = 0; coat < 4; coat++) {
        const bird = hawk.build(coat);
        bird.perch(true);
        const post = new Mesh(
          new CylinderGeometry(0.04, 0.05, 1.1, 6),
          new MeshStandardMaterial({ color: 0x6a4a30 }),
        );
        // Behind the falconers.
        post.position.set(-1.6 + coat * 0.6, 0.55, -1.4);
        bird.root.position.set(-1.6 + coat * 0.6, 1.1 + bird.feet, -1.4);
        bird.root.rotation.y = 0.4;
        group.add(post, bird.root);
      }
      for (const [text, x, z] of [
        ['Walks with it', 1.6, 1.0],
        ['Lets it fly', 0, 0.6],
      ] as const) {
        const label = textSprite(text, '');
        label.scale.setScalar(0.55);
        label.position.set(x, 0.02, z);
        group.add(label);
      }
      const fist = new Vector3();
      const preview = showcase(s, group, 2.8, 0.3, 1.5, 0.25);
      return withUpdate(preview, (_dt, time) => {
        animateHuman(walker, { action: 'walk', walkPhase: time * 1.2, swing: 0, time, falconer: true });
        // The release: on the fist, the fist up, off and round (2.4–6.4 s), back down onto it.
        const t = time % 8;
        animateHuman(falconer, { action: 'idle', walkPhase: 0, swing: 0, time, falconer: true });
        const raise = t < 2 ? 0 : t < 2.4 ? (t - 2) / 0.4 : t < 6.4 ? 1 : t < 7 ? 1 - (t - 6.4) / 0.6 : 0;
        if (raise > 0)
          reach(falconer, 'l', [-0.22, -0.05 + raise * 0.42, 0.3 + raise * 0.05], [-1, -0.4, -0.3]);
        keepOnFist(walkBird, walker.root);
        keepOnFist(onFist, falconer.root);
        falconer.root.updateMatrixWorld(true);
        onFist.root.getWorldPosition(fist);
        group.worldToLocal(fist);
        const flying = t >= 2.4 && t < 6.4;
        onFist.root.visible = !flying;
        loose.root.visible = flying;
        if (flying) {
          const u = (t - 2.4) / 4;
          const a = u * Math.PI * 2;
          loose.root.position.set(
            fist.x + Math.sin(a) * 1.6,
            fist.y + Math.sin(u * Math.PI) * 1.4,
            fist.z - (1 - Math.cos(a)) * 1.1,
          );
          // Facing along its way round.
          loose.root.rotation.set(0, Math.atan2(Math.cos(a) * 1.6, -Math.sin(a) * 1.1), 0);
          loose.root.rotateZ(-0.3 * Math.cos(a));
          animateHawk(loose, time * 1.6, 0);
        }
        const angle = time * 0.7;
        flier.root.position.set(Math.cos(angle) * 1.8, 2.5 + Math.sin(time) * 0.2, Math.sin(angle) * 1.8);
        flier.root.rotation.set(0, -angle, 0);
        flier.root.rotateZ(0.35);
        animateHawk(flier, time, 1);
      });
    }
    case 'gold': {
      // A small gold patch (three deposits) next to a stone deposit and a miner for scale.
      const style = resolveVariant(GOLD_DEPOSIT_STYLES, variantId);
      const group = new Group();
      const spots: [number, number][] = [
        [0, 0],
        [2.2, 0.9],
        [-1.4, 2.0],
      ];
      spots.forEach(([x, z], i) => {
        const deposit = goldDeposit(style, i * 17 + 3);
        deposit.position.set(x, 0, z);
        deposit.rotation.y = i * 1.7;
        group.add(deposit);
      });
      const stone = new Mesh(s.design.stone.build(7), PAINTED_FLAT);
      stone.position.set(-2.6, 0, -1.2);
      stone.castShadow = true;
      group.add(stone);
      const scale = s.design.miner.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(1.5, 0, -1.4);
      scale.root.rotation.y = -0.6;
      group.add(scale.root);
      return showcase(s, group, 4.2);
    }
    case 'trees':
      return showcase(s, treeGrove(resolveVariant(TREE_STYLES, variantId)), 5.5);
    case 'fallenTrees':
      return fallingTrees(resolveVariant(FALLEN_TREE_STYLES, variantId), s);
    case 'market': {
      const v = resolveVariant(MARKET_VARIANTS, variantId);
      if (v.levels)
        return levelRow(s, 9.0, v.levels, () => {
          const m = v.build(s.teamColor);
          return { root: m.root as Group, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const group = new Group();
      group.add(v.build(s.teamColor).root);
      return showcase(s, group, 5.5, 0.55);
    }
    case 'music':
    case 'placeSounds': {
      // Sounds: a little picture on the card; ▶ Listen on the card plays them.
      const v =
        category === 'music'
          ? resolveVariant(MUSIC_SETS, variantId)
          : resolveVariant(PLACE_SOUND_STYLES, variantId);
      const group = new Group();
      group.add(v.build());
      return showcase(s, group, 1.6, 0.5);
    }
    case 'safeHouse': {
      // Levels I–III left to right (round-1 looks don't change with level), the last with people
      // sheltering inside; round 1: empty and sheltering.
      const v = resolveVariant(SAFE_HOUSE_VARIANTS, variantId);
      const group = new Group();
      const staged = v.build(0x3a6fd8).setLevel !== undefined;
      const shown = staged ? [1, 2, 3] : [1, 1];
      shown.forEach((level, i) => {
        const m = v.build(0x3a6fd8);
        m.setLevel?.(level);
        m.setSheltering(i === shown.length - 1);
        m.root.position.x = (i - (shown.length - 1) / 2) * 5;
        group.add(m.root);
      });
      return showcase(s, group, staged ? 8.5 : 6, 0.55);
    }
    case 'warTent': {
      const tent = resolveVariant(WAR_TENT_VARIANTS, variantId);
      if (tent.levels)
        return levelRow(s, 10.5, tent.levels, () => {
          const m = tent.build(s.teamColor);
          return { root: m.root, setLevel: (l, up) => m.setLevel?.(l, up) };
        });
      const group = new Group();
      group.add(tent.build(0x3a6fd8).root);
      return showcase(s, group, 6.5, 0.55);
    }
    case 'stanceMark': {
      // Three selected spearmen standing still: Hold Ground (the default: no mark), Defensive, Aggressive.
      const v = resolveVariant(STANCE_MARK_VARIANTS, variantId);
      const group = new Group();
      const soldier = (stance: 'defensive' | 'aggressive' | null, x: number, z: number, k: number): void => {
        const holder = new Group();
        const man = s.design.militia.build(s.teamColor, k % 2 === 1 ? 'clubman' : 'spearman');
        animateHuman(man, { action: 'idle', walkPhase: 0, swing: 0, time: 1 + k });
        const ring = new SelectionRing(0.55, s.teamColor);
        ring.update('selected', 0);
        holder.add(man.root, ring.root);
        if (stance) holder.add(v.build(stance, s.teamColor));
        holder.position.set(x, 0, z);
        group.add(holder);
      };
      // Front: one in each stance. Behind (user, 2026-12-28: "think also of a group of soldiers
      // near each other"): six Defensive and six Aggressive standing close, as in a formation.
      const stances = [null, 'defensive', 'aggressive'] as const;
      stances.forEach((stance, i) => soldier(stance, (i - 1) * 2.2, 2.2, i));
      for (const [g, stance] of [
        [-1, 'defensive'],
        [1, 'aggressive'],
      ] as const)
        for (let k = 0; k < 6; k++)
          soldier(stance, g * 2.6 + ((k % 3) - 1) * 0.95, -1.2 + Math.floor(k / 3) * 0.95, k);
      const preview = showcase(s, group, 5.6, 0.75, 0.78, 0);
      preview.caption = 'Front: Hold Ground (default) · Defensive · Aggressive. Behind: groups of six';
      return preview;
    }
    case 'attackMarker':
      return attackMoment(s, resolveVariant(ATTACK_MARKER_VARIANTS, variantId));
    case 'cart': {
      // Pulled by two people, empty; by two people with a mixed load; by two horses, full of logs.
      // Shown moving (lab note, 2026-12-30: "show in animation please"): each one pulled along a
      // short track that loops, the people and horses walking.
      const v = resolveVariant(CART_VARIANTS, variantId);
      const group = new Group();
      const pullers: {
        holder: Group;
        cart: CartModel;
        people: { m: HumanModel; side: number }[];
        horses: { animate(p: number, m: boolean): void; side: number }[];
      }[] = [];
      const shown = [
        { load: {}, horses: false },
        { load: { wood: 0.4, stone: 0.35, gold: 0.25 }, horses: false },
        { load: { wood: 1 }, horses: true },
      ];
      shown.forEach(({ load, horses }, i) => {
        const holder = new Group();
        const cart = v.build(s.teamColor);
        cart.setLoad(load);
        cart.setDraught(horses);
        holder.add(cart.root);
        const mover: (typeof pullers)[number] = { holder, cart, people: [], horses: [] };
        pullers.push(mover);
        for (const side of [-1, 1]) {
          if (horses) {
            const horse = s.design.horse.build(s.teamColor);
            horse.setHarness?.(true);
            horse.animate(0.3 + side * 0.2, true);
            horse.root.scale.setScalar(0.8);
            horse.root.position.set(side * 0.5, 0, cart.hitch + 0.45);
            holder.add(horse.root);
            mover.horses.push({ animate: (p, m) => horse.animate(p, m), side });
          } else {
            // Inside the T, the crossbar across the waist in front, both hands on it, leaning into
            // the pull, the axe put away (audit 2026-12-29: the bar ran through them and they
            // walked axe in hand).
            const worker = s.design.worker.build(s.teamColor);
            animateHuman(worker, { action: 'walk', walkPhase: 0.3 + side * 0.25, swing: 0, time: 1 });
            worker.handTool.visible = false;
            worker.joints.torso.rotation.x = 0.15;
            reach(worker, 'l', [-0.16, -0.1, 0.3], [-1, -0.6, -0.2]);
            reach(worker, 'r', [0.16, -0.1, 0.3], [1, -0.6, -0.2]);
            worker.root.position.set(side * 0.38, 0, cart.hitch - 0.5);
            holder.add(worker.root);
            mover.people.push({ m: worker, side });
          }
        }
        holder.position.x = (i - 1) * 3.6;
        group.add(holder);
      });
      return withUpdate(showcase(s, group, 6.5, 0.5), (_dt, time) => {
        pullers.forEach((p, i) => {
          // Along +z (the way they face), round again every few metres.
          p.holder.position.z = ((time * 0.9 + i * 1.3) % 5) - 2.5;
          p.cart.roll(time * 0.9 + i * 1.3);
          for (const { m, side } of p.people) {
            animateHuman(m, { action: 'walk', walkPhase: time * 1.3 + side * 0.25, swing: 0, time });
            m.handTool.visible = false;
            m.joints.torso.rotation.x = 0.15;
            reach(m, 'l', [-0.16, -0.1, 0.3], [-1, -0.6, -0.2]);
            reach(m, 'r', [0.16, -0.1, 0.3], [1, -0.6, -0.2]);
          }
          for (const h of p.horses) h.animate(time * 1.2 + h.side * 0.2, true);
        });
      });
    }
    case 'mountainRock':
      // In the mountain where the rules put it, several sides, several stages (lab note, 2027-01-01).
      return mountainSitesPatch(
        s,
        'rock',
        s.design.quarry,
        resolveVariant(MOUNTAIN_ROCK_VARIANTS, variantId),
      );
    case 'archer':
    case 'bannerBearer':
    case 'bagpiper':
    case 'shieldMen':
      return unitLookScene(category, variantId, s);
    case 'quarry':
      return mountainSitesPatch(
        s,
        'quarry',
        resolveVariant(QUARRY_VARIANTS, variantId),
        s.design.mountainRock,
      );
    case 'barbarianCamp': {
      // Three camps from poor to rich: the heap grows with what it holds.
      const v = resolveVariant(BARBARIAN_CAMP_VARIANTS, variantId);
      const group = new Group();
      [0, 0.5, 1].forEach((fill, i) => {
        const m = v.build(0xb83a2e);
        m.setStock(fill);
        m.root.position.x = (i - 1) * 5.4;
        group.add(m.root);
      });
      return showcase(s, group, 8, 0.55);
    }
    case 'ruins': {
      // Three ruins side by side, one per material: a timber storehouse (II), a stone training yard
      // (IV), a timber-and-plaster scriptorium (III).
      const style = resolveVariant(RUIN_STYLES, variantId);
      const group = new Group();
      const specs = [
        { kind: 'storehouse' as const, halfX: 2.2, halfZ: 1.85, level: 2, x: -6.5 },
        { kind: 'trainingYard' as const, halfX: 5.0, halfZ: 4.0, level: 4, x: 1.5 },
        { kind: 'scriptorium' as const, halfX: 2.6, halfZ: 2.2, level: 3, x: 10 },
      ];
      specs.forEach((sp, i) => {
        const ruin = style.build({ ...sp, team: s.teamColor, seed: 11 + i * 7 });
        ruin.position.x = sp.x;
        group.add(ruin);
      });
      return showcase(s, group, 10, 0.6);
    }
    case 'rocks': {
      const style = resolveVariant(ROCK_STYLES, variantId);
      const group = new Group();
      const spots = [
        [0, 0],
        [1.9, 0.7],
        [-1.8, 0.9],
        [1.1, -1.7],
        [-1.2, -1.6],
        [0.2, 2.1],
        [2.4, -0.9],
      ];
      spots.forEach(([x, z], i) => {
        const mesh = new Mesh(style.build(i * 31 + 7), PAINTED_FLAT);
        mesh.position.set(x ?? 0, 0, z ?? 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      });
      return showcase(s, group, 3.4);
    }
    case 'stone': {
      // A small stone area (three deposits) next to a worker for scale.
      const style = resolveVariant(STONE_DEPOSIT_STYLES, variantId);
      if (style.buildFoot) return stoneAtMountain(style, s);
      const group = new Group();
      const spots: [number, number][] = [
        [0, 0],
        [2.5, 1.0],
        [-1.6, 2.2],
      ];
      spots.forEach(([x, z], i) => {
        const mesh = new Mesh(style.build(i * 17 + 3), PAINTED_FLAT);
        mesh.position.set(x, 0, z);
        mesh.rotation.y = i * 1.7;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      });
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(1.6, 0, -1.4);
      scale.root.rotation.y = -0.6;
      group.add(scale.root);
      return showcase(s, group, 4.2);
    }
    case 'flora': {
      const flora = resolveVariant(FLORA_STYLES, variantId);
      const r = 3.4;
      const patch = scatterGroundDetail({
        spec: createTerrainSpec(1, 'frontier'),
        seed: 99,
        area: { minX: -r, maxX: r, minZ: -r, maxZ: r },
        ground: s.design.ground,
        rocks: s.design.rocks,
        flora,
        density: ((4 * r * r) / FULL_MAP_AREA) * FLORA_PREVIEW_DENSITY_BOOST,
        blocked: (x, z) => x * x + z * z > r * r,
        heightAt: () => 0,
        dirtAt: () => 0,
        includeRocks: false,
      });
      return showcase(s, patch, r, 0.55, 0.6);
    }
    case 'ground':
      return groundPatch(resolveVariant(GROUND_STYLES, variantId), s);
    case 'fences': {
      // These options are looks for level I, the plain fence (lab note, 2026-12-30: "are these
      // levels or options? show the levels better"): it stands first in the row of all five wall
      // levels, the rest in the picked Walls look, each named, this one marked.
      const style = resolveVariant(FENCE_STYLES, variantId);
      return wallLadder(s, 1, (len, seed, tier) =>
        tier === 1 ? style.build(len, seed) : s.design.walls.build(len, seed, tier),
      );
    }
    case 'roads': {
      // The real ground overlay (shader and all) on a small flat world:
      // a worn path, dirt, plank and stone roads at angles, and a curve.
      const style = resolveVariant(ROAD_STYLES, variantId);
      const group = new Group();
      const world = createWorld(1, 'starter');
      const lay = (surface: Surface, a: Vec2, b: Vec2): void => {
        for (const k of lineCells(world.nav, a, b, 1.6)) setSurface(world, k, surface);
      };
      lay('worn', { x: -5, z: -4 }, { x: -2, z: 4 });
      lay('dirtRoad', { x: -2.5, z: -4 }, { x: 0.5, z: 4 });
      // A plank road with a bend, so you can see the boards follow it.
      lay('woodRoad', { x: 0, z: -4 }, { x: 1, z: 0.5 });
      lay('woodRoad', { x: 1, z: 0.5 }, { x: 4.8, z: 3.6 });
      lay('stoneRoad', { x: 2.6, z: -4 }, { x: 3.6, z: -1.4 });
      lay('stoneRoad', { x: 3.6, z: -1.4 }, { x: 5.6, z: 0.6 });
      const overlay = new GroundOverlay(new Scene(), world, style, s.design.trenches);
      overlay.mesh.position.y = -terrainHeight(world.terrain, 0, 0);
      const scale = s.design.worker.build(s.teamColor);
      animateHuman(scale, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
      scale.root.position.set(1, 0, 1);
      group.add(scale.root);
      // Frame the camera on the road patch (a stand-in box), then add the
      // overlay, which spans the whole little map.
      const patch = new Mesh(new BoxGeometry(11, 0.1, 9));
      patch.visible = false;
      group.add(patch);
      const preview = showcase(s, group, 6.5, 0.8, 0.95);
      group.add(overlay.mesh);
      return preview;
    }
    case 'trenches':
      return trenchPatch(resolveVariant(TRENCH_STYLES, variantId), s);
    case 'mountains':
      return mountainPatch(resolveVariant(MOUNTAIN_STYLES, variantId), s);
    case 'water':
      return waterPatch(resolveVariant(WATER_STYLES, variantId), s);
    case 'fog':
      return fogPatch(resolveVariant(FOG_STYLES, variantId), s);
    case 'cottages': {
      // A town growing by itself with the real town-life code (user: "show it around other
      // buildings growing… the wood scaffolding while building… dirt between houses… people
      // walking, chimneys… more levels as the town evolves"): your hall goes from II to V and the
      // town gains buildings; houses go up in scaffolding, the dirt and paths spread, smoke rises.
      const style = resolveVariant(COTTAGE_STYLES, variantId);
      if (s.townView !== 'growing') return townStages(s, style, s.townView === 'full');
      const world = createTestWorld(7);
      const group = new Group();
      const placed: {
        kind: 'townHall' | 'storehouse' | 'woodcutters' | 'miningWorkshop';
        x: number;
        z: number;
        at: number;
      }[] = [
        { kind: 'townHall', x: 0, z: 0, at: 0 },
        { kind: 'storehouse', x: 10, z: 4, at: 30 },
        { kind: 'woodcutters', x: -10, z: 5, at: 60 },
        { kind: 'miningWorkshop', x: 3, z: -11, at: 90 },
      ];
      const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
      hall.level = 2;
      const hallModel = s.design.townHall.build(s.teamColor);
      const hallLevels = s.design.townHallLevels.build(s.teamColor);
      hallModel.root.add(hallLevels.root);
      hallLevels.setLevel(2, false);
      group.add(hallModel.root);
      const models = new Map<string, Object3D>();
      const modelOf = (kind: string): Object3D =>
        kind === 'storehouse'
          ? s.design.storehouse.build(s.teamColor).root
          : kind === 'woodcutters'
            ? s.design.woodcutters.build(s.teamColor).root
            : s.design.workshop.build(s.teamColor).root;
      // The whole town's ground, unseen, so the view frames where the town will grow.
      const bounds = new Mesh(new BoxGeometry(44, 0.01, 44), new MeshBasicMaterial({ visible: false }));
      group.add(bounds);
      let life = new TownLife(style);
      group.add(life.root);
      let clock = 0;
      const preview = showcase(s, group, 24, 0.55, 0.9, 0.5);
      return withUpdate(preview, (_dt, time) => {
        // Game time runs four times faster here, and the story starts over after four minutes.
        const next = (time * 4) % 240;
        const restart = next < clock;
        clock = next;
        if (restart) {
          for (const b of [...world.buildings.values()])
            if (b.kind !== 'townHall') world.buildings.delete(b.id);
          for (const m of models.values()) group.remove(m);
          models.clear();
          group.remove(life.root);
          life.dispose();
          life = new TownLife(style);
          group.add(life.root);
          world.tick = 0;
        }
        world.tick = Math.floor(clock * 20);
        const level = Math.min(5, 2 + Math.floor(clock / 45));
        if (hall.level !== level) {
          hall.level = level;
          hallLevels.setLevel(level, false);
        }
        for (const p of placed) {
          if (p.kind === 'townHall' || clock < p.at || models.has(p.kind)) continue;
          const b = spawnBuilding(world, p.kind, 0, { x: p.x, z: p.z });
          b.level = 2;
          const m = modelOf(p.kind);
          m.position.set(p.x, 0, p.z);
          group.add(m);
          models.set(p.kind, m);
        }
        // Roads laid out from the hall as the town grows (houses line them).
        for (const r of PREVIEW_ROADS) {
          if (clock < r.at || models.has(r.key)) continue;
          const center = lineCenter(r.points);
          spawnBuilding(world, 'roadDirt', 0, center, true, {
            points: r.points.map((p) => ({ ...p })),
            length: Math.ceil(Math.hypot(r.points[1].x - r.points[0].x, r.points[1].z - r.points[0].z)),
            footprint: lineFootprint(r.points, 1.6, center),
            upgradeShare: 0,
          });
          const dx = r.points[1].x - r.points[0].x;
          const dz = r.points[1].z - r.points[0].z;
          const strip = new Mesh(new BoxGeometry(1.6, 0.03, Math.hypot(dx, dz)), ROAD_PREVIEW_MATERIAL);
          strip.position.set(center.x, 0.02, center.z);
          strip.rotation.y = Math.atan2(dx, dz);
          group.add(strip);
          models.set(r.key, strip);
        }
        life.update(world, null);
      });
    }
    case 'worldLife': {
      // A meadow corner: grass, flowers and bushes, a few trees, a cottage with smoke; the life
      // flies close (reach 0.3) and this preview's wind blows at the option's strength.
      const variant = resolveVariant(WORLD_LIFE, variantId);
      const r = 9;
      const group = new Group();
      group.add(
        scatterGroundDetail({
          spec: createTerrainSpec(1, 'frontier'),
          seed: 7,
          area: { minX: -r, maxX: r, minZ: -r, maxZ: r },
          ground: s.design.ground,
          rocks: s.design.rocks,
          flora: s.design.flora,
          density: ((4 * r * r) / FULL_MAP_AREA) * FLORA_PREVIEW_DENSITY_BOOST * 0.5,
          blocked: (x, z) => x * x + z * z > r * r || (Math.abs(x + 2) < 2.6 && Math.abs(z + 2) < 2.4),
          heightAt: () => 0,
          dirtAt: () => 0,
          includeRocks: false,
        }),
      );
      const style = s.design.trees;
      for (const [i, [x, z]] of [
        [5, -4],
        [6.5, 1],
        [-6, 4],
        [3, 5.5],
        [-1, -7],
      ].entries()) {
        const speciesIndex = i % style.species.length;
        const tree = new Mesh(
          treeGeometry(style, speciesIndex, i % 3),
          style.species[speciesIndex]?.smooth ? PAINTED_TREE_SMOOTH : PAINTED_TREE_FLAT,
        );
        tree.position.set(x ?? 0, 0, z ?? 0);
        tree.rotation.y = i * 1.3;
        tree.castShadow = true;
        group.add(tree);
      }
      const cottage = s.design.forester.build(s.teamColor);
      cottage.root.position.set(-2, 0, -2);
      cottage.root.rotation.y = 0.5;
      group.add(cottage.root);
      const life = new AmbientLife(variant, () => 0, 0.3);
      group.add(life.root);
      const preview = showcase(s, group, r, 0.42, 0.75, 0.7);
      // The wind is one shared uniform: this preview sets its own strength while it draws.
      preview.scene.onBeforeRender = () => setWindStrength(variant.wind);
      preview.scene.onAfterRender = () => setWindStrength(s.design.worldLife.wind);
      const focus = new Vector3();
      return withUpdate(preview, (dt) => life.update(dt, focus));
    }
    case 'motion': {
      // Every unit doing each of its actions, a label under each (user: "show all animations for
      // all units, and explain each one"): which action, and whether a library clip or ours plays.
      const variant = resolveVariant(MOTION_STYLES, variantId);
      const before = currentMotionSet();
      const group = new Group();
      const rows: { who: string; make: () => HumanModel; acts: HumanAction[] }[] = [
        {
          who: 'Worker',
          make: () => s.design.worker.build(s.teamColor),
          acts: ['walk', 'carry', 'chop', 'pickup', 'idle'],
        },
        {
          who: 'Miner',
          make: () => s.design.miner.build(s.teamColor),
          acts: ['walk', 'mine', 'carry', 'idle'],
        },
        { who: 'Builder', make: () => s.design.builder.build(s.teamColor), acts: ['walk', 'hammer', 'idle'] },
        { who: 'Forester', make: () => s.design.worker.build(s.teamColor), acts: ['tend'] },
        { who: 'Scout', make: () => s.design.scout.build(s.teamColor), acts: ['walk', 'idle'] },
        {
          who: 'Clubman',
          make: () => s.design.militia.build(s.teamColor, 'clubman'),
          acts: ['walk', 'strike', 'idle'],
        },
        {
          who: 'Spearman',
          make: () => s.design.militia.build(s.teamColor, 'spearman'),
          acts: ['walk', 'thrust', 'idle'],
        },
        {
          who: 'Slinger',
          make: () => s.design.militia.build(s.teamColor, 'slinger'),
          acts: ['walk', 'sling', 'idle'],
        },
        {
          who: 'Javelineer',
          make: () => s.design.militia.build(s.teamColor, 'javelineer'),
          acts: ['walk', 'throw', 'idle'],
        },
      ];
      const figures: { m: HumanModel; action: HumanAction; i: number }[] = [];
      let i = 0;
      rows.forEach((row, r) =>
        row.acts.forEach((action, c) => {
          const m = row.make();
          if (m.shield) m.shield.visible = true;
          const x = (c - 2) * 1.5;
          const z = (r - 4) * 1.55;
          m.root.position.set(x, 0, z);
          group.add(m.root);
          const clip = motionLabel(variant.set, action, m.tool);
          const label = textSprite(`${row.who} · ${action}`, clip);
          label.position.set(x, 0.05, z + 0.55);
          group.add(label);
          figures.push({ m, action, i: i++ });
        }),
      );
      const preview = showcase(s, group, 9, 0.62, 0.95, 0.2);
      return withUpdate(preview, (_dt, time) => {
        // This preview plays its own set; the rest of the lab keeps the pick.
        setMotionSet(variant.set);
        for (const { m, action, i: k } of figures) {
          const rate =
            action === 'walk' || action === 'carry' ? 0.9 : action === 'idle' || action === 'tend' ? 1 : 0.6;
          animateHuman(m, {
            action,
            walkPhase: time * rate,
            swing: (time * rate + k * 0.13) % 1,
            blow: Math.floor(time * rate + k * 0.13 - BLOW_TURN),
            time: time + k * 1.7,
            load: action === 'carry' && k % 2 ? 'stone' : 'wood',
            style: (k * 0.6180339887) % 1,
          });
        }
        setMotionSet(before);
      });
    }
    case 'peopleStyle': {
      // Everyone in this style, side by side, by a storehouse for scale: the jobs, then the soldiers.
      const variant = resolveVariant(PEOPLE_STYLES, variantId);
      const before = currentPeopleShape();
      setPeopleShape(variant.shape);
      try {
        const row = new Group();
        const store = s.design.storehouse.build(s.teamColor);
        store.root.position.set(0, 0, -3.2);
        row.add(store.root);
        const people = [
          s.design.worker.build(s.teamColor),
          s.design.miner.build(s.teamColor),
          s.design.builder.build(s.teamColor),
          s.design.scout.build(s.teamColor),
          ...MILITIA_KINDS.map((k) => s.design.militia.build(s.teamColor, k)),
        ];
        people.forEach((m, i) => {
          animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: 1 + i * 0.7 });
          m.root.position.x = (i - (people.length - 1) / 2) * 0.95;
          m.root.position.z = i < 4 ? 0 : 0.9;
          row.add(m.root);
        });
        return showcase(s, row, 5.5, 0.32, 0.85, 0.35);
      } finally {
        setPeopleShape(before);
      }
    }
    case 'worldColors': {
      // A small town in the picked models, painted with this option's colors and lit by its daylight.
      const variant = resolveVariant(WORLD_COLORS, variantId);
      const before = currentColorSwap();
      setColorSwap(variant.swap);
      try {
        const town = new Group();
        const place = (root: Object3D, x: number, z: number, rotY = 0): void => {
          root.position.set(x, 0, z);
          root.rotation.y = rotY;
          town.add(root);
        };
        const hall = s.design.townHall.build(s.teamColor);
        hall.setWoodStock(120);
        place(hall.root, 0, -1);
        const store = s.design.storehouse.build(s.teamColor);
        store.setStock({ wood: 220, stone: 0, gold: 0 }, { wood: 300, stone: 0, gold: 0 });
        place(store.root, -8, 2.5, 0.5);
        const camp = s.design.woodcutters.build(s.teamColor);
        camp.setLevel(3, false);
        place(camp.root, 7.5, 3, -0.5);
        const yard = s.design.wallwright.build(s.teamColor);
        yard.setLevel(4, false);
        place(yard.root, -4, 8, 0.3);
        place(s.design.workshop.build(s.teamColor).root, 4, 8.5, -0.3);
        place(s.design.forester.build(s.teamColor).root, 8.5, -5, -1);
        for (const [i, [x, z]] of [
          [1.5, 5],
          [-1.2, 5.6],
          [0.3, 6.6],
        ].entries()) {
          const m =
            i === 2 ? s.design.militia.build(s.teamColor, 'spearman') : s.design.worker.build(s.teamColor);
          animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: 1 + i });
          place(m.root, x ?? 0, z ?? 0, i * 0.8);
        }
        return showcase(s, town, 14, 0.62, 0.95, 0.7, variant.light);
      } finally {
        setColorSwap(before);
      }
    }
  }
}

// ---------------------------------------------------------------- scene helpers

/** A building that can show its levels. */
interface Leveled {
  root: Object3D;
  setLevel(level: number, upgrading: boolean): void;
}

/**
 * Levels I to `count` side by side (`spacing` m apart along x), each with
 * its numeral in stones in front. Every few seconds the level I copy shows
 * its upgrade under way, so the scaffolding can be judged too.
 */
/**
 * Each hall level's town when it's done, hall I to V in turn (user: "show me the town houses
 * grow from min to max… how it would look when it was done at each stage if we didn't build
 * anything around the base"). Nothing is built near the hall. `full`: the fullest town the hall's
 * level allows (enough other buildings, far away, to count); otherwise only the hall (houses also
 * follow how much the town has built). Each town runs until it stops changing; one shows at a
 * time, the same camera for all, its level in stones in front. `?stage=N` holds one.
 */
function townStages(s: PreviewSettings, style: CottageStyle, full: boolean): PreviewScene {
  const group = new Group();
  const azimuth = 0.5;
  const ahead = { x: Math.sin(azimuth), z: Math.cos(azimuth) };
  const towns = new Map<number, { root: Group; radius: number }>();
  // A finished town of this hall level (worked out the first time it's shown).
  const town = (level: number): { root: Group; radius: number } => {
    const known = towns.get(level);
    if (known) return known;
    const world = createTestWorld(7);
    // Clear ground: the town grows as it would round a hall with nothing built nearby.
    for (const [id, n] of world.nodes) if (Math.hypot(n.pos.x, n.pos.z) < 60) world.nodes.delete(id);
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    hall.level = level;
    if (full)
      for (let i = 0; i < 12; i++)
        spawnBuilding(world, 'storehouse', 0, { x: 200 + i * 12, z: 200 }).level = 5;
    const life = new TownLife(style);
    life.speed = 30;
    // Run until nothing has changed for a good while (houses, stages, streets, paving).
    let last = -1;
    let still = 0;
    for (let step = 1; step <= 2500 && still < 60; step++) {
      world.tick = step * 20;
      life.update(world, null);
      const p = life.progress;
      still = p === last ? still + 1 : 0;
      last = p;
    }
    const root = new Group();
    const hallModel = s.design.townHall.build(s.teamColor);
    const levels = s.design.townHallLevels.build(s.teamColor);
    hallModel.root.add(levels.root);
    levels.setLevel(level, false);
    const radius = Math.max(6, life.extent + 2);
    const mark = numeral(level);
    mark.scale.setScalar(2.5);
    mark.rotation.y = azimuth;
    mark.position.set(ahead.x * (radius + 1), 0, ahead.z * (radius + 1));
    root.add(hallModel.root, life.root, mark);
    root.visible = false;
    group.add(root);
    const made = { root, radius };
    towns.set(level, made);
    return made;
  };
  const hold =
    typeof location === 'undefined' ? 0 : Number(new URLSearchParams(location.search).get('stage') ?? 0);
  // Framed for the biggest town, so the growth from stage to stage shows.
  const biggest = town(5);
  const preview = showcase(s, group, biggest.radius + 2, 0.75, 1, azimuth);
  let shown = 0;
  return withUpdate(preview, (_dt, time) => {
    const level = hold >= 1 && hold <= 5 ? hold : 1 + (Math.floor(time / 4) % 5);
    if (level === shown) return;
    if (shown) {
      const old = towns.get(shown);
      if (old) old.root.visible = false;
    }
    town(level).root.visible = true;
    shown = level;
  });
}

/** Roads the growing-town preview lays (cottages), and when. */
const PREVIEW_ROADS: readonly { key: string; at: number; points: readonly [Vec2, Vec2] }[] = [
  {
    key: 'road-east',
    at: 20,
    points: [
      { x: 4.5, z: 1 },
      { x: 21, z: 2 },
    ],
  },
  {
    key: 'road-south',
    at: 75,
    points: [
      { x: -1, z: 4.5 },
      { x: -2, z: 21 },
    ],
  },
  {
    key: 'road-west',
    at: 130,
    points: [
      { x: -4.5, z: -1 },
      { x: -21, z: -3 },
    ],
  },
];
const ROAD_PREVIEW_MATERIAL = new MeshLambertMaterial({ color: 0xa88a60 });

function levelRow(s: PreviewSettings, spacing: number, count: number, make: () => Leveled): PreviewScene {
  // Seen from where the game's camera starts (+x/+z), the row runs across the view.
  const azimuth = Math.PI / 4;
  const across = { x: Math.cos(azimuth), z: -Math.sin(azimuth) };
  const group = new Group();
  const copies: Leveled[] = [];
  // `?level=N` shows that level alone, up close (screenshots, reviews).
  const only =
    typeof location === 'undefined' ? 0 : Number(new URLSearchParams(location.search).get('level') ?? 0);
  if (only >= 1 && only <= count) {
    const copy = make();
    copy.setLevel(only, false);
    group.add(copy.root);
    return showcase(s, group, spacing * 0.62, 0.42, 0.72, azimuth);
  }
  for (let level = 1; level <= count; level++) {
    const copy = make();
    copy.setLevel(level, false);
    const t = (level - (count + 1) / 2) * spacing;
    copy.root.position.set(across.x * t, 0, across.z * t);
    group.add(copy.root);
    copies.push(copy);
    const mark = numeral(level);
    mark.rotation.y = azimuth;
    const ahead = spacing * 0.6;
    mark.position.set(across.x * t + Math.sin(azimuth) * ahead, 0, across.z * t + Math.cos(azimuth) * ahead);
    group.add(mark);
  }
  const preview = showcase(s, group, spacing * (0.6 * count - 0.05), 0.42, 0.72, azimuth);
  return withUpdate(preview, (_dt, time) => copies[0]?.setLevel(1, time % 8 > 4));
}

const WALL_LEVEL_NAMES = ['Fence', 'Palisade', 'Wall-walk', 'Stone foot', 'Stone wall'];

/**
 * The five wall levels side by side (I the fence, II–V walls), each a 3 m stretch of 1 m panels as
 * in the game, its numeral in stones and its name on the ground; `mark` (1–5, 0 none) is labelled
 * as this card's option.
 */
function wallLadder(
  s: PreviewSettings,
  mark: number,
  build: (len: number, seed: number, tier: number) => BufferGeometry,
): PreviewScene {
  const group = new Group();
  for (let tier = 1; tier <= 5; tier++) {
    const holder = new Group();
    const len = 3;
    // Panels a meter long as in the game; the first one carries the way up (seed % 4 === 0).
    for (let i = 0; i < len; i++) {
      const panel = new Mesh(build(1, tier * 40 + i, tier), PAINTED_FLAT);
      panel.castShadow = true;
      panel.position.z = i;
      holder.add(panel);
    }
    const x = (tier - 3) * 3.1;
    holder.position.set(x, 0, -len / 2);
    group.add(holder);
    const num = numeral(tier);
    num.scale.setScalar(0.7);
    num.position.set(x, 0.02, 2.1);
    group.add(num);
    const label = textSprite(
      WALL_LEVEL_NAMES[tier - 1] ?? '',
      tier === mark ? 'this option' : `level ${tier}`,
    );
    label.scale.setScalar(2.1);
    label.position.set(x, 0.05, 3.1);
    group.add(label);
  }
  return showcase(s, group, 8.2);
}

/** The level as a Roman numeral (I–V) laid in pale stones on the ground, reading along x. */
function numeral(level: number): Object3D {
  const parts: BufferGeometry[] = [];
  const bar = new BoxGeometry(0.16, 0.06, 0.8);
  const cap = new BoxGeometry(0.38, 0.06, 0.12);
  const letters = ['', 'I', 'II', 'III', 'IV', 'V'][level] ?? String(level);
  const step = 0.42;
  [...letters].forEach((ch, i) => {
    const bx = (i - (letters.length - 1) / 2) * step;
    if (ch === 'I') {
      parts.push(painted(bar, 0xe8e2d4, { at: [bx, 0.03, 0] }));
      for (const dz of [-0.4, 0.4]) parts.push(painted(cap, 0xe8e2d4, { at: [bx, 0.03, dz] }));
    } else {
      // V: two bars meeting at the bottom (+z is toward the viewer).
      for (const s of [-1, 1])
        parts.push(painted(bar, 0xe8e2d4, { at: [bx + s * 0.12, 0.03, 0], rot: [0, -s * 0.3, 0] }));
    }
  });
  const mesh = new Mesh(mergeParts(parts), PAINTED_FLAT);
  mesh.receiveShadow = true;
  return mesh;
}

function lights(scene: Scene, radius: number, light?: Daylight): void {
  scene.add(
    new HemisphereLight(
      light?.hemiSky ?? PALETTE.hemiSky,
      light?.hemiGround ?? PALETTE.hemiGround,
      light?.hemiIntensity ?? 1.5,
    ),
  );
  const sun = new DirectionalLight(light?.sun ?? PALETTE.sun, light?.sunIntensity ?? 2.6);
  sun.position.set(-radius * 1.6, radius * 2.6, radius * 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -radius * 1.6;
  cam.right = cam.top = radius * 1.6;
  cam.near = 0.1;
  cam.far = radius * 8;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
}

/**
 * Attack an area, as a moment (catalog media 'moment'): Z and a click, the mark appears, four
 * soldiers march there in a block and fight the three raiders they meet; one raider falls. Loops
 * every 11 s with a caption for each step.
 */
function attackMoment(s: PreviewSettings, marker: AttackMarkerVariant): PreviewScene {
  const LOOP = 11;
  const CLICK = 0.8;
  const ARRIVE = 5.2;
  const START_X = -7.5;
  const STOP_X = 0.2;
  const group = new Group();
  const mark = marker.build(s.teamColor);
  mark.root.position.set(1.6, 0, 0);
  group.add(mark.root);
  const kinds = ['spearman', 'spearman', 'clubman', 'clubman'] as const;
  const soldiers = kinds.map((k, i) => {
    const m = s.design.militia.build(s.teamColor, k);
    m.root.rotation.y = Math.PI / 2;
    group.add(m.root);
    return { m, row: (i % 2) * 1.1 - 0.55, col: Math.floor(i / 2) * 1.1, kind: k };
  });
  const raiders = [0, 1, 2].map((i) => {
    const m = s.design.militia.build(0xb2382c, 'clubman');
    m.root.position.set(2.9 + (i % 2) * 0.6, 0, (i - 1) * 1.15);
    m.root.rotation.y = -Math.PI / 2;
    group.add(m.root);
    return m;
  });
  // A cursor arrow over the spot as it is clicked.
  const cursor = new Mesh(new ConeGeometry(0.22, 0.6, 3), new MeshBasicMaterial({ color: 0xd8452f }));
  cursor.rotation.x = Math.PI;
  group.add(cursor);
  // Frame the whole march (models stand at the origin until the first update places them).
  const span = new Mesh(new BoxGeometry(14.5, 1.6, 4));
  span.position.set(-2.2, 0.8, 0);
  group.add(span);
  const preview = showcase(s, group, 9.5, 0.7, 0.8, 0.25);
  group.remove(span);
  const result = withUpdate(preview, (_dt, time) => {
    const t = time % LOOP;
    const age = (t - CLICK) / 3.5;
    mark.root.visible = age >= 0 && age < 1;
    if (mark.root.visible) mark.setAge(age);
    // A red arrow comes down fast and presses (squashes) on the click.
    cursor.visible = t > CLICK - 0.35 && t < CLICK + 0.35;
    cursor.position.set(1.6, 0.75 + Math.max(0, CLICK - t) * 4, 0);
    const press = Math.abs(t - CLICK) < 0.08 ? 0.6 : 1;
    cursor.scale.set(1 / Math.sqrt(press), press, 1 / Math.sqrt(press));
    const marching = Math.min(1, Math.max(0, (t - CLICK) / (ARRIVE - CLICK)));
    const fighting = t >= ARRIVE && t < LOOP - 1.2;
    soldiers.forEach(({ m, row, col, kind }, i) => {
      const x = START_X + (STOP_X - START_X) * marching - col;
      m.root.position.set(x, 0, row);
      if (t > CLICK && t < ARRIVE)
        animateHuman(m, { action: 'walk', walkPhase: t * 1.6 + i * 0.25, swing: 0, time: t });
      else if (fighting && col === 0)
        animateHuman(m, {
          action: kind === 'spearman' ? 'thrust' : 'strike',
          walkPhase: 0,
          swing: (t * 1.1 + i * 0.3) % 1,
          blow: Math.floor(t * 1.1),
          time: t,
        });
      else animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: t + i });
    });
    raiders.forEach((m, i) => {
      // The middle raider falls three seconds into the fight; the others keep swinging.
      const down = i === 1 && t > ARRIVE + 3;
      m.root.rotation.z = down ? Math.min(Math.PI / 2, (t - ARRIVE - 3) * 4) : 0;
      if (fighting && !down)
        animateHuman(m, {
          action: 'strike',
          walkPhase: 0,
          swing: (t * 0.9 + i * 0.45) % 1,
          blow: Math.floor(t),
          time: t,
        });
      else animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: t + i * 2 });
    });
    result.caption =
      t < CLICK + 0.3
        ? 'Z (or Attack), then click the ground'
        : t < ARRIVE
          ? 'The mark stays; the soldiers march there in formation'
          : t < LOOP - 1.2
            ? 'They fight every enemy they meet on the way and there'
            : 'Done: they hold the area';
  });
  return result;
}

/** Model on a round grass stand, framed by the camera, optionally turning. */
function showcase(
  s: PreviewSettings,
  content: Object3D,
  standRadius: number,
  elevation = 0.5,
  zoom = 1,
  azimuth = 0.7,
  /** Daylight (World Colors): the picked one unless a preview shows another. */
  light: Daylight = s.design.worldColors.light,
): PreviewScene {
  const scene = new Scene();
  scene.background = new Color(light.skyHorizon);
  lights(scene, standRadius, light);

  const stand = new Mesh(
    new CircleGeometry(standRadius, 48).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: s.design.ground.grassMid, roughness: 1 }),
  );
  stand.position.y = -0.005;
  stand.receiveShadow = true;

  const turntable = new Group();
  turntable.add(stand, content);
  scene.add(turntable);

  const { camera, target } = frame(content, elevation, zoom, azimuth);
  return {
    scene,
    camera,
    target,
    update(dt) {
      if (s.turntable) turntable.rotation.y += dt * 0.35;
    },
  };
}

/** Camera looking at `content` from above-front, fitting its bounds (zoom < 1 = closer). */
function frame(
  content: Object3D,
  elevation: number,
  zoom: number,
  azimuth: number,
): { camera: PerspectiveCamera; target: Vector3 } {
  const camera = new PerspectiveCamera(32, 4 / 3, 0.05, 500);
  const sphere = new Box3().setFromObject(content).getBoundingSphere(new Sphere());
  const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.95 * zoom;
  camera.position.set(
    sphere.center.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
    sphere.center.y + Math.sin(elevation) * distance,
    sphere.center.z + Math.cos(azimuth) * Math.cos(elevation) * distance,
  );
  camera.lookAt(sphere.center);
  return { camera, target: sphere.center.clone() };
}

function withUpdate(preview: PreviewScene, extra: (dt: number, time: number) => void): PreviewScene {
  return {
    ...preview,
    update(dt, time) {
      preview.update(dt, time);
      extra(dt, time);
    },
  };
}

function animateWorker(
  model: HumanModel,
  pose: WorkerPoseMode,
  time: number,
  category: 'worker' | 'miner' | 'builder',
): void {
  const miner = category === 'miner';
  const def = UNIT_DEFS[category];
  // The "work" pose: chop (workers), pickaxe strike (miners), hammering (builders).
  const work: HumanAction = miner ? 'mine' : category === 'builder' ? 'hammer' : 'chop';
  const action: HumanAction =
    pose === 'walk' ? 'walk' : pose === 'carry' ? 'carry' : pose === 'chop' ? work : 'idle';
  animateHuman(model, {
    action,
    walkPhase: (time * def.speed) / 1.15,
    swing: (time / (category === 'builder' ? 0.8 : def.gatherSeconds)) % 1,
    time,
    load: miner ? 'gold' : 'wood',
  });
  // Same side-on stance as in game, so the swing lands on the trunk.
  model.root.rotation.y = action === 'chop' ? CHOP_STANCE_YAW : 0;
}

/** A plank wall section in front of the builder (what the hammer hits). */
function plankWall(): Group {
  const g = new Group();
  const wall = new Mesh(
    mergeParts([
      painted(new BoxGeometry(1.4, 1.5, 0.08), 0xa8763f, { at: [0, 0.75, 0], jitter: 0.08 }),
      painted(new BoxGeometry(0.1, 1.6, 0.12), 0x5c3b22, { at: [-0.7, 0.8, 0.02], jitter: 0 }),
      painted(new BoxGeometry(0.1, 1.6, 0.12), 0x5c3b22, { at: [0.7, 0.8, 0.02], jitter: 0 }),
    ]),
    PAINTED_FLAT,
  );
  wall.castShadow = true;
  g.add(wall);
  g.position.set(0, 0, 0.75);
  return g;
}

/** A gold deposit's rock and gold meshes as one group. */
function goldDeposit(style: GoldDepositStyle, seed: number): Group {
  const geo = style.build(seed);
  const g = new Group();
  for (const [geometry, material] of [
    [geo.rock, PAINTED_FLAT],
    [geo.gold, GOLD_MATERIAL],
  ] as const) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

/** A gold deposit in front of the miner (where the pick lands). */
function miningRock(style: GoldDepositStyle): Group {
  const rock = goldDeposit(style, 5);
  rock.scale.setScalar(0.7);
  rock.position.set(0, 0, 1.45);
  return rock;
}

/**
 * Mountain-foot stone: a rock slope rising behind two deposits in their
 * "foot" form, one open-field deposit in front, and a worker for scale.
 */
function stoneAtMountain(style: StoneDepositStyle, s: PreviewSettings): PreviewScene {
  const group = new Group();
  // Craggy rock face in the chosen mountain colors (user feedback: the
  // smooth ramp needed "more liveliness, texture and angles").
  const slope = new Mesh(rockFaceGeometry(s.design.mountains), PAINTED_FLAT);
  slope.position.z = -1.6 - ROCK_FACE_FOOT_Z;
  slope.castShadow = true;
  slope.receiveShadow = true;
  group.add(slope);

  const place = (geo: BufferGeometry, x: number, z: number, rotY: number): void => {
    const mesh = new Mesh(geo, PAINTED_FLAT);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  place(style.buildFoot?.(13) ?? style.build(13), -1.6, -0.4, 0.15);
  place(style.buildFoot?.(7932) ?? style.build(7932), 1.9, -0.6, -0.2);
  place(style.build(15851), 0.4, 3.2, 1.1);

  const worker = s.design.worker.build(s.teamColor);
  animateHuman(worker, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
  worker.root.position.set(2.6, 0, 2.2);
  worker.root.rotation.y = -0.8;
  group.add(worker.root);
  return showcase(s, group, 5.5, 0.42, 0.85);
}

/** A trunk in front of the worker (where a real tree would be) to show the chop. */
function choppingTrunk(): Group {
  const g = new Group();
  const trunk = new Mesh(
    mergeParts([
      painted(new CylinderGeometry(0.13, 0.18, 1.6, 8), 0x6b4a2f, { at: [0, 0.8, 0], jitter: 0.08 }),
      painted(new CylinderGeometry(0.125, 0.125, 0.02, 8), 0xdcbc8a, { at: [0, 1.61, 0], jitter: 0 }),
      // Pale notch where the axe bites.
      painted(new CylinderGeometry(0.135, 0.135, 0.1, 8), 0xc9a06a, { at: [0, 0.78, 0], jitter: 0 }),
    ]),
    PAINTED_FLAT,
  );
  trunk.castShadow = true;
  g.add(trunk);
  g.position.set(0, 0, 1.15);
  return g;
}

/**
 * Two trees on a loop: chopped, felled (tipping over onto the ground), then
 * their wood carried off load by load, and back up again.
 */
function fallingTrees(style: FallenTreeStyle, s: PreviewSettings): PreviewScene {
  const CYCLE = 10;
  const world = createWorld(1, 'starter');
  const group = new Group();
  const spots = [
    { x: -0.5, z: -2.5, at: 0.8 },
    { x: 2.2, z: -4.2, at: 2.2 },
  ];
  let views: { view: TreeView; node: ReturnType<typeof spawnResourceNode>; at: number }[] = [];
  const reset = (): void => {
    for (const v of views) group.remove(v.view.root);
    world.nodes.clear();
    views = spots.map((p) => {
      const node = spawnResourceNode(world, 'tree', { x: p.x, z: p.z });
      const view = new TreeView(node, world, s.design.trees, style);
      view.root.position.y = 0;
      group.add(view.root);
      return { view, node, at: p.at };
    });
  };
  reset();
  const worker = s.design.worker.build(s.teamColor);
  animateHuman(worker, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
  worker.root.position.set(-1.6, 0, -1);
  worker.root.rotation.y = 0.6;
  group.add(worker.root);
  let last = 0;
  const preview = showcase(s, group, 6.5, 0.5, 0.95);
  return withUpdate(preview, (dt, time) => {
    const t = time % CYCLE;
    if (t < last) reset();
    last = t;
    for (const v of views) {
      const { node } = v;
      if (!node.felled && t > v.at - 0.6) node.work = Math.floor((t - v.at + 0.6) * 5);
      if (!node.felled && t > v.at) node.felled = true;
      // Wood carried off from 2.5 s after the fall, gone by the end of the loop.
      const share = Math.min(1, Math.max(0, (t - v.at - 2.5) / (CYCLE - v.at - 3.5)));
      if (node.felled) node.amount = Math.max(1, Math.round(FOREST.yield.mature * (1 - share)));
      v.view.update(node, dt, time, 'none', preview.camera.quaternion);
    }
  });
}

function treeGrove(style: TreeStyle): Group {
  const group = new Group();
  const spots: [number, number][] = [
    [0, 0],
    [2.4, 0.9],
    [-2.2, 1.1],
    [1.1, -2.2],
    [-1.4, -2.0],
  ];
  spots.forEach(([x, z], i) => {
    const speciesIndex = i % style.species.length;
    const species = style.species[speciesIndex];
    const mesh = new Mesh(
      treeGeometry(style, speciesIndex, i % 3),
      species?.smooth ? PAINTED_SMOOTH : PAINTED_FLAT,
    );
    mesh.position.set(x, 0, z);
    mesh.rotation.y = i * 1.3;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  const stump = new Mesh(stumpGeometry(style), PAINTED_FLAT);
  stump.position.set(2.6, 0, -1.6);
  stump.castShadow = true;
  group.add(stump);
  return group;
}

interface PatchOptions {
  design: Pick<ActiveDesign, 'ground' | 'mountains' | 'water' | 'rocks' | 'flora'>;
  center: { x: number; z: number };
  size: number;
  /** Camera offset from the patch center (y is added to the ground height there). */
  camera: [number, number, number];
  /** Adds to the patch once its terrain is built; may return a per-frame update. */
  extra?: (terrain: Mesh, turntable: Group) => ((time: number) => void) | undefined;
  /** Holes in the mountain where a Mountain Face is cut into it. */
  cuts?: readonly RockCut[];
}

/** A real piece of the game map (terrain, plants, rocks, water) in the given styles. */
function mapPatch(s: PreviewSettings, o: PatchOptions): PreviewScene {
  const scene = new Scene();
  scene.background = new Color(PALETTE.skyHorizon);
  const { center, size } = o;
  lights(scene, size / 2);
  const spec = createTerrainSpec(1, 'frontier');
  const half = size / 2;

  const turntable = new Group();
  const terrain = createTerrainMesh(
    spec,
    o.design,
    { centerX: center.x, centerZ: center.z, size },
    o.cuts ?? [],
  );
  turntable.add(terrain);
  turntable.add(
    scatterGroundDetail({
      spec,
      seed: 7,
      area: { minX: center.x - half, maxX: center.x + half, minZ: center.z - half, maxZ: center.z + half },
      ground: o.design.ground,
      rocks: o.design.rocks,
      flora: o.design.flora,
      density: (size * size) / FULL_MAP_AREA,
    }),
  );
  const water = new WaterView(spec, o.design.water, { minX: center.x - half, maxX: center.x + half });
  // Only where it runs over the patch (a river beyond its edge hung in the air).
  water.mesh.geometry.computeBoundingBox();
  const wb = water.mesh.geometry.boundingBox;
  if (!wb || (wb.max.z > center.z - half && wb.min.z < center.z + half)) turntable.add(water.mesh);
  const tick = o.extra?.(terrain, turntable);
  turntable.position.set(-center.x, 0, -center.z);
  const pivot = new Group();
  pivot.add(turntable);
  scene.add(pivot);

  const camera = new PerspectiveCamera(32, 4 / 3, 0.1, 600);
  const groundY = terrainHeight(spec, center.x, center.z);
  camera.position.set(o.camera[0], groundY + o.camera[1], o.camera[2]);
  const target = new Vector3(0, groundY, 0);
  camera.lookAt(target);
  return {
    scene,
    camera,
    target,
    update(dt, time) {
      water.update(time);
      tick?.(time);
      if (s.turntable) pivot.rotation.y += dt * 0.12;
    },
  };
}

/** A hilly stretch outside the start area, up to the nearest mountain's flank. */
function groundPatch(style: (typeof GROUND_STYLES)[number], s: PreviewSettings): PreviewScene {
  return mapPatch(s, {
    design: { ...s.design, ground: style },
    // Meadow in front, a mountain flank behind: shows terrain levels and
    // where walkable ground ends (round 3 marks it).
    center: { x: -26, z: 36 },
    size: 58,
    camera: [-30, 20, -24],
  });
}

/** The nearest mountain massif, whole, in this mountain style. */
/**
 * The new units' looks doing their thing (newUnits.ts): archers drawing and loosing in turn, a
 * banner bearer with soldiers round him, a piper playing, shield men on guard beside a plain one.
 */
function unitLookScene(
  category: 'archer' | 'bannerBearer' | 'bagpiper' | 'shieldMen',
  variantId: string,
  s: PreviewSettings,
): PreviewScene {
  const group = new Group();
  const actors: { m: UnitLookModel; action: string; offset: number }[] = [];
  // Every action side by side, each labelled (lab note on Woodland Hood: "show them walking and in
  // other positions, not only shooting").
  const row = (build: (i: number) => UnitLookModel, z: number, gap: number): void => {
    const first = build(0);
    first.actions.forEach((act, i) => {
      const m = i === 0 ? first : build(i);
      const x = (i - (first.actions.length - 1) / 2) * gap;
      m.human.root.position.set(x, 0, z);
      group.add(m.human.root);
      actors.push({ m, action: act.id, offset: i * 0.7 });
      const label = textSprite(act.label, '');
      label.position.set(x, 0.05, z + 0.75);
      label.scale.setScalar(0.55);
      group.add(label);
    });
  };
  if (category === 'archer') {
    const v = resolveVariant(ARCHER_VARIANTS, variantId);
    row(() => v.build(s.teamColor), 0, 1.5);
  } else if (category === 'bannerBearer') {
    const v = resolveVariant(BANNER_BEARER_VARIANTS, variantId);
    // A look that improves: one row per level, front to back, each named (lab note, 2026-12-31:
    // "have 3 levels").
    const levels = v.levelNames ?? [''];
    levels.forEach((name, li) => {
      const z = ((levels.length - 1) / 2 - li) * 1.7;
      row(
        () => {
          const m = v.build(s.teamColor);
          m.setLevel?.(li + 1);
          return m;
        },
        z,
        1.6,
      );
      if (name) {
        const label = textSprite(name, '');
        label.position.set(-2.1, 0.05, z);
        label.scale.setScalar(0.6);
        group.add(label);
      }
    });
  } else if (category === 'bagpiper') {
    const v = resolveVariant(BAGPIPER_VARIANTS, variantId);
    row(() => v.build(s.teamColor), 0, 1.4);
  } else {
    // Spearmen in front, clubmen behind, each shield with its own random design.
    const v = resolveVariant(SHIELD_LOOK_VARIANTS, variantId);
    row((i) => v.build(s.teamColor, 'spearman', 11 + i), 0.9, 1.3);
    row((i) => v.build(s.teamColor, 'clubman', 23 + i), -1.1, 1.3);
  }
  return withUpdate(showcase(s, group, 3.8, 0.45), (_dt, time) => {
    for (const { m, action, offset } of actors) m.pose(time + offset, action);
  });
}

/**
 * Mountain Rocks where the rules put them, on a real mountain from the terrain (lab notes,
 * 2027-01-01: "show it in the mountain, how it is built into it, natural; several in different
 * parts of the mountains; nice rules about the mountain's height, size, angle and the side";
 * "more angles and examples on mountains"): round the mountain, every spot that passes
 * QUARRY.rockSite, spread apart, each on a different side, its measurements written by it. Each
 * rock faces downhill and sits on the ground at its front, as in the game; a Quarry stands where
 * placing one snaps to. `mode` 'rock': the rock at several stages of being mined (the first one
 * untouched, no Quarry yet); 'quarry': the Quarry's own stages.
 */
const BIG_STONES = BIG_STONE_IDS;

function mountainSitesPatch(
  s: PreviewSettings,
  mode: 'rock' | 'quarry',
  quarryLook: QuarryVariant,
  rockLook: MountainRockVariant,
): PreviewScene {
  const spec = createTerrainSpec(1, 'frontier');
  // The mountain with the most good spots.
  type Site = { p: Vec2; site: RockSite };
  // All round its foot (each site on its own side of the mountain).
  const sitesOf = (m: { x: number; z: number; radius: number }): Site[] => {
    const out: Site[] = [];
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      for (const k of [0.9, 1.0, 1.1, 1.2, 1.3, 1.5]) {
        const p = { x: m.x + Math.sin(ang) * m.radius * k, z: m.z + Math.cos(ang) * m.radius * k };
        const site = rockSite(spec, p);
        if (site.ok && out.every((o) => Math.hypot(o.p.x - p.x, o.p.z - p.z) > 15)) {
          out.push({ p, site });
          break;
        }
      }
    }
    return out;
  };
  const best = spec.massifs
    .map((m) => ({ m, sites: sitesOf(m) }))
    .sort((x, y) => y.sites.length - x.sites.length)[0];
  const m = best?.m ?? { x: 50, z: 30, radius: 18 };
  const sites = (best?.sites ?? []).slice(0, 6);
  const quarryStages = [
    { name: 'Site staked', build: 0.1, workers: 0, stock: 0, left: 1 },
    { name: 'Being built', build: 0.6, workers: 0, stock: 0, left: 1 },
    { name: 'Built, 1 miner', build: 1, workers: 1, stock: 0.1, left: 0.95 },
    { name: '2 miners', build: 1, workers: 2, stock: 0.3, left: 0.7 },
    { name: '4 miners', build: 1, workers: 4, stock: 0.6, left: 0.45 },
    { name: '6 miners, worked deep', build: 1, workers: 6, stock: 1, left: 0.15 },
  ];
  const rockStages = [1, 0.85, 0.6, 0.4, 0.2, 0.05];
  // `?site=N` looks at one of them from in front, close (a stone and its quarry).
  const focus = Number(new URLSearchParams(window.location.search).get('site') ?? NaN);
  const one = Number.isFinite(focus) ? sites[focus] : undefined;
  const size = one ? 34 : m.radius * 4.6;
  // From high over the plain side, so every side's rock shows round the peak (orbit to go round).
  const toward = one ? Math.atan2(one.site.front.x, one.site.front.z) + 0.5 : Math.atan2(-m.x, -m.z);
  const centre = one
    ? { x: one.p.x + one.site.front.x * 4, z: one.p.z + one.site.front.z * 4 }
    : { x: m.x, z: m.z };
  const cuts: RockCut[] = rockLook.cutsMountain
    ? sites.map(({ p, site }) => ({
        x: p.x,
        z: p.z,
        yaw: Math.atan2(site.front.x, site.front.z),
        ...FACE_CUT,
      }))
    : [];
  return mapPatch(s, {
    design: s.design,
    center: centre,
    size,
    cuts,
    camera: one
      ? [Math.sin(toward) * 20, 13, Math.cos(toward) * 20]
      : [Math.sin(toward) * size * 0.3, size * 0.78, Math.cos(toward) * size * 0.3],
    extra: (_terrain, turntable) => {
      sites.forEach(({ p, site }, i) => {
        const f = site.front;
        const yaw = Math.atan2(f.x, f.z);
        const h = (d: number): number => terrainHeight(spec, p.x + f.x * d, p.z + f.z * d);
        // A Quarry built into the big stone needs that stone.
        // The quarry page always shows a big stone in the mountain (user, 2027-01-01: "back to the
        // bad one"): the picked one if it is a big stone, else the first.
        const stoneLook =
          mode === 'quarry' && !BIG_STONES.includes(rockLook.id)
            ? (MOUNTAIN_ROCK_VARIANTS.find((v) => v.id === 'embedded-boulder') ?? rockLook)
            : rockLook;
        const rock = stoneLook.build(11 + i);
        const left = mode === 'quarry' ? (quarryStages[i]?.left ?? 1) : (rockStages[i] ?? 1);
        rock.setAmount(left);
        const rootY = Math.min(h(0), h(2.8)) - 0.2;
        rock.root.position.set(p.x, rootY, p.z);
        rock.root.rotation.y = yaw;
        // A look cut into the mountain follows the carved stone, as in the game.
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        rock.fit?.({
          top: (x, z) =>
            rockSurfaceHeight(spec, s.design.mountains, p.x + x * cy + z * sy, p.z - x * sy + z * cy) - rootY,
          bare: (x, z) => terrainHeight(spec, p.x + x * cy + z * sy, p.z - x * sy + z * cy) - rootY,
          rock: s.design.mountains.rock,
          rockDark: s.design.mountains.rockDark,
        });
        turntable.add(rock.root);
        // No Quarry by the untouched rock on the rock page: mining needs one. A big stone gets the
        // quarry built into it.
        const stage = quarryStages[i];
        if (mode === 'quarry' || i > 0) {
          const builtIn = QUARRY_VARIANTS.find((v) => v.id === 'stone-crane-slide');
          const bigStone = ['embedded-boulder', 'split-stone', 'sandstone-slab', 'granite-tor'].includes(
            rockLook.id,
          );
          const q = (mode === 'rock' && bigStone && builtIn ? builtIn : quarryLook).build(s.teamColor);
          const at = { x: p.x + f.x * QUARRY.yardDistance, z: p.z + f.z * QUARRY.yardDistance };
          q.setStock(mode === 'quarry' ? (stage?.stock ?? 0.5) : 0.2 + i * 0.15);
          const workers = mode === 'quarry' ? (stage?.workers ?? 0) : Math.min(6, i + 1);
          q.setWorking(workers > 0);
          q.setWorkers?.(workers);
          if (mode === 'quarry') q.setBuild?.(stage?.build ?? 1);
          const qy = terrainHeight(spec, at.x, at.z);
          q.root.position.set(at.x, qy, at.z);
          q.root.rotation.y = yaw;
          q.fit?.((x, z) => terrainHeight(spec, at.x + x * cy + z * sy, at.z - x * sy + z * cy) - qy);
          q.setWorked?.(1 - left);
          turntable.add(q.root);
        }
        // What it is, and the rules it meets, on the ground beyond the yard.
        const name =
          mode === 'quarry'
            ? (stage?.name ?? '')
            : `${Math.round(left * 100)}% left · rise ${site.behind.toFixed(0)} m / ${site.mountain.toFixed(0)} m`;
        const lab = { x: p.x + f.x * (QUARRY.yardDistance + 6), z: p.z + f.z * (QUARRY.yardDistance + 6) };
        const label = textSprite(name, '');
        label.position.set(lab.x, terrainHeight(spec, lab.x, lab.z) + 0.15, lab.z);
        label.rotation.z = -yaw;
        label.scale.setScalar(4.2);
        turntable.add(label);
      });
      return undefined;
    },
  });
}

function mountainPatch(style: MountainStyle, s: PreviewSettings): PreviewScene {
  const spec = createTerrainSpec(1, 'frontier');
  const m = spec.massifs[0] ?? { x: 50, z: 30, radius: 18 };
  return mapPatch(s, {
    design: { ...s.design, mountains: style },
    center: { x: m.x, z: m.z },
    size: m.radius * 3,
    camera: [m.radius * 2.4, m.radius * 1.9, m.radius * 2.4],
  });
}

/**
 * A bent trench dug into a patch of real terrain (ground and overlay both
 * dipped, as in the game), a dirt road crossing to the side, and a worker
 * standing down in it for scale.
 */
function trenchPatch(style: TrenchStyle, s: PreviewSettings): PreviewScene {
  const world = createWorld(1, 'starter');
  // Out on the grass, away from the town hall's trodden ground.
  const oz = 15;
  const lay = (surface: Surface, a: Vec2, b: Vec2, width: number): void => {
    for (const k of lineCells(world.nav, { x: a.x, z: a.z + oz }, { x: b.x, z: b.z + oz }, width))
      setSurface(world, k, surface);
  };
  lay('dirtRoad', { x: -5, z: 3.2 }, { x: 5, z: 3.2 }, 1.6);
  const corners = [
    { x: -4.5, z: -3 + oz },
    { x: 0.5, z: 0.5 + oz },
    { x: 4.5, z: -2.5 + oz },
  ];
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i - 1] as Vec2;
    const b = corners[i] as Vec2;
    for (const k of lineCells(world.nav, a, b, 1.2)) setSurface(world, k, 'trench');
    world.structures.push({ kind: 'trench', owner: 0, from: a, to: b });
  }
  const y0 = terrainHeight(world.terrain, 0, oz);
  const group = new Group();
  const ground = createTerrainMesh(world.terrain, s.design, { centerX: 0, centerZ: oz, size: 14 });
  applyGroundDip(ground, world, terrainDipAt);
  ground.position.set(0, -y0, -oz);
  ground.receiveShadow = true;
  group.add(ground);
  const overlay = new GroundOverlay(new Scene(), world, s.design.roads, style);
  overlay.mesh.position.set(0, -y0, -oz);
  const man = s.design.worker.build(s.teamColor);
  animateHuman(man, { action: 'idle', walkPhase: 0, swing: 0, time: 1 });
  man.root.position.set(0.5, -TRENCH_DEPTH, 0.5);
  man.root.rotation.y = 0.6;
  group.add(man.root);
  const patch = new Mesh(new BoxGeometry(11, 0.1, 9));
  patch.visible = false;
  group.add(patch);
  const preview = showcase(s, group, 6.5, 0.5, 0.55);
  // The flat stand would cover the dug hole: the terrain patch is the ground here.
  for (const child of group.parent?.children ?? []) if (child !== group) child.visible = false;
  group.add(overlay.mesh);
  // The earthwork: bank and dressing along the trench.
  // The second stretch shows the Staked Trenches upgrade.
  const works = new TrenchesView(new Scene(), style, (_w, _s, i) => i === 1);
  works.update(world);
  works.root.position.set(0, -y0, -oz);
  group.add(works.root);
  return preview;
}

/**
 * A stretch of land under the fog: a clear ring round two lookouts (with a
 * worker each), explored land dimmed round them, never-seen land beyond.
 */
function fogPatch(style: FogStyle, s: PreviewSettings): PreviewScene {
  const center = { x: -26, z: 36 };
  return mapPatch(s, {
    design: s.design,
    center,
    size: 70,
    camera: [-34, 30, -30],
    extra: (terrain, turntable) => {
      const fog = new FogOfWar(80, 0);
      fog.reveal(center.x + 4, center.z, 24, false);
      fog.reveal(center.x - 14, center.z - 12, 14, false);
      fog.reveal(center.x + 4, center.z, 11, true);
      fog.reveal(center.x - 14, center.z - 12, 8, true);
      const spec = createTerrainSpec(1, 'frontier');
      for (const at of [
        { x: center.x + 4, z: center.z },
        { x: center.x - 14, z: center.z - 12 },
      ]) {
        const w = s.design.worker.build(s.teamColor);
        w.root.position.set(at.x, terrainHeight(spec, at.x, at.z), at.z);
        turntable.add(w.root);
      }
      const veil = createFogVeil(terrain, fog, style);
      turntable.add(veil);
      return (time) => updateFogVeil(veil, fog, time);
    },
  });
}

/** A bend of the river including a ford (the light, shallow crossing). */
function waterPatch(style: WaterStyle, s: PreviewSettings): PreviewScene {
  const spec = createTerrainSpec(1, 'frontier');
  const ford = spec.river?.fords[1] ?? 0;
  return mapPatch(s, {
    design: { ...s.design, water: style },
    center: { x: ford + 6, z: riverCenterZ(spec, ford + 6) },
    size: 34,
    camera: [16, 14, 18],
  });
}

/** A straw butt on a stand: what the lab's throwers aim at. */
function strawTarget(x: number, z: number): Group {
  const g = new Group();
  g.position.set(x, 0, z);
  const butt = new Mesh(new CylinderGeometry(0.42, 0.42, 0.3, 14), flatMaterial(0xd9b765));
  butt.rotation.x = Math.PI / 2;
  butt.position.y = 0.95;
  g.add(butt);
  for (const [r, c] of [
    [0.3, 0xf1ece0],
    [0.18, 0xb83a2e],
    [0.07, 0xf1ece0],
  ] as const) {
    // Painted rings on the face toward the throwers, each a hair proud of the last.
    const ring = new Mesh(new CylinderGeometry(r, r, 0.01, 14), flatMaterial(c));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.95, -0.155 - (0.3 - r) * 0.03);
    g.add(ring);
  }
  for (const sx of [-0.3, 0.3]) {
    const leg = new Mesh(new BoxGeometry(0.06, 1.3, 0.06), flatMaterial(0x6b4a2f));
    leg.position.set(sx, 0.62, 0.12);
    leg.rotation.x = -0.15;
    g.add(leg);
  }
  return g;
}

let mapWorld: ReturnType<typeof createStartingScenario> | null = null;

/** The starting map every Strategic Map preview paints (built once). */
function mapPreviewWorld(): ReturnType<typeof createStartingScenario> {
  if (!mapWorld) {
    mapWorld = createStartingScenario(1);
    addHerds(mapWorld);
    addEnemyVillage(mapWorld);
  }
  return mapWorld;
}

let lastMapPaint = -Infinity;

/** Lets one map preview paint its land per quarter second, so opening the category doesn't freeze. */
function mapPaintSlotFree(): boolean {
  const now = performance.now();
  if (now - lastMapPaint < 250) return false;
  lastMapPaint = now;
  return true;
}

/** What plays for an action in a set: the library clip's name, or "ours" (hand-keyed). */
function motionLabel(set: MotionSet | null, action: HumanAction, tool: HumanTool): string {
  if (!set || set.keep?.[tool]?.includes(action)) return 'ours';
  if (action === 'idle' && (tool === 'spear' || tool === 'club') && set.guard)
    return `library: ${set.guard.clip}`;
  const use = set.actions[action];
  return use ? `library: ${use.clip}` : 'ours';
}

/** A flat label lying on the ground: a title and a smaller second line. */
function textSprite(title: string, sub: string): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(20, 14, 8, 0.72)';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#f6e6c4';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 56);
    ctx.fillStyle = sub === 'ours' || sub === 'this option' ? '#ffd27a' : '#9fd4ff';
    ctx.font = '34px Georgia, serif';
    ctx.fillText(sub, 256, 104);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(1.4, 0.35), new MeshBasicMaterial({ map: tex, transparent: true }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
