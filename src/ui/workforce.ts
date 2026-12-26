/**
 * The workforce at a glance (People tab, P): every unit by kind and by
 * what it is doing, with the ids so a row can be selected. Pure: reads the
 * World, builds a view model.
 */
import { BUILDING_DEFS, UNIT_DEFS } from '../sim/config';
import { storageFree } from '../sim/storage';
import type { BuildingKind, PlayerId, Unit, UnitKind } from '../sim/types';
import { isInside, populationCap, type World } from '../sim/world';
import { HOUSING_KINDS, housingCap, housingUsed } from '../sim/housing';
import { housingLabel } from './selectionInfo';
import { buildingName, unitKindName } from './describe';

/** What a unit is doing, as the People tab groups it. */
export type Job =
  | 'wood'
  | 'stone'
  | 'gold'
  | 'building'
  | 'studying'
  | 'foresting'
  | 'wrangling'
  | 'training'
  | 'carrying'
  | 'moving'
  | 'fighting'
  | 'guarding'
  | 'resting'
  | 'idle';

export const JOB_LABELS: Record<Job, string> = {
  wood: 'Woodcutting',
  stone: 'Mining stone',
  gold: 'Mining gold',
  building: 'Building',
  studying: 'Studying',
  foresting: 'Foresting',
  wrangling: 'Wrangling horses',
  training: 'Training',
  carrying: 'Carrying to storage',
  moving: 'Walking',
  fighting: 'Fighting',
  guarding: 'On guard or patrol',
  resting: 'Resting at home',
  idle: 'Idle',
};

/** Rows show in this order; idle last, where the eye looks for it. */
const JOB_ORDER: readonly Job[] = [
  'wood',
  'stone',
  'gold',
  'building',
  'studying',
  'foresting',
  'wrangling',
  'training',
  'carrying',
  'moving',
  'fighting',
  'guarding',
  'resting',
  'idle',
];

export interface WorkforceRow {
  job: Job;
  label: string;
  /** Where, when it says something (the building studied or built at). */
  where: string;
  ids: number[];
}

export interface WorkforceGroup {
  kind: UnitKind;
  name: string;
  rows: WorkforceRow[];
  count: number;
}

/** Room for one kind of people at their kind of building. */
export interface HousingRow {
  building: BuildingKind;
  label: string;
  used: number;
  cap: number;
}

export interface WorkforceView {
  total: number;
  cap: number;
  /** Each kind's room (only kinds the player has room or people for). */
  housing: HousingRow[];
  idle: number[];
  groups: WorkforceGroup[];
}

export function jobOf(unit: Unit): Job {
  const t = unit.task;
  switch (t.kind) {
    case 'gather':
      return t.resource;
    case 'build':
      return 'building';
    case 'study':
      return 'studying';
    case 'tend':
      return 'foresting';
    case 'train':
      return 'training';
    case 'putAway':
      return 'carrying';
    case 'move':
      return 'moving';
    case 'idle':
      return 'idle';
    case 'attack':
    case 'attackMove':
    case 'breach':
      return 'fighting';
    case 'drill':
      return 'training';
    case 'garrison':
    case 'wallGuard':
      return 'fighting';
    case 'guard':
    case 'patrol':
      return 'guarding';
    case 'rest':
      return 'resting';
    case 'wrangle':
      return 'wrangling';
    case 'graze':
      return 'idle';
    case 'hawk':
      return 'guarding';
  }
}

/**
 * Why an idle person is idle (gameplay review: "the People tab doesn't say why"): their store is
 * full, there is nothing to build, soldiers standing by, or simply no orders.
 */
function idleReason(world: World, unit: Unit): string {
  const def = UNIT_DEFS[unit.kind];
  if (def.damage > 0) return 'standing by';
  if (def.gathers.length > 0 && def.gathers.every((r) => storageFree(world, unit.owner, r) <= 0))
    return 'storage full';
  if (unit.kind === 'builder') {
    for (const b of world.buildings.values())
      if (b.owner === unit.owner && (!b.complete || b.upgrade || b.damage > 0)) return 'no orders';
    return 'nothing to build';
  }
  return 'no orders';
}

/** The building a job is at, by name ('' when it isn't tied to one). */
function whereOf(world: World, unit: Unit): string {
  const t = unit.task;
  const id =
    t.kind === 'build' || t.kind === 'study' || t.kind === 'tend' || t.kind === 'train' ? t.buildingId : null;
  const b = id === null ? undefined : world.buildings.get(id);
  if (!b) return '';
  const upgrading = t.kind === 'build' && b.complete && b.upgrade ? ' (upgrade)' : '';
  return `${BUILDING_DEFS[b.kind].line ? 'a road or line' : buildingName(b.kind)}${upgrading}`;
}

export function workforceView(world: World, player: PlayerId): WorkforceView {
  const groups = new Map<UnitKind, Map<string, WorkforceRow>>();
  const idle: number[] = [];
  let total = 0;
  for (const u of world.units.values()) {
    if (u.owner !== player) continue;
    total++;
    const job = jobOf(u);
    if (job === 'idle' && !isInside(u)) idle.push(u.id);
    const where = job === 'idle' ? idleReason(world, u) : whereOf(world, u);
    const rows = groups.get(u.kind) ?? new Map<string, WorkforceRow>();
    groups.set(u.kind, rows);
    const key = `${job}|${where}`;
    const row = rows.get(key) ?? { job, label: JOB_LABELS[job], where, ids: [] };
    row.ids.push(u.id);
    rows.set(key, row);
  }
  const housing: HousingRow[] = HOUSING_KINDS.map((b) => ({
    building: b,
    label: housingLabel(b),
    used: housingUsed(world, player, b),
    cap: housingCap(world, player, b),
  })).filter((h) => h.cap > 0 || h.used > 0);
  return {
    total,
    cap: populationCap(world, player),
    housing,
    idle,
    groups: [...groups.entries()].map(([kind, rows]) => {
      const list = [...rows.values()].sort(
        (a, b) => JOB_ORDER.indexOf(a.job) - JOB_ORDER.indexOf(b.job) || a.where.localeCompare(b.where),
      );
      return {
        kind,
        name: unitKindName(kind),
        rows: list,
        count: list.reduce((n, r) => n + r.ids.length, 0),
      };
    }),
  };
}
