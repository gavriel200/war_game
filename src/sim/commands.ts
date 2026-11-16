/**
 * Commands are the ONLY way anything outside the simulation changes it:
 * player input, AI players, and (later) network peers all produce Commands.
 * They are plain data, queued, and applied at the start of the next tick.
 */
import { FORMATION_SPACING } from './config';
import type { Vec2 } from './core/vec2';
import { canGather, createGatherTask } from './systems/gathering';
import { clampToPlayableArea } from './terrain';
import type { EntityId, PlayerId, Unit } from './types';
import type { World } from './world';

export interface MoveCommand {
  type: 'move';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  target: Vec2;
}

export interface GatherCommand {
  type: 'gather';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
  nodeId: EntityId;
}

export interface StopCommand {
  type: 'stop';
  playerId: PlayerId;
  unitIds: readonly EntityId[];
}

export type Command = MoveCommand | GatherCommand | StopCommand;

export function enqueueCommand(world: World, command: Command): void {
  world.commandQueue.push(command);
}

export function applyCommand(world: World, command: Command): void {
  const units = ownedUnits(world, command.playerId, command.unitIds);
  if (units.length === 0) return;

  switch (command.type) {
    case 'move': {
      const offsets = formationOffsets(units.length, FORMATION_SPACING);
      units.forEach((unit, i) => {
        const offset = offsets[i] ?? { x: 0, z: 0 };
        unit.task = {
          kind: 'move',
          target: clampToPlayableArea(world.terrain, {
            x: command.target.x + offset.x,
            z: command.target.z + offset.z,
          }),
        };
      });
      return;
    }

    case 'gather': {
      const node = world.nodes.get(command.nodeId);
      if (!node) return;
      for (const unit of units) {
        if (!canGather(unit, node)) continue;
        unit.task = createGatherTask(unit, node);
        unit.path = null; // a fresh order plans from where the unit is now
      }
      return;
    }

    case 'stop': {
      for (const unit of units) {
        unit.task = { kind: 'idle' };
        unit.path = null;
      }
      return;
    }
  }
}

/** Units in `ids` that exist and belong to `playerId`, de-duplicated, in id order given. */
function ownedUnits(world: World, playerId: PlayerId, ids: readonly EntityId[]): Unit[] {
  const result: Unit[] = [];
  const seen = new Set<EntityId>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const unit = world.units.get(id);
    if (unit && unit.owner === playerId) result.push(unit);
  }
  return result;
}

/** Centered square-grid offsets for `count` units. */
export function formationOffsets(count: number, spacing: number): Vec2[] {
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const offsets: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    offsets.push({ x: (col - (cols - 1) / 2) * spacing, z: (row - (rows - 1) / 2) * spacing });
  }
  return offsets;
}
