/** The yard under a building, in the chosen FoundationStyle, sized to its footprint. */
import type { Group } from 'three';
import { BUILDING_DEFS } from '../../sim/config';
import type { Building } from '../../sim/types';
import type { FoundationBox, FoundationStyle } from '../catalog/foundations';

/** The bounding box of a building kind's footprint (m, relative to its position). */
export function footprintBox(kind: Building['kind']): FoundationBox {
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const p of BUILDING_DEFS[kind].footprint) {
    const [minX, maxX, minZ, maxZ] =
      p.shape === 'rect' ? [p.minX, p.maxX, p.minZ, p.maxZ] : [p.x - p.r, p.x + p.r, p.z - p.r, p.z + p.r];
    box.minX = Math.min(box.minX, minX);
    box.maxX = Math.max(box.maxX, maxX);
    box.minZ = Math.min(box.minZ, minZ);
    box.maxZ = Math.max(box.maxZ, maxZ);
  }
  if (box.minX === Infinity) return { minX: -1, maxX: 1, minZ: -1, maxZ: 1 };
  return box;
}

export function buildFoundation(style: FoundationStyle, building: Building): Group {
  const group = style.build(footprintBox(building.kind), building.id * 13 + 7, building.level);
  group.name = 'foundation';
  // Drawn under the building, never picked or outlined as part of it.
  group.traverse((o) => {
    o.raycast = () => undefined;
  });
  return group;
}
