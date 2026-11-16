import { type BufferGeometry, Group, Mesh, type Quaternion } from 'three';
import { FOREST } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode, TreeStage } from '../../sim/types';
import type { World } from '../../sim/world';
import type { TreeSpecies, TreeStyle } from '../catalog/trees';
import { PAINTED_FLAT, PAINTED_SMOOTH } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import type { NodeView } from './nodeView';
import { RESOURCE_RING_COLOR, type RingState, SelectionRing } from './selectionRing';

/** Shape variants generated per species (more = more variety, more memory). */
const SHAPES_PER_SPECIES = 3;
/** Seconds the wood bar stays visible after a chop. */
const BAR_LINGER = 2.5;

const geometryCache = new Map<string, BufferGeometry>();
const stumpCache = new Map<string, BufferGeometry>();

function pickSpecies(style: TreeStyle, t: number): { species: TreeSpecies; index: number } {
  const total = style.species.reduce((s, sp) => s + sp.weight, 0);
  let acc = 0;
  for (let i = 0; i < style.species.length; i++) {
    const species = style.species[i] as TreeSpecies;
    acc += species.weight / total;
    if (t < acc) return { species, index: i };
  }
  return { species: style.species[0] as TreeSpecies, index: 0 };
}

export function treeGeometry(style: TreeStyle, speciesIndex: number, shape: number): BufferGeometry {
  const key = `${style.id}|${speciesIndex}|${shape}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    const species = style.species[speciesIndex] ?? style.species[0];
    if (!species) throw new Error(`Tree style ${style.id} has no species`);
    geo = species.build(shape * 7919 + speciesIndex * 104729 + 1);
    geometryCache.set(key, geo);
  }
  return geo;
}

export function stumpGeometry(style: TreeStyle): BufferGeometry {
  let geo = stumpCache.get(style.id);
  if (!geo) {
    geo = style.buildStump();
    stumpCache.set(style.id, geo);
  }
  return geo;
}

/**
 * One tree. Wobbles when chopped, shrinks as its wood runs out, and shows a
 * wood bar when hovered, selected or recently chopped.
 */
/** How big a tree is drawn at each growth stage. */
const STAGE_SCALE: Record<TreeStage, number> = { sapling: 0.28, young: 0.6, mature: 1 };

export class TreeView implements NodeView {
  readonly root = new Group();
  readonly pickTarget: Mesh;
  readonly displayName: string;
  private readonly ring = new SelectionRing(0.85, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(1.0, 0.13);
  private readonly baseScale: number;
  private readonly height: number;
  private lastAmount: number;
  private wobble = 0;
  private sinceChop = Infinity;
  private stage: TreeStage;

  constructor(
    node: ResourceNode,
    world: World,
    private readonly style: TreeStyle,
  ) {
    const { species, index } = pickSpecies(style, hash2Unit(node.id, 7, world.seed));
    const shape = Math.floor(hash2Unit(node.id, 9, world.seed) * SHAPES_PER_SPECIES);
    const geometry = treeGeometry(style, index, shape);
    this.displayName = species.name;
    this.pickTarget = new Mesh(geometry, species.smooth ? PAINTED_SMOOTH : PAINTED_FLAT);
    this.pickTarget.castShadow = true;
    this.pickTarget.receiveShadow = true;
    this.pickTarget.rotation.y = hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.baseScale = 0.85 + hash2Unit(node.id, 13, world.seed) * 0.4;
    this.height = (geometry.boundingBox?.max.y ?? 4) * this.baseScale;

    this.bar.root.position.y = this.height + 0.6;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    this.root.position.set(node.pos.x, terrainHeight(world.terrain, node.pos.x, node.pos.z), node.pos.z);
    this.lastAmount = node.amount;
    this.stage = node.stage;
    this.applyScale(node);
  }

  update(node: ResourceNode, dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    if (node.stage !== this.stage) {
      // Grew up: ease to the new size (the amount went up too).
      this.stage = node.stage;
      this.lastAmount = node.amount;
      this.applyScale(node);
    }
    if (node.amount < this.lastAmount) {
      this.wobble = 1;
      this.sinceChop = 0;
      this.applyScale(node);
    }
    this.lastAmount = node.amount;
    this.sinceChop += dt;

    if (this.wobble > 0) {
      this.wobble = Math.max(0, this.wobble - dt * 4);
      this.pickTarget.rotation.z = Math.sin(time * 45) * 0.035 * this.wobble;
    }
    this.ring.update(ring, time);

    const fraction = node.amount / FOREST.yield[node.stage];
    const linger = Math.max(0, 1 - Math.max(0, this.sinceChop - BAR_LINGER + 0.5) / 0.5);
    const opacity = ring !== 'none' ? 1 : linger;
    this.bar.update(fraction, opacity, cameraQuat);
  }

  /** Static stump left behind once the tree is cut down. */
  createRemains(): Mesh {
    const stump = new Mesh(stumpGeometry(this.style), PAINTED_FLAT);
    stump.position.copy(this.root.position);
    stump.rotation.y = this.pickTarget.rotation.y;
    stump.castShadow = true;
    stump.receiveShadow = true;
    return stump;
  }

  /** Trees grow by stage, and visibly thin out as they're harvested (down to 65% size). */
  private applyScale(node: ResourceNode): void {
    const full = FOREST.yield[node.stage];
    const s = this.baseScale * STAGE_SCALE[node.stage] * (0.65 + 0.35 * Math.min(1, node.amount / full));
    this.pickTarget.scale.setScalar(s);
    this.bar.root.position.y = this.height * STAGE_SCALE[node.stage] + 0.6;
  }
}
