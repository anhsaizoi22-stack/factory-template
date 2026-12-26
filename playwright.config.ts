import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env["VERIFY_PORT"] ?? 4173);
const chrome = process.env["CHROME_PATH"];
const use = chrome ? { launchOptions: { executablePath: chrome } } : {};

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure", ...use },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], ...use } },
    { name: "phone", use: { ...devices["Pixel 7"], ...use } },
  ],
  webServer: {
    command: "node dist/main.js",
    url: `http://127.0.0.1:${port}/healthz`,
    env: { PORT: String(port) },
    reuseExistingServer: false,
  },
});
