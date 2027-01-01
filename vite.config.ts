import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { designChoicesPlugin } from './tools/designChoicesPlugin.ts';
import { questionsPlugin } from './tools/questionsPlugin.ts';

export default defineConfig({
  plugins: [designChoicesPlugin(), questionsPlugin()],
  server: {
    port: 5173,
    open: false,
    // Saved by the Design Lab on every edit; the game fetches it instead (see designChoicesPlugin).
    watch: { ignored: ['**/design/choices.json', '**/design/answers.json'] },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // three.js alone is ~600 kB minified; split chunks once we add lazy-loaded content.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      input: {
        game: resolve(import.meta.dirname, 'index.html'),
        lab: resolve(import.meta.dirname, 'lab.html'),
        trials: resolve(import.meta.dirname, 'trials.html'),
        questions: resolve(import.meta.dirname, 'questions.html'),
        picks: resolve(import.meta.dirname, 'picks.html'),
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Scripted sim runs (determinism, pacing) take seconds and slow down when files run in parallel.
    testTimeout: 20_000,
  },
});
