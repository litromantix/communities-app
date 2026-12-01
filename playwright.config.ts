import { defineConfig, devices } from "@playwright/test";

// Set this to check an existing deployment without starting a local server.
const deployedBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: deployedBaseURL || "http://localhost:3210",
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
  ],
  webServer: deployedBaseURL ? undefined : {
    command: "npm run start -- -p 3210",
    env: { SUPPORT_EMAIL: process.env.SUPPORT_EMAIL || "support@example.test" },
    url: "http://localhost:3210/login",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
