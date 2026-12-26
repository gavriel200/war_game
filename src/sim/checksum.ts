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
  for (const p of world.players) mixInt(p.techs.length);
  for (const unit of world.units.values()) {
    mixInt(unit.id);
    mixInt(unit.kind === 'worker' ? 0 : 1);
    mixFloat(unit.pos.x);
    mixFloat(unit.pos.z);
    mixFloat(unit.cargo?.amount ?? -1);
    mixFloat(unit.hp);
    mixInt(unit.gear === 'none' ? 0 : unit.gear === 'sledge' ? 1 : 2);
  }
  for (const b of world.buildings.values()) {
    mixInt(b.id);
    mixInt(b.complete ? 1 : 0);
    mixInt(b.queue.length);
    mixInt(b.queueProgress);
    mixFloat(b.store.wood);
    mixFloat(b.store.stone);
    mixFloat(b.store.gold);
    mixFloat(b.buildProgress);
    for (const slot of b.research) mixFloat(slot.progress + 1);
    mixInt(b.level);
    mixInt(b.horses);
    mixInt(b.foals.length);
    mixFloat(b.damage);
    mixInt(b.closed ? 1 : 0);
  }
  for (const s of world.structures) mixFloat(s.damage ?? 0);
  for (const r of world.relations) mixFloat(r.a * 31 + r.b);
  for (const b of world.breaches) mixFloat(b.from.x + b.to.z * 3);
  for (const r of world.ruins) {
    mixFloat(r.pos.x);
    mixFloat(r.pos.z);
    mixFloat(r.tick);
  }
  for (const node of world.nodes.values()) {
    mixInt(node.id);
    mixInt(node.stage === 'mature' ? 2 : node.stage === 'young' ? 1 : 0);
    mixFloat(node.amount);
    mixInt(node.felled ? 1 : 0);
    mixFloat(node.work);
    mixInt(node.idleTicks);
    mixInt(node.resting ? 1 : 0);
    mixInt(node.watered);
  }
  // Ground layer: a cheap rolling sum of the surface codes.
  let ground = 0;
  for (let k = 0; k < world.ground.surface.length; k++)
    ground = (ground * 31 + (world.ground.surface[k] ?? 0)) >>> 0;
  mixInt(ground);
  return h >>> 0;
}
