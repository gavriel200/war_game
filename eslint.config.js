import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['vite.config.ts', 'vitest.perf.config.ts', 'tools/**/*.ts', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Performance runs report their numbers on the console.
    files: ['**/*.perf.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/*.test.ts', 'src/sim/testUtils.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    // The simulation must stay pure and deterministic: no rendering, no DOM,
    // no wall clock, no unseeded randomness. See docs/ARCHITECTURE.md.
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'sim/ must not depend on rendering.' },
            {
              group: ['**/render/**', '**/input/**', '**/ui/**', '**/game/**'],
              message: 'sim/ must not import outer layers.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng from sim/core/rng.ts.' },
        { object: 'Date', property: 'now', message: 'The sim runs on ticks, never wall-clock time.' },
        { object: 'performance', property: 'now', message: 'The sim runs on ticks, never wall-clock time.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'sim/ must run without a DOM (tests, Web Workers).' },
        { name: 'document', message: 'sim/ must run without a DOM (tests, Web Workers).' },
      ],
    },
  },
  prettier,
);
