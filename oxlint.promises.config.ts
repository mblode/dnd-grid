import { defineConfig } from "oxlint";

// Type-aware lint for one failure this repo has had: an unawaited promise in a
// test. fast-check 5's `fc.assert` returns a promise, so a property test that
// does not await it passes even when the property fails. Kept apart from
// oxlint.config.ts because `typeAware` there wakes ~700 dormant violations of
// other type-aware preset rules.
// Fix a report by awaiting the call, or prefix it with `void` when
// fire-and-forget is intended.
export default defineConfig({
  // Every category off: this config runs the one rule below and nothing else.
  categories: {
    correctness: "off",
    nursery: "off",
    pedantic: "off",
    perf: "off",
    restriction: "off",
    style: "off",
    suspicious: "off",
  },
  ignorePatterns: ["**/dist/**", "**/.next/**", "**/registry/**"],
  options: { typeAware: true },
  plugins: ["typescript"],
  rules: {
    "typescript/no-floating-promises": [
      "error",
      {
        // node:test registers describe/it synchronously; their promises are
        // tracked by the runner.
        allowForKnownSafeCalls: [
          { from: "package", name: ["describe", "it"], package: "node:test" },
        ],
      },
    ],
  },
});
