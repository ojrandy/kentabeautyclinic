import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Removes test orders left in the development database by an interrupted run.
  globalTeardown: "./e2e/global-teardown.ts",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // Each browser renders the 3D showroom in software, which is heavy.
  workers: 2,
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    // Real GPU on a Mac. Elsewhere the 3D view renders in software, much slower.
    launchOptions:
      process.platform === "darwin"
        ? { args: ["--use-angle=metal", "--ignore-gpu-blocklist"] }
        : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && npm run start",
    // Built as a staging copy: the new home page's preview address answers,
    // robots keep the whole copy out, and email is never live.
    env: { APP_ENV: "preview" },
    url: "http://localhost:3000/en",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
