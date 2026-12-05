import { defineConfig } from 'vitest/config';

// Unit and integration tests. `npm test` writes test-results/unit.json and
// coverage/coverage-summary.json, which the workshop dashboard reads.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    reporters: ['default', 'json'],
    outputFile: { json: 'test-results/unit.json' },
    testTimeout: 15_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts', 'client/src/**/*.ts'],
      exclude: ['**/*.d.ts'],
      reporter: ['json-summary', 'text'],
      reportsDirectory: 'coverage',
      // The project-wide floor (Testing Posture). Never lowered to make a run pass.
      thresholds: { lines: 80 },
    },
  },
});
