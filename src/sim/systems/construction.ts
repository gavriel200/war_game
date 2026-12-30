/**
 * Construction. A placed building is a blueprint: nothing happens until the
 * player assigns builders. Builders carry the building's cost from storage
 * to the site, a trip at a time, and build; work can only get as far as the
 * materials delivered so far allow. When the building is finished, each
 * builder goes back to what it was doing before (`Unit.resume`).
 *
 * Several builders share the hauling: what's already in another builder's
 * hands for this site counts as on its way, so nobody fetches too much.
 *
 * Upgrades are built the same way: a finished building with an upgrade
 * ordered is a site for the next level (its materials and work), and keeps
 * working meanwhile. Nothing moves without builders.
 *
 * Builders sent to a damaged building repair it (no materials, just work:
 * BUILDING_COMBAT.repairPerBuildRate); auto-builders repair by themselves
 * when there's no site to build.
 */
import {
  buildTicks,
  footprintOf,
  isSite,
  needsRepair,
  lineBand,
  setSiteProgress,
  siteCost,
  siteProgress,
} from '../buildings';
import { polylineCells, setSurface } from '../ground';
import {
  AUTO_BUILD_SECONDS,
  BUILDING_COMBAT,
  BUILDING_DEFS,
  INTERACTION_MARGIN,
  RESOURCE_TYPES,
  secondsToTicks,
  TICK_RATE,
  TICK_SECONDS,
  UNIT_DEFS,
  WALL_TIERS,
  PILE_KIND,
  RESOURCE_NODE_DEFS,
} from '../config';
import { costTotal } from '../cost';
import { applyTrenchCosts } from '../trenches';
import { distanceSq, type Vec2 } from '../core/vec2';
import { setGate } from '../gates';
import { addBlocker } from '../nav/navGrid';
import { emptyStockpile, findDropoff, findSource, storeInto, takeFrom } from '../storage';
import { unitStat } from '../tech';
import type { Building, BuildTask, ResourceNode, ResourceType, Unit } from '../types';
import { removeBuilding, removeResourceNode, resumeWork, type World } from '../world';
import { gatherForSite } from './gathering';
import { approach, moveAlong } from './movement';

/** Delivering only needs to get near the site, not touch the wall (others may be working there). */
const DELIVER_MARGIN = INTERACTION_MARGIN + 0.6;
/** Builders waiting for materials stand this far off, out of the way of the ones working. */
const WAIT_MARGIN = 2.2;

export function constructionSystem(world: World): void {
  // Dev cheat: the player's sites are done the moment they're placed.
  for (const site of world.buildings.values()) {
    if (!isSite(site) || !world.players[site.owner]?.devInstantBuild) continue;
    site.delivered = { ...site.delivered, ...siteCost(site) };
    finishSite(world, site);
  }
  autoBuild(world);
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'build') updateBuilder(world, unit, unit.task);
  }
}

/**
 * Idle auto-builders go to the nearest unfinished site of their player by
 * themselves (checked every AUTO_BUILD_SECONDS, spread over ticks by id).
 */
function autoBuild(world: World): void {
  const period = secondsToTicks(AUTO_BUILD_SECONDS);
  for (const unit of world.units.values()) {
    if (!unit.autoBuild || unit.task.kind !== 'idle' || (world.tick + unit.id) % period !== 0) continue;
    if (!UNIT_DEFS[unit.kind].builds) continue;
    let best: Building | undefined;
    let bestSq = Infinity;
    // Sites first; with none, damaged buildings to repair.
    for (const repairs of [false, true]) {
      for (const site of world.buildings.values()) {
        if (site.owner !== unit.owner || !(repairs ? needsRepair(site) : isSite(site))) continue;
        const d = distanceSq(site.pos, unit.pos);
        if (d < bestSq) {
          best = site;
          bestSq = d;
        }
      }
      if (best) break;
    }
    if (!best) continue;
    unit.resume = null;
    unit.task = { kind: 'build', buildingId: best.id, phase: 'wait', sourceId: null };
  }
}

/** 0–1: how much of the cost has been delivered (1 for free buildings). */
export function deliveredFraction(site: Building): number {
  const total = costTotal(siteCost(site));
  if (total === 0) return 1;
  return costTotal(site.delivered) / total;
}

