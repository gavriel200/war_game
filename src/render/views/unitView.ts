/**
 * Interpolated, animated presentation of one unit (worker or miner). The
 * model follows the unit's kind: when a worker comes out of the workshop as
 * a miner, the view swaps to the miner model. Units inside a building
 * (retraining) are hidden.
 */
import { footprintOf } from '../../sim/buildings';
import { Group } from 'three';
import { INTERACTION_MARGIN, secondsToTicks, TICK_SECONDS, UNIT_DEFS } from '../../sim/config';
import { lerp } from '../../sim/core/math';
import { unitStat } from '../../sim/tech';
import { footprintSurface, type SurfaceInfo } from '../../sim/footprint';
import { terrainHeight } from '../../sim/terrain';
import type { Unit, UnitKind } from '../../sim/types';
import { isInside, type World } from '../../sim/world';
import type { BuilderVariant } from '../catalog/builders';
import { groundDip } from '../groundDip';
import type { MinerVariant } from '../catalog/miners';
import type { WorkerVariant } from '../catalog/workers';
import { animateHuman, CHOP_STANCE_YAW, type HumanAction } from '../models/humanAnimation';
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
}

const surface: SurfaceInfo = { distance: 0, nx: 0, nz: 0 };

export class UnitView {
  readonly root = new Group();
  model: HumanModel;
  private kind: UnitKind;
  private readonly ring: SelectionRing;
  private yaw = 0;
  private walkPhase = 0;
  private lastDip = 0;

  constructor(
    unit: Unit,
    private readonly looks: UnitLooks,
    private readonly teamColor: number,
  ) {
    this.kind = unit.kind;
    this.model = looks[unit.kind].build(teamColor);
    this.ring = new SelectionRing(0.55, teamColor);
    this.root.add(this.model.root, this.ring.root);
  }

  /** False while the unit is inside a building. */
  get visible(): boolean {
    return this.root.visible;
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
    this.root.position.set(x, terrainHeight(world.terrain, x, z) - dip, z);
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
      action = climbing ? 'climb' : carrying ? 'carry' : 'walk';
    } else if (harvesting && task.nodeId !== null) {
      const node = world.nodes.get(task.nodeId);
      const mining = this.model.tool === 'pickaxe';
      if (node) {
        targetYaw = Math.atan2(node.pos.x - x, node.pos.z - z);
        // Woodcutters stand side-on so the twisted swing lands on the trunk.
        if (!mining) targetYaw += CHOP_STANCE_YAW;
      }
      action = mining ? 'mine' : 'chop';
      // Impact at t = 0/1 coincides with the harvest tick.
      const seconds = unitStat(world, unit.owner, unit.kind, 'gatherSeconds');
      swing = Math.min(1, (task.progress + alpha) / secondsToTicks(seconds));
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
    this.yaw = turnToward(this.yaw, targetYaw, TURN_RATE * dt);
    this.model.root.rotation.y = this.yaw;
    if (moving) this.walkPhase += ((stepLength / TICK_SECONDS) * dt) / STRIDE;

    animateHuman(this.model, {
      action,
      walkPhase: this.walkPhase,
      swing,
      // Offset per unit so idle villagers never move in unison.
      time: time + unit.id * 3.7,
      load: unit.cargo?.resource ?? 'wood',
    });

    this.ring.update(ring, time);
  }

  private swapModel(kind: UnitKind): void {
    this.root.remove(this.model.root);
    this.kind = kind;
    this.model = this.looks[kind].build(this.teamColor);
    this.model.root.rotation.y = this.yaw;
    this.root.add(this.model.root);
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
