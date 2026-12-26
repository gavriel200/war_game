import { describe, expect, it } from 'vitest';
import { doorSpot, footprintOf } from './buildings';
import { enqueueCommand } from './commands';
import { footprintDistance, turnCosSin, turnFootprint, turnPoint } from './footprint';
import { BUILDING_DEFS } from './config';
import { createTestWorld, runTicks } from './testUtils';

describe('turning a building when placing it', () => {
  it('a quarter turn swaps a rect footprint’s sides (as three.js rotation.y does)', () => {
    expect(turnPoint(1, 0, 64)).toEqual({ x: 0, z: -1 });
    const [r] = turnFootprint([{ shape: 'rect', minX: -1, maxX: 1, minZ: -3, maxZ: 2 }], 64);
    expect(r).toEqual({ shape: 'rect', minX: -3, maxX: 2, minZ: -1, maxZ: 1 });
    // Four turns come back round.
    const fp = BUILDING_DEFS.townHall.footprint;
    expect(turnFootprint(turnFootprint(fp, 128), 128)).toEqual(fp);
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
      turn: 64,
    });
    runTicks(world, 1);
    const b = [...world.buildings.values()][0]!;
    expect(b.turn).toBe(64);
    expect(footprintOf(b)).toEqual(turnFootprint(BUILDING_DEFS.woodcutters.footprint, 64));
    // The door faces +z unturned; a quarter turn takes (0, z) to (z, 0): it faces +x.
    const door = doorSpot(world, b);
    expect(door.x).toBeGreaterThan(pos.x + 1);
    expect(Math.abs(door.z - pos.z)).toBeLessThan(2);
  });

  it('any angle: the table matches cos and sin, and a turned rect measures distances turned', () => {
    for (let t = 0; t < 256; t += 7) {
      const [c, s] = turnCosSin(t);
      expect(c).toBeCloseTo(Math.cos((t * 2 * Math.PI) / 256), 12);
      expect(s).toBeCloseTo(Math.sin((t * 2 * Math.PI) / 256), 12);
    }
    // A long thin rect along x, turned an eighth: its far end lies along (cos, −sin) of 45°.
    const fp = turnFootprint([{ shape: 'rect', minX: -4, maxX: 4, minZ: -0.5, maxZ: 0.5 }], 32);
    const at = { x: 0, z: 0 };
    const k = Math.SQRT1_2;
    expect(footprintDistance(fp, at, { x: 3 * k, z: -3 * k })).toBeLessThan(0); // inside
    expect(footprintDistance(fp, at, { x: 3, z: 0 })).toBeGreaterThan(1); // the unturned end is clear
    expect(footprintDistance(fp, at, { x: 5 * k, z: -5 * k })).toBeCloseTo(1, 9);
  });

  it('a building can stand at any angle and keeps it', () => {
    const world = createTestWorld();
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'woodcutters',
      pos: { x: 10, z: 10 },
      unitIds: [],
      turn: 37,
    });
    runTicks(world, 1);
    expect([...world.buildings.values()][0]?.turn).toBe(37);
  });
});
