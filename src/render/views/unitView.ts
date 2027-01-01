/**
 * Interpolated, animated presentation of one unit (worker or miner). The
 * model follows the unit's kind: when a worker comes out of the workshop as
 * a miner, the view swaps to the miner model. Units inside a building
 * (retraining) are hidden.
 */
import { haulPose } from '../catalog/newUnits';
import type { MarkedStance, StanceMarkVariant } from '../catalog/stanceMarks';
import type { HorseModel, HorseVariant } from '../catalog/horses';
import type { MilitiaVariant } from '../catalog/militia';
import type { SledgeModel, SledgeVariant } from '../catalog/sledges';
import { footprintOf } from '../../sim/buildings';
import { Group, Mesh, MeshBasicMaterial, type Object3D, TetrahedronGeometry } from 'three';
import { HAWK, INTERACTION_MARGIN, secondsToTicks, TICK_SECONDS, UNIT_DEFS, WALLS } from '../../sim/config';
import { lerp } from '../../sim/core/math';
import { isLoose } from '../../sim/systems/looseGoods';
import { harvestSeconds } from '../../sim/systems/gathering';
import { footprintSurface, type SurfaceInfo } from '../../sim/footprint';
import { terrainHeight } from '../../sim/terrain';
import type { Unit, UnitKind } from '../../sim/types';
import { isInside, type World } from '../../sim/world';
import { hasTech, playerStat } from '../../sim/tech';
import type { BuilderVariant } from '../catalog/builders';
import type { ScoutVariant } from '../catalog/scouts';
import { animateHawk, type HawkModel, type HawkVariant, keepOnFist, seatOnFist } from '../catalog/hawks';
import { groundDip } from '../groundDip';
import type { MinerVariant } from '../catalog/miners';
import { workBlows } from '../workBlows';
import type { WorkerVariant } from '../catalog/workers';
import {
  animateHuman,
  BLOW_TURN,
  attackAction,
  CHOP_STANCE_YAW,
  type HumanAction,
} from '../models/humanAnimation';
import type { HumanModel } from '../models/humanRig';
import { type RingState, SelectionRing } from './selectionRing';

const TURN_RATE = 10; // rad/s
/** Meters covered by one full walk cycle (two steps). */
const STRIDE = 1.15;
/** Changing height faster than this (m/s) in a trench's side reads as climbing. */
const CLIMB_RATE = 0.25;
/** Seconds per hammering swing while building. */
const BUILD_SWING_SECONDS = 0.8;

export interface UnitLooks {
  worker: WorkerVariant;
  miner: MinerVariant;
  builder: BuilderVariant;
  scout: ScoutVariant;
  hawk: HawkVariant;
  sledge: SledgeVariant;
  militia: MilitiaVariant;
  horse: HorseVariant;
  /** The mark of a stance other than the default (not drawn when left out). */
  stanceMark?: StanceMarkVariant;
}

/** A unit's model in the chosen looks (soldiers all wear the militia pick). */
export function buildUnitModel(looks: UnitLooks, kind: UnitKind, team: number): HumanModel {
  switch (kind) {
    case 'worker':
    case 'miner':
    case 'builder':
    case 'scout':
      return looks[kind].build(team);
    case 'rider':
      return looks.militia.build(team, 'clubman');
    case 'horseSpearman':
      return looks.militia.build(team, 'spearman');
    case 'horseSlinger':
      return looks.militia.build(team, 'slinger');
    case 'horseJavelineer':
      return looks.militia.build(team, 'javelineer');
    case 'mountedScout':
      return looks.scout.build(team);
    case 'horse':
      // A wild horse has no rider: the human model is built but never shown (see UnitView.horse).
      return looks.worker.build(team);
    default:
      return looks.militia.build(team, kind);
  }
}

/** Kinds that sit on a horse (or are one). */
function mounted(kind: UnitKind): boolean {
  return (
    kind === 'rider' ||
    kind === 'horseSpearman' ||
    kind === 'horseSlinger' ||
    kind === 'horseJavelineer' ||
    kind === 'mountedScout' ||
    kind === 'horse'
  );
}

const surface: SurfaceInfo = { distance: 0, nx: 0, nz: 0 };

const DROP = new TetrahedronGeometry(0.035, 0);
const DROP_MATERIAL = new MeshBasicMaterial({ color: 0x8cc8ff, transparent: true, opacity: 0.85 });

