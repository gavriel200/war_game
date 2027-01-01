/**
 * Mirrors the simulation World into the Three.js scene.
 *
 * Each frame it reconciles: creates views for new entities, updates existing
 * ones, removes views whose entity is gone. Views never mutate the World.
 */
import { MountainRockView, YardStoneView } from './views/mountainRockView';
import { yardStone } from '../sim/quarry';
import { ForestBatch } from './forestBatch';
import { memoryMaterial, setMemoryLook } from './memoryLook';
import { footprintOf } from '../sim/buildings';
import { footprintDistance } from '../sim/footprint';
import type { Vec2 } from '../sim/core/vec2';
import {
  type Camera,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  type Object3D,
  type Scene,
  Sphere,
  type Vector3,
} from 'three';
import type { ActiveDesign } from '../design/design';
import { isBarbarian } from '../sim/barbarians';
import type { Building, EntityId, ResourceNode, ResourceType } from '../sim/types';
import { buildingCapacity } from '../sim/storage';
import { buildingHp, buildingMaxHp, type TraineeInfo, traineesAt } from '../sim/buildings';
import { AmountBar } from './views/amountBar';
import { hasTech, TECH_DEFS } from '../sim/tech';
import { MILITIA_KINDS, type MilitiaKind } from './catalog/militia';
import type { Trainee } from './views/hallDrill';
import { HallDrill } from './views/hallDrill';
import { getPlayer, isInside, type World } from '../sim/world';
import { type BuildingView, ConstructionView } from './views/constructionView';
import { TURN_STEPS } from '../sim/footprint';
import { GoldView } from './views/goldView';
import { LineSiteView } from './views/lineSiteView';
import type { NodeView } from './views/nodeView';
import { PileView } from './views/pileView';
import { RangeRing } from './views/rangeRing';
import { buildFoundation } from './views/foundation';
import {
  BUILDING_DEFS,
  QUARRY,
  RESOURCE_NODE_DEFS,
  secondsToTicks,
  UNIT_DEFS,
  WATCHTOWER,
} from '../sim/config';
import { terrainHeight } from '../sim/terrain';

/** The Forester's Lodge's range on the ground: a leafy green. */
export const RANGE_COLOR = 0x8fd65a;
import { ringState } from './views/selectionRing';
import { StoneView } from './views/stoneView';
import { TownHallView } from './views/townHallView';
import type { FlagVariant } from './catalog/flags';
import { TreeView } from './views/treeView';
import { UnitView } from './views/unitView';
import { FarCrowd } from './farCrowd';
import { farSource } from './farSource';
import type { FarFigureStyle } from './catalog/farFigures';
import { AutoBatch } from './batching/autoBatch';
import { refreshMatrices, setMatricesFrozen } from './batching/freeze';
import { BIG_STONE_IDS, MOUNTAIN_ROCK_VARIANTS, type MountainRockVariant } from './catalog/mountainRocks';
import { QUARRY_VARIANTS, type QuarryVariant } from './catalog/quarries';

export type PickKind = 'unit' | 'building' | 'node';

/**
 * A unit farther than this (m) outside the view isn't posed or drawn: no
 * animation, matrices or draw for what no one can see. The margin keeps
 * shadows falling into view and long spears at the edge right.
 */
const UNIT_CULL_MARGIN = 3;

/** Seconds a stump stays, then seconds it takes to sink away. */
const REMAINS_LINGER = 60;
const REMAINS_FADE = 15;

export interface Hover {
  kind: PickKind;
  id: EntityId;
}

/** Read-only view of what is selected (implemented by input/Selection). */
export interface SelectionView {
  readonly units: ReadonlySet<EntityId>;
  readonly building: EntityId | null;
  readonly node: EntityId | null;
}

export interface FrameInfo {
  alpha: number;
  dt: number;
  time: number;
  camera: Camera;
  selection: SelectionView;
  hover: Hover | null;
  /** What the local player sees: enemies out of sight and unexplored land show nothing. */
  fog?: FogQuery;
  /**
   * How far the camera stands from what it looks at (m): when given, every person switches to
   * the far figure or back together by it, not each by its own distance.
   */
  viewDistance?: number;
}

/** The fog of war as the views need it (render/fogOfWar.ts). */
export interface FogQuery {
  readonly player: number;
  seen(x: number, z: number): boolean;
  wasSeen(x: number, z: number): boolean;
}

