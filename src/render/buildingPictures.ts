/**
 * Pictures of the picked buildings for the Build tab (user, 2026-12-26: "the buildings should have
 * an icon or show an image of the building, to be easier read"): each kind's chosen model rendered
 * once, three-quarter view, on a transparent background, into a data URL the dock shows on its card.
 *
 * A small renderer of its own does the work a picture a frame (so opening the Build tab never
 * hitches), and is let go once every asked-for picture is done.
 */
import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { ActiveDesign } from '../design/design';
import type { BuildingKind } from '../sim/types';

const WIDTH = 168;
const HEIGHT = 126;

/** The picked model for a building kind at level I, or null for lines (roads, walls) and the like. */
export function buildingModelFor(design: ActiveDesign, kind: BuildingKind, team: number): Object3D | null {
  const level = <T extends { root: Object3D; setLevel?: (l: number, up: boolean) => void }>(
    m: T,
  ): Object3D => {
    m.setLevel?.(1, false);
    return m.root;
  };
  switch (kind) {
    case 'townHall':
      return design.townHall.build(team).root;
    case 'miningWorkshop':
      return level(design.workshop.build(team));
    case 'forester':
      return level(design.forester.build(team));
    case 'builderYard':
      return level(design.builderYard.build(team));
    case 'trainingYard':
      return level(design.trainingYard.build(team));
    case 'throwingRange':
      return level(design.throwingRange.build(team));
    case 'scriptorium':
      return level(design.scriptorium.build(team));
    case 'woodcutters':
      return level(design.woodcutters.build(team));
    case 'wallwright':
      return level(design.wallwright.build(team));
    case 'guildHall':
      return level(design.guildHall.build(team));
    case 'warehouse':
      return level(design.warehouse.build(team));
    case 'storehouse':
      return level(design.storehouse.build(team));
    case 'gate':
      return level(design.gate.build(team));
    case 'ranch':
      return level(design.ranch.build(team, design.horse));
    case 'watchtower':
      return level(design.watchtower.build(team));
    default:
      return null;
  }
}

export class BuildingPictures {
  private readonly urls = new Map<BuildingKind, string>();
  private readonly queue: BuildingKind[] = [];
  private renderer: WebGLRenderer | null = null;
  /** Bumped whenever a picture is added (the dock redraws on change). */
  version = 0;

  constructor(
    private readonly design: ActiveDesign,
    private readonly team: number,
  ) {}

  get(kind: BuildingKind): string | undefined {
    return this.urls.get(kind);
  }

  /** Asks for pictures of these kinds (made over the next frames). */
  request(kinds: Iterable<BuildingKind>): void {
    for (const k of kinds) if (!this.urls.has(k) && !this.queue.includes(k)) this.queue.push(k);
  }

  /** Makes the next waiting picture, if any (call once a frame). */
  step(): void {
    const kind = this.queue.shift();
    if (kind === undefined) return;
    const model = buildingModelFor(this.design, kind, this.team);
    if (!model) {
      this.urls.set(kind, '');
    } else {
      try {
        this.urls.set(kind, this.shoot(model));
      } catch {
        // No WebGL to spare (or it was lost): the card keeps its drawn icon.
        this.urls.set(kind, '');
      }
      model.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    }
    this.version++;
    if (this.queue.length === 0 && this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer = null;
    }
  }

  private shoot(model: Object3D): string {
    this.renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    const r = this.renderer;
    r.setPixelRatio(1);
    r.setSize(WIDTH, HEIGHT, false);
    r.setClearColor(0x000000, 0);
    const scene = new Scene();
    scene.add(new HemisphereLight(0xfff4e0, 0x6a5a40, 1.7));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(6, 10, 7);
    scene.add(sun);
    scene.add(model);
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const center = box.getCenter(new Vector3());
    const radius = Math.max(0.5, box.getSize(new Vector3()).length() / 2);
    const camera = new PerspectiveCamera(28, WIDTH / HEIGHT, 0.1, 200);
    // From the front-right and above, the way the game's camera first looks at the town.
    const dir = new Vector3(1, 0.85, 1.25).normalize();
    // A little inside the bounding sphere: yards are wide and flat, so the corners can go.
    const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.66;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center.x, center.y - radius * 0.08, center.z);
    r.render(scene, camera);
    scene.remove(model);
    return r.domElement.toDataURL('image/png');
  }
}
