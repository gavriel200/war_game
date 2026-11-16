import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { lineCells, setSurface } from '../sim/ground';
import { cellIndex } from '../sim/nav/navGrid';
import { createStartingScenario } from '../sim/scenario';
import { FLORA_STYLES } from './catalog/flora';
import { GROUND_STYLES } from './catalog/grounds';
import { ROCK_STYLES } from './catalog/rocks';
import { createDecorations, hideOnSurfaces } from './decorations';

describe('decorations on covered ground', () => {
  it('grass and flowers on a road are hidden, and come back when it is grass again', () => {
    const world = createStartingScenario(1);
    const group = createDecorations(world, {
      ground: GROUND_STYLES[0]!,
      rocks: ROCK_STYLES[0]!,
      flora: FLORA_STYLES[0]!,
    });
    const cells = lineCells(world.nav, { x: -20, z: 15 }, { x: 20, z: 15 }, 4);
    for (const k of cells) setSurface(world, k, 'dirtRoad');
    hideOnSurfaces(group, world);

    const m = new Matrix4();
    const p = new Vector3();
    let onRoad = 0;
    let shownOnRoad = 0;
    group.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        const scale = m.elements[0] ?? 0;
        // Hidden instances are all-zero (their position reads as 0,0 too): count by scale.
        if (scale === 0) onRoad++;
        else if ((world.ground.surface[cellIndex(world.nav, p.x, p.z)] ?? 0) !== 0) shownOnRoad++;
      }
    });
    expect(onRoad).toBeGreaterThan(0);
    expect(shownOnRoad).toBe(0);

    for (const k of cells) setSurface(world, k, 'none');
    hideOnSurfaces(group, world);
    let hidden = 0;
    group.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        if ((m.elements[0] ?? 0) === 0 && (m.elements[5] ?? 0) === 0) hidden++;
      }
    });
    expect(hidden).toBe(0);
  });
});