export class UnitView {
  readonly root = new Group();
  model: HumanModel;
  private kind: UnitKind;
  private readonly ring: SelectionRing;
  private yaw = 0;
  private walkPhase = 0;
  /** Blows struck in the current fight, and the last swing (a wrap means a new blow). */
  private blows = 0;
  private lastSwing = 0;
  /** The last work swing (chop, mine, hammer): wrapping round means the blow just landed. */
  private lastWork = 0;
  private lastDip = 0;
  /**
   * Water drops falling from a forester's hands (shown only while watering),
   * built on first need: every unit carrying 8 hidden objects cost matrix work.
   */
  private drops: Group | null = null;
  /** The horse under a rider, or the horse itself for a wild horse. */
  private horse: HorseModel | null = null;
  /** A pack horse led beside a worker fitted with one. */
  private packHorse: HorseModel | null = null;
  /** Once sledges are researched, the pack horse drags one instead of carrying packs. */
  private horseSledge: SledgeModel | null = null;
  /** The sledge it drags once fitted with one (built on first need). */
  private sledge: SledgeModel | null = null;
  /** Turns the sledge with the body (the model keeps its own offset behind the back). */
  private readonly sledgeHolder = new Group();
  /** Which of the horse look's coats this unit's horse wears (herds mix them). */
  private readonly coat: number;
  /** A scout's hawk, circling while it is up (built on first release). */
  private hawk: HawkModel | null = null;
  /** The stance mark at the feet (user, 2026-12-28: selected, standing still, not the default). */
  private mark: { stance: MarkedStance; root: Object3D } | null = null;
  /** The same bird on the scout's left fist while it isn't flying (after Falconry). */
  private perched: HawkModel | null = null;

  constructor(
    unit: Unit,
    private readonly looks: UnitLooks,
    private readonly teamColor: number,
  ) {
    this.kind = unit.kind;
    this.coat = (unit.id * 7) % 11;
    this.model = buildUnitModel(looks, unit.kind, teamColor);
    this.ring = new SelectionRing(0.55, teamColor);
    this.root.add(this.model.root, this.ring.root);
    this.setMount(unit.kind);
  }

  /**
   * The hawk circles high over a scout whose hawk is up (sim/hawks.ts),
   * banking into the turn; it climbs away and drops in at the ends.
   */
  private updateHawk(unit: Unit, world: World, time: number): void {
    const up = unit.task.kind === 'hawk';
    this.updatePerch(unit, world, up);
    if (!up) {
      if (this.hawk) this.hawk.root.visible = false;
      return;
    }
    if (!this.hawk) {
      this.hawk = this.looks.hawk.build(this.coat);
      // It circles metres away: drawn on its own, outside the unit's merged figure.
      this.hawk.root.userData['noBatch'] = true;
      this.root.add(this.hawk.root);
    }
    const h = this.hawk;
    h.root.visible = true;
    const left = unit.task.kind === 'hawk' ? unit.task.ticks * TICK_SECONDS : 0;
    // Rises over the first seconds and comes down over the last ones.
    const height = 2 + 8 * Math.min(1, left / 2.5, (HAWK.seconds - left) / 2.5);
    const radius = 7 + 1.5 * Math.sin(time * 0.3 + unit.id);
    const angle = time * 0.55 + unit.id * 1.3;
    h.root.position.set(
      Math.cos(angle) * radius,
      height + Math.sin(time * 0.9) * 0.4,
      Math.sin(angle) * radius,
    );
    // Fly along the circle (counter-clockwise seen from above), banked inward.
    h.root.rotation.set(0, -angle, 0);
    h.root.rotateZ(0.35);
    animateHawk(h, time, unit.id);
  }

  /**
   * A scout with Falconry carries its hawk on the left fist (user: "while
   * it doesn't fly it sits on the arm"); released, the fist is empty.
   */
  private updatePerch(unit: Unit, world: World, up: boolean): void {
    const falconer =
      (unit.kind === 'scout' || unit.kind === 'mountedScout') && hasTech(world, unit.owner, 'falconry');
    const show = falconer && !up;
    if (show && !this.perched) {
      const bird = this.looks.hawk.build(this.coat);
      bird.perch(true);
      seatOnFist(bird, this.model.lHand);
      this.perched = bird;
    }
    if (this.perched) this.perched.root.visible = show;
  }

  private waterDrops(): Group {
    if (this.drops) return this.drops;
    const drops = new Group();
    for (let i = 0; i < 7; i++) {
      const drop = new Mesh(DROP, DROP_MATERIAL);
      drop.position.set((i % 3) * 0.05 - 0.05, 0, 0);
      drops.add(drop);
    }
    drops.position.set(0, 0, 0.55);
    this.root.add(drops);
    this.drops = drops;
    return drops;
  }

