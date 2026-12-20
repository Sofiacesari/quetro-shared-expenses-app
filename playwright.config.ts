import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests of the main flows on a phone-sized screen, against a running app connected to
 * the dev database (never prod). Start the app first (`npm run build && npm start`), then
 * `npm run e2e`. Each run signs up fresh test users (e2e-…@quetro.test); remove them afterwards
 * with supabase/admin/e2e-cleanup.sql.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["iPhone 13"],
    browserName: "chromium",
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
  },
});
