import { type ChildProcess, spawn } from "node:child_process";
import type { APIRequestContext } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";

// Data is kept when the app restarts, and the seed command starts it over.
const PORT = 8098;
const API = `http://127.0.0.1:${PORT}/api`;
const DATABASE_URL = "sqlite:///backend/data/e2e-persistence.db";

let server: ChildProcess | undefined;

async function start(request: APIRequestContext) {
  server = spawn("uv", ["run", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(PORT)], {
    env: { ...process.env, DATABASE_URL },
    stdio: "ignore",
  });
  await expect.poll(() => isUp(request), { timeout: 20_000 }).toBe(true);
}

async function stop(request: APIRequestContext) {
  if (!server) return;
  const exited = new Promise((resolve) => server!.once("exit", resolve));
  server.kill();
  await exited;
  server = undefined;
  await expect.poll(() => isUp(request)).toBe(false);
}

const isUp = (request: APIRequestContext) =>
  request.get(`${API}/health`).then(
    (response) => response.ok(),
    () => false,
  );

const total = async (request: APIRequestContext, path: string) =>
  (await (await request.get(`${API}/${path}`)).json()).total;

test.beforeAll(() => resetData({ databaseUrl: DATABASE_URL }));
test.afterEach(({ request }) => stop(request));

test("records are kept across a restart, and the seed command resets them", async ({ request }) => {
  await start(request);
  const name = "Restart Proof Ltd";
  expect((await request.post(`${API}/organizations`, { data: { name } })).status()).toBe(201);

  await stop(request);
  await start(request);
  expect(await total(request, "organizations?q=Restart+Proof")).toBe(1);

  resetData({ databaseUrl: DATABASE_URL });

  expect(await total(request, "organizations?q=Restart+Proof")).toBe(0);
  expect(await total(request, "organizations")).toBe(17);
  expect(await total(request, "contacts")).toBe(45);
  expect(await total(request, "deals")).toBe(40);
});
