import { defineConfig, devices } from "@playwright/test";

const port = 3199;
const database = "postgres://english:english@localhost:5433/english_e2e";

export default defineConfig({
  testDir: "e2e",
  workers: 3,
  timeout: 30_000,
  use: { baseURL: `http://localhost:${port}`, channel: "chrome", trace: "retain-on-failure" },
  projects: [{ name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } }],
  webServer: [
    { command: "tsx e2e/ai-stub.ts", port: 3198 },
    {
      // Run `npm run build` first.
      command: `tsx e2e/prepare.ts && next start -p ${port}`,
      url: `http://localhost:${port}/login`,
      env: {
        DATABASE_URL: database,
        ANTHROPIC_BASE_URL: "http://127.0.0.1:3198",
        ANTHROPIC_API_KEY: "test",
      },
      timeout: 60_000,
    },
  ],
});