  /** False while the unit is inside a building. */
  get visible(): boolean {
    return this.root.visible;
  }

  /** Facing (radians, 0 = +z): where a far figure turns too. */
  get facing(): number {
    return this.yaw;
  }

  /** Drawn as a far figure (render/farCrowd.ts): the full model is hidden. */
  private far = false;

  get isFar(): boolean {
    return this.far;
  }

  /**
   * Switches between the full model and a far figure drawn elsewhere. Far,
   * everything this view draws hides (the root stays, for picking and
   * position); near again, `update` shows what the unit needs.
   */
  setFar(on: boolean): void {
    if (on === this.far) return;
    this.far = on;
    this.model.root.visible = !on && this.kind !== 'horse';
    if (this.horse) this.horse.root.visible = !on;
    if (on) {
      if (this.packHorse) this.packHorse.root.visible = false;
      if (this.sledge) this.sledge.root.visible = false;
      if (this.drops) this.drops.visible = false;
    }
  }

  /**
   * The far-figure update: only where it stands and which way it faces (no
   * pose, no gear), what a few pixels can show.
   */
  updateFar(unit: Unit, world: World, alpha: number, dt: number): void {
    if (unit.kind !== this.kind) this.swapModel(unit.kind);
    this.root.visible = !isInside(unit);
    if (!this.root.visible) return;
    const x = lerp(unit.prevPos.x, unit.pos.x, alpha);
    const z = lerp(unit.prevPos.z, unit.pos.z, alpha);
    const dip = groundDip(world, x, z);
    this.root.position.set(x, terrainHeight(world.terrain, x, z) - dip + wallLift(unit), z);
    this.lastDip = dip;
    const dx = unit.pos.x - unit.prevPos.x;
    const dz = unit.pos.z - unit.prevPos.z;
    if (dx * dx + dz * dz > 1e-8) this.yaw = turnToward(this.yaw, Math.atan2(dx, dz), TURN_RATE * dt);
  }

