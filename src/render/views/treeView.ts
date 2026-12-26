import { type BufferGeometry, Group, type Material, Matrix4, Mesh, type Quaternion } from 'three';

const TMP_LOCAL = new Matrix4();
import { FOREST } from '../../sim/config';
import { hash2Unit } from '../../sim/core/noise';
import { terrainHeight } from '../../sim/terrain';
import type { ResourceNode, TreeStage } from '../../sim/types';
import type { World } from '../../sim/world';
import type { FallenTreeStyle } from '../catalog/fallenTrees';
import type { TreeSpecies, TreeStyle } from '../catalog/trees';
import { PAINTED_FLAT, PAINTED_TREE_FLAT, PAINTED_TREE_SMOOTH } from '../models/geometryKit';
import { AmountBar } from './amountBar';
import { buildFallen, type Fallen } from './fallenTree';
import { LeafBurst } from './leafBurst';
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

/** How big a tree is drawn at each growth stage. */
const STAGE_SCALE: Record<TreeStage, number> = { sapling: 0.28, young: 0.6, mature: 1 };
/** The lying angle (a little short of flat: the crown props it up). */
const LIE_ANGLE = Math.PI / 2 - 0.07;

type FallState = 'standing' | 'falling' | 'down';

/**
 * One tree. Wobbles with every chop; once felled it tips over (a stump
 * stays), lands, and then shows the wood left as the chosen FallenTreeStyle
 * (the whole tree, a trimmed log, sawn rounds or a stack). A wood bar shows
 * when hovered, selected or recently worked on.
 */
export class TreeView implements NodeView {
  readonly root = new Group();
  /** Raycast/outline target: whatever represents the tree right now. */
  readonly pickTarget = new Group();
  readonly displayName: string;
  private readonly tree: Mesh;
  /** Turned toward the fall direction; `lean` tips over inside it. */
  private readonly fallFrame = new Group();
  private readonly lean = new Group();
  private readonly ring = new SelectionRing(0.85, RESOURCE_RING_COLOR);
  private readonly bar = new AmountBar(1.0, 0.13);
  private readonly baseScale: number;
  private readonly height: number;
  private lastAmount: number;
  private lastWork: number;
  private wobble = 0;
  private sinceChop = Infinity;
  private stage: TreeStage;
  private fall: FallState = 'standing';
  private fallTime = 0;
  /** Wood when it fell (the fallen look's full mark). */
  private felledAmount = 1;
  private fallen: Fallen | null = null;
  /** Leaves breaking off as the tree lands (null when not playing). */
  private burst: LeafBurst | null = null;
  private readonly seed: number;
  /** Ring or wood bar showing (last update): they animate. */
  private shown = false;

  constructor(
    node: ResourceNode,
    world: World,
    private readonly style: TreeStyle,
    private readonly fallenStyle: FallenTreeStyle,
  ) {
    const { species, index } = pickSpecies(style, hash2Unit(node.id, 7, world.seed));
    const shape = Math.floor(hash2Unit(node.id, 9, world.seed) * SHAPES_PER_SPECIES);
    const geometry = treeGeometry(style, index, shape);
    this.displayName = species.name;
    this.tree = new Mesh(geometry, species.smooth ? PAINTED_TREE_SMOOTH : PAINTED_TREE_FLAT);
    this.tree.castShadow = true;
    this.tree.receiveShadow = true;
    this.tree.rotation.y = hash2Unit(node.id, 11, world.seed) * Math.PI * 2;
    this.pickTarget.userData['entityId'] = node.id;
    this.pickTarget.userData['pickKind'] = 'node';
    this.baseScale = 0.85 + hash2Unit(node.id, 13, world.seed) * 0.4;
    this.height = (geometry.boundingBox?.max.y ?? 4) * this.baseScale;
    this.fallFrame.rotation.y = hash2Unit(node.id, 17, world.seed) * Math.PI * 2;
    this.seed = node.id * 31 + world.seed;

    this.lean.add(this.tree);
    this.fallFrame.add(this.lean);
    this.pickTarget.add(this.fallFrame);
    this.bar.root.position.y = this.height + 0.6;
    this.root.add(this.pickTarget, this.ring.root, this.bar.root);
    this.root.position.set(node.pos.x, terrainHeight(world.terrain, node.pos.x, node.pos.z), node.pos.z);
    this.lastAmount = node.amount;
    this.lastWork = node.work;
    this.stage = node.stage;
    this.applyScale(node);
    if (node.felled) this.startFall(node, true);
  }

  update(node: ResourceNode, dt: number, time: number, ring: RingState, cameraQuat: Quaternion): void {
    if (node.stage !== this.stage && !node.felled) {
      // Grew up: ease to the new size (the amount went up too).
      this.stage = node.stage;
      this.lastAmount = node.amount;
      this.applyScale(node);
    }
    // Only someone at work shows the bar (a chop or a pick-up resets idleTicks): not a felled tree
    // slowly rotting, nor what changed while it was out of sight (user, 2026-12-26: "by default
    // don't show all the health of every tree").
    if ((node.work > this.lastWork || node.amount < this.lastAmount) && node.idleTicks <= 2) {
      this.wobble = 1;
      this.sinceChop = 0;
    }
    this.lastWork = node.work;
    const taken = node.amount < this.lastAmount;
    this.lastAmount = node.amount;
    if (taken) this.applyScale(node);
    this.sinceChop += dt;
    if (node.felled && this.fall === 'standing') this.startFall(node, false);
    if (this.fall === 'falling') this.advanceFall(dt);
    if (this.burst && !this.burst.update(dt)) {
      this.burst.root.removeFromParent();
      this.burst = null;
    }

    if (this.wobble > 0) {
      this.wobble = Math.max(0, this.wobble - dt * 4);
      this.tree.rotation.z = this.fall === 'standing' ? Math.sin(time * 45) * 0.035 * this.wobble : 0;
    }
    this.ring.update(ring, time);

    const linger = Math.max(0, 1 - Math.max(0, this.sinceChop - BAR_LINGER + 0.5) / 0.5);
    const opacity = ring !== 'none' ? 1 : linger;
    // A standing tree being cut shows how much chopping is left before it falls (user: "show on
    // the tree bar, when it's being chopped, how much is left"); once down, the wood left in it.
    const fraction =
      !node.felled && node.work > 0
        ? 1 - node.work / FOREST.fellSeconds[node.stage]
        : node.amount / (node.felled ? this.felledAmount : FOREST.yield[node.stage]);
    this.bar.update(fraction, opacity, cameraQuat);
    this.shown = ring !== 'none' || this.bar.root.visible;
  }