export class WorldView {
  private readonly root = new Group();
  private readonly units = new Map<EntityId, UnitView>();
  private readonly frustum = new Frustum();
  private readonly viewProjection = new Matrix4();
  private readonly cullSphere = new Sphere();
  private readonly nodes = new Map<EntityId, NodeView>();
  /**
   * Fog memory (user, 2026-12-26: "stuff you saw like trees and stones should be as is when out of
   * view… if another player chops all the wood you won't know until you return"): nodes and other
   * players' buildings seen at least once. Out of sight they stay as last seen (not updated); one
   * gone out of sight lingers as a memory (`remembered*`) until its place is seen again; one that
   * appeared out of sight stays hidden until seen.
   */
  private readonly knownNodes = new Set<EntityId>();
  /** Out of sight and shown greyed (render/memoryLook.ts). */
  private readonly greyNodes = new Set<EntityId>();
  private readonly greyBuildings = new Set<EntityId>();
  /** Hides what stands on a building that only sight shows (watchmen on an enemy tower). */
  private readonly outOfSight = new Map<EntityId, () => void>();
  private readonly knownBuildings = new Set<EntityId>();
  private readonly rememberedNodes = new Map<EntityId, { view: NodeView; x: number; z: number }>();
  private readonly rememberedBuildings = new Map<EntityId, { view: BuildingView; x: number; z: number }>();
  private readonly highlightScratch: Object3D[] = [];
  private readonly buildings = new Map<EntityId, BuildingView>();
  /** Ruins of destroyed buildings (World.ruins), by where and when they fell. */
  private readonly ruins = new Map<string, Object3D>();
  /** Each building's yard and the level it was built for. */
  private readonly foundations = new Map<EntityId, { level: number; root: Object3D }>();
  /** Working ranges (Forester's Lodge), shown when selected or hovered. */
  private readonly rangeRings = new Map<EntityId, RangeRing>();
  /** Health bars over damaged buildings (made when first hurt). */
  private readonly healthBars = new Map<EntityId, AmountBar>();
  /** Research progress over buildings that are learning (dimmed while nobody is inside to learn). */
  private readonly researchBars = new Map<EntityId, AmountBar>();
  /** Stumps and the like: they sink away after a while. */
  private readonly remains: { object: Object3D; age: number }[] = [];
  /**
   * Static meshes merged per unit and building (render/batching): a unit's
   * batch is rebuilt when its model is swapped (a worker turned miner).
   */
  private readonly unitBatches = new Map<EntityId, { model: UnitView['model']; batch: AutoBatch }>();
  private readonly buildingBatches = new Map<EntityId, AutoBatch>();
  /** Each player's banner, where it isn't the design's base flag (the player chose another). */
  private readonly flags = new Map<number, FlagVariant>();
  /** Far-away units, drawn together (null until a far look is picked). */
  private crowd: FarCrowd | null = null;
  /**
   * Units farther than this from the camera (m) are drawn as far figures;
   * back to the full model nearer than `farLeave` (the gap keeps a unit at
   * the edge from flickering). Set by the graphics quality; at 55 m a person
   * is ~25 px tall on a 1080p screen.
   */
  private farEnter = 38;
  private farLeave = 34;
  /** Whether the camera is far enough out that everyone is drawn as far figures (hysteresis). */
  private farView = false;

  /** Where units turn into far figures and back (m from the camera). */
  setFarDistance(enter: number, leave: number): void {
    this.farEnter = enter;
    this.farLeave = Math.min(leave, enter);
  }

  constructor(
    scene: Scene,
    _world: World,
    private readonly design: ActiveDesign,
  ) {
    this.root.name = 'world';
    scene.add(this.root);
    this.root.add(this.forest.root);
    this.setFarFigures(design.farFigures);
  }

  /**
   * The Mountain Rock and Quarry looks, kept as a pair (user, 2027-01-01: the new quarry showed
   * on the old rock pile): a quarry built into a big stone gets a big stone, a big stone gets a
   * quarry built into it.
   */
  private stoneLooks(): { rock: MountainRockVariant; quarry: QuarryVariant } {
    const rock = this.design.mountainRock;
    const quarry = this.design.quarry;
    const bigRock = BIG_STONE_IDS.includes(rock.id);
    const builtIn = quarry.id.startsWith('stone-');
    if (builtIn && !bigRock)
      return { rock: MOUNTAIN_ROCK_VARIANTS.find((v) => v.id === 'embedded-boulder') ?? rock, quarry };
    if (bigRock && !builtIn)
      return { rock, quarry: QUARRY_VARIANTS.find((v) => v.id === 'stone-crane-slide') ?? quarry };
    return { rock, quarry };
  }

  /** Draws far units in `style` from now on; null: always the full models. */
  setFarFigures(style: FarFigureStyle | null): void {
    if (this.crowd) {
      this.root.remove(this.crowd.root);
      this.crowd.dispose();
    }
    this.crowd = style ? new FarCrowd(style, farSource(this.design)) : null;
    if (this.crowd) this.root.add(this.crowd.root);
    if (!this.crowd) for (const view of this.units.values()) view.setFar(false);
  }

  private createNodeView(node: ResourceNode, world: World): NodeView {
    switch (node.kind) {
      case 'tree':
        return new TreeView(node, world, this.design.trees, this.design.fallenTrees);
      case 'stoneDeposit':
        return new StoneView(node, world, this.design.stone);
      case 'goldDeposit':
        return new GoldView(node, world, this.design.gold);
      case 'mountainRock':
        return new MountainRockView(node, world, this.stoneLooks().rock, this.design.mountains);
      case 'woodPile':
      case 'stonePile':
      case 'goldPile':
        return node.yardOf !== undefined ? new YardStoneView() : new PileView(node, world);
    }
  }