  /**
   * @param alpha  interpolation factor between the previous and current tick
   * @param dt     real seconds since the last frame (for smoothing only)
   */
  update(unit: Unit, world: World, alpha: number, dt: number, time: number, ring: RingState): void {
    if (unit.kind !== this.kind) this.swapModel(unit.kind);
    this.root.visible = !isInside(unit);
    if (!this.root.visible) return;

    const x = lerp(unit.prevPos.x, unit.pos.x, alpha);
    const z = lerp(unit.prevPos.z, unit.pos.z, alpha);
    const dip = groundDip(world, x, z);
    this.root.position.set(x, terrainHeight(world.terrain, x, z) - dip + wallLift(unit), z);
    this.updateHawk(unit, world, time);
    // Going down into or up out of a trench: clamber instead of walking.
    const climbing = dt > 0 && Math.abs(dip - this.lastDip) / dt > CLIMB_RATE;
    this.lastDip = dip;

    const dx = unit.pos.x - unit.prevPos.x;
    const dz = unit.pos.z - unit.prevPos.z;
    const stepLength = Math.sqrt(dx * dx + dz * dz);
    const moving = stepLength > 1e-4;
    const task = unit.task;
    const harvesting = task.kind === 'gather' && task.phase === 'harvesting';
    const carrying = unit.cargo !== null && unit.cargo.amount > 0;

    let targetYaw = this.yaw;
    let action: HumanAction = 'idle';
    let swing = 0;
    if (moving) {
      targetYaw = Math.atan2(dx, dz);
      // With a sledge the load rides behind: hands free, just walking.
      action = climbing ? 'climb' : carrying && unit.gear !== 'sledge' ? 'carry' : 'walk';
    } else if (task.kind === 'idle' && task.face) {
      // A formation that has arrived turns to face the way it was drawn.
      targetYaw = Math.atan2(task.face.x, task.face.z);
    } else if (task.kind === 'attack') {
      // Facing the enemy; the strike or throw timed to the attack (impact as it lands).
      const foe = world.units.get(task.targetId);
      if (foe) targetYaw = Math.atan2(foe.pos.x - unit.pos.x, foe.pos.z - unit.pos.z);
      action = attackAction(this.model.tool);
      const period = secondsToTicks(UNIT_DEFS[unit.kind].attackSeconds);
      swing = Math.min(1, 1 - (unit.cooldown - alpha) / period);
      // A new blow each time the swing passes the turn (attacks vary from blow to blow).
      if (this.lastSwing < BLOW_TURN && swing >= BLOW_TURN) this.blows++;
      this.lastSwing = swing;
    } else if (harvesting && task.nodeId !== null) {
      const node = world.nodes.get(task.nodeId);
      const mining = this.model.tool === 'pickaxe';
      // Goods on the ground (a felled tree, a pile) are picked up, not cut.
      const pile = node !== undefined && isLoose(node);
      if (node) {
        targetYaw = Math.atan2(node.pos.x - x, node.pos.z - z);
        // Woodcutters stand side-on so the twisted swing lands on a standing trunk.
        if (!mining && !pile) targetYaw += CHOP_STANCE_YAW;
      }
      // Standing tree: side swing; a deposit: pickaxe; on the ground: pick up.
      action = pile ? 'pickup' : mining ? 'mine' : 'chop';
      // Impact at t = 0/1 coincides with the harvest tick.
      const seconds = node ? harvestSeconds(world, unit, node) : 1;
      swing = Math.min(1, (task.progress + alpha) / secondsToTicks(seconds));
    } else if (task.kind === 'tend' && task.phase === 'working') {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      const at = node?.pos ?? task.spot;
      if (at) targetYaw = Math.atan2(at.x - x, at.z - z);
      action = 'tend';
      if (task.job === 'water') {
        // A thin stream of drops from the hands to the roots.
        this.waterDrops().children.forEach((d, i) => {
          d.position.y = 0.55 - ((time * 1.6 + i / 7) % 1) * 0.55;
        });
      }
    } else if (task.kind === 'build' && task.phase === 'work') {
      const site = world.buildings.get(task.buildingId);
      if (site) {
        footprintSurface(footprintOf(site), site.pos, unit.pos, surface);
        if (surface.distance - UNIT_DEFS[unit.kind].radius <= INTERACTION_MARGIN + 0.05) {
          // Face the wall: builders hammer at it, workers swing their axe (side-on).
          const hammer = this.model.tool === 'hammer';
          targetYaw = Math.atan2(-surface.nx, -surface.nz) + (hammer ? 0 : CHOP_STANCE_YAW);
          action = hammer ? 'hammer' : 'chop';
          const cycle = BUILD_SWING_SECONDS / TICK_SECONDS;
          swing = ((world.tick + alpha + unit.id * 7) % cycle) / cycle;
        }
      }
    }
    // Impact is at swing 0/1: the swing wrapping round is the blow landing.
    if (action === 'chop' || action === 'mine' || action === 'hammer') {
      if (dt > 0 && swing < this.lastWork - 0.5 && this.root.visible) workBlows.listener?.(action, x, z);
      this.lastWork = swing;
    } else this.lastWork = 0;
    this.yaw = turnToward(this.yaw, targetYaw, TURN_RATE * dt);
    this.model.root.rotation.y = this.yaw;
    if (moving) this.walkPhase += ((stepLength / TICK_SECONDS) * dt) / STRIDE;

    // Melee men carry their shields once Wicker Shields is researched.
    if (this.model.shield) this.model.shield.visible = hasTech(world, unit.owner, 'shields');
    this.updateSledge(unit, world, carrying);
    this.updateHorses(unit, moving, world, carrying);
    if (this.drops) {
      this.drops.visible = action === 'tend' && task.kind === 'tend' && task.job === 'water';
      this.drops.rotation.y = this.yaw;
    }
    animateHuman(this.model, {
      action,
      walkPhase: this.walkPhase,
      swing,
      blow: this.blows,
      // Offset per unit so idle villagers never move in unison, and each their own way of moving.
      time: time + unit.id * 3.7,
      style: (unit.id * 0.6180339887) % 1,
      load: unit.cargo?.resource ?? 'wood',
      mounted: this.horse !== null,
      falconer: this.perched?.root.visible === true,
    });
    // Walking with a sledge or handcart: the tool on the belt, both hands on the rope or crossbar
    // behind (audit 2026-12-29: they walked axe in hand, the rope ending at nothing).
    if (unit.gear === 'sledge' && action === 'walk') haulPose(this.model);
    if (this.perched?.root.visible) keepOnFist(this.perched, this.model.root);

    this.ring.update(ring, time);
    this.updateMark(unit, ring);
  }

  /** Shows the stance mark under a selected soldier standing still in a stance other than the default. */
  private updateMark(unit: Unit, ring: RingState): void {
    // Set on the unit = not its side's default; Hold Ground has no mark.
    const set = ring === 'selected' && unit.task.kind === 'idle' ? unit.stance : undefined;
    const stance = set === 'hold' ? undefined : set;
    const look = this.looks.stanceMark;
    if (!stance || !look) {
      if (this.mark) this.mark.root.visible = false;
      return;
    }
    if (this.mark?.stance !== stance) {
      if (this.mark) this.root.remove(this.mark.root);
      this.mark = { stance, root: look.build(stance, this.teamColor) };
      this.root.add(this.mark.root);
    }
    this.mark.root.visible = true;
  }

