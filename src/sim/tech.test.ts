import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, RESEARCH, secondsToTicks, UNIT_DEFS } from './config';
import { storageCapacity } from './storage';
import { buildTicks, researchSlots, siteCost } from './buildings';
import { learnerSpeed } from './systems/research';
import {
  BRANCHES,
  buildableLevel,
  canBuild,
  isUnlocked,
  researchedAt,
  TECH_DEFS,
  TECH_IDS,
  type TechId,
  techState,
  unitStat,
} from './tech';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import type { Building, BuildingKind } from './types';
import { isInside, removeBuilding, populationCap, spawnBuilding, spawnUnit, type World } from './world';

/**
 * A town hall at level III (so most topics are open), every research hall
 * of the Wood Age beside it, plenty in storage and a worker by the hall to
 * study.
 */
function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  hall.level = 3;
  const halls: Partial<Record<BuildingKind, Building>> = { townHall: hall };
  const spots: [BuildingKind, number, number][] = [
    ['woodcutters', 14, 0],
    ['builderYard', -14, 0],
    ['miningWorkshop', 0, 14],
    ['scriptorium', 0, -14],
    ['guildHall', -14, 14],
  ];
  // Research buildings as high as the hall (a topic needs its building at its hall level).
  for (const [kind, x, z] of spots) {
    const b = spawnBuilding(world, kind, 0, { x, z });
    b.level = hall.level;
    halls[kind] = b;
  }
  const scholar = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
  const store = spawnBuilding(world, 'storehouse', 0, { x: 14, z: 12 });
  store.accepts = ['wood', 'stone', 'gold'];
  store.level = 5;
  stockpile(world, 0).wood = 1000;
  stockpile(world, 0).stone = 400;
  stockpile(world, 0).gold = 200;
  /** The building where `tech` is studied. */
  const at = (tech: TechId): Building => halls[researchedAt(tech)] ?? hall;
  return { world, hall, scholar, at };
}

/** Starts `tech` at its building and sends the first worker in to study it. */
function startResearch(world: World, place: Building, tech: TechId): void {
  enqueueCommand(world, { type: 'research', playerId: 0, buildingId: place.id, tech });
  const worker = [...world.units.values()].find((u) => u.kind === 'worker');
  if (worker)
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [worker.id], buildingId: place.id });
  runTicks(world, 1);
}

function research(world: World, place: Building, tech: TechId): void {
  startResearch(world, place, tech);
  runUntil(world, () => techState(world, 0, tech) === 'done', secondsToTicks(TECH_DEFS[tech].seconds) + 400);
}

