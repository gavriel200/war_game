/**
 * A road (line structure) under construction: a see-through strip along the
 * line in the road's color, filling in solid from the start as work is done,
 * with a progress bar. When finished the sim turns it into ground and this
 * view goes away (the ground overlay draws the road from then on).
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildFraction } from '../../sim/buildings';
import { BUILDING_DEFS } from '../../sim/config';
import { terrainHeight, type TerrainSpec } from '../../sim/terrain';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import type { RoadStyle } from '../catalog/roads';
import { AmountBar } from './amountBar';
import type { BuildingFrame, BuildingView } from './constructionView';

/** A flat ribbon following the terrain from t0 to t1 (0–1) along the line, local to `mid`. */
function ribbon(
  terrain: TerrainSpec,
  from: { x: number; z: number },
  to: { x: number; z: number },
  width: number,
  t0: number,
  t1: number,
  mid: { x: number; z: number },
  midY: number,
): BufferGeometry {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const nx = (-dz / len) * (width / 2);
  const nz = (dx / len) * (width / 2);
  const steps = Math.max(1, Math.ceil(len * (t1 - t0) * 2));
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const cx = from.x + dx * t;
    const cz = from.z + dz * t;
    for (const side of [-1, 1]) {
      const x = cx + nx * side;
      const z = cz + nz * side;
      pos.push(x - mid.x, terrainHeight(terrain, x, z) + 0.07 - midY, z - mid.z);
    }
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(index);
  return geo;
}

/** Ribbons along a line's segments, filled from the start up to `fraction` of its length. */
function polylineRibbon(
  terrain: TerrainSpec,
  points: readonly { x: number; z: number }[],
  width: number,
  fraction: number,
  mid: { x: number; z: number },
  midY: number,
): BufferGeometry {
  const lengths = points.slice(1).map((b, i) => {
    const a = points[i] ?? b;
    return Math.hypot(b.x - a.x, b.z - a.z);
  });
  const total = lengths.reduce((s, l) => s + l, 0) || 1;
  let left = total * fraction;
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const len = lengths[i] ?? 0;
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b || len <= 0) continue;
    parts.push(ribbon(terrain, a, b, width, 0, Math.min(1, left / len), mid, midY));
    left -= len;
  }
  return parts.length > 0 ? (mergeGeometries(parts) ?? new BufferGeometry()) : new BufferGeometry();
}

export class LineSiteView implements BuildingView {
  readonly root = new Group();
  readonly pickTarget: Object3D;
  private readonly built: Mesh;
  private readonly bar = new AmountBar(1.2, 0.14);
  private shownProgress = -1;
  private readonly width: number;
  private readonly midY: number;

  constructor(
    private readonly site: Building,
    private readonly world: World,
    style: RoadStyle,
  ) {
    const line = site.line;
    const def = BUILDING_DEFS[site.kind].line;
    this.width = def?.width ?? 1.5;
    const look = def ? style.surfaces[def.surface === 'none' ? 'dirtRoad' : def.surface] : null;
    // Fences have no ground look: show their site in timber brown.
    const color = def?.surface === 'fence' ? 0x8a5e36 : (look?.color ?? 0x8a7350);
    this.midY = terrainHeight(world.terrain, site.pos.x, site.pos.z);
    this.root.position.set(site.pos.x, this.midY, site.pos.z);
    const points = line?.points ?? [site.pos, site.pos];
    const ghost = new Mesh(
      polylineRibbon(world.terrain, points, this.width, 1, site.pos, this.midY),
      new MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }),
    );
    ghost.userData['entityId'] = site.id;
    ghost.userData['pickKind'] = 'building';
    this.pickTarget = ghost;
    this.built = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color }));
    this.built.raycast = () => undefined;
    this.bar.root.position.y = 1.2;
    this.root.add(ghost, this.built, this.bar.root);
  }

  update(building: Building, _world: World, f: BuildingFrame): void {
    const progress = buildFraction(building);
    this.bar.update(progress, 1, f.cameraQuat);
    // Rebuild the solid part only when it has grown visibly.
    if (Math.abs(progress - this.shownProgress) < 0.02) return;
    this.shownProgress = progress;
    const line = this.site.line;
    if (!line) return;
    this.built.geometry.dispose();
    this.built.geometry =
      progress > 0
        ? polylineRibbon(this.world.terrain, line.points, this.width, progress, this.site.pos, this.midY)
        : new BufferGeometry();
  }
}
