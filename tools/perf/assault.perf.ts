/**
 * Plays the Assault scenario headless (`npm run perf -- assault`) and prints
 * how the war goes: raids beaten off, when the strike force sets out, and
 * how its attack on the enemy village ends. A check on the AI's sense, not a
 * timing benchmark.
 */
import { it } from 'vitest';
import { createScenarioPlayer, scenarioDef } from '../../src/sim/scenarios';
import { villageHall } from '../../src/sim/systems/raids';
import { UNIT_DEFS } from '../../src/sim/config';

it('assault: the town fights off raids, then marches on the village', () => {
  const def = scenarioDef('assault');
  if (!def) throw new Error('no assault scenario');
  const p = createScenarioPlayer(def, 1);
  const w = p.world;
  const fighters = (owner: number): number =>
    [...w.units.values()].filter((u) => u.owner === owner && UNIT_DEFS[u.kind].damage > 0).length;
  let last = -1;
  while (!p.finished) {
    p.advance(60);
    const minute = Math.round(p.seconds / 60);
    if (minute % 5 === 0 && minute !== last) {
      last = minute;
      const v = villageHall(w);
      console.log(
        `[assault] ${minute} min: waves ${w.raids.wave} (${w.raids.phase}), my fighters ${fighters(0)}, theirs ${v ? fighters(v.owner) : 0}`,
      );
    }
  }
  console.log(`[assault] strike set out at ${(p.seconds / 60).toFixed(1)} min (finished: ${p.finished})`);
  // Let the war play on for ten game minutes, the bot still in charge.
  const v = villageHall(w);
  const enemy = v?.owner ?? -1;
  for (let m = 0; m < 10 && villageHall(w); m++) {
    p.playOn(60);
    console.log(
      `[assault] +${m + 1} min: their fighters ${fighters(enemy)}, mine ${fighters(0)}, village ${villageHall(w) ? 'standing' : 'BURNT'}`,
    );
  }
  console.log(
    `[assault] village standing: ${villageHall(w) !== undefined}, their fighters ${fighters(enemy)}, mine ${fighters(0)}`,
  );
}, 900_000);
