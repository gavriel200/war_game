/**
 * A stack of goods on the ground: logs for wood, blocks for stone and gold.
 * The look of construction-site materials, also used for loose piles.
 * Items are stacked in layers (3-2-1 for six, 4-3-2-1 for ten) and shown or
 * hidden one by one as the amount changes.
 */
import { BoxGeometry, CylinderGeometry, Group, type Mesh } from 'three';
import type { ResourceType } from '../../sim/types';
import { part } from '../models/modelKit';

const LOG = new CylinderGeometry(0.1, 0.1, 0.9, 7);
const BLOCK = new BoxGeometry(0.2, 0.18, 0.34);

export interface GoodsPile {
  readonly root: Group;
  /** Bottom layer first; show the first n to draw n items. */
  readonly items: readonly Mesh[];
}

export function buildGoodsPile(resource: ResourceType, count: number): GoodsPile {
  const root = new Group();
  const items: Mesh[] = [];
  let base = 1;
  while ((base * (base + 1)) / 2 < count) base++;
  let i = 0;
  for (let layer = 0; layer < base && i < count; layer++) {
    const n = base - layer;
    for (let k = 0; k < n && i < count; k++, i++) {
      const along = (k - (n - 1) / 2) * 0.22;
      const y = layer * 0.19;
      const mesh =
        resource === 'wood'
          ? part(LOG, i % 2 ? 0x6b4a2f : 0x4f3622, along, 0.11 + y, 0, root, {
              rotation: [Math.PI / 2, 0, 0],
            })
          : part(
              BLOCK,
              resource === 'gold' ? 0xe8b02a : i % 2 ? 0xb4afa5 : 0x9d978c,
              along,
              0.1 + y,
              0,
              root,
            );
      items.push(mesh);
    }
  }
  return { root, items };
}

/** Shows the first `shown` items (bottom up). */
export function showItems(pile: GoodsPile, shown: number): void {
  pile.items.forEach((m, i) => (m.visible = i < shown));
}
