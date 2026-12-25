/**
 * Hover names (user, 2026-12-25: "hovering a unit, building or resource shows a small name label"):
 * what to write next to the cursor for the thing under it: a person's name, what they are and
 * what they are doing; a building's name and level; a resource's name. Pure (reads the World).
 */
import type { EntityId } from '../sim/types';
import type { World } from '../sim/world';
import { siteName, unitKindName } from './describe';
import { villagerName } from './names';
import { activityOf } from './selectionInfo';

export interface HoverTarget {
  kind: 'unit' | 'building' | 'node';
  id: EntityId;
}

/** The label for `hover`: a bold title and a short line under it; null if there is nothing to say. */
export function hoverName(
  world: World,
  hover: HoverTarget,
  nodeName: (id: EntityId) => string | undefined,
): { title: string; line: string } | null {
  if (hover.kind === 'unit') {
    const u = world.units.get(hover.id);
    if (!u) return null;
    if (u.kind === 'horse') return { title: 'Wild horse', line: activityOf(world, u).label };
    const name = villagerName(u.id, world.seed);
    const owner = world.players[u.owner]?.name;
    return {
      title: `${name} · ${unitKindName(u.kind)}`,
      line: u.owner === 0 ? activityOf(world, u).label : (owner ?? 'Enemy'),
    };
  }
  if (hover.kind === 'building') {
    const b = world.buildings.get(hover.id);
    if (!b) return null;
    const name = siteName(b.kind, b.accepts);
    const state = !b.complete
      ? 'being built'
      : b.upgrade
        ? `level ${b.level}, upgrading`
        : `level ${b.level}`;
    return { title: name, line: b.owner === 0 ? state : (world.players[b.owner]?.name ?? 'Enemy') };
  }
  const name = nodeName(hover.id);
  return name ? { title: name, line: '' } : null;
}