describe('tech tree', () => {
  it('every prerequisite exists, nothing requires itself, every field has a building that researches', () => {
    for (const id of TECH_IDS) {
      for (const r of TECH_DEFS[id].requires) {
        expect(TECH_IDS).toContain(r);
        expect(r).not.toBe(id);
      }
    }
    for (const b of BRANCHES) expect(BUILDING_DEFS[b.at].researches, b.at).toBe(true);
  });

  it('research is paid at the start, takes its time with one learner, then applies', () => {
    const { world, hall } = setup();
    const wood = storageCapacity(world, 0, 'wood');
    const before = stockpile(world, 0).wood;
    startResearch(world, hall, 'hallCellar');
    expect(techState(world, 0, 'hallCellar')).toBe('researching');
    expect(stockpile(world, 0).wood).toBe(before - (TECH_DEFS.hallCellar.cost.wood ?? 0));
    const ticks = runUntil(world, () => techState(world, 0, 'hallCellar') === 'done');
    // One learner: the topic's time, a little less as the learner gets practice.
    const base = secondsToTicks(TECH_DEFS.hallCellar.seconds);
    expect(ticks).toBeGreaterThanOrEqual(base / (1 + RESEARCH.experienceBonus));
    expect(ticks).toBeLessThanOrEqual(base + 5);
    const woodStores = [...world.buildings.values()].filter(
      (b) =>
        b.owner === 0 && b.kind === 'storehouse' && b.complete && (!b.accepts || b.accepts.includes('wood')),
    ).length;
    expect(storageCapacity(world, 0, 'wood')).toBe(wood + 100 * woodStores);
  });

  it('each field is studied at its own building only', () => {
    const { world, hall, at } = setup();
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'sharpAxes' });
    runTicks(world, 1);
    expect(hall.research).toEqual([]);
    const lodge = at('sharpAxes');
    expect(lodge.kind).toBe('woodcutters');
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: lodge.id, tech: 'sharpAxes' });
    runTicks(world, 1);
    expect(lodge.research.map((r) => r.tech)).toEqual(['sharpAxes']);
  });

  it('locked techs need their prerequisites; one topic at a time per slot', () => {
    const { world, at } = setup();
    const lodge = at('fellingSaws');
    expect(techState(world, 0, 'fellingSaws')).toBe('locked');
    for (const tech of ['fellingSaws', 'sharpAxes', 'swiftFeet'] as const)
      enqueueCommand(world, { type: 'research', playerId: 0, buildingId: lodge.id, tech });
    runTicks(world, 1);
    expect(lodge.research.map((r) => r.tech)).toEqual(['sharpAxes']);
    expect(techState(world, 0, 'swiftFeet')).toBe('available');
  });

  it('cancelling research gives the cost back', () => {
    const { world, at } = setup();
    const shop = at('ironPicks');
    const stone = stockpile(world, 0).stone;
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: shop.id, tech: 'ironPicks' });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'cancelResearch', playerId: 0, buildingId: shop.id, tech: 'ironPicks' });
    runTicks(world, 1);
    expect(shop.research).toEqual([]);
    expect(stockpile(world, 0).stone).toBe(stone);
  });

  it('sharper axes make workers work faster', () => {
    const { world, at } = setup();
    research(world, at('sharpAxes'), 'sharpAxes');
    expect(unitStat(world, 0, 'worker', 'gatherSeconds')).toBeCloseTo(UNIT_DEFS.worker.gatherSeconds * 0.87);
  });

  it('population and unlocks', () => {
    const { world, at } = setup();
    const pop = populationCap(world, 0);
    // Longhouses and roads are learned at the Builder's Yard (the hall teaches building unlocks).
    research(world, at('longhouse'), 'longhouse');
    expect(populationCap(world, 0)).toBe(pop + 4);
    expect(canBuild(world, 0, 'roadDirt')).toBe(false);
    research(world, at('dirtRoads'), 'dirtRoads');
    expect(canBuild(world, 0, 'roadDirt')).toBe(true);
    research(world, at('joinery'), 'joinery');
    expect(isUnlocked(world, 0, 'levelII')).toBe(true);
  });

  it('what a topic opens is lost while its building is down, and back once rebuilt', () => {
    const { world, at } = setup();
    const yard = at('dirtRoads');
    research(world, yard, 'dirtRoads');
    expect(canBuild(world, 0, 'roadDirt')).toBe(true);
    removeBuilding(world, yard);
    expect(canBuild(world, 0, 'roadDirt')).toBe(false);
    spawnBuilding(world, yard.kind, 0, { x: yard.pos.x + 30, z: yard.pos.z });
    expect(canBuild(world, 0, 'roadDirt')).toBe(true);
  });

  it("the mining workshop waits for Quarrying; the lodge, the woodcutters' hall and stores are there from the start", () => {
    const { world, hall } = setup();
    world.players[0]!.techs = [];
    expect(canBuild(world, 0, 'forester')).toBe(true);
    expect(canBuild(world, 0, 'woodcutters')).toBe(true);
    expect(canBuild(world, 0, 'storehouse')).toBe(true);
    expect(canBuild(world, 0, 'miningWorkshop')).toBe(false);
    research(world, hall, 'quarrying');
    expect(canBuild(world, 0, 'miningWorkshop')).toBe(true);
  });
});

