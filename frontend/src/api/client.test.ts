import { afterEach, expect, test, vi } from "vitest";
import { failure, stubServer } from "../test/app";
import { signedInTab } from "../test/signIn";
import { actionError, api, ApiError } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a get sends the given parameters and leaves out empty ones", async () => {
  const calls = stubServer({ "GET /deals": { items: [] } });

  await expect(api.get("/deals", { q: "atlas", page: 2, sort: "", stage: null, order: undefined })).resolves.toEqual({
    items: [],
  });

  expect(calls).toHaveLength(1);
  expect(Object.fromEntries(calls[0].search)).toEqual({ q: "atlas", page: "2" });
});

test("a get without parameters adds no query string", async () => {
  const seen: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    seen.push(url);
    return new Response("[]", { status: 200 });
  });

  await api.get("/deals", {});

  expect(seen).toEqual(["/api/deals"]);
});

test("post and patch send JSON, and delete sends no body", async () => {
  const requests: { url: string; options?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    requests.push({ url, options });
    if (options?.method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ id: 3 }), { status: options?.method === "POST" ? 201 : 200 });
  });

  await expect(api.post("/deals", { name: "Renewal" })).resolves.toEqual({ id: 3 });
  await expect(api.patch("/deals/3", { stage: "won" })).resolves.toEqual({ id: 3 });
  await expect(api.delete("/deals/3", 2)).resolves.toBeUndefined();

  expect(requests.map(({ url, options }) => [options?.method, url, options?.body])).toEqual([
    ["POST", "/api/deals", '{"name":"Renewal"}'],
    ["PATCH", "/api/deals/3", '{"stage":"won"}'],
    ["DELETE", "/api/deals/3?version=2", undefined],
  ]);
  expect(requests[0].options?.headers).toEqual({ "Content-Type": "application/json" });
  expect(requests[2].options?.headers).toEqual({});
});

test("a server that can't be reached says so", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });

  const error = await api.get("/deals").catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 0,
    message: "Can't reach the server. Check that the app is running, then try again.",
  });
});

test("a failure carries the form error as its message, and every field error", async () => {
  stubServer({ "PATCH /deals/3": failure(404, { form: "This deal no longer exists." }) });

  const error = await api.patch("/deals/3", { stage: "won" }).catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 404,
    message: "This deal no longer exists.",
    errors: { form: "This deal no longer exists." },
  });
});

test("without a form error, the first field error is the message", async () => {
  stubServer({
    "POST /deals": failure(422, { name: "This field is required.", close_date: "Enter a date." }),
  });

  const error = await api.post("/deals", {}).catch((caught: unknown) => caught);

  expect(error).toMatchObject({ status: 422, message: "This field is required." });
  expect((error as ApiError).errors).toEqual({ name: "This field is required.", close_date: "Enter a date." });
});

test("a failure without a readable body still says something went wrong", async () => {
  vi.stubGlobal("fetch", async () => new Response("<h1>Bad gateway</h1>", { status: 502 }));

  const error = await api.get("/deals").catch((caught: unknown) => caught);

  expect(error).toMatchObject({ status: 502, message: "Something went wrong. Try again.", errors: {} });
});

test("a failure whose body names no errors still says something went wrong", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ detail: "Oops" }), { status: 500 }));

  const error = await api.get("/deals").catch((caught: unknown) => caught);

  expect(error).toMatchObject({ status: 500, message: "Something went wrong. Try again.", errors: {} });
});

test("the token goes with every request, to this server only", async () => {
  const { tab } = await signedInTab();
  const requests: { url: string; options?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    requests.push({ url, options });
    return new Response("{}");
  });

  await tab.api.get("/deals");
  await tab.api.post("/deals", {});
  await tab.api.patch("/deals/3", {});
  await tab.api.delete("/deals/3", 1);

  for (const { url, options } of requests) {
    expect(url).toMatch(/^\/api\//);
    expect(new Headers(options?.headers).get("Authorization")).toBe("Bearer token-1");
    // Never sent on to wherever the server might point.
    expect(options?.redirect).toBe("error");
  }
  expect(requests).toHaveLength(4);
});

test("an action refused because the record changed asks for a refresh, and any other failure says why", () => {
  expect(actionError(new ApiError(409, { form: "Load the latest version." }))).toBe(
    "This record has changed. Refresh the page and try again.",
  );
  expect(actionError(new ApiError(404, { form: "This deal no longer exists." }))).toBe("This deal no longer exists.");
});
