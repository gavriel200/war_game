/**
 * Formations (user, 2026-12-27: "take an army of multiple units and give advanced commands to it,
 * such as putting the ranged in the back and the fighters forward"; specific arrangements like in
 * Total War). A group ordered in a formation gets a slot each, by role: hand-to-hand fighters in
 * front, throwers behind them, riders on the wings (or at the point of a wedge), anyone else at the
 * rear. The group marches at its slowest member's pace so it arrives in shape.
 *
 * Learned at the War Tent (user, 2026-12-27: "every formation and rule researched"): each one is a
 * topic there. Pure and deterministic: the facing comes in as a vector (no trigonometry).
 */
import { FORMATION_SPACING, UNIT_DEFS } from './config';
import type { Vec2 } from './core/vec2';
import { hasFinished, isUnlocked, type Unlock, unitStat } from './tech';
import type { FormationKind, PlayerId, Unit, UnitKind } from './types';
import type { World } from './world';

export const FORMATIONS: readonly FormationKind[] = ['line', 'column', 'loose', 'square', 'wedge'];

/** The topic each formation needs at the War Tent. */
export const FORMATION_UNLOCK: Readonly<Record<FormationKind, Unlock | null>> = {
  line: 'lineFormation',
  column: 'columnFormation',
  loose: 'looseOrder',
  square: 'squareFormation',
  wedge: 'wedgeFormation',
};

/** Whether `owner` can order `kind`: a finished War Tent, and its topic if it needs one. */
export function formationAllowed(world: World, owner: PlayerId, kind: FormationKind): boolean {
  if (world.players[owner]?.devUnlockAll) return true;
  if (!hasFinished(world, owner, 'warTent')) return false;
  const unlock = FORMATION_UNLOCK[kind];
  return unlock === null || isUnlocked(world, owner, unlock);
}

type Role = 'melee' | 'ranged' | 'mounted' | 'rear';

const MOUNTED: ReadonlySet<UnitKind> = new Set([
  'rider',
  'horseSpearman',
  'horseSlinger',
  'horseJavelineer',
  'mountedScout',
]);

function roleOf(kind: UnitKind): Role {
  const def = UNIT_DEFS[kind];
  if (def.damage <= 0) return 'rear';
  if (MOUNTED.has(kind)) return 'mounted';
  return def.ranged ? 'ranged' : 'melee';
}

/** A slot in the formation's own frame: `across` to the right, `back` behind the front. */
interface Slot {
  across: number;
  back: number;
  role: Role;
}

/** Ranks of `count` slots, `perRank` wide, from rank `firstRank` back. */
function ranks(count: number, perRank: number, firstRank: number, gap: number, role: Role): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const rank = Math.floor(i / perRank);
    const inRank = Math.min(perRank, count - rank * perRank);
    const col = i % perRank;
    out.push({ across: (col - (inRank - 1) / 2) * gap, back: (firstRank + rank) * gap, role });
  }
  return out;
}

/** How many stand side by side: from the drawn width, else a front about twice as wide as deep. */
function frontWidth(count: number, gap: number, width: number | undefined): number {
  if (width !== undefined && width > 0) return Math.max(1, Math.floor(width / gap) + 1);
  let w = 1;
  while (w * w < count * 2) w++;
  return Math.max(3, Math.min(16, w));
}

