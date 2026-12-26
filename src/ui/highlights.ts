/**
 * What holding Ctrl points out on the map: who's idle, blueprints nobody is
 * building, stores that are full, research that's paused, and each resource
 * area with what's left in it. Pure (World in, markers out) so it's easy to
 * test; render/highlightOverlay.ts draws the markers.
 */
import { areaOf } from '../sim/areas';
import { footprintOf } from '../sim/buildings';
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, RESOURCE_TYPES, secondsToTicks } from '../sim/config';
import { TECH_DEFS } from '../sim/tech';
import { distance, type Vec2 } from '../sim/core/vec2';
import { buildingCapacity } from '../sim/storage';
import type { Building, EntityId, PlayerId, ResourceNode, ResourceType } from '../sim/types';
import { isInside, type World } from '../sim/world';
import { resourceName, siteName } from './describe';

export type HighlightKind = 'idle' | 'blueprint' | 'building' | 'full' | 'paused' | 'wood' | 'stone' | 'gold';

export interface Highlight {
  kind: HighlightKind;
  pos: Vec2;
  /** Ring radius (m). */
  radius: number;
  /** Short label shown above it, or null for a ring alone. */
  label: string | null;
}

const AREA_NAMES: Record<ResourceType, string> = { wood: 'Forest', stone: 'Stone field', gold: 'Gold vein' };

export function computeHighlights(world: World, playerId: PlayerId): Highlight[] {
  const out: Highlight[] = [];
  for (const u of world.units.values()) {
    if (u.owner !== playerId || u.task.kind !== 'idle' || isInside(u)) continue;
    out.push({ kind: 'idle', pos: u.pos, radius: 0.6, label: null });
  }

  for (const b of world.buildings.values()) {
    if (b.owner !== playerId) continue;
    const radius = BUILDING_DEFS[b.kind].radius;
    if (!b.complete) {
      const building = [...world.units.values()].some(
        (u) => u.task.kind === 'build' && u.task.buildingId === b.id,
      );
      if (!building)
        out.push({ kind: 'blueprint', pos: b.pos, radius: siteRadius(b), label: 'Needs builders' });
      continue;
    }
    if (b.line) continue;
    // Every building: its name and what it's doing; a problem (full, paused) takes the color.
    const full = RESOURCE_TYPES.filter((r) => {
      const cap = buildingCapacity(world, b, r);
      return cap > 0 && b.store[r] >= cap;
    });
    const paused = b.research.length > scholarsInside(world, b.id);
    const status = paused
      ? 'research paused: send learners'
      : full.length > 0
        ? `${full.map(resourceName).join(', ').toLowerCase()} full`
        : buildingStatus(world, b);
    out.push({
      kind: paused ? 'paused' : full.length > 0 ? 'full' : 'building',
      pos: b.pos,
      radius: radius + 0.2,
      label: status ? `${siteName(b.kind, b.accepts)} · ${status}` : siteName(b.kind, b.accepts),
    });
  }

  // Each resource area once: a ring around it and what's left.
  const seen = new Set<EntityId>();
  for (const node of world.nodes.values()) {
    if (seen.has(node.id)) continue;
    const area = areaOf(world, node);
    for (const n of area) seen.add(n.id);
    // Lone saplings (a forester's fresh planting) aren't a forest yet.
    if (area.every((n) => n.kind === 'tree' && n.stage === 'sapling')) continue;
    out.push(areaHighlight(world, area));
  }
  return out;
}

/** What a finished building is doing, in a few words (empty when nothing worth saying). */
export function buildingStatus(world: World, b: Building): string {
  const def = BUILDING_DEFS[b.kind];
  const next = def.levels?.[b.level - 1];
  if (b.upgrade && next) {
    const building = [...world.units.values()].some(
      (u) => u.task.kind === 'build' && u.task.buildingId === b.id,
    );
    if (!building) return 'upgrade: send builders';
    return `upgrading ${Math.round((b.upgrade.progress / secondsToTicks(next.seconds)) * 100)}%`;
  }
  if (b.research.length > 0) {
    const topics = b.research
      .map(
        (r) =>
          `${TECH_DEFS[r.tech].name} ${Math.round((r.progress / secondsToTicks(TECH_DEFS[r.tech].seconds)) * 100)}%`,
      )
      .join(', ');
    // Paid but nobody inside to learn it (user: show "waiting for a learner").
    const learning = [...world.units.values()].some(
      (u) => u.task.kind === 'study' && u.task.buildingId === b.id && u.task.phase === 'studying',
    );
    return learning ? topics : `${topics} · waiting for a learner`;
  }
  if (b.queue.length > 0) return `training ${b.queue.length}`;
  let trainees = 0;
  let foresters = 0;
  for (const u of world.units.values()) {
    if (u.task.kind === 'train' && u.task.buildingId === b.id) trainees++;
    if (u.task.kind === 'tend' && u.task.buildingId === b.id) foresters++;
  }
  if (trainees > 0) return `training ${trainees}`;
  if (def.forestry)
    return foresters > 0 ? `${foresters} forester${foresters === 1 ? '' : 's'}` : 'no forester';
  const stored = RESOURCE_TYPES.filter((r) => buildingCapacity(world, b, r) > 0)
    .map((r) => `${b.store[r]}/${buildingCapacity(world, b, r)}`)
    .join(' ');
  if (b.kind === 'storehouse') return stored;
  if (def.levels) return `level ${b.level}`;
  return '';
}

function scholarsInside(world: World, buildingId: EntityId): number {
  let n = 0;
  for (const u of world.units.values())
    if (u.task.kind === 'study' && u.task.buildingId === buildingId && isInside(u)) n++;
  return n;
}

/** How far a site's footprint reaches from its position (a line site's whole length). */
function siteRadius(b: Building): number {
  let r = 1;
  for (const part of footprintOf(b)) {
    const reach =
      part.shape === 'circle'
        ? Math.hypot(part.x, part.z) + part.r
        : part.shape === 'orect'
          ? Math.hypot(part.cx, part.cz) + Math.hypot(part.hx, part.hz)
          : Math.max(Math.hypot(part.minX, part.minZ), Math.hypot(part.maxX, part.maxZ));
    r = Math.max(r, reach);
  }
  return r + 0.3;
}

function areaHighlight(world: World, area: ResourceNode[]): Highlight {
  const resource = RESOURCE_NODE_DEFS[(area[0] as ResourceNode).kind].resource;
  let x = 0;
  let z = 0;
  let amount = 0;
  for (const n of area) {
    x += n.pos.x;
    z += n.pos.z;
    amount += n.amount;
  }
  const center = { x: x / area.length, z: z / area.length };
  let radius = 0;
  for (const n of area)
    radius = Math.max(radius, distance(center, n.pos) + RESOURCE_NODE_DEFS[n.kind].radius);
  const ids = new Set(area.map((n) => n.id));
  const working = [...world.units.values()].filter(
    (u) => u.task.kind === 'gather' && u.task.nodeId !== null && ids.has(u.task.nodeId),
  ).length;
  const label = `${AREA_NAMES[resource]} · ${amount} ${resourceName(resource).toLowerCase()}${working > 0 ? ` · ${working} working` : ''}`;
  return { kind: resource, pos: center, radius: radius + 0.4, label };
}