  /** Ruins appear where buildings fell and go when built over or weathered (World.ruins). */
  private syncRuins(world: World): void {
    if (world.ruins.length === 0 && this.ruins.size === 0) return;
    const live = new Set<string>();
    for (const r of world.ruins) {
      const key = `${r.kind}:${r.pos.x}:${r.pos.z}:${r.tick}`;
      live.add(key);
      if (this.ruins.has(key)) continue;
      const fp = BUILDING_DEFS[r.kind].footprint;
      let hx = 1.5;
      let hz = 1.5;
      for (const part of fp)
        if (part.shape === 'rect') {
          hx = Math.max(Math.abs(part.minX), part.maxX);
          hz = Math.max(Math.abs(part.minZ), part.maxZ);
        } else if (part.shape === 'circle') {
          hx = hz = part.r + Math.max(Math.abs(part.x), Math.abs(part.z));
        }
      const obj = this.design.ruins.build({
        kind: r.kind,
        halfX: hx,
        halfZ: hz,
        level: r.level,
        team: getPlayer(world, r.owner).color,
        seed: r.tick,
      });
      obj.position.set(r.pos.x, terrainHeight(world.terrain, r.pos.x, r.pos.z), r.pos.z);
      this.root.add(obj);
      this.ruins.set(key, obj);
    }
    for (const [key, obj] of this.ruins)
      if (!live.has(key)) {
        this.root.remove(obj);
        obj.traverse((o) => {
          if (o instanceof Mesh) o.geometry.dispose();
        });
        this.ruins.delete(key);
      }
  }

