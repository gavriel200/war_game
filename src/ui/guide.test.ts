import { describe, expect, it } from 'vitest';
import { createStartingScenario } from '../sim/scenario';
import { checkPlacement } from '../sim/buildingPlacement';
import { spawnUnit } from '../sim/world';
import { firstTimeTips, guideEntries, guideFacts, guideQuestions, suggestions } from './guide';
import { suggestTownSite } from './townSite';

describe('the guide', () => {
  it('a settled town is told about its idle workers and the builders, and has learned wood', () => {
    const world = createStartingScenario(1);
    const f = guideFacts(world, 0);
    expect(f.hall).toBe(1);
    expect(f.idle).toBe(3);
    const next = suggestions(f).map((g) => g.text);
    expect(next[0]).toMatch(/3 people are idle/);
    expect(next.some((t) => t.includes("Builder's Yard"))).toBe(true);
    const entries = guideEntries(f);
    expect(entries.find((e) => e.id === 'wood')?.learned).toBe(true);
    expect(entries.find((e) => e.id === 'soldiers')?.learned).toBe(false);
    // The question about wood answers from the town: people are idle.
    expect(guideQuestions(f)[0]?.now).toMatch(/3 idle/);
    // Every learned entry links somewhere; the wood one to a store.
    expect(entries.find((e) => e.id === 'wood')?.links[0]?.focus).toEqual({
      kind: 'find',
      building: 'storehouse',
    });
  });

  it('first-time tips come when their moment does', () => {
    const world = createStartingScenario(1);
    const f = guideFacts(world, 0);
    const ids = (facts: typeof f): string[] => firstTimeTips(facts).map((t) => t.id);
    expect(ids({ ...f, minutes: 0 })).not.toContain('idle');
    expect(ids({ ...f, minutes: 2 })).toContain('idle');
    expect(ids({ ...f, attacked: true })).toContain('attacked');
    expect(ids({ ...f, soldiers: 0 })).not.toContain('soldier');
    // "Your first topic" / "Town Hall II" only while true (not in a late scenario town).
    expect(ids({ ...f, techs: 1 })).toContain('firstTopic');
    expect(ids({ ...f, techs: 30 })).not.toContain('firstTopic');
    expect(ids({ ...f, hall: 2 })).toContain('hall2');
    expect(ids({ ...f, hall: 3 })).not.toContain('hall2');
  });

  it('soldiers unlock their entries; enemies close with no soldiers come first', () => {
    const world = createStartingScenario(1);
    const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall');
    spawnUnit(world, 'clubman', 1, { x: (hall?.pos.x ?? 0) + 10, z: hall?.pos.z ?? 0 });
    let f = guideFacts(world, 0);
    expect(f.attacked).toBe(true);
    expect(suggestions(f)[0]?.text).toMatch(/Enemies near/);
    spawnUnit(world, 'clubman', 0, { x: 2, z: 2 });
    f = guideFacts(world, 0);
    expect(guideEntries(f).find((e) => e.id === 'stances')?.learned).toBe(true);
  });

  it('finds a spot for the town hall where it can stand, near the worker', () => {
    const world = createStartingScenario(1, undefined, 'founding');
    const worker = [...world.units.values()].find((u) => u.owner === 0);
    expect(worker).toBeDefined();
    const site = suggestTownSite(world, 0, worker!.pos);
    expect(site).not.toBeNull();
    expect(checkPlacement(world, 0, 'townHall', site!)).toBe('ok');
    expect(Math.hypot(site!.x - worker!.pos.x, site!.z - worker!.pos.z)).toBeLessThanOrEqual(60);
  });
});
