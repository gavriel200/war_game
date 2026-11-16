/**
 * What holding Ctrl points out on the map: who's idle, blueprints nobody is
 * building, stores that are full, research that's paused, and each resource
 * area with what's left in it. Pure (World in, markers out) so it's easy to
 * test; render/highlightOverlay.ts draws the markers.
 */
import { areaOf } from '../sim/areas';
import { footprintOf } from '../sim/buildings';
import { BUILDING_DEFS, RESOURCE_NODE_DEFS, RESOURCE_TYPES } from '../sim/config';
import { distance, type Vec2 } from '../sim/core/vec2';
import { buildingCapacity } from '../sim/storage';
import type { Building, EntityId, PlayerId, ResourceNode, ResourceType } from '../sim/types';
import { isInside, type World } from '../sim/world';
import { resourceName } from './describe';

export type HighlightKind = 'idle' | 'blueprint' | 'full' | 'paused' | 'wood' | 'stone' | 'gold';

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
    const full = RESOURCE_TYPES.filter((r) => {
      const cap = buildingCapacity(world, b, r);
      return cap > 0 && b.store[r] >= cap;
    });
    if (full.length > 0)
      out.push({ kind: 'full', pos: b.pos, radius, label: `${full.map(resourceName).join(', ')} full` });
    if (b.research && !scholarInside(world, b.id))
      out.push({ kind: 'paused', pos: b.pos, radius: radius + 0.4, label: 'Research paused: send a worker' });
  }

  // Each resource area once: a ring around it and what's left.
  const seen = new Set<EntityId>();
  for (const node of world.nodes.values()) {
    if (seen.has(node.id)) continue;
    const area = areaOf(world, node);
    for (const n of area) seen.add(n.id);
    out.push(areaHighlight(world, area));
  }
  return out;
}

function scholarInside(world: World, buildingId: EntityId): boolean {
  for (const u of world.units.values())
    if (u.task.kind === 'study' && u.task.buildingId === buildingId && isInside(u)) return true;
  return false;
}

/** How far a site's footprint reaches from its position (a line site's whole length). */
function siteRadius(b: Building): number {
  let r = 1;
  for (const part of footprintOf(b)) {
    const reach =
      part.shape === 'circle'
        ? Math.hypot(part.x, part.z) + part.r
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
