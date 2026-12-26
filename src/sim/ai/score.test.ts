import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../testUtils';
import { spawnBuilding, spawnUnit } from '../world';
import { gameScore, SCORE_WEIGHTS } from './score';

describe('the whole-game AI score', () => {
  it('adds buildings, levels, research, people, wood and pace, and takes off losses', () => {
    const world = createTestWorld();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    hall.level = 2;
    spawnUnit(world, 'worker', 0, { x: 5, z: 5 });
    world.players[0]!.techs.push('sharpAxes');
    const ledger = { woodGathered: 500, unitsLost: 1, buildingsLost: 0 };
    const s = gameScore(world, 0, ledger, { hallLevel2: 600 }, 1200);
    const W = SCORE_WEIGHTS;
    expect(s.parts.buildings).toBe(W.building + W.level);
    expect(s.parts.research).toBe(W.research);
    expect(s.parts.people).toBe(W.person);
    expect(s.parts.gathered).toBe(5 * W.wood);
    expect(s.parts.pace).toBeCloseTo(W.hallLevel * 0.5);
    expect(s.parts.losses).toBe(-W.unitLost);
    // Reaching the level sooner scores more.
    expect(gameScore(world, 0, ledger, { hallLevel2: 300 }, 1200).total).toBeGreaterThan(s.total);
  });
});
