/**
 * Resource areas: a forest, a stone field, a gold patch. Nodes of the same
 * resource that stand within RESOURCE_AREA.link of each other belong to one
 * area, so a forest's area grows as saplings sprout at its edge and shrinks
 * as it is cut. Gatherers stay in the area they were sent to until it is
 * empty. Areas aren't stored: they're found on demand (cheap at our node
 * counts, and never stale).
 */
import { RESOURCE_AREA, RESOURCE_NODE_DEFS } from './config';
import { distanceSq, type Vec2 } from './core/vec2';
import type { ResourceNode, ResourceType } from './types';
import type { World } from './world';

/**
 * The nodes of `resource` in the area around `from`: every node linked (in
 * steps of at most RESOURCE_AREA.link) to one within that distance of `from`.
 * In world insertion order (deterministic).
 */
export function resourceArea(world: World, resource: ResourceType, from: Vec2): ResourceNode[] {
  const link = RESOURCE_AREA.link * RESOURCE_AREA.link;
  const candidates: ResourceNode[] = [];
  for (const node of world.nodes.values()) {
    if (RESOURCE_NODE_DEFS[node.kind].resource === resource) candidates.push(node);
  }
  const inArea = new Set<ResourceNode>();
  const frontier: ResourceNode[] = [];
  for (const node of candidates) {
    if (distanceSq(node.pos, from) <= link) {
      inArea.add(node);
      frontier.push(node);
    }
  }
  while (frontier.length > 0) {
    const node = frontier.pop() as ResourceNode;
    for (const other of candidates) {
      if (inArea.has(other) || distanceSq(node.pos, other.pos) > link) continue;
      inArea.add(other);
      frontier.push(other);
    }
  }
  return candidates.filter((n) => inArea.has(n));
}

/** The area `node` belongs to (it included). */
export function areaOf(world: World, node: ResourceNode): ResourceNode[] {
  return resourceArea(world, RESOURCE_NODE_DEFS[node.kind].resource, node.pos);
}
