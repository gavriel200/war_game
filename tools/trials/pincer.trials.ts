import { it } from 'vitest';
import { runBatch } from './batch.ts';

it('every defense vs the pincer attack', () => {
  runBatch('pincer');
});