describe('scouts', () => {
  it('are trained at the town hall once Scouting is researched; fastest on foot, they see furthest', () => {
    const { world, at } = setup();
    const hall = at('scouting');
    expect(hall.kind).toBe('townHall');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'scout' });
    runTicks(world, 1);
    expect(hall.queue).toEqual([]);
    research(world, hall, 'scouting');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'scout' });
    runUntil(world, () => [...world.units.values()].some((u) => u.kind === 'scout'), 1000);
    const others = (['worker', 'clubman', 'slinger'] as const).map((k) => UNIT_DEFS[k]);
    for (const d of others) {
      expect(UNIT_DEFS.scout.sight).toBeGreaterThan(d.sight);
      expect(UNIT_DEFS.scout.speed).toBeGreaterThan(d.speed);
    }
    expect(UNIT_DEFS.scout.damage).toBe(0);
  });
});

describe('builders', () => {
  it("are trained at the Builder's Yard once researched, and build four times as fast as a worker", () => {
    const { world, at } = setup();
    const yard = at('builders');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: yard.id, unit: 'builder' });
    runTicks(world, 1);
    expect(yard.queue).toEqual([]);
    research(world, yard, 'builders');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: yard.id, unit: 'builder' });
    runUntil(world, () => [...world.units.values()].some((u) => u.kind === 'builder'), 1000);
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBe(4 * unitStat(world, 0, 'worker', 'buildRate'));
  });

  it('gather nothing, and research makes them faster still', () => {
    const { world, at } = setup();
    expect(UNIT_DEFS.builder.gathers).toEqual([]);
    research(world, at('builders'), 'builders');
    research(world, at('scaffolding'), 'scaffolding');
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBeCloseTo(2 * 1.3);
    expect(unitStat(world, 0, 'worker', 'buildRate')).toBeCloseTo(0.5 * 1.3);
  });
});

describe('learners', () => {
  it('nobody studies by themselves; a learner sent in studies, then goes back to work', () => {
    const { world, hall, scholar } = setup();
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'hallCellar' });
    runTicks(world, 200);
    expect(hall.research[0]?.progress).toBe(0);
    expect([...world.units.values()].some((u) => u.task.kind === 'study')).toBe(false);
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => isInside(scholar));
    runUntil(world, () => techState(world, 0, 'hallCellar') === 'done');
    runTicks(world, 2);
    expect(isInside(scholar)).toBe(false);
  });

  it('learners can be taken out: the study stays where it got to and goes on when one comes back', () => {
    const { world, hall, scholar } = setup();
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'hallCellar' });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => isInside(scholar));
    runTicks(world, 100);
    enqueueCommand(world, { type: 'leaveStudy', playerId: 0, buildingId: hall.id, all: true });
    runTicks(world, 2);
    expect(isInside(scholar)).toBe(false);
    expect(scholar.task.kind).not.toBe('study');
    const kept = hall.research[0]?.progress ?? 0;
    expect(kept).toBeGreaterThan(0);
    runTicks(world, 100);
    expect(hall.research[0]?.progress).toBe(kept);
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => (hall.research[0]?.progress ?? 0) > kept);
  });

  it('miners and builders cannot study', () => {
    const { world, hall } = setup();
    const miner = spawnUnit(world, 'miner', 0, { x: 2, z: 5 });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [miner.id], buildingId: hall.id });
    runTicks(world, 1);
    expect(miner.task.kind).toBe('idle');
  });

  it('more learners go faster, with diminishing returns', () => {
    const time = (learners: number): number => {
      const { world, hall } = setup();
      for (let i = 1; i < learners; i++) spawnUnit(world, 'worker', 0, { x: i, z: 5 });
      const ids = [...world.units.values()].map((u) => u.id);
      enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'quarrying' });
      enqueueCommand(world, { type: 'study', playerId: 0, unitIds: ids, buildingId: hall.id });
      return runUntil(world, () => techState(world, 0, 'quarrying') === 'done', 20_000);
    };
    const one = time(1);
    const two = time(2);
    const four = time(4);
    expect(two).toBeLessThan(one * 0.7);
    expect(four).toBeLessThan(two);
    // Four learners are not four times as fast.
    expect(four).toBeGreaterThan(one / 4 + 50);
  });

  it('learners beyond what the topics can use come back out', () => {
    const { world, hall } = setup();
    for (let i = 0; i < 6; i++) spawnUnit(world, 'worker', 0, { x: i - 3, z: 6 });
    const ids = [...world.units.values()].map((u) => u.id);
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'quarrying' });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: ids, buildingId: hall.id });
    runTicks(world, 400);
    expect([...world.units.values()].filter((u) => isInside(u)).length).toBe(RESEARCH.maxPerTopic);
  });

  it('practice makes a learner faster', () => {
    const { world, scholar } = setup();
    const fresh = learnerSpeed(world, scholar);
    scholar.studied = secondsToTicks(RESEARCH.experienceSeconds);
    expect(learnerSpeed(world, scholar)).toBeCloseTo(fresh * (1 + RESEARCH.experienceBonus));
  });
});