  get settled(): boolean {
    return !this.shown && this.wobble === 0 && this.fall !== 'falling' && this.burst === null;
  }

  /** Standing still, not hovered or animating: the forest batch can draw it (ForestBatch). */
  get batchable(): boolean {
    return this.fall === 'standing' && this.settled;
  }

  get geometry(): BufferGeometry {
    return this.tree.geometry;
  }

  get material(): Material {
    return this.tree.material as Material;
  }

  /** Height of the tree as drawn (m), for view tests. */
  get drawnHeight(): number {
    return (this.height * this.tree.scale.y) / this.baseScale;
  }

  /** The tree's own mesh hides while the forest batch draws it. */
  setBatched(on: boolean): void {
    this.tree.visible = !on;
  }

  /**
   * The tree's world matrix as the batch draws it, composed down the chain
   * (root → pick target → fall frame → lean → tree) from each part's
   * position, rotation and scale: settled trees have frozen matrices.
   */
  instanceMatrix(out: Matrix4): Matrix4 {
    out.identity();
    for (const o of [this.root, this.pickTarget, this.fallFrame, this.lean, this.tree])
      out.multiply(TMP_LOCAL.compose(o.position, o.quaternion, o.scale));
    return out;
  }

  /** Static stump left behind once the tree is gone. */
  createRemains(): Mesh {
    const stump = this.makeStump();
    stump.position.copy(this.root.position);
    return stump;
  }

  private makeStump(): Mesh {
    const stump = new Mesh(stumpGeometry(this.style), PAINTED_FLAT);
    stump.rotation.y = this.tree.rotation.y;
    stump.scale.setScalar(Math.max(0.5, STAGE_SCALE[this.stage]) * this.baseScale);
    stump.castShadow = true;
    stump.receiveShadow = true;
    return stump;
  }

  /** It's been felled: a stump appears and the tree starts tipping (or lies already, when loaded felled). */
  private startFall(node: ResourceNode, instant: boolean): void {
    this.fall = 'falling';
    this.fallTime = instant ? 1e6 : 0;
    this.felledAmount = Math.max(1, node.amount);
    this.root.add(this.makeStump());
    this.advanceFall(0);
  }

  /** Tips over faster and faster (like a falling tree), then lands with a small bounce. */
  private advanceFall(dt: number): void {
    this.fallTime += dt;
    const fallSeconds = this.fallenStyle.fallSeconds;
    const t = Math.min(1, this.fallTime / fallSeconds);
    const bounce = Math.max(0, this.fallTime - fallSeconds);
    const settle = bounce > 0 && bounce < 0.35 ? Math.sin((bounce / 0.35) * Math.PI) * 0.06 : 0;
    this.lean.rotation.x = LIE_ANGLE * t * t * t - settle;
    // Lifted by the trunk's thickness as it comes down, so it lies on the ground, not in it.
    this.lean.position.y = 0.15 * t;
    if (t >= 1 && !this.burst && this.fallTime < 1e5 && this.fall === 'falling' && bounce < dt + 1e-6) {
      // It just hit the ground: greenery breaks off the crown.
      this.burst = new LeafBurst(this.height * STAGE_SCALE[this.stage], this.seed);
      this.fallFrame.add(this.burst.root);
    }
    if (t < 1 || bounce < 0.35) return;
    this.fall = 'down';
    this.lean.rotation.x = LIE_ANGLE;
    this.bar.root.position.y = 1.2;
    if (this.fallenStyle.mode === 'whole') return;
    const s = STAGE_SCALE[this.stage] * this.baseScale;
    this.fallen = buildFallen(this.fallenStyle.mode, this.height * STAGE_SCALE[this.stage] * 0.6, 0.17 * s);
    this.fallFrame.add(this.fallen.root);
    this.tree.visible = false;
    this.fallen.update(this.lastAmount / this.felledAmount);
  }

  /**
   * Standing trees are drawn by growth stage; fallen ones shrink (or lose
   * logs) as their wood is carried off.
   */
  private applyScale(node: ResourceNode): void {
    if (node.felled) {
      const f = Math.min(1, node.amount / this.felledAmount);
      if (this.fallen) this.fallen.update(f);
      else this.tree.scale.setScalar(this.baseScale * STAGE_SCALE[node.stage] * (0.55 + 0.45 * f));
      return;
    }
    this.tree.scale.setScalar(this.baseScale * STAGE_SCALE[node.stage]);
    this.bar.root.position.y = this.height * STAGE_SCALE[node.stage] + 0.6;
  }
}
