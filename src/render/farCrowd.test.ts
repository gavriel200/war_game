import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { FAR_FIGURE_STYLES } from './catalog/farFigures';
import { FarCrowd } from './farCrowd';

describe('FarCrowd', () => {
  it('draws any number of units of a role in two instanced meshes, refilled each frame', () => {
    const style = FAR_FIGURE_STYLES[0];
    if (!style) throw new Error('no far look');
    const crowd = new FarCrowd(style);
    crowd.begin();
    for (let i = 0; i < 70; i++) crowd.add('worker', i, 0, 0, 0, i % 2 ? 0x2255cc : 0xcc3322);
    crowd.add('spearman', 0, 0, 5, 1, 0x2255cc);
    crowd.end();
    // Workers (painted + team) and spearmen (painted + team), however many.
    expect(crowd.root.children.length).toBe(4);
    const counts = crowd.root.children
      .map((c) => (c as unknown as { count: number }).count)
      .sort((a, b) => a - b);
    expect(counts).toEqual([1, 1, 70, 70]);
    const team = crowd.root.children[1] as unknown as { getColorAt(i: number, c: Color): void };
    const c = new Color();
    team.getColorAt(69, c);
    expect(c.getHex()).toBe(new Color(0x2255cc).getHex());
    // Next frame with fewer: the rest aren't drawn.
    crowd.begin();
    crowd.add('worker', 0, 0, 0, 0, 0x2255cc);
    crowd.end();
    expect((crowd.root.children[0] as unknown as { count: number }).count).toBe(1);
    expect(crowd.root.children.find((m) => (m as unknown as { count: number }).count === 0)?.visible).toBe(
      false,
    );
    crowd.dispose();
  });
});
