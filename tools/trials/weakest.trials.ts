import { it } from 'vitest';
import { runBatch } from './batch.ts';

it('every defense vs the weakest attack', () => {
  runBatch('weakest');
});