describe('town hall levels', () => {
  it('higher research needs a higher hall: one level up shows as needing it, two up is hidden', () => {
    const { world, hall } = setup();
    hall.level = 1;
    expect(techState(world, 0, 'hallCellar')).toBe('available');
    expect(techState(world, 0, 'longhouse')).toBe('needsHall');
    expect(techState(world, 0, 'greatLonghouse')).toBe('hidden');
    startResearch(world, hall, 'longhouse');
    expect(hall.research).toEqual([]);
  });

  it("a building's own levels open more skills to study there (the woodcutters' sawpits, the yard's lofts)", () => {
    const { world, at } = setup();
    const lodge = at('sawpits');
    lodge.level = 1;
    expect(lodge.kind).toBe('woodcutters');
    expect(techState(world, 0, 'sawpits')).toBe('needsBuilding');
    startResearch(world, lodge, 'sawpits');
    expect(lodge.research).toEqual([]);
    lodge.level = 2;
    expect(techState(world, 0, 'sawpits')).toBe('available');
    const rate = unitStat(world, 0, 'builder', 'buildRate');
    research(world, lodge, 'sawpits');
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBeCloseTo(rate * 1.15);
    // The next is the yard's, and needs the yard at III.
    const yard = at('timberLofts');
    yard.level = 1;
    expect(yard.kind).toBe('builderYard');
    expect(techState(world, 0, 'timberLofts')).toBe('needsBuilding');
    yard.level = 3;
    expect(techState(world, 0, 'timberLofts')).toBe('available');
  });

  it('a level needs its research (Joinery for II)', () => {
    const { world, hall } = setup();
    hall.level = 1;
    world.players[0]!.techs = [];
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.upgrade).toBeNull();
    world.players[0]!.techs.push('joinery');
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.upgrade).not.toBeNull();
  });

  it('an upgrade waits for builders, who bring its materials and build it; it opens research and houses more', () => {
    const { world, hall, scholar } = setup();
    world.players[0]!.techs.push('joinery');
    hall.level = 1;
    const pop = populationCap(world, 0);
    const level2 = BUILDING_DEFS.townHall.levels![0]!;
    const wood = stockpile(world, 0).wood;
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 100);
    // Ordered, but nothing is paid and nothing moves without builders.
    expect(hall.upgrade).toEqual({ progress: 0 });
    expect(stockpile(world, 0).wood).toBe(wood);
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => hall.level === 2, 40_000);
    expect(stockpile(world, 0).wood).toBe(wood - (level2.cost.wood ?? 0));
    runTicks(world, 1);
    expect(scholar.task.kind).toBe('idle');
    expect(populationCap(world, 0)).toBe(pop + level2.population);
    expect(techState(world, 0, 'wallwrights')).toBe('available');
    expect(techState(world, 0, 'greatLonghouse')).toBe('needsHall');
  });

  it('cancelling an upgrade gives back what was brought', () => {
    const { world, hall, scholar } = setup();
    world.players[0]!.techs.push('joinery');
    hall.level = 1;
    const wood = stockpile(world, 0).wood;
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => hall.delivered.wood > 0);
    enqueueCommand(world, { type: 'cancelUpgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.upgrade).toBeNull();
    expect(hall.level).toBe(1);
    // What's still in the builder's hands goes back when it puts it away.
    runUntil(world, () => scholar.cargo === null);
    expect(stockpile(world, 0).wood).toBe(wood);
  });
});

