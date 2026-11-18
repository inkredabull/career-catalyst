import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./__tests__/setup.ts'],
    // esbuild's native binary (used by bundle-freshness.test.ts) doesn't
    // play well with vitest's default worker_threads pool in this
    // environment — run test files as child processes instead.
    pool: 'forks',
  },
});