/** How much more of `resource` the site needs, minus what other builders are already carrying to it. */
export function stillNeeded(world: World, site: Building, resource: ResourceType, except?: Unit): number {
  let need = (siteCost(site)[resource] ?? 0) - site.delivered[resource];
  for (const u of world.units.values()) {
    if (u === except || u.task.kind !== 'build' || u.task.buildingId !== site.id) continue;
    if (u.cargo?.resource === resource) need -= u.cargo.amount;
  }
  return Math.max(0, need);
}

/**
 * Construction work allowed by the materials delivered so far: none until every material is at
 * the site, then all of it (user, 2026-12-26: "don't start building until all the resources are
 * there").
 */
function workAllowed(site: Building): number {
  const cost = siteCost(site);
  return RESOURCE_TYPES.every((r) => site.delivered[r] >= (cost[r] ?? 0)) ? buildTicks(site) : 0;
}

function updateBuilder(world: World, unit: Unit, task: BuildTask): void {
  const site = world.buildings.get(task.buildingId);
  if (site && !isSite(site) && needsRepair(site)) {
    repair(world, unit, site);
    return;
  }
  if (!site || !isSite(site)) {
    resumeWork(unit);
    return;
  }
  const footprint = footprintOf(site);
  if (task.phase !== 'fetch' && task.phase !== 'unload') task.phase = choosePhase(world, unit, site);
  // Nothing in store to bring and nothing to build yet: cut or dig it and carry it here.
  // (Looked for once a second per builder, spread over the ticks: it scans the map's resources.)
  if (
    task.phase === 'wait' &&
    (world.tick + unit.id) % TICK_RATE === 0 &&
    siteProgress(site) >= workAllowed(site)
  ) {
    const needs = RESOURCE_TYPES.filter((r) => stillNeeded(world, site, r, unit) > 0);
    if (needs.length > 0 && gatherForSite(world, unit, site, needs)) return;
  }

  switch (task.phase) {
    case 'deliver': {
      const result = approach(world, unit, footprint, site.pos, DELIVER_MARGIN);
      if (result === 'stuck') unit.path = null; // blocked (often by another builder): plan again
      if (result !== 'arrived') return;
      const cargo = unit.cargo;
      if (cargo) {
        const need = (siteCost(site)[cargo.resource] ?? 0) - site.delivered[cargo.resource];
        const put = Math.min(cargo.amount, Math.max(0, need));
        site.delivered[cargo.resource] += put;
        cargo.amount -= put;
        if (cargo.amount <= 0) unit.cargo = null;
      }
      task.phase = choosePhase(world, unit, site);
      return;
    }

    case 'work': {
      const result = approach(world, unit, footprint, site.pos, INTERACTION_MARGIN);
      if (result === 'stuck') unit.path = null; // blocked: plan again from here
      if (result !== 'arrived') return;
      setSiteProgress(
        site,
        Math.min(workAllowed(site), siteProgress(site) + unitStat(world, unit.owner, unit.kind, 'buildRate')),
      );
      if (siteProgress(site) >= buildTicks(site)) finishSite(world, site);
      return;
    }

    case 'fetch': {
      const pile = task.sourceId === null ? undefined : world.nodes.get(task.sourceId);
      if (pile) {
        fetchFromPile(world, unit, task, site, pile);
        return;
      }
      const source = task.sourceId === null ? undefined : world.buildings.get(task.sourceId);
      const resource = source && neededFrom(world, unit, site, source);
      if (!source || !resource) {
        task.sourceId = null;
        task.phase = choosePhase(world, unit, site);
        return;
      }
      const result = approach(world, unit, footprintOf(source), source.pos, INTERACTION_MARGIN);
      if (result === 'stuck') {
        task.sourceId = null;
        task.phase = 'wait';
        return;
      }
      if (result !== 'arrived') return;
      const haul = Math.floor(unitStat(world, unit.owner, unit.kind, 'haulCapacity'));
      const want = Math.min(haul, stillNeeded(world, site, resource, unit));
      const got = takeFrom(source, resource, want);
      if (got > 0) unit.cargo = { resource, amount: got };
      task.sourceId = null;
      task.phase = got > 0 ? 'deliver' : choosePhase(world, unit, site);
      return;
    }

    case 'unload': {
      const cargo = unit.cargo;
      if (!cargo) {
        task.phase = choosePhase(world, unit, site);
        return;
      }
      const store = findDropoff(world, unit.owner, cargo.resource, unit.pos);
      if (!store) {
        // Nowhere to put it: carry on with it in hand.
        task.phase = 'wait';
        return;
      }
      const result = approach(world, unit, footprintOf(store), store.pos, INTERACTION_MARGIN);
      if (result === 'stuck') {
        task.phase = 'wait';
        return;
      }
      if (result !== 'arrived') return;
      cargo.amount -= storeInto(world, store, cargo.resource, cargo.amount);
      if (cargo.amount <= 0) unit.cargo = null;
      task.phase = unit.cargo ? 'wait' : choosePhase(world, unit, site);
      return;
    }

    case 'wait':
      // Stand by at the site until materials turn up.
      if (approach(world, unit, footprint, site.pos, WAIT_MARGIN) === 'stuck') unit.path = null;
      return;
  }
}

