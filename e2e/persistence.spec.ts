import type { APIRequestContext } from "@playwright/test";
import { AS_MAYA, expect, resetData, test } from "./fixtures";
import { OWN_APP, OWN_DATABASE_URL, start, stop } from "./server";

// Data is kept when the app restarts, and the seed command starts it over.
const API = `${OWN_APP}/api`;

test.use({ extraHTTPHeaders: AS_MAYA });

const total = async (request: APIRequestContext, path: string) =>
  (await (await request.get(`${API}/${path}`)).json()).total;

test.beforeAll(() => resetData({ databaseUrl: OWN_DATABASE_URL }));
test.afterEach(({ request }) => stop(request));

test("records are kept across a restart, and the seed command resets them", async ({ request }) => {
  await start(request);
  const name = "Restart Proof Ltd";
  expect((await request.post(`${API}/organizations`, { data: { name } })).status()).toBe(201);

  await stop(request);
  await start(request);
  expect(await total(request, "organizations?q=Restart+Proof")).toBe(1);

  resetData({ databaseUrl: OWN_DATABASE_URL });

  expect(await total(request, "organizations?q=Restart+Proof")).toBe(0);
  expect(await total(request, "organizations")).toBe(17);
  expect(await total(request, "contacts")).toBe(45);
  expect(await total(request, "deals")).toBe(40);
});
