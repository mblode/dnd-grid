import { defineConfig, devices } from "@playwright/test";

// Browser tests for the grid's drag, resize and keyboard behaviour, run
// against the example pages. Build the packages first (`npm run build`),
// then `npm run test:e2e --workspace=web`.
const PORT = 3123;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: false,
  retries: 0,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}/dnd-grid`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
