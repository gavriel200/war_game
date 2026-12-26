import { describe, expect, it } from 'vitest';
import { edgeMarkers, type ProjectedMark, type ViewRect } from './edgeMarkers';

const view: ViewRect = { left: 0, top: 50, right: 1000, bottom: 700, width: 1000, height: 800 };
const mark = (kind: string, ndcX: number, ndcY: number, behind = false): ProjectedMark => ({
  kind,
  name: kind,
  pos: { x: ndcX, z: ndcY },
  ndcX,
  ndcY,
  behind,
});

describe('Ctrl highlights out of view', () => {
  it('only marks off the view get an edge marker, on the edge toward them', () => {
    const out = edgeMarkers([mark('idle', 0, 0), mark('idle', 3, 0)], view);
    expect(out).toHaveLength(1);
    expect(out[0]!.x).toBeGreaterThan(900);
    expect(Math.abs(out[0]!.angle)).toBeLessThan(0.2);
  });

  it('marks of one kind in one direction merge; other kinds stay apart', () => {
    const out = edgeMarkers([mark('idle', 3, 0), mark('idle', 4, 0.1), mark('wood', 3, 0)], view);
    expect(out.map((m) => m.text).sort()).toEqual(['2 idle', 'wood']);
  });

  it('behind the camera points the other way', () => {
    const out = edgeMarkers([mark('idle', 0.2, -0.2, true)], view);
    expect(out[0]!.y).toBeLessThan(200);
  });
});