  private createBuildingView(building: Building, world: World): BuildingView {
    const team = getPlayer(world, building.owner).color;
    if (building.line) return new LineSiteView(building, world, this.design.roads);
    switch (building.kind) {
      case 'roadDirt':
      case 'roadWood':
      case 'roadStone':
      case 'trench':
      case 'fence':
      case 'palisade':
      case 'wallWalk':
      case 'stoneFootWall':
      case 'stoneWall':
        return new LineSiteView(building, world, this.design.roads);
      case 'gate': {
        const model = this.design.gate.build(team);
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel?.(b.level, b.upgrade !== null),
        );
      }
      case 'ranch': {
        const model = this.design.ranch.build(team, this.design.horse);
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) => {
          model.setHorses(b.horses);
          model.setLevel?.(b.level, b.upgrade !== null);
        });
      }
      case 'watchtower': {
        const model = this.design.watchtower.build(team);
        model.setLevel(building.level, false);
        // The signal fire burns while the watch sees enemy fighters (checked twice a second).
        let lit = false;
        let checked = -1;
        let manned = -1;
        // Out of sight, nobody is shown on it (user, 2026-12-26: enemy people not seen are hidden,
        // "also on watch towers"); seen again, its real crew.
        this.outOfSight.set(building.id, () => {
          model.setCrew?.(0);
          manned = -1;
          checked = -1;
        });
        return new ConstructionView(building, world, model.root, team, (b, w, time) => {
          model.setLevel(b.level, b.upgrade !== null);
          if (time - checked < 0.5) return;
          checked = time;
          // The watchmen on the deck are its real crew (user: "see who is in a building"); only a
          // manned tower lights its fire (and rings the bell: sim/systems/alarm.ts).
          let crew = 0;
          for (const u of w.units.values())
            if (u.task.kind === 'garrison' && u.task.buildingId === b.id && u.task.phase === 'inside') crew++;
          if (crew !== manned) model.setCrew?.(crew);
          manned = crew;
          const now = crew > 0 && towerSeesEnemy(w, b);
          if (now !== lit) model.setSignal?.(now);
          lit = now;
        });
      }
      case 'quarry': {
        // The stacks of cut stone grow with what its yard holds; one more person works there per
        // miner on its rock (checked twice a second). The cut face is the rock's own.
        const model = this.stoneLooks().quarry.build(team);
        // Built into its stone: its timber stands on the ground (its own frame turns with it).
        const turn = (building.turn * 2 * Math.PI) / TURN_STEPS;
        const qBase = terrainHeight(world.terrain, building.pos.x, building.pos.z);
        model.fit?.(
          (x, z) =>
            terrainHeight(
              world.terrain,
              building.pos.x + x * Math.cos(turn) + z * Math.sin(turn),
              building.pos.z - x * Math.sin(turn) + z * Math.cos(turn),
            ) - qBase,
        );
        let worked = -1;
        let checked = -1;
        let fill = -1;
        let miners = -1;
        model.setStock(0);
        const refresh = (b: Building, w: World, time: number): void => {
          if (time - checked < 0.5) return;
          checked = time;
          const now = Math.min(1, yardStone(w, b) / QUARRY.fullLook);
          if (now !== fill) model.setStock(now);
          fill = now;
          let count = 0;
          for (const u of w.units.values())
            if (u.owner === b.owner && u.task.kind === 'gather' && u.task.nodeId === b.rockId) count++;
          if (count !== miners) {
            if (model.setWorkers) model.setWorkers(count);
            else model.setWorking(count > 0);
          }
          miners = count;
          // Its works follow the stone's face back as it is cut.
          const rock = b.rockId === undefined ? undefined : w.nodes.get(b.rockId);
          const done = rock ? 1 - rock.amount / RESOURCE_NODE_DEFS.mountainRock.amount : 0;
          const step = Math.round(done * 6);
          if (step !== worked) model.setWorked?.(done);
          worked = step;
        };
        const ownBuild = model.setBuild;
        return new ConstructionView(
          building,
          world,
          model.root,
          team,
          refresh,
          ownBuild ? (p) => ownBuild(p) : undefined,
        );
      }
      case 'safeHouse': {
        const model = this.design.safeHouse.build(team);
        let sheltering = false;
        let checked = -1;
        let shown = building.level;
        model.setLevel?.(shown);
        return new ConstructionView(building, world, model.root, team, (b, w, time) => {
          if (b.level !== shown) {
            shown = b.level;
            model.setLevel?.(shown);
          }
          if (time - checked < 0.5) return;
          checked = time;
          let inside = false;
          for (const u of w.units.values())
            if (u.task.kind === 'rest' && u.task.buildingId === b.id && isInside(u)) {
              inside = true;
              break;
            }
          if (inside !== sheltering) model.setSheltering(inside);
          sheltering = inside;
        });
      }
      case 'warTent': {
        const model = this.design.warTent.build(team);
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel?.(b.level, b.upgrade !== null),
        );
      }
      case 'townHall':
        return new TownHallView(
          building,
          world,
          this.design.townHall,
          this.design.townHallLevels,
          this.flags.get(building.owner) ?? this.design.baseFlag,
          team,
        );
      case 'miningWorkshop':
      case 'forester': {
        const model = (building.kind === 'forester' ? this.design.forester : this.design.workshop).build(
          team,
        );
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel?.(b.level, b.upgrade !== null),
        );
      }
      case 'builderYard': {
        const model = this.design.builderYard.build(team);
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel?.(b.level, b.upgrade !== null),
        );
      }
      case 'trainingYard':
      case 'throwingRange': {
        const look = building.kind === 'trainingYard' ? this.design.trainingYard : this.design.throwingRange;
        const model = look.build(team);
        model.setLevel?.(building.level, false);
        // Soldiers drill in the yard while anyone trains there.
        const drill = new HallDrill(model.drill ?? [], this.design.militia, team);
        model.root.add(drill.root);
        return new ConstructionView(building, world, model.root, team, (b, w, time) => {
          model.setLevel?.(b.level, b.upgrade !== null);
          drill.update(drillers(traineesAt(w, b)), time, hasTech(w, b.owner, 'shields'));
        });
      }
      case 'scriptorium': {
        const model = this.design.scriptorium.build(team);
        model.setLevel?.(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel?.(b.level, b.upgrade !== null),
        );
      }
      case 'woodcutters': {
        const model = this.design.woodcutters.build(team);
        model.setLevel(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel(b.level, b.upgrade !== null),
        );
      }
      case 'wallwright': {
        const model = this.design.wallwright.build(team);
        model.setLevel(building.level, false);
        // Its samples follow the owner's research (catalog/wallwrights.ts).
        const techs = (b: Building): readonly string[] => world.players[b.owner]?.techs ?? [];
        model.setTechs?.(techs(building));
        return new ConstructionView(building, world, model.root, team, (b) => {
          model.setLevel(b.level, b.upgrade !== null);
          model.setTechs?.(techs(b));
        });
      }
      case 'guildHall': {
        const model = this.design.guildHall.build(team);
        model.setLevel(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) =>
          model.setLevel(b.level, b.upgrade !== null),
        );
      }
      case 'warehouse': {
        const model = this.design.warehouse.build(team);
        model.setLevel(building.level, false);
        return new ConstructionView(building, world, model.root, team, (b) => {
          model.setLevel(b.level, b.upgrade !== null);
          model.setStock(b.store, {
            wood: buildingCapacity(world, b, 'wood'),
            stone: buildingCapacity(world, b, 'stone'),
            gold: buildingCapacity(world, b, 'gold'),
          });
        });
      }
      case 'storehouse': {
        // A barbarian camp's store has a look of its own (sim/barbarians.ts), its heap by its stock.
        if (isBarbarian(world, building.owner)) {
          const camp = this.design.barbarianCamp.build(team);
          return new ConstructionView(building, world, camp.root, team, (b) => {
            const held = b.store.wood + b.store.stone + b.store.gold;
            camp.setStock(held / 300);
          });
        }
        const model = this.design.storehouse.build(team);
        // A store that grows by itself (the store yard) takes no Storehouse Growth dressing.
        const levels = model.setLevel
          ? { root: model.root, setLevel: model.setLevel, setFocus: undefined }
          : this.design.storehouseLevels.build(team);
        if (levels.root !== model.root) model.root.add(levels.root);
        const focus = (b: Building): readonly ResourceType[] => b.accepts ?? ['wood', 'stone', 'gold'];
        model.setFocus?.(focus(building));
        levels.setFocus?.(focus(building));
        return new ConstructionView(building, world, model.root, team, (b) => {
          model.setFocus?.(focus(b));
          levels.setFocus?.(focus(b));
          levels.setLevel(b.level, b.upgrade !== null);
          model.setStock(b.store, {
            wood: buildingCapacity(world, b, 'wood'),
            stone: buildingCapacity(world, b, 'stone'),
            gold: buildingCapacity(world, b, 'gold'),
          });
        });
      }
    }
  }

  /** Merges the unit's still parts per joint (a new batch when the model was swapped). */
  private batchUnit(id: EntityId, view: UnitView): void {
    let entry = this.unitBatches.get(id);
    if (entry?.model !== view.model) {
      entry?.batch.dispose();
      const m = view.model;
      entry = {
        model: m,
        batch: new AutoBatch(view.root, {
          scopes: [m.root, m.lHand, m.rHand, ...Object.values(m.joints)],
          checkEvery: 3,
          // Hung on the unit's root, not the rider's: a wild horse hides its (unused) rider
          // model, which would hide the horse's merged parts with it.
          skin: view.root,
        }),
      };
      this.unitBatches.set(id, entry);
    }
    entry.batch.update();
  }

  /** The yard under a building, rebuilt when its level changes (yards improve with the building). */
  private syncFoundation(building: Building, view: BuildingView): void {
    if (building.line) return;
    const current = this.foundations.get(building.id);
    if (current && current.level === building.level) return;
    if (current) {
      view.root.remove(current.root);
      current.root.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    }
    const root = buildFoundation(this.design.foundations, building);
    root.rotation.y = (building.turn * 2 * Math.PI) / TURN_STEPS;
    view.root.add(root);
    this.foundations.set(building.id, { level: building.level, root });
  }

  /** Flies `flag` over `player`'s town halls from now on (the banner picker). */
  setFlag(world: World, player: number, flag: FlagVariant): void {
    this.flags.set(player, flag);
    for (const [id, view] of this.buildings) {
      const b = world.buildings.get(id);
      if (b?.owner === player && view instanceof TownHallView) view.setFlag(flag);
    }
  }

  /** Standing, still trees drawn as instances (render/forestBatch.ts). */
  private readonly forest = new ForestBatch();
  private readonly treeMatrix = new Matrix4();

  /** The world of the last sync (for ground-point queries from input). */
  private lastWorld: World | null = null;

  sync(world: World, f: FrameInfo): void {
    this.lastWorld = world;
    const isHovered = (kind: PickKind, id: EntityId): boolean => f.hover?.kind === kind && f.hover.id === id;

    // Units
    f.camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.viewProjection.multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse),
    );
    const cam = f.camera.position;
    this.crowd?.begin();
    // By the camera's zoom (user, 2026-12-26: "the low graphics people only sometimes work… make it
    // consistent with how far the camera is"): per-person distances sat right at the switch at the
    // usual zoom, so people near the middle popped between the two looks as they walked.
    if (f.viewDistance !== undefined)
      this.farView = f.viewDistance > (this.farView ? this.farLeave : this.farEnter);
    for (const unit of world.units.values()) {
      let view = this.units.get(unit.id);
      const fresh = !view;
      if (!view) {
        view = new UnitView(unit, this.design, getPlayer(world, unit.owner).color);
        this.units.set(unit.id, view);
        this.root.add(view.root);
      }
      const ring = ringState(f.selection.units.has(unit.id), isHovered('unit', unit.id));
      // Off screen (and not selected): left as it was, hidden, until it comes back into view.
      this.cullSphere.center.set(unit.pos.x, view.root.position.y + 0.8, unit.pos.z);
      this.cullSphere.radius = UNIT_CULL_MARGIN;
      const hawkUp = unit.task.kind === 'hawk'; // it circles metres away, maybe in view
      if (!fresh && ring === 'none' && !hawkUp && !this.frustum.intersectsSphere(this.cullSphere)) {
        view.root.visible = false;
        setMatricesFrozen(view.root, true);
        continue;
      }
      const seen = !f.fog || unit.owner === f.fog.player || f.fog.seen(unit.pos.x, unit.pos.z);
      if (this.crowd && ring === 'none' && !hawkUp && !fresh) {
        const dx = unit.pos.x - cam.x;
        const dy = view.root.position.y - cam.y;
        const dz = unit.pos.z - cam.z;
        const limit = view.isFar ? this.farLeave : this.farEnter;
        view.setFar(
          f.viewDistance !== undefined ? this.farView : dx * dx + dy * dy + dz * dz > limit * limit,
        );
      } else view.setFar(false);
      if (view.isFar && this.crowd) {
        // The merged (batched) copy of the full model hangs on the unit's root, not the model:
        // drop it, or it stays drawn, frozen, beside the far figure (the "double people" bug).
        const batched = this.unitBatches.get(unit.id);
        if (batched) {
          batched.batch.dispose();
          this.unitBatches.delete(unit.id);
        }
        // A few pixels tall: no pose, no matrices, one instance in the crowd.
        setMatricesFrozen(view.root, true);
        view.updateFar(unit, world, f.alpha, f.dt);
        if (view.root.visible && seen) {
          const p = view.root.position;
          const moving = unit.pos.x !== unit.prevPos.x || unit.pos.z !== unit.prevPos.z;
          const k = unit.task.kind;
          const motion = moving
            ? 'walk'
            : k === 'attack' || k === 'attackMove'
              ? 'fight'
              : k === 'idle' || k === 'guard' || k === 'garrison'
                ? 'still'
                : 'work';
          this.crowd.add(
            unit.kind,
            p.x,
            p.y,
            p.z,
            view.facing,
            getPlayer(world, unit.owner).color,
            motion,
            f.time,
            unit.id * 1.7,
          );
        }
        view.root.visible = view.root.visible && seen;
        continue;
      }
      setMatricesFrozen(view.root, false);
      view.update(unit, world, f.alpha, f.dt, f.time, ring);
      if (view.root.visible) this.batchUnit(unit.id, view);
      view.root.visible = seen;
    }
    this.crowd?.end();
    for (const [id, view] of this.units) {
      if (!world.units.has(id)) {
        this.unitBatches.get(id)?.batch.dispose();
        this.unitBatches.delete(id);
        this.root.remove(view.root);
        disposeGeometries(view.root);
        this.units.delete(id);
      }
    }

    // Resource nodes (trees, stone and gold deposits)
    this.forest.begin();
    for (const node of world.nodes.values()) {
      let view = this.nodes.get(node.id);
      if (!view) {
        view = this.createNodeView(node, world);
        this.nodes.set(node.id, view);
        this.root.add(view.root);
      }
      const ring = ringState(f.selection.node === node.id, isHovered('node', node.id));
      const inSight = !f.fog || f.fog.seen(node.pos.x, node.pos.z);
      if (inSight) this.knownNodes.add(node.id);
      // Out of sight: as last seen (no update), or hidden if never seen.
      if (inSight || ring !== 'none') view.update(node, f.dt, f.time, ring, f.camera.quaternion);
      // A settled node keeps last frame's matrices (most trees, most of the time).
      setMatricesFrozen(view.root, view.settled === true);
      view.root.visible = this.knownNodes.has(node.id);
      const grey = !inSight && view.root.visible;
      if (grey !== this.greyNodes.has(node.id)) {
        setMemoryLook(view.root, grey);
        if (grey) this.greyNodes.add(node.id);
        else this.greyNodes.delete(node.id);
      }
      if (view instanceof TreeView) {
        // Still trees are drawn by the forest batch (one draw per tree shape), only those in view.
        const batched = view.batchable;
        view.setBatched(batched);
        if (batched && view.root.visible) {
          const h = view.drawnHeight;
          this.cullSphere.center.set(node.pos.x, view.root.position.y + h * 0.5, node.pos.z);
          this.cullSphere.radius = h * 0.6 + 1;
          if (this.frustum.intersectsSphere(this.cullSphere))
            this.forest.add(
              view.geometry,
              grey ? memoryMaterial(view.material) : view.material,
              view.instanceMatrix(this.treeMatrix),
            );
        }
      }
    }
    for (const [id, view] of this.nodes) {
      if (!world.nodes.has(id)) {
        this.knownNodes.delete(id);
        this.greyNodes.delete(id);
        // Gone out of sight but seen before: remembered where it stood until that place is seen.
        const at = view.root.position;
        if (f.fog && view.root.visible && !f.fog.seen(at.x, at.z)) {
          if (view instanceof TreeView) view.setBatched(false);
          this.rememberedNodes.set(id, { view, x: at.x, z: at.z });
          this.nodes.delete(id);
          continue;
        }
        this.root.remove(view.root);
        const remains = view.createRemains();
        if (remains) {
          this.root.add(remains);
          this.remains.push({ object: remains, age: 0 });
        }
        this.nodes.delete(id);
      }
    }

    this.forest.end();
    for (const [id, m] of this.rememberedNodes)
      if (!f.fog || f.fog.seen(m.x, m.z)) {
        this.root.remove(m.view.root);
        this.rememberedNodes.delete(id);
      }
    this.ageRemains(f.dt);

    this.syncRuins(world);

    // Buildings (new ones appear as construction sites)
    for (const building of world.buildings.values()) {
      let view = this.buildings.get(building.id);
      if (!view) {
        view = this.createBuildingView(building, world);
        this.buildings.set(building.id, view);
        this.root.add(view.root);
      }
      this.syncFoundation(building, view);
      const ring = ringState(f.selection.building === building.id, isHovered('building', building.id));
      // Other players' buildings: as last seen while out of sight (see knownBuildings).
      const inSight = !f.fog || building.owner === f.fog.player || f.fog.seen(building.pos.x, building.pos.z);
      if (inSight) this.knownBuildings.add(building.id);
      if (inSight || ring !== 'none')
        view.update(building, world, { time: f.time, ring, cameraQuat: f.camera.quaternion });
      let batch = this.buildingBatches.get(building.id);
      if (!batch) {
        batch = new AutoBatch(view.root, { scopes: [view.pickTarget], checkEvery: 8 });
        this.buildingBatches.set(building.id, batch);
      }
      batch.update();
      // A finished building nobody is pointing at, with nothing moving on it, keeps its matrices.
      setMatricesFrozen(view.root, building.complete && ring === 'none' && !batch.hasMovingParts);
      if (batch.changed) refreshMatrices(view.root);
      // Enemy buildings show once you have seen them (as last seen), greyed while out of sight.
      view.root.visible = this.knownBuildings.has(building.id);
      const grey = !inSight && view.root.visible;
      if (grey !== this.greyBuildings.has(building.id)) {
        setMemoryLook(view.root, grey);
        if (grey) {
          this.greyBuildings.add(building.id);
          this.outOfSight.get(building.id)?.();
        } else this.greyBuildings.delete(building.id);
        refreshMatrices(view.root);
      }
      const forestry = BUILDING_DEFS[building.kind].forestry;
      if (forestry) {
        let range = this.rangeRings.get(building.id);
        if (!range) {
          const base = terrainHeight(world.terrain, building.pos.x, building.pos.z);
          range = new RangeRing(
            forestry.radius,
            RANGE_COLOR,
            (x, z) => terrainHeight(world.terrain, building.pos.x + x, building.pos.z + z) - base,
          );
          range.root.position.set(building.pos.x, base, building.pos.z);
          this.rangeRings.set(building.id, range);
          this.root.add(range.root);
        }
        range.visible = ring !== 'none';
      }
    }
    for (const [id, range] of this.rangeRings) {
      if (!world.buildings.has(id)) {
        this.root.remove(range.root);
        this.rangeRings.delete(id);
      }
    }
    this.syncHealthBars(world, f);
    this.syncResearchBars(world, f);
    for (const [id, m] of this.rememberedBuildings)
      if (!f.fog || f.fog.seen(m.x, m.z)) {
        this.root.remove(m.view.root);
        disposeGeometries(m.view.root);
        this.rememberedBuildings.delete(id);
      }
    for (const [id, view] of this.buildings) {
      if (!world.buildings.has(id)) {
        this.knownBuildings.delete(id);
        this.greyBuildings.delete(id);
        this.outOfSight.delete(id);
        const at = view.root.position;
        if (f.fog && view.root.visible && !f.fog.seen(at.x, at.z)) {
          // Destroyed out of sight: still stands in memory until its place is seen again.
          this.buildingBatches.get(id)?.dispose();
          this.buildingBatches.delete(id);
          this.buildings.delete(id);
          this.foundations.delete(id);
          this.rememberedBuildings.set(id, { view, x: at.x, z: at.z });
          continue;
        }
        this.buildingBatches.get(id)?.dispose();
        this.buildingBatches.delete(id);
        this.root.remove(view.root);
        disposeGeometries(view.root);
        this.buildings.delete(id);
        this.foundations.delete(id);
      }
    }
  }

  /**
   * A health bar over every finished building that has taken damage (and
   * over a selected one that has), high above the roof; gone once repaired.
   */
  private syncHealthBars(world: World, f: FrameInfo): void {
    for (const b of world.buildings.values()) {
      if (!b.complete || b.damage <= 0) continue;
      let bar = this.healthBars.get(b.id);
      if (!bar) {
        bar = new AmountBar(2.2, 0.2);
        const r = BUILDING_DEFS[b.kind].radius;
        bar.root.position.set(
          b.pos.x,
          terrainHeight(world.terrain, b.pos.x, b.pos.z) + 2.4 + r * 1.2,
          b.pos.z,
        );
        this.healthBars.set(b.id, bar);
        this.root.add(bar.root);
      }
      bar.update(buildingHp(b) / buildingMaxHp(b), 1, f.camera.quaternion);
    }
    for (const [id, bar] of this.healthBars) {
      const b = world.buildings.get(id);
      if (b && b.complete && b.damage > 0) continue;
      this.root.remove(bar.root);
      this.healthBars.delete(id);
    }
  }

  /**
   * A gold bar over every building with research under way (user: "research progress in the
   * world"): the furthest topic's share, dimmed while it waits for a learner.
   */
  private syncResearchBars(world: World, f: FrameInfo): void {
    for (const b of world.buildings.values()) {
      // Your own learning only (an enemy's research is not yours to see).
      if (b.research.length === 0 || b.owner !== (f.fog?.player ?? 0)) continue;
      let bar = this.researchBars.get(b.id);
      if (!bar) {
        bar = new AmountBar(2.0, 0.16, 0xe8c25a);
        const r = BUILDING_DEFS[b.kind].radius;
        bar.root.position.set(
          b.pos.x,
          terrainHeight(world.terrain, b.pos.x, b.pos.z) + 2.0 + r * 1.2,
          b.pos.z,
        );
        this.researchBars.set(b.id, bar);
        this.root.add(bar.root);
      }
      let share = 0;
      for (const r of b.research)
        share = Math.max(share, r.progress / secondsToTicks(TECH_DEFS[r.tech].seconds));
      let learning = false;
      for (const u of world.units.values())
        if (u.task.kind === 'study' && u.task.buildingId === b.id && u.task.phase === 'studying') {
          learning = true;
          break;
        }
      bar.update(share, learning ? 1 : 0.45, f.camera.quaternion);
    }
    for (const [id, bar] of this.researchBars) {
      const b = world.buildings.get(id);
      if (b && b.research.length > 0) continue;
      this.root.remove(bar.root);
      this.researchBars.delete(id);
    }
  }

  /** Stumps stay a while, then sink into the ground and disappear. */
  private ageRemains(dt: number): void {
    for (let i = this.remains.length - 1; i >= 0; i--) {
      const r = this.remains[i];
      if (!r) continue;
      r.age += dt;
      const fade = (r.age - REMAINS_LINGER) / REMAINS_FADE;
      if (fade >= 1) {
        this.root.remove(r.object);
        this.remains.splice(i, 1);
      } else if (fade > 0) {
        r.object.scale.setScalar(1 - fade * 0.9);
      }
    }
  }

  nodePickTargets(): Object3D[] {
    return [...this.nodes.values()].map((n) => n.pickTarget);
  }

  /**
   * The visible building whose footprint (plus `margin` m) holds ground point
   * `p`, nearest first (user: "selecting a building should be easier… mostly its
   * base feels like it should be clickable"): the fallback when the cursor
   * misses the model itself (gaps between posts, an open yard, the plinth).
   */
  buildingNear(p: Vec2, margin = 0.6): EntityId | null {
    const world = this.lastWorld;
    if (!world) return null;
    let best: EntityId | null = null;
    let bestD = margin;
    for (const [id, view] of this.buildings) {
      if (!view.root.visible) continue;
      const b = world.buildings.get(id);
      if (!b) continue;
      const d = footprintDistance(footprintOf(b), b.pos, p);
      if (d <= bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  buildingPickTargets(): Object3D[] {
    return [...this.buildings.values()].map((b) => b.pickTarget);
  }

  /**
   * Objects to outline: everything selected plus whatever is hovered.
   * Reuses one array (called every frame).
   */
  highlightTargets(selection: SelectionView, hover: Hover | null): Object3D[] {
    const out = this.highlightScratch;
    out.length = 0;
    for (const id of selection.units) {
      const v = this.units.get(id);
      if (v) out.push(v.model.root);
    }
    if (selection.building !== null) {
      const v = this.buildings.get(selection.building);
      if (v) out.push(v.pickTarget);
    }
    if (selection.node !== null) {
      const v = this.nodes.get(selection.node);
      if (v) out.push(v.pickTarget);
    }
    if (hover) {
      const target =
        hover.kind === 'unit'
          ? this.units.get(hover.id)?.model.root
          : hover.kind === 'building'
            ? this.buildings.get(hover.id)?.pickTarget
            : this.nodes.get(hover.id)?.pickTarget;
      if (target && !out.includes(target)) out.push(target);
    }
    return out;
  }

  /** Display name of a resource node ("Pine", "Oak", "Stone deposit"…). */
  nodeName(id: EntityId): string | undefined {
    return this.nodes.get(id)?.displayName;
  }

  /** Writes the on-screen anchor point of a unit (chest height) into `out`; null if hidden. */
  unitAnchor(id: EntityId, out: Vector3): Vector3 | null {
    const view = this.units.get(id);
    if (!view?.visible) return null;
    return out.copy(view.root.position).setY(view.root.position.y + view.model.centerHeight);
  }

  /** The view root to draw in the selection portrait (render/portrait.ts), and its facing. */
  portraitTarget(kind: PickKind, id: EntityId): { root: Object3D; facing: number } | null {
    if (kind === 'unit') {
      const v = this.units.get(id);
      return v && v.visible && !v.isFar ? { root: v.model.root.parent ?? v.root, facing: v.facing } : null;
    }
    if (kind === 'building') {
      const v = this.buildings.get(id);
      return v ? { root: v.root, facing: 0 } : null;
    }
    const n = this.nodes.get(id);
    return n ? { root: n.root, facing: 0 } : null;
  }

  unitIds(): IterableIterator<EntityId> {
    return this.units.keys();
  }
}

/** What the hall's trainees drill as (riders drill on foot, with their own weapon). */
function drillers(trainees: readonly TraineeInfo[]): Trainee[] {
  const out: Trainee[] = [];
  for (const t of trainees) {
    const kind: MilitiaKind | null =
      t.kind === 'rider'
        ? 'clubman'
        : t.kind === 'horseSpearman'
          ? 'spearman'
          : t.kind === 'horseSlinger'
            ? 'slinger'
            : t.kind === 'horseJavelineer'
              ? 'javelineer'
              : (MILITIA_KINDS as readonly string[]).includes(t.kind)
                ? (t.kind as MilitiaKind)
                : null;
    if (kind) out.push({ kind, skill: t.skill });
  }
  return out;
}

/**
 * Frees the GPU buffers of a removed view's meshes. Each unit and building
 * builds its own geometry, and without this every dead raider or demolished
 * building leaked it for the rest of the session. (A geometry still shared
 * elsewhere is simply uploaded again on its next draw.)
 */
function disposeGeometries(root: Object3D): void {
  root.traverse((o) => {
    if (o instanceof Mesh) o.geometry.dispose();
  });
}

/** How far a watchtower's watch sees enemies (m): its fire is lit for anything closer. */

/** Whether an enemy fighter stands within the tower's sight (render-side: lights its signal fire). */
function towerSeesEnemy(world: World, tower: Building): boolean {
  for (const u of world.units.values()) {
    if (u.owner === tower.owner || UNIT_DEFS[u.kind].damage <= 0) continue;
    const dx = u.pos.x - tower.pos.x;
    const dz = u.pos.z - tower.pos.z;
    if (dx * dx + dz * dz < WATCHTOWER.sight * WATCHTOWER.sight) return true;
  }
  return false;
}
