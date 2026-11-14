/**
 * Builds the selection panel's view model from the World. Pure function, no
 * DOM, so it's unit-testable; the HUD renders whatever this returns.
 */
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, UNIT_DEFS } from '../sim/config';
import type { Building, EntityId, ResourceNode, ResourceType, Unit } from '../sim/types';
import { getPlayer, storageCapacity, storageFree, type World } from '../sim/world';
import { unitKindName } from './describe';
import { villagerName } from './names';

export type ActivityKind = 'idle' | 'moving' | 'toWork' | 'chopping' | 'carrying';

export interface Stat {
  label: string;
  value: string;
}

export interface UnitCard {
  id: EntityId;
  name: string;
  teamColor: string;
  activity: ActivityKind;
  activityLabel: string;
  cargo: number;
  capacity: number;
}

export interface UnitDetail extends UnitCard {
  role: string;
  stats: Stat[];
  /** What the unit is working on, if anything. */
  workplace: string | null;
}

export interface BuildingDetail {
  id: EntityId;
  name: string;
  level: number;
  teamColor: string;
  description: string;
  stats: Stat[];
}

export interface NodeDetail {
  id: EntityId;
  name: string;
  resource: ResourceType;
  /** Whether any unit type can gather this yet. */
  gatherable: boolean;
  amount: number;
  max: number;
  gatherers: number;
}

export type SelectionInfo =
  | { kind: 'none' }
  | { kind: 'group'; title: string; units: UnitCard[] }
  | { kind: 'unit'; unit: UnitDetail }
  | { kind: 'building'; building: BuildingDetail }
  | { kind: 'node'; node: NodeDetail };

export interface SelectionInput {
  units: readonly EntityId[];
  building: EntityId | null;
  node: EntityId | null;
}

export interface InfoContext {
  /** Display name for a resource node ("Pine", "Stone deposit"), from the renderer. */
  nodeName: (id: EntityId) => string | undefined;
}

export function buildSelectionInfo(world: World, sel: SelectionInput, ctx: InfoContext): SelectionInfo {
  const units = sel.units.map((id) => world.units.get(id)).filter((u): u is Unit => u !== undefined);
  if (units.length === 1 && units[0]) return { kind: 'unit', unit: unitDetail(world, units[0], ctx) };
  if (units.length > 1) {
    const first = units[0] as Unit;
    const sameKind = units.every((u) => u.kind === first.kind);
    const title = sameKind
      ? `${units.length} ${unitKindName(first.kind, units.length)}`
      : `${units.length} units`;
    return { kind: 'group', title, units: units.map((u) => unitCard(world, u)) };
  }

  const building = sel.building === null ? undefined : world.buildings.get(sel.building);
  if (building) return { kind: 'building', building: buildingDetail(world, building) };

  const node = sel.node === null ? undefined : world.nodes.get(sel.node);
  if (node) return { kind: 'node', node: nodeDetail(world, node, ctx) };

  return { kind: 'none' };
}

// ---------------------------------------------------------------- units

function activityOf(world: World, unit: Unit): { activity: ActivityKind; label: string } {
  const task = unit.task;
  switch (task.kind) {
    case 'idle':
      if (unit.cargo && storageFree(world, unit.owner, unit.cargo.resource) <= 0) {
        return { activity: 'idle', label: 'Waiting: storage full' };
      }
      return { activity: 'idle', label: 'Idle' };
    case 'move':
      return { activity: 'moving', label: 'Moving' };
    case 'gather':
      if (task.phase === 'harvesting') return { activity: 'chopping', label: 'Chopping wood' };
      if (task.phase === 'toDropoff') return { activity: 'carrying', label: 'Carrying wood home' };
      return { activity: 'toWork', label: 'Going to chop wood' };
  }
}

function teamHex(world: World, playerId: number): string {
  return `#${getPlayer(world, playerId).color.toString(16).padStart(6, '0')}`;
}

function unitCard(world: World, unit: Unit): UnitCard {
  const { activity, label } = activityOf(world, unit);
  return {
    id: unit.id,
    name: villagerName(unit.id, world.seed),
    teamColor: teamHex(world, unit.owner),
    activity,
    activityLabel: label,
    cargo: unit.cargo?.amount ?? 0,
    capacity: UNIT_DEFS[unit.kind].carryCapacity,
  };
}

function unitDetail(world: World, unit: Unit, ctx: InfoContext): UnitDetail {
  const def = UNIT_DEFS[unit.kind];
  let workplace: string | null = null;
  if (unit.task.kind === 'gather' && unit.task.nodeId !== null) {
    const node = world.nodes.get(unit.task.nodeId);
    if (node) {
      const resource = RESOURCE_NODE_DEFS[node.kind].resource;
      workplace = `${ctx.nodeName(node.id) ?? 'Resource'} · ${node.amount} ${resource} left`;
    }
  }
  return {
    ...unitCard(world, unit),
    role: unitKindName(unit.kind),
    stats: [
      { label: 'Speed', value: `${def.speed} m/s` },
      { label: 'Carries', value: `${def.carryCapacity}` },
      { label: 'Chops', value: `${(1 / def.gatherSeconds).toFixed(1)}/s` },
    ],
    workplace,
  };
}

// ---------------------------------------------------------------- buildings & nodes

function buildingDetail(world: World, building: Building): BuildingDetail {
  const player = getPlayer(world, building.owner);
  const workers = [...world.units.values()].filter((u) => u.owner === building.owner);
  const gathering = workers.filter((u) => u.task.kind === 'gather').length;
  const accepts = BUILDING_DEFS[building.kind].dropOff.map(capitalize).join(', ');
  return {
    id: building.id,
    name: 'Town Hall',
    level: 1,
    teamColor: teamHex(world, building.owner),
    description: 'The heart of your settlement. Workers drop off resources here.',
    stats: [
      {
        label: 'Wood stored',
        value: `${player.stockpile.wood} / ${storageCapacity(world, building.owner, 'wood')}`,
      },
      {
        label: 'Stone stored',
        value: `${player.stockpile.stone} / ${storageCapacity(world, building.owner, 'stone')}`,
      },
      { label: 'Drop-off for', value: accepts },
      { label: 'Workers', value: `${workers.length} (${gathering} gathering)` },
    ],
  };
}

function nodeDetail(world: World, node: ResourceNode, ctx: InfoContext): NodeDetail {
  let gatherers = 0;
  for (const u of world.units.values()) {
    if (u.task.kind === 'gather' && u.task.nodeId === node.id) gatherers++;
  }
  return {
    id: node.id,
    name: ctx.nodeName(node.id) ?? 'Resource',
    resource: RESOURCE_NODE_DEFS[node.kind].resource,
    gatherable: Object.values(UNIT_DEFS).some((d) =>
      d.gathers.includes(RESOURCE_NODE_DEFS[node.kind].resource),
    ),
    amount: node.amount,
    max: RESOURCE_NODE_DEFS[node.kind].amount,
    gatherers,
  };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
