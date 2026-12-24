import { it } from 'vitest';
import { runBatch } from './batch.ts';

it('every defense vs the single attack', () => {
  runBatch('single');
});