function layout(counts: Record<Role, number>, kind: FormationKind, width: number | undefined): Slot[] {
  const loose = kind === 'loose';
  const gap = FORMATION_SPACING * (loose ? 2 : 1);
  const n = counts.melee + counts.ranged + counts.mounted + counts.rear;
  if (kind === 'column') {
    // Two abreast, the fighters leading, throwers, riders, then the rest.
    const out: Slot[] = [];
    let rank = 0;
    for (const role of ['melee', 'ranged', 'mounted', 'rear'] as const) {
      const s = ranks(counts[role], 2, rank, gap, role);
      out.push(...s);
      rank += Math.ceil(counts[role] / 2);
    }
    return out;
  }
  if (kind === 'wedge') {
    // A point forward: riders first, then the fighters, throwers, the rest; row r holds r + 1.
    const out: Slot[] = [];
    let row = 0;
    let inRow = 0;
    for (const role of ['mounted', 'melee', 'ranged', 'rear'] as const)
      for (let i = 0; i < counts[role]; i++) {
        out.push({ across: (inRow - row / 2) * gap, back: row * gap * 0.9, role });
        inRow++;
        if (inRow > row) {
          row++;
          inRow = 0;
        }
      }
    return out;
  }
  if (kind === 'square') {
    // A hollow square: fighters and riders round the edge, throwers and the rest inside.
    const edge = counts.melee + counts.mounted;
    const inside = counts.ranged + counts.rear;
    let side = 2;
    while (4 * (side - 1) < edge || (side - 2) * (side - 2) < inside) side++;
    const half = ((side - 1) / 2) * gap;
    const out: Slot[] = [];
    const ring: { across: number; back: number }[] = [];
    for (let i = 0; i < side; i++) ring.push({ across: -half + i * gap, back: -half });
    for (let i = 1; i < side; i++) ring.push({ across: half, back: -half + i * gap });
    for (let i = side - 2; i >= 0; i--) ring.push({ across: -half + i * gap, back: half });
    for (let i = side - 2; i >= 1; i--) ring.push({ across: -half, back: -half + i * gap });
    // Spread the edge's men round the whole ring, the front first.
    const roles: Role[] = [
      ...Array<Role>(counts.melee).fill('melee'),
      ...Array<Role>(counts.mounted).fill('mounted'),
    ];
    roles.forEach((role, i) => {
      const at = ring[Math.floor((i * ring.length) / Math.max(1, edge))];
      if (at) out.push({ ...at, role });
    });
    const inner = ranks(inside, Math.max(1, side - 2), 0, gap, 'ranged');
    const innerRoles: Role[] = [
      ...Array<Role>(counts.ranged).fill('ranged'),
      ...Array<Role>(counts.rear).fill('rear'),
    ];
    inner.forEach((s, i) =>
      out.push({ across: s.across, back: s.back - half + gap, role: innerRoles[i] ?? 'rear' }),
    );
    return out;
  }
  // Line (and Loose: the same, spread out): fighters in front, throwers behind, riders on the wings.
  const per = frontWidth(n - counts.mounted, gap, width);
  const out = ranks(counts.melee, per, 0, gap, 'melee');
  const meleeRanks = Math.ceil(counts.melee / per);
  out.push(...ranks(counts.ranged, per, meleeRanks, gap, 'ranged'));
  const rangedRanks = Math.ceil(counts.ranged / per);
  out.push(...ranks(counts.rear, per, meleeRanks + rangedRanks + 0.5, gap, 'rear'));
  // Riders: alternately on the right and left wing, beside the front rank.
  const frontHalf = ((Math.min(per, Math.max(1, counts.melee || counts.ranged)) - 1) / 2) * gap;
  for (let i = 0; i < counts.mounted; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const k = Math.floor(i / 2);
    const across = side * (frontHalf + gap * 1.5 + Math.floor(k / 2) * gap);
    out.push({ across, back: (k % 2) * gap, role: 'mounted' });
  }
  return out;
}

/**
 * Where each of `units` stands in `kind` round `at`, facing `facing` (any length; zero: +z), its
 * front about `width` m wide if given. Returns a target per unit id. Units take the slot of their
 * role nearest their side (sorted across the front), so lines don't cross on the way.
 */
