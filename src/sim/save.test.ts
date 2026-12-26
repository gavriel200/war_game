import { describe, expect, it } from 'vitest';
import { worldChecksum } from './checksum';
import { enqueueCommand } from './commands';
import { addRivalTown } from './rivals';
import { loadWorld, saveWorld } from './save';
import { createScenario } from './scenario';
import { runTicks } from './testUtils';

describe('saved games', () => {
  it('a loaded world plays on exactly as the saved one does', () => {
    const world = createScenario('highlands', 3);
    addRivalTown(world);
    enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
    const workers = [...world.units.values()].filter((u) => u.owner === 0).map((u) => u.id);
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree')!;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: workers, nodeId: tree.id });
    runTicks(world, 1200);

    const text = saveWorld(world, { camera: { x: 1, z: 2 } });
    const { world: loaded, extra } = loadWorld(text);
    expect(extra).toEqual({ camera: { x: 1, z: 2 } });
    expect(worldChecksum(loaded)).toBe(worldChecksum(world));
    // Saving the loaded world gives the same text.
    expect(saveWorld(loaded, { camera: { x: 1, z: 2 } })).toBe(text);

    runTicks(world, 1200);
    runTicks(loaded, 1200);
    expect(worldChecksum(loaded)).toBe(worldChecksum(world));
    expect(saveWorld(loaded)).toBe(saveWorld(world));
  });

  it('refuses a save from another version', () => {
    expect(() => loadWorld(JSON.stringify({ version: 0, world: {} }))).toThrow();
  });
});
