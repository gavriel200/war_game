/**
 * Bit-exact fingerprint of the gameplay-relevant World state.
 * Used by determinism tests (and later: desync detection in multiplayer).
 */
import type { World } from './world';

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

export function worldChecksum(world: World): number {
  let h = 0x811c9dc5;
  const mixInt = (n: number): void => {
    h = Math.imul(h ^ (n >>> 0), 0x01000193);
  };
  const mixFloat = (n: number): void => {
    f64[0] = n;
    mixInt(u32[0] ?? 0);
    mixInt(u32[1] ?? 0);
  };

  mixInt(world.tick);
  mixInt(world.rng.state);
  for (const player of world.players) {
    for (const amount of Object.values(player.stockpile)) mixFloat(amount);
  }
  for (const unit of world.units.values()) {
    mixInt(unit.id);
    mixInt(unit.kind === 'worker' ? 0 : 1);
    mixFloat(unit.pos.x);
    mixFloat(unit.pos.z);
    mixFloat(unit.cargo?.amount ?? -1);
  }
  for (const b of world.buildings.values()) {
    mixInt(b.id);
    mixInt(b.complete ? 1 : 0);
    mixInt(b.buildProgress);
    mixInt(b.queue.length);
    mixInt(b.queueProgress);
  }
  for (const node of world.nodes.values()) {
    mixInt(node.id);
    mixFloat(node.amount);
  }
  return h >>> 0;
}
