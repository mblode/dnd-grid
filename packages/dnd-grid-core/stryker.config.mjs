// Mutation testing: `npm run test:mutation --workspace=@dnd-grid/core`.
// Slow (minutes), so it runs on demand, not in CI.
export default {
  concurrency: 2,
  coverageAnalysis: "perTest",
  mutate: [
    "lib/layout-engine.ts",
    "lib/utils.ts",
    "lib/compactors.ts",
    "lib/extras/fast-vertical-compactor.ts",
    "lib/extras/fast-horizontal-compactor.ts",
  ],
  reporters: ["clear-text", "progress", "json"],
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  tempDirName: ".stryker-tmp",
  testRunner: "vitest",
  // The termination test measures time, not results, and is slow per mutant.
  vitest: { configFile: "vitest.stryker.config.ts" },
};
