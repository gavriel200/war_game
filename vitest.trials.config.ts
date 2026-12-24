import { defineConfig } from 'vitest/config';

// The defense trials batch (tools/trials): every defense against every attack over many seeds.
// `npm run trials` (TRIALS_SEEDS=n, default 12); one file per attack, run in parallel.
export default defineConfig({
  test: {
    include: ['tools/trials/**/*.trials.ts'],
    environment: 'node',
    testTimeout: 3_600_000,
  },
});
