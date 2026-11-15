import { Group } from 'three';
import { secondsToTicks, TICK_SECONDS, UNIT_DEFS } from '../../sim/config';
import { lerp } from '../../sim/core/math';
import { terrainHeight } from '../../sim/terrain';
import type { Unit } from '../../sim/types';
import type { World } from '../../sim/world';
import type { WorkerVariant } from '../catalog/workers';
import { animateHuman, CHOP_STANCE_YAW, type HumanAction } from '../models/humanAnimation';
import type { HumanModel } from '../models/humanRig';
import { type RingState, SelectionRing } from './selectionRing';

const TURN_RATE = 10; // rad/s
/** Meters covered by one full walk cycle (two steps). */
const STRIDE = 1.15;

/** Interpolated, animated presentation of one worker. */
export class WorkerView {
  readonly root = new Group();
  readonly model: HumanModel;
  private readonly ring: SelectionRing;
  private yaw = 0;
  private walkPhase = 0;

  constructor(variant: WorkerVariant, teamColor: number) {
    this.model = variant.build(teamColor);
    this.ring = new SelectionRing(0.55, teamColor);
    this.root.add(this.model.root, this.ring.root);
  }

  /**
   * @param alpha  interpolation factor between the previous and current tick
   * @param dt     real seconds since the last frame (for smoothing only)
   */
  update(unit: Unit, world: World, alpha: number, dt: number, time: number, ring: RingState): void {
    const x = lerp(unit.prevPos.x, unit.pos.x, alpha);
    const z = lerp(unit.prevPos.z, unit.pos.z, alpha);
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);

    const dx = unit.pos.x - unit.prevPos.x;
    const dz = unit.pos.z - unit.prevPos.z;
    const stepLength = Math.sqrt(dx * dx + dz * dz);
    const moving = stepLength > 1e-4;
    const task = unit.task;
    const harvesting = task.kind === 'gather' && task.phase === 'harvesting';
    const carrying = unit.cargo !== null && unit.cargo.amount > 0;

    // Face the walking direction, or the tree while chopping.
    let targetYaw = this.yaw;
    if (moving) {
      targetYaw = Math.atan2(dx, dz);
    } else if (harvesting && task.nodeId !== null) {
      const node = world.nodes.get(task.nodeId);
      // Stand side-on so the twisted swing lands on the trunk.
      if (node) targetYaw = Math.atan2(node.pos.x - x, node.pos.z - z) + CHOP_STANCE_YAW;
    }
    this.yaw = turnToward(this.yaw, targetYaw, TURN_RATE * dt);
    this.model.root.rotation.y = this.yaw;

    if (moving) this.walkPhase += ((stepLength / TICK_SECONDS) * dt) / STRIDE;

    let action: HumanAction = 'idle';
    if (moving) action = carrying ? 'carry' : 'walk';
    else if (harvesting) action = 'chop';

    const cycle = secondsToTicks(UNIT_DEFS[unit.kind].gatherSeconds);
    animateHuman(this.model, {
      action,
      walkPhase: this.walkPhase,
      // Impact at t = 0/1 coincides with the harvest tick.
      chop: harvesting ? Math.min(1, (task.progress + alpha) / cycle) : 0,
      // Offset per unit so idle villagers never move in unison.
      time: time + unit.id * 3.7,
    });

    this.ring.update(ring, time);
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
