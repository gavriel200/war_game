import { it } from 'vitest';
import { ATTACKS } from '../../src/sim/trials/doctrines.ts';
import { runRound3 } from './round3.ts';

it('round 3 against the mid-game bands', () => {
  runRound3('mid', ATTACKS);
});
