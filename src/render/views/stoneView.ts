import { type BufferGeometry, Group, Mesh, type Object3D, type Quaternion } from 'three';
import { RESOURCE_NODE_DEFS } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import type { Vec2 } from '../../sim/core/vec2';
import { type Massif, terrainHeight, type TerrainSpec } from '../../sim/terrain';
import type { ResourceNode } from '../../sim/types';
import type { World } from '../../sim/world';
import type { StoneDepositStyle } from '../catalog/stoneDeposits';
import { PAINTED_FLAT } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

const SHAPES = 3;
const geometryCache = new Map<string, BufferGeometry>();

function depositGeometry(style: StoneDepositStyle, shape: number, foot: boolean): BufferGeometry {
  const key = `${style.id}|${shape}|${foot ? 'foot' : 'field'}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    const seed = shape * 7919 + 13;
    geo = foot && style.buildFoot ? style.buildFoot(seed) : style.build(seed);
    geometryCache.set(key, geo);
  }
  return geo;
}

/** Where the built-in foot slope starts (local -z behind this rises). */
const FOOT_START = 0.8;

/**
 * Bends a deposit's model onto the real ground: every vertex moves by the
 * terrain's height difference from the deposit's center (minus the slope a
 * foot form was built with), so the base hugs the ground and scree lies on
 * the actual mountainside instead of floating over it or sinking in.
 */
function drapeOnTerrain(
  source: BufferGeometry,
  terrain: TerrainSpec,
  pos: Vec2,
  yaw: number,
  scale: number,
  builtRise: number,
): BufferGeometry {
  const geo = source.clone();
  const p = geo.getAttribute('position');
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const h0 = terrainHeight(terrain, pos.x, pos.z);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const wx = pos.x + (x * cos + z * sin) * scale;
    const wz = pos.z + (-x * sin + z * cos) * scale;
    const ground = (terrainHeight(terrain, wx, wz) - h0) / scale;
    const built = builtRise * Math.max(0, -z - FOOT_START);
    p.setY(i, p.getY(i) + ground - built);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** The mountain a deposit sits at the foot of, if any. */
function mountainAt(terrain: TerrainSpec, pos: Vec2): Massif | undefined {
  return terrain.massifs.find((m) => Math.hypot(pos.x - m.x, pos.z - m.z) < m.radius * 1.45);
}

/** A stone deposit: shows a stone bar on hover/selection and shrinks as it's quarried. */
export class StoneView implements NodeView {
  readonly root = new Group();
  readonly pickTarget: Mesh;
  readonly displayName = 'Stone deposit';
  private readonly ring = new SelectionRing(1.65, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(1.3, 0.14);
  private readonly baseScale: number;

  constructor(node: ResourceNode, world: World, style: StoneDepositStyle) {
    const shape = Math.floor(hash2Unit(node.id, 9, world.seed) * SHAPES);
    const mountain = style.buildFoot ? mountainAt(world.terrain, node.pos) : undefined;
    // At a mountain: face away from the peak so the back merges into the slope.
    const yaw = mountain
      ? Math.atan2(node.pos.x - mountain.x, node.pos.z - mountain.z) +
        (hash2Unit(node.id, 11, world.seed) - 0.5) * 0.5
      : hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.baseScale = 0.9 + hash2Unit(node.id, 13, world.seed) * 0.2;
    const geometry = drapeOnTerrain(
      depositGeometry(style, shape, mountain !== undefined),
      world.terrain,
      node.pos,
      yaw,
      this.baseScale,
      mountain ? (style.footRise ?? 0) : 0,
    );
    this.pickTarget = new Mesh(geometry, PAINTED_FLAT);
    this.pickTarget.castShadow = true;
    this.pickTarget.receiveShadow = true;
    this.pickTarget.rotation.y = yaw;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.bar.root.position.y = (geometry.boundingBox?.max.y ?? 1.2) * this.baseScale + 0.7;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    // Sink slightly so the base never floats on slopes.
    this.root.position.set(
      node.pos.x,
      terrainHeight(world.terrain, node.pos.x, node.pos.z) - 0.08,
      node.pos.z,
    );
    this.applyScale(node);
  }

  update(node: ResourceNode, _dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    this.applyScale(node);
    this.ring.update(ring, time);
    this.bar.update(node.amount / RESOURCE_NODE_DEFS[node.kind].amount, ring === 'none' ? 0 : 1, cameraQuat);
  }

  createRemains(): Object3D | null {
    return null;
  }

  private applyScale(node: ResourceNode): void {
    const full = RESOURCE_NODE_DEFS[node.kind].amount;
    this.pickTarget.scale.setScalar(this.baseScale * (0.55 + 0.45 * Math.min(1, node.amount / full)));
  }
}