export function formationSlots(
  units: readonly Unit[],
  kind: FormationKind,
  at: Vec2,
  facing: Vec2,
  width?: number,
): Map<number, Vec2> {
  const len = Math.sqrt(facing.x * facing.x + facing.z * facing.z);
  const fx = len > 1e-6 ? facing.x / len : 0;
  const fz = len > 1e-6 ? facing.z / len : 1;
  // Right of the facing, and behind it.
  const rx = -fz;
  const rz = fx;
  const counts: Record<Role, number> = { melee: 0, ranged: 0, mounted: 0, rear: 0 };
  for (const u of units) counts[roleOf(u.kind)]++;
  const slots = layout(counts, kind, width);
  // Centre the formation on `at`: its middle, front to back.
  let minBack = Infinity;
  let maxBack = -Infinity;
  for (const s of slots) {
    minBack = Math.min(minBack, s.back);
    maxBack = Math.max(maxBack, s.back);
  }
  const mid = slots.length > 0 ? (minBack + maxBack) / 2 : 0;
  const out = new Map<number, Vec2>();
  for (const role of ['melee', 'ranged', 'mounted', 'rear'] as const) {
    const mine = slots.filter((s) => s.role === role).sort((a, b) => a.across - b.across || a.back - b.back);
    const who = units
      .filter((u) => roleOf(u.kind) === role)
      .sort((a, b) => a.pos.x * rx + a.pos.z * rz - (b.pos.x * rx + b.pos.z * rz) || a.id - b.id);
    who.forEach((u, i) => {
      const s = mine[i];
      if (!s) return;
      const back = s.back - mid;
      out.set(u.id, { x: at.x + s.across * rx - back * fx, z: at.z + s.across * rz - back * fz });
    });
  }
  return out;
}

/** The kind of formation `units` share (all fighters in the same one), else null. */
export function sharedFormation(units: readonly Unit[]): FormationKind | null {
  let kind: FormationKind | null = null;
  for (const u of units) {
    if (UNIT_DEFS[u.kind].damage <= 0) continue;
    if (!u.formation) return null;
    if (kind === null) kind = u.formation;
    else if (kind !== u.formation) return null;
  }
  return kind;
}

/** The centre of `units`. */
function centreOf(units: readonly Unit[]): Vec2 {
  let x = 0;
  let z = 0;
  for (const u of units) {
    x += u.pos.x;
    z += u.pos.z;
  }
  const n = Math.max(1, units.length);
  return { x: x / n, z: z / n };
}

/**
 * A move order for a group in formation: each unit's spot and the group's pace (its slowest
 * member's speed). Null when the group shares no formation it may use: they move as before.
 * Facing: as given (a right-drag), else the way the group marches.
 */
export function formationOrder(
  world: World,
  owner: PlayerId,
  units: readonly Unit[],
  target: Vec2,
  facing?: Vec2,
  width?: number,
): { slots: Map<number, Vec2>; pace: number; face: Vec2 } | null {
  if (units.length < 2) return null;
  const kind = sharedFormation(units);
  if (kind === null || !formationAllowed(world, owner, kind)) return null;
  const from = centreOf(units);
  const face = facing ?? { x: target.x - from.x, z: target.z - from.z };
  let pace = Infinity;
  for (const u of units) pace = Math.min(pace, unitStat(world, u.owner, u.kind, 'speed'));
  return { slots: formationSlots(units, kind, target, face, width), pace, face };
}

/**
 * Soldiers among `units` take up `kind` (null: none) and re-form where they stand, facing away from
 * their town hall (outward, toward trouble). Formations not yet learned are refused.
 */
export function takeFormation(
  world: World,
  owner: PlayerId,
  units: readonly Unit[],
  kind: FormationKind | null,
): void {
  if (kind !== null && !formationAllowed(world, owner, kind)) return;
  const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
  for (const u of soldiers) {
    if (kind === null) delete u.formation;
    else u.formation = kind;
  }
  if (kind === null || soldiers.length < 2) return;
  const at = centreOf(soldiers);
  let hall: Vec2 | null = null;
  for (const b of world.buildings.values())
    if (b.owner === owner && b.kind === 'townHall') {
      hall = b.pos;
      break;
    }
  const face = hall ? { x: at.x - hall.x, z: at.z - hall.z } : { x: 0, z: 1 };
  const order = formationOrder(world, owner, soldiers, at, face);
  if (!order) return;
  for (const u of soldiers) {
    const target = order.slots.get(u.id);
    if (!target) continue;
    u.task = { kind: 'move', target, route: 'fastest', pace: order.pace, face: order.face };
    u.path = null;
  }
}