  /** Builds (or drops) the horse under a rider; a wild horse shows only its horse. */
  private setMount(kind: UnitKind): void {
    if (this.horse) this.root.remove(this.horse.root);
    this.horse = null;
    this.model.root.position.y = 0;
    this.model.root.visible = kind !== 'horse';
    if (!mounted(kind)) return;
    this.horse = this.looks.horse.build(this.teamColor, this.coat);
    this.root.add(this.horse.root);
    // The rider sits in the saddle (hips at the saddle's height).
    this.model.root.position.y = this.horse.saddle - this.model.hipHeight;
  }

  private updateHorses(unit: Unit, moving: boolean, world: World, carrying: boolean): void {
    if (this.horse) {
      this.horse.root.rotation.y = this.yaw;
      this.horse.animate(this.walkPhase * 0.6, moving);
    }
    if (unit.gear !== 'horse') {
      if (this.packHorse) this.packHorse.root.visible = false;
      return;
    }
    if (!this.packHorse) {
      this.packHorse = this.looks.horse.build(this.teamColor, this.coat);
      this.packHorse.setPacks(true);
      this.packHorse.root.scale.setScalar(0.85);
      this.root.add(this.packHorse.root);
    }
    // Led beside the worker, a little behind, packs on its back.
    const side = 0.85;
    const back = -0.5;
    this.packHorse.root.visible = true;
    this.packHorse.root.position.set(
      Math.cos(this.yaw) * side + Math.sin(this.yaw) * back,
      0,
      -Math.sin(this.yaw) * side + Math.cos(this.yaw) * back,
    );
    this.packHorse.root.rotation.y = this.yaw;
    this.packHorse.animate(this.walkPhase * 0.6, moving);
    // With sledges researched the horse pulls one, the load on it (packs off).
    const tier = playerStat(world, unit.owner, 'sledgeTier');
    if (tier > 0 && !this.horseSledge) {
      this.horseSledge = this.looks.sledge.build(this.teamColor);
      // Hitched behind the horse's hindquarters (the model trails its own origin like behind a person).
      this.horseSledge.root.position.set(0, 0, -0.75);
      this.packHorse.root.add(this.horseSledge.root);
    }
    this.packHorse.setPacks(tier === 0);
    if (this.horseSledge) {
      this.horseSledge.root.visible = tier > 0;
      this.horseSledge.setTier?.(tier);
      this.horseSledge.setLoad(carrying ? (unit.cargo?.resource ?? null) : null);
      this.horseSledge.roll?.(this.walkPhase * STRIDE);
    }
  }

  /** A fitted sledge trails behind, turned with the body, showing its load. */
  private updateSledge(unit: Unit, world: World, carrying: boolean): void {
    if (unit.gear !== 'sledge') {
      if (this.sledge) this.sledge.root.visible = false;
      return;
    }
    if (!this.sledge) {
      this.sledge = this.looks.sledge.build(this.teamColor);
      this.sledgeHolder.add(this.sledge.root);
      this.root.add(this.sledgeHolder);
    }
    this.sledge.root.visible = true;
    this.sledge.setTier?.(playerStat(world, unit.owner, 'sledgeTier'));
    this.sledgeHolder.rotation.y = this.yaw;
    this.sledge.setLoad(carrying ? (unit.cargo?.resource ?? null) : null);
    this.sledge.roll?.(this.walkPhase * STRIDE);
  }

  private swapModel(kind: UnitKind): void {
    this.root.remove(this.model.root);
    // The perched hawk sat on the old model's fist.
    this.perched = null;
    this.kind = kind;
    this.model = buildUnitModel(this.looks, kind, this.teamColor);
    this.model.root.rotation.y = this.yaw;
    this.root.add(this.model.root);
    this.setMount(kind);
    if (this.far) {
      // Retrained while drawn far: the new model stays hidden too.
      this.model.root.visible = false;
      if (this.horse) this.horse.root.visible = false;
    }
  }
}

/** Rotates angle `from` toward `to` along the shortest arc by at most `maxStep`. */
function turnToward(from: number, to: number, maxStep: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) <= maxStep) return to;
  return from + Math.sign(delta) * maxStep;
}

/** How high a unit stands above the ground: a guard on a wall-walk stands on its walk. */
function wallLift(unit: Unit): number {
  return unit.task.kind === 'wallGuard' && unit.task.phase === 'onWall' ? WALLS.walkHeight : 0;
}
