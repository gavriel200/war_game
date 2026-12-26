import { describe, expect, it } from 'vitest';
import { doorSpot, footprintOf } from './buildings';
import { enqueueCommand } from './commands';
import { turnFootprint, turnPoint } from './footprint';
import { BUILDING_DEFS } from './config';
import { createTestWorld, runTicks } from './testUtils';

describe('turning a building when placing it', () => {
  it('a quarter turn swaps a rect footprint’s sides (as three.js rotation.y does)', () => {
    expect(turnPoint(1, 0, 1)).toEqual({ x: 0, z: -1 });
    const [r] = turnFootprint([{ shape: 'rect', minX: -1, maxX: 1, minZ: -3, maxZ: 2 }], 1);
    expect(r).toEqual({ shape: 'rect', minX: -3, maxX: 2, minZ: -1, maxZ: 1 });
    // Four turns come back round.
    const fp = BUILDING_DEFS.townHall.footprint;
    expect(turnFootprint(turnFootprint(fp, 2), 2)).toEqual(fp);
  });

  it('a placed building keeps its turn: its footprint and door turn with it', () => {
    const world = createTestWorld();
    const pos = { x: 10, z: 10 };
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'woodcutters',
      pos,
      unitIds: [],
      turn: 1,
    });
    runTicks(world, 1);
    const b = [...world.buildings.values()][0]!;
    expect(b.turn).toBe(1);
    expect(footprintOf(b)).toEqual(turnFootprint(BUILDING_DEFS.woodcutters.footprint, 1));
    // The door faces +z unturned; a quarter turn takes (0, z) to (z, 0): it faces +x.
    const door = doorSpot(world, b);
    expect(door.x).toBeGreaterThan(pos.x + 1);
    expect(Math.abs(door.z - pos.z)).toBeLessThan(2);
  });
});
