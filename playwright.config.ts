import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3217";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30000,
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3217",
    url: baseURL,
    env: { GEMINI_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