describe('research slots', () => {
  it('a research building studies more topics as it levels up; each topic needs learners of its own', () => {
    const { world, at } = setup();
    const lodge = at('sharpAxes');
    lodge.level = 1;
    const research = (tech: TechId) =>
      enqueueCommand(world, { type: 'research', playerId: 0, buildingId: lodge.id, tech });
    research('sharpAxes');
    research('sawpits'); // no free slot yet
    runTicks(world, 1);
    expect(lodge.research.map((r) => r.tech)).toEqual(['sharpAxes']);
    expect(researchSlots(lodge)).toBe(1);
    lodge.level = 3;
    expect(researchSlots(lodge)).toBe(2);
    research('sawpits');
    runTicks(world, 1);
    expect(lodge.research).toHaveLength(2);
    // One learner inside: only the first topic moves.
    const learner = spawnUnit(world, 'worker', 0, { x: 14, z: 5 });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [learner.id], buildingId: lodge.id });
    runUntil(world, () => isInside(learner));
    runTicks(world, 20);
    expect(lodge.research[0]!.progress).toBeGreaterThan(0);
    expect(lodge.research[1]!.progress).toBe(0);
  });
});

describe('dev unlock all', () => {
  it('opens every topic and building without researching anything', () => {
    const { world } = setup();
    world.players[0]!.techs = [];
    expect(techState(world, 0, 'stonecraft')).not.toBe('available');
    enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'unlockAll', on: true });
    runTicks(world, 1);
    for (const id of TECH_IDS) expect(techState(world, 0, id), id).toBe('available');
    expect(canBuild(world, 0, 'scriptorium')).toBe(true);
    expect(buildableLevel(world, 0, 'storehouse')).toBe(5);
    expect(world.players[0]!.techs).toEqual([]);
  });
});

describe('building straight at a level', () => {
  it('needs the levels researched; the site costs and takes all the levels up to it', () => {
    const world = createTestWorld();
    // A level-II hall: nothing is placed above the hall's level.
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 }).level = 2;
    const worker = spawnUnit(world, 'worker', 0, { x: 10, z: 4 });
    const place = (): void => {
      enqueueCommand(world, {
        type: 'placeBuilding',
        playerId: 0,
        building: 'storehouse',
        pos: { x: 12, z: 0 },
        unitIds: [worker.id],
        store: 'wood',
        level: 2,
      });
      runTicks(world, 1);
    };
    place();
    expect([...world.buildings.values()].filter((b) => b.kind === 'storehouse')).toHaveLength(0);
    world.players[0]!.techs.push('joinery');
    expect(buildableLevel(world, 0, 'storehouse')).toBe(2);
    place();
    const site = [...world.buildings.values()].find((b) => b.kind === 'storehouse')!;
    expect(site.level).toBe(2);
    const def = BUILDING_DEFS.storehouse;
    expect(buildTicks(site)).toBe(secondsToTicks(def.buildSeconds + def.levels![0]!.seconds));
    expect(siteCost(site).wood).toBe((def.cost.wood ?? 0) + (def.levels![0]!.cost.wood ?? 0));
  });
});
