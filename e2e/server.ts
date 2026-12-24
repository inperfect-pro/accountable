import { type ChildProcess, spawn } from "node:child_process";
import { type APIRequestContext, expect } from "@playwright/test";

// A second app of its own, for the tests that restart it.
const PORT = 8098;
export const OWN_APP = `http://localhost:${PORT}`;
export const OWN_DATABASE_URL = "postgresql://postgres:local@127.0.0.1:5433/persistence";

let server: ChildProcess | undefined;

export async function start(request: APIRequestContext) {
  server = spawn("java", ["-jar", "backend/build/libs/accountable.jar", `--server.port=${PORT}`], {
    env: { ...process.env, SPRING_PROFILES_ACTIVE: "local", DATABASE_URL: OWN_DATABASE_URL },
    stdio: "ignore",
  });
  await expect.poll(() => isUp(request), { timeout: 20_000 }).toBe(true);
}

export async function stop(request: APIRequestContext) {
  if (!server) return;
  const exited = new Promise((resolve) => server!.once("exit", resolve));
  server.kill();
  await exited;
  server = undefined;
  await expect.poll(() => isUp(request)).toBe(false);
}

const isUp = (request: APIRequestContext) =>
  request.get(`${OWN_APP}/health`).then(
    (response) => response.ok(),
    () => false,
  );
