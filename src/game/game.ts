/**
 * Composition root: creates the World and wires simulation, rendering,
 * input and UI together. Owns the per-frame orchestration.
 */
import { type Mesh, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CameraController } from '../input/cameraController';
import { InputController } from '../input/inputController';
import { Picker } from '../input/picking';
import { Selection } from '../input/selection';
import { createDecorations } from '../render/decorations';
import { Effects } from '../render/effects';
import { createSceneContext, type SceneContext, updateSun } from '../render/sceneSetup';
import { createTerrainMesh } from '../render/terrainView';
import { Highlighter } from '../render/highlight';
import { NAV_LEGEND, NavOverlay } from '../render/navOverlay';
import { WaterView } from '../render/waterView';
import { WorldView } from '../render/worldView';
import { type Command, enqueueCommand } from '../sim/commands';
import { DEFAULT_MAP_LAYOUT, type MapLayoutId, TICK_SECONDS } from '../sim/config';
import { createScenario } from '../sim/scenario';
import { stepWorld } from '../sim/simulation';
import { terrainHeight } from '../sim/terrain';
import type { PlayerId, ResourceType, SimEvent } from '../sim/types';
import { getPlayer, storageCapacity, type World } from '../sim/world';
import { WOOD_ICON } from '../ui/icons';
import { Hud, type ResourceReading } from '../ui/hud';
import { Minimap } from '../ui/minimap';
import type { Vec2 } from '../sim/core/vec2';
import { buildSelectionInfo } from '../ui/selectionInfo';
import type { ActiveDesign } from '../design/design';
import { GameLoop } from './gameLoop';

/** The human player's id. */
export const LOCAL_PLAYER: PlayerId = 0;

const UP = new Vector3(0, 1, 0);
const FOOTPRINT_CORNERS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

function resourceReadings(world: World): Record<ResourceType, ResourceReading> {
  const stockpile = getPlayer(world, LOCAL_PLAYER).stockpile;
  const read = (r: ResourceType): ResourceReading => ({
    amount: stockpile[r],
    capacity: storageCapacity(world, LOCAL_PLAYER, r),
  });
  return { wood: read('wood'), stone: read('stone') };
}

export class Game {
  readonly world: World;
  readonly loop: GameLoop;
  readonly selection = new Selection();
  private readonly ctx: SceneContext;
  private readonly view: WorldView;
  private readonly effects: Effects;
  /** null on maps without a river. */
  private readonly water: WaterView | null;
  private navOverlay: NavOverlay | null = null;
  private readonly terrainMesh: Mesh;
  private navRefreshTimer = 0;
  private readonly highlighter: Highlighter;
  private readonly minimap: Minimap;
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
  /** Real seconds since start (for UI animation only). */
  private time = 0;
  private lastStorageNotice = -Infinity;

