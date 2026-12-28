/**
 * Goods lying on the ground: felled trees (still holding their wood) and
 * piles (a load dropped because storage was full, a demolished building's
 * materials). They are ordinary resource nodes, so gathering, selection and
 * areas handle them like any other. Gatherers clear them first (see
 * `pickGatherTarget`). Left untouched for LOOSE_GOODS.lingerSeconds, they
 * rot away one unit at a time.
 */
import { FOREST, LOOSE_GOODS, PILE_KIND, RESOURCE_NODE_DEFS, secondsToTicks } from '../config';
import { copyVec2, distanceSq, type Vec2 } from '../core/vec2';
import { markFootprint } from '../nav/navGrid';
import type { ResourceNode, ResourceType } from '../types';
import { removeResourceNode, spawnResourceNode, type World } from '../world';

/** Felled trees and piles: goods lying on the ground, picked up before more is cut or mined. */
export function isLoose(node: ResourceNode): boolean {
  return node.felled || RESOURCE_NODE_DEFS[node.kind].loose === true;
}

/** A standing tree (one that would have to be felled before giving wood). */
export function isStandingTree(node: ResourceNode): boolean {
  return node.kind === 'tree' && !node.felled;
}

/** Chopping work (s) a standing tree needs before it falls. */
export function fellSeconds(node: ResourceNode): number {
  return FOREST.fellSeconds[node.stage];
}

/** The tree falls: it keeps its wood, stops blocking the way and stops growing. */
export function fellTree(world: World, node: ResourceNode): void {
  if (node.felled) return;
  markFootprint(world.nav, RESOURCE_NODE_DEFS[node.kind].footprint, node.pos, -1);
  node.felled = true;
  node.idleTicks = 0;
  world.events.push({ type: 'treeFelled', nodeId: node.id, pos: copyVec2(node.pos) });
}

/**
 * Puts `amount` of `resource` on the ground at `at`: onto a pile of the same
 * resource close by, or as a new pile. Returns the pile (undefined if
 * nothing was dropped).
 */
export function dropGoods(
  world: World,
  resource: ResourceType,
  amount: number,
  at: Vec2,
): ResourceNode | undefined {
  if (amount <= 0) return undefined;
  const kind = PILE_KIND[resource];
  const merge = LOOSE_GOODS.mergeDistance * LOOSE_GOODS.mergeDistance;
  for (const node of world.nodes.values()) {
    if (node.kind !== kind || node.yardOf !== undefined || distanceSq(node.pos, at) > merge) continue;
    node.amount += amount;
    node.idleTicks = 0;
    return node;
  }
  return spawnResourceNode(world, kind, at, amount);
}

export function looseGoodsSystem(world: World): void {
  const rot = secondsToTicks(LOOSE_GOODS.rotSeconds);
  const felledLinger = secondsToTicks(LOOSE_GOODS.lingerSeconds.felled);
  const pileLinger = secondsToTicks(LOOSE_GOODS.lingerSeconds.pile);
  for (const node of world.nodes.values()) {
    // A Quarry's yard keeps its stone (it is stored, not lying about).
    if (!isLoose(node) || node.yardOf !== undefined) continue;
    node.idleTicks += 1;
    const over = node.idleTicks - (node.felled ? felledLinger : pileLinger);
    if (over <= 0 || over % rot !== 0) continue;
    node.amount -= 1;
    if (node.amount > 0) continue;
    // Deleting the current entry while iterating a Map is safe and keeps the order.
    removeResourceNode(world, node);
    world.events.push({ type: 'nodeDepleted', nodeId: node.id, pos: copyVec2(node.pos) });
  }
}