/** Walks up to a damaged building and works the damage off; done, back to what it was doing. */
function repair(world: World, unit: Unit, b: Building): void {
  const result = approach(world, unit, footprintOf(b), b.pos, INTERACTION_MARGIN);
  if (result === 'stuck') unit.path = null;
  if (result !== 'arrived') return;
  const perTick = BUILDING_COMBAT.repairPerBuildRate * TICK_SECONDS;
  b.damage = Math.max(0, b.damage - unitStat(world, unit.owner, unit.kind, 'buildRate') * perTick);
  if (b.damage <= 0) resumeWork(unit);
}

/**
 * A finished site: a building starts working; a line (road) turns into ground
 * and the site goes away.
 */
/**
 * Lesser wall segments lying along a new wall (their middle within reach of
 * its line) are taken away: the new one stands in their place.
 */
function removeLesserWalls(
  world: World,
  points: readonly { x: number; z: number }[],
  width: number,
  tier: number,
): void {
  const reach = width + 0.6;
  for (let i = world.structures.length - 1; i >= 0; i--) {
    const s = world.structures[i];
    if (!s || s.kind !== 'fence' || (s.tier ?? 1) >= tier) continue;
    const mid = { x: (s.from.x + s.to.x) / 2, z: (s.from.z + s.to.z) / 2 };
    if (distanceToPolyline(mid, points) <= reach) world.structures.splice(i, 1);
  }
}

function distanceToPolyline(
  p: { x: number; z: number },
  points: readonly { x: number; z: number }[],
): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

function finishSite(world: World, site: Building): void {
  if (site.complete && site.upgrade) {
    site.upgrade = null;
    site.level += 1;
    site.delivered = emptyStockpile();
    world.events.push({
      type: 'upgradeComplete',
      playerId: site.owner,
      buildingId: site.id,
      level: site.level,
    });
    return;
  }
  site.complete = true;
  site.completedTick = world.tick;
  // A gate opens the wall it stands on.
  if (site.kind === 'gate') setGate(world, site, 1);
  world.events.push({ type: 'buildingComplete', playerId: site.owner, buildingId: site.id });
  const line = BUILDING_DEFS[site.kind].line;
  if (!line || !site.line) return;
  const { points } = site.line;
  for (const idx of polylineCells(world.nav, points, lineBand(line))) setSurface(world, idx, line.surface);
  if (line.blocks) {
    // A band wide enough that unit bodies (not just centers) stay clear, with no gaps on diagonals.
    for (const idx of polylineCells(world.nav, points, lineBand(line))) {
      addBlocker(world.nav, idx, 1);
    }
  }
  // Fences and trenches keep their segments (drawn as panels / the dug shape).
  const kind = line.blocks ? 'fence' : line.surface === 'trench' ? 'trench' : null;
  if (kind) {
    const tier = WALL_TIERS.indexOf(line.surface) + 1;
    // A better wall over a lesser one replaces it there.
    if (kind === 'fence' && tier > 1) removeLesserWalls(world, points, line.width, tier);
    const first = world.structures.length;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      if (a && b)
        world.structures.push({
          kind,
          owner: site.owner,
          from: { ...a },
          to: { ...b },
          ...(tier > 1 ? { tier } : {}),
        });
    }
    if (kind === 'trench') applyTrenchCosts(world, first);
  }
  removeBuilding(world, site);
}

