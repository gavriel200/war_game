import { it } from 'vitest';
import { LATE, runRound3 } from './round3.ts';

it('round 3 against the late bands', () => {
  runRound3('late', LATE);
});
