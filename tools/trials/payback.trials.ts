/**
 * Research payback (playtest 2027-01-02): how much more a crew gathers with each economy topic.
 * A crew (10 woodcutters, or 4 miners) works 5 minutes on the starter map with no topic, then
 * with each topic; stores are emptied every second so they never fill. Writes
 * docs/plans/playtest/payback.md: the gain per minute and how long each topic takes to pay back
 * its cost at that crew size (and scaled to the crews of later play).
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { createStartingScenario } from '../../src/sim/scenario.ts';
import { TECH_DEFS, type TechId } from '../../src/sim/tech.ts';
import { runTicks } from '../../src/sim/testUtils.ts';
import type { ResourceType, UnitKind } from '../../src/sim/types.ts';
import { distanceSq } from '../../src/sim/core/vec2.ts';
import { findNearestNode, spawnBuilding, spawnUnit } from '../../src/sim/world.ts';

function crewYield(techs: readonly TechId[], kind: UnitKind, resource: ResourceType, n: number): number {
  let sum = 0;
  for (const seed of [1, 2, 3]) sum += crewYieldSeed(seed, techs, kind, resource, n);
  return sum / 3;
}

function crewYieldSeed(
  seed: number,
  techs: readonly TechId[],
  kind: UnitKind,
  resource: ResourceType,
  n: number,
): number {
  const world = createStartingScenario(seed);
  const me = world.players[0];
  if (!me) throw new Error('no player');
  me.techs.push(...techs);
  const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall');
  if (!hall) throw new Error('no hall');
  const ids: number[] = [];
  for (let i = 0; i < n; i++)
    ids.push(
      spawnUnit(world, kind, 0, { x: hall.pos.x + 4 + (i % 5), z: hall.pos.z + 4 + Math.floor(i / 5) }).id,
    );
  if (resource === 'wood') {
    // One tree each (a tree takes one woodcutter), the nearest to the hall.
    const trees = [...world.nodes.values()]
      .filter((t) => t.kind === 'tree' && t.stage === 'mature' && !t.felled)
      .sort((a, b) => distanceSq(a.pos, hall.pos) - distanceSq(b.pos, hall.pos));
    ids.forEach((id, i) => {
      const tree = trees[i];
      if (tree) enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [id], nodeId: tree.id });
    });
  } else {
    const node = findNearestNode(world, resource, hall.pos, 200);
    if (!node) throw new Error('no node');
    // A stone store 8 m from the deposit, toward the hall.
    const dx = hall.pos.x - node.pos.x;
    const dz = hall.pos.z - node.pos.z;
    const d = Math.sqrt(dx * dx + dz * dz) || 1;
    const store = spawnBuilding(world, 'storehouse', 0, {
      x: node.pos.x + (dx / d) * 8,
      z: node.pos.z + (dz / d) * 8,
    });
    store.accepts = [resource];
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: ids, nodeId: node.id });
  }
  let got = 0;
  const phases = new Map<string, number>();
  for (let s = 0; s < 660; s++) {
    for (let t = 0; t < 20; t++) {
      runTicks(world, 1);
      for (const e of world.events)
        if (e.type === 'resourceDeposited' && e.playerId === 0 && s >= 60) got += e.amount;
    }
    // Idle hands get a new order, as the scripted town gives them (the nearest free node).
    const taken = new Set<number>();
    for (const id of ids) {
      const t = world.units.get(id)?.task;
      if (t?.kind === 'gather' && t.nodeId !== null) taken.add(t.nodeId);
    }
    for (const id of ids) {
      const u = world.units.get(id);
      if (!u || u.task.kind !== 'idle') continue;
      let best: { id: number; d: number } | null = null;
      for (const nd of world.nodes.values()) {
        const ok =
          resource === 'wood'
            ? nd.kind === 'tree' && nd.stage === 'mature' && !nd.felled && !taken.has(nd.id)
            : nd.kind === 'stoneDeposit';
        if (!ok) continue;
        const d = distanceSq(nd.pos, u.pos);
        if (!best || d < best.d) best = { id: nd.id, d };
      }
      if (best) {
        taken.add(best.id);
        enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [id], nodeId: best.id });
      }
    }
    if (s >= 60)
      for (const id of ids) {
        const u = world.units.get(id);
        const t = u?.task;
        const k = !t
          ? 'gone'
          : t.kind === 'gather'
            ? `${t.phase}${t.waiting ? '-wait' : ''}${t.phase === 'harvesting' && t.nodeId !== null && world.nodes.get(t.nodeId)?.felled === false ? '-chop' : ''}`
            : t.kind;
        phases.set(k, (phases.get(k) ?? 0) + 1);
      }
    for (const b of world.buildings.values()) if (b.owner === 0) b.store = { wood: 0, stone: 0, gold: 0 };
  }
  const total = [...phases.values()].reduce((a, b) => a + b, 0);
  TIME.push(
    `${seed} ${kind} ${techs.join('+') || 'none'}: ${[...phases.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${Math.round((v / total) * 100)}%`)
      .join(', ')}`,
  );
  return got / 10;
}

const TIME: string[] = [];
const WOOD: [string, TechId[]][] = [
  ['none', []],
  ['sharpAxes', ['sharpAxes']],
  ['fellingSaws (after axes)', ['sharpAxes', 'fellingSaws']],
  ['swiftFeet', ['swiftFeet']],
  ['carryingFrames (after feet)', ['swiftFeet', 'carryingFrames']],
  ['all five above + guildTools', ['sharpAxes', 'fellingSaws', 'swiftFeet', 'carryingFrames', 'guildTools']],
];
const STONE: [string, TechId[]][] = [
  ['none', []],
  ['ironPicks', ['ironPicks']],
  ['oreBaskets (after picks)', ['ironPicks', 'oreBaskets']],
  ['sureFooting', ['sureFooting']],
  ['carryingFrames', ['carryingFrames']],
];

it('research payback', () => {
  const rows: string[] = [
    '# Research payback (headless, starter map)',
    '',
    'A crew works 10 minutes (after a 1-minute start; mean of seeds 1-3) with the topics listed; stores never fill.',
    'Idle workers are sent to the nearest free node every second, as the scripted town does.',
    'Gain: more gathered per minute than the row above it (or than none). Payback: topic cost in its',
    'resource-equivalent (stone x2) over the gain, at this crew and at a crew 2.5x bigger (late game).',
    '',
  ];
  for (const [label, kind, resource, n, list] of [
    ['10 woodcutters, wood', 'worker', 'wood', 10, WOOD],
    ['4 miners, stone', 'miner', 'stone', 4, STONE],
  ] as const) {
    rows.push(
      `## ${label}`,
      '',
      '| Topics | per min | gain/min | topic cost | payback | payback x2.5 crew |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    let base = 0;
    let prev = 0;
    for (const [name, techs] of list) {
      const y = crewYield(techs, kind, resource, n);
      if (name === 'none') {
        base = y;
        prev = y;
        rows.push(`| none | ${y.toFixed(0)} | | | | |`);
        continue;
      }
      const last = techs[techs.length - 1] as TechId;
      const chained = name.includes('after');
      const gain = y - (chained ? prev : base);
      const c = TECH_DEFS[last].cost;
      const cost = (c.wood ?? 0) + 2 * (c.stone ?? 0) + 3 * (c.gold ?? 0);
      const pay = gain > 0 ? `${(cost / gain).toFixed(1)} min` : 'never';
      const pay25 = gain > 0 ? `${(cost / (gain * 2.5)).toFixed(1)} min` : 'never';
      rows.push(
        `| ${name} | ${y.toFixed(0)} | ${gain >= 0 ? '+' : ''}${gain.toFixed(0)} (${((gain / (chained ? prev : base)) * 100).toFixed(0)}%) | ${cost} | ${pay} | ${pay25} |`,
      );
      prev = y;
    }
    rows.push('');
  }
  rows.push(
    '## Where the time goes (share of crew time after the first minute)',
    '',
    ...TIME.map((t) => `- ${t}`),
  );
  writeFileSync('docs/plans/playtest/payback.md', rows.join('\n') + '\n');
});