  constructor(
    container: HTMLElement,
    design: ActiveDesign,
    options: { seed?: number; layout?: MapLayoutId } = {},
  ) {
    this.world = createScenario(options.layout ?? DEFAULT_MAP_LAYOUT, options.seed ?? 1);
    this.ctx = createSceneContext(container);
    this.highlighter = new Highlighter(
      this.ctx.renderer,
      this.ctx.scene,
      this.ctx.camera,
      container,
      getPlayer(this.world, LOCAL_PLAYER).color,
    );
    const canvas = this.ctx.renderer.domElement;

    const terrainMesh = createTerrainMesh(this.world.terrain, design);
    this.terrainMesh = terrainMesh;
    this.water = this.world.terrain.river ? new WaterView(this.world.terrain, design.water) : null;
    this.ctx.scene.add(terrainMesh, createDecorations(this.world, design));
    if (this.water) this.ctx.scene.add(this.water.mesh);
    this.view = new WorldView(this.ctx.scene, this.world, design);
    this.effects = new Effects(this.ctx.scene, this.world.terrain);
    this.hud = new Hud(container, {
      onUnitCard: (id, shift) => {
        if (shift) this.selection.toggleUnit(id);
        else this.selection.selectUnits([id]);
      },
    });

    this.camera = new CameraController(this.ctx.camera, canvas, this.world.terrain);
    this.camera.jumpTo(this.homePosition());

    this.minimap = new Minimap(container, this.world, design, {
      onNavigate: (pos) => this.camera.jumpTo(pos),
      onCommand: (pos) => {
        if (this.selection.unitCount === 0) return;
        this.issue({ type: 'move', playerId: LOCAL_PLAYER, unitIds: this.selection.unitIds(), target: pos });
        this.effects.movePing(pos);
      },
    });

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
    });

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.loop = new GameLoop(
      () => this.tick(),
      (alpha, dt) => this.frame(alpha, dt),
    );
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

  /** Entry point for all player/AI actions into the simulation. */
  issue(command: Command): void {
    enqueueCommand(this.world, command);
  }

  private tick(): void {
    stepWorld(this.world);
    for (const event of this.world.events) this.pendingEvents.push(event);
  }

  private frame(alpha: number, dt: number): void {
    this.time += dt;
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
    });
    this.effects.update(dt);
    this.water?.update(this.time);
    this.handleEvents();
    // Keep the dev walkability map current (buildings, used-up deposits).
    this.navRefreshTimer -= dt;
    if (this.navOverlay?.visible && this.navRefreshTimer <= 0) {
      this.navRefreshTimer = 1;
      this.navOverlay.refresh();
    }

    updateSun(this.ctx.sun, this.camera.focus, this.camera.viewDistance);
    this.ctx.sky.position.copy(this.ctx.camera.position);
    this.highlighter.setTargets(this.view.highlightTargets(this.selection, this.input.hover));
    this.highlighter.render();

    this.updateHud(dt);
    this.minimap.update(dt, {
      world: this.world,
      selectedUnits: this.selection.units,
      view: this.viewFootprint(),
    });
  }

  private handleEvents(): void {
    for (const event of this.pendingEvents) {
      if (event.type === 'resourceDeposited' && event.playerId === LOCAL_PLAYER) {
        const y = terrainHeight(this.world.terrain, event.pos.x, event.pos.z) + 2;
        const screen = this.picker.worldToScreen(this.tmp.set(event.pos.x, y, event.pos.z));
        if (screen) this.hud.woodPopup(screen.x, screen.y, event.amount);
      }
      if (event.type === 'storageFull' && event.playerId === LOCAL_PLAYER) {
        // Several workers stop at once; one notice is enough.
        if (this.time - this.lastStorageNotice > 6) {
          this.lastStorageNotice = this.time;
          this.hud.notify(`${WOOD_ICON} Wood storage full: workers stopped gathering`);
        }
      }
    }
    this.pendingEvents.length = 0;
  }

  private updateHud(dt: number): void {
    const selection = buildSelectionInfo(
      this.world,
      { units: this.selection.unitIds(), building: this.selection.building, node: this.selection.node },
      { nodeName: (id) => this.view.nodeName(id) },
    );

    this.hud.update({
      resources: resourceReadings(this.world),
      gameSeconds: this.world.tick * TICK_SECONDS,
      speed: this.loop.speed,
      paused: this.loop.paused,
      selection,
    });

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
        ].join('\n'),
      );
    }
  }

  private homePosition(): { x: number; z: number } {
    const hall = [...this.world.buildings.values()].find((b) => b.owner === LOCAL_PLAYER);
    return hall ? hall.pos : { x: 0, z: 0 };
  }

  private onKeyDown(e: KeyboardEvent): void {
    switch (e.code) {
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
      case 'KeyH':
        this.camera.flyTo(this.homePosition());
        this.camera.resetTilt();
        break;
      case 'F1':
        this.hud.toggleHelp();
        e.preventDefault();
        break;
      case 'Backquote':
        this.hud.toggleDebug();
        break;
      case 'KeyN':
        this.toggleNavOverlay();
        break;
    }
  }
}
