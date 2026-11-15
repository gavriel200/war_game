import { describe, expect, it } from 'vitest';
import { NAV } from '../sim/config';
import { classifyNavCell } from './navOverlay';

describe('classifyNavCell', () => {
  it('tells apart why a cell is walkable, slow or blocked', () => {
    expect(classifyNavCell(1, 0, 0)).toBe('open');
    expect(classifyNavCell(1.3, 0, 0)).toBe('slow');
    expect(classifyNavCell(NAV.shallowWaterCost, 0, 0.3)).toBe('wade');
    expect(classifyNavCell(0, 0, 0)).toBe('cliff');
    expect(classifyNavCell(0, 0, 1.2)).toBe('water');
    // A building or resource on the cell wins over the terrain.
    expect(classifyNavCell(1, 2, 0)).toBe('blocked');
  });
});
