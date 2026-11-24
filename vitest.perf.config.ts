// Performance runs (`npm run perf`): timed sim scenarios, kept out of `npm run check`.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/**/*.perf.ts'],
    environment: 'node',
    testTimeout: 600_000,
    reporters: ['verbose'],
    silent: false,
  },
});
