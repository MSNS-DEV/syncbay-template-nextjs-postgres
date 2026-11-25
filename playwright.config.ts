import { defineConfig, devices } from "@playwright/test";

// E2E tests run against an already running stack (docker compose up) at BASE_URL.
const baseURL = process.env.BASE_URL ?? `http://localhost:${process.env.APP_PORT ?? "3000"}`;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],
});