/** The resource this builder should fetch from `source` for `site`, if any. */
function neededFrom(world: World, unit: Unit, site: Building, source: Building): ResourceType | undefined {
  return RESOURCE_TYPES.find((r) => source.store[r] > 0 && stillNeeded(world, site, r, unit) > 0);
}

/**
 * What to do next: deliver what's in hand if the site needs it, else put it
 * away; then fetch missing materials (nearest store that has them); else
 * build as far as the materials allow; else wait.
 */
function choosePhase(world: World, unit: Unit, site: Building): BuildTask['phase'] {
  const task = unit.task;
  if (task.kind !== 'build') return 'wait';
  if (unit.cargo) {
    const need = (siteCost(site)[unit.cargo.resource] ?? 0) - site.delivered[unit.cargo.resource];
    if (need > 0) return 'deliver';
    // A full-hands builder who can't put it away still builds.
    if (findDropoff(world, unit.owner, unit.cargo.resource, unit.pos)) return 'unload';
  } else if (unitStat(world, unit.owner, unit.kind, 'haulCapacity') >= 1) {
    for (const r of RESOURCE_TYPES) {
      if (stillNeeded(world, site, r, unit) <= 0) continue;
      const source = findSource(world, unit.owner, r, unit.pos, site.complete ? undefined : site);
      // A pile on the ground nearer than the store (rubble, a dropped load) goes first: it would rot.
      const pile = nearestPile(
        world,
        r,
        unit.pos,
        source ? distanceSq(unit.pos, source.pos) : PILE_REACH * PILE_REACH,
      );
      if (pile) {
        task.sourceId = pile.id;
        return 'fetch';
      }
      if (source) {
        task.sourceId = source.id;
        return 'fetch';
      }
    }
  }
  return siteProgress(site) < workAllowed(site) ? 'work' : 'wait';
}

/** Piles further than this (m) aren't fetched from when no store has the resource. */
const PILE_REACH = 40;

/** The nearest pile of `resource` closer than sqrt(`withinSq`) m, if any. */
function nearestPile(
  world: World,
  resource: ResourceType,
  from: Vec2,
  withinSq: number,
): ResourceNode | undefined {
  let best: ResourceNode | undefined;
  let bestSq = withinSq;
  for (const n of world.nodes.values()) {
    if (n.kind !== PILE_KIND[resource] || n.amount <= 0) continue;
    const d = distanceSq(n.pos, from);
    if (d < bestSq) {
      best = n;
      bestSq = d;
    }
  }
  return best;
}

/** Walks to a pile and picks up what the site still needs of it (removing the pile once empty). */
function fetchFromPile(world: World, unit: Unit, task: BuildTask, site: Building, pile: ResourceNode): void {
  const resource = RESOURCE_NODE_DEFS[pile.kind].resource;
  if (stillNeeded(world, site, resource, unit) <= 0 || pile.amount <= 0) {
    task.sourceId = null;
    task.phase = choosePhase(world, unit, site);
    return;
  }
  const result = moveAlong(world, unit, pile.pos, INTERACTION_MARGIN + RESOURCE_NODE_DEFS[pile.kind].radius);
  if (result === 'stuck') {
    task.sourceId = null;
    task.phase = 'wait';
    return;
  }
  if (result !== 'arrived') return;
  const haul = Math.floor(unitStat(world, unit.owner, unit.kind, 'haulCapacity'));
  const got = Math.min(haul, stillNeeded(world, site, resource, unit), pile.amount);
  pile.amount -= got;
  if (pile.amount <= 0) removeResourceNode(world, pile);
  if (got > 0) unit.cargo = { resource, amount: got };
  task.sourceId = null;
  task.phase = got > 0 ? 'deliver' : choosePhase(world, unit, site);
}
