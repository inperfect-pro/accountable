import { defineConfig } from "@playwright/test";
import { API_PORT, E2E_DATABASE_URL, WEB_PORT } from "./e2e/settings";

export default defineConfig({
  testDir: "e2e",
  // A stray test.only would skip the other tests and still pass.
  forbidOnly: true,
  // One worker: the specs share one database.
  workers: 1,
  // On CI, also write an HTML report (with traces of failed tests) for the workflow to upload.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "app", testIgnore: "speed.spec.ts" },
    { name: "large", testMatch: "speed.spec.ts", dependencies: ["app"] },
  ],
  webServer: [
    {
      name: "api",
      // Servers start before any global setup, so the sample data is loaded here. The frontend is built
      // first, to be in the jar for `built-app.spec.ts`: the jar can't change while it runs.
      command: `npm run build --workspace frontend && npm run seed && java -jar backend/build/libs/accountable.jar --server.port=${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/health`,
      env: { SPRING_PROFILES_ACTIVE: "local", DATABASE_URL: E2E_DATABASE_URL },
      reuseExistingServer: false,
      // Long enough to build the backend the first time.
      timeout: 180_000,
    },
    {
      name: "web",
      // --bypass-lock: Vite allows one dev server a project, and the tests must run beside `npm run dev`.
      command: `npm run dev --workspace frontend -- --port ${WEB_PORT} --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
