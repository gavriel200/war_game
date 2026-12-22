import { BoxGeometry, Color } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { WORLD_COLORS } from '../catalog/worldColors';
import { SHINGLE } from '../catalog/levelKit';
import { painted, setColorSwap } from './geometryKit';

/** The first vertex color of a part painted `color` with no jitter. */
const paintedAs = (color: number): number =>
  new Color()
    .fromArray(painted(new BoxGeometry(), color, { jitter: 0 }).getAttribute('color').array as Float32Array)
    .getHex();

describe('World Colors swap', () => {
  afterEach(() => setColorSwap(null));

  it('repaints swapped material colors and leaves the rest (team colors) alone', () => {
    const tiles = WORLD_COLORS.find((w) => w.id === 'storybook-tiles');
    expect(tiles).toBeDefined();
    setColorSwap(tiles!.swap);
    expect(paintedAs(SHINGLE)).toBe(tiles!.swap.get(SHINGLE));
    expect(paintedAs(0x3a6fd8)).toBe(0x3a6fd8);
  });

  it('paints the models own colors without a swap', () => {
    setColorSwap(WORLD_COLORS[0]!.swap);
    expect(paintedAs(SHINGLE)).toBe(SHINGLE);
  });
});
