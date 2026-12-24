import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { failure, stubServer } from "../test/app";
import { MAYA, TOM } from "../test/records";
import { granted, openTab, refused, samples, signedInTab, signInRoutes } from "../test/signIn";

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a new browser is signed out, and knows the sample teammates", async () => {
  stubServer(signInRoutes);
  const tab = await openTab();
  await tab.connect();

  await vi.waitFor(() => expect(tab.session().ready).toBe(true));
  expect(tab.session()).toMatchObject({ account: undefined, samples });
  expect(tab.session().ended).toBeFalsy();
});

test("signing in tells the listeners who it is, and a refresh keeps them signed in", async () => {
  stubServer(signInRoutes);
  const tab = await openTab();
  const listener = vi.fn();
  const forget = tab.subscribe(listener);
  await tab.connect();

  expect(await tab.signIn(` ${MAYA} `, samples.password)).toBeUndefined();

  expect(tab.session().account).toEqual({ id: "maya", email: MAYA, token: "token-1" });
  expect(listener).toHaveBeenCalled();
  forget();

  const refreshed = await openTab();
  await refreshed.connect();
  await vi.waitFor(() => expect(refreshed.session().account?.email).toBe(MAYA));
});

test("a wrong password, too many tries and an unreachable service each say so", async () => {
  const answers = { token: refused() };
  stubServer({ ...signInRoutes, "POST /auth/v1/token": () => answers.token });
  const tab = await openTab();
  expect(await tab.signIn(MAYA, "wrong")).toBe(tab.offline);
  await tab.connect();

  expect(await tab.signIn(MAYA, "wrong")).toBe("That email and password don't match. Try again.");
  answers.token = new Response(JSON.stringify({ code: "over_request_rate_limit" }), { status: 429 });
  expect(await tab.signIn(MAYA, "wrong")).toBe("Too many tries. Wait a few minutes, then try again.");
  answers.token = new Response("", { status: 503 });
  expect(await tab.signIn(MAYA, samples.password)).toBe(tab.offline);
  expect(tab.session().account).toBeUndefined();
});

test("when the settings can't be loaded, it says so and can try again", async () => {
  stubServer({ "GET /config.json": failure(503, {}) });
  const tab = await openTab();
  await tab.connect();
  expect(tab.session().offline).toBe(true);

  stubServer(signInRoutes);
  await tab.connect();
  await vi.waitFor(() => expect(tab.session()).toMatchObject({ ready: true, account: undefined }));
  expect(tab.session().offline).toBeUndefined();
});

test("the shared app signs in at its Supabase project, with the publishable key", async () => {
  const asked: { url: string; key: string | null }[] = [];
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    if (url === "/config.json") return new Response(JSON.stringify({ url: "https://team.supabase.co", key: "public" }));
    asked.push({ url, key: new Headers(options?.headers).get("apikey") });
    return new Response(JSON.stringify(granted()));
  });
  const tab = await openTab();
  await tab.connect();
  await tab.signIn(MAYA, "a password");

  expect(asked).toEqual([{ url: "https://team.supabase.co/auth/v1/token?grant_type=password", key: "public" }]);
  expect(tab.session().samples).toBeUndefined();
});

test("signing out ends the session here and in every other tab", async () => {
  const { tab } = await signedInTab();
  const other = await openTab();
  await other.connect();
  await vi.waitFor(() => expect(other.session().account).toBeDefined());

  await tab.signOut();

  expect(tab.session()).toMatchObject({ ready: true, account: undefined });
  expect(tab.session().ended).toBeFalsy();
  await vi.waitFor(() => expect(other.session().account).toBeUndefined());
  const later = await openTab();
  await later.connect();
  await vi.waitFor(() => expect(later.session().ready).toBe(true));
  expect(later.session().account).toBeUndefined();
});

test("signing out works without a connection", async () => {
  const { tab } = await signedInTab();
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });

  await tab.signOut();

  expect(tab.session().account).toBeUndefined();
  expect(localStorage.getItem("accountable-local")).toBeNull();
});

test("a stored session that can't be renewed any more ends, and says so", async () => {
  const old = { ...granted(), expires_at: Math.floor(Date.now() / 1000) - 60 };
  localStorage.setItem("accountable-local", JSON.stringify(old));
  stubServer({ ...signInRoutes, "POST /auth/v1/token": refused });
  const tab = await openTab();
  await tab.connect();

  await vi.waitFor(() => expect(tab.session()).toMatchObject({ ready: true, account: undefined, ended: true }));
});

/** A tab that opens with a session that ran out, while the sign-in service can't be reached. */
async function offlineTab() {
  const old = { ...granted("token-old"), expires_at: Math.floor(Date.now() / 1000) - 60 };
  localStorage.setItem("accountable-local", JSON.stringify(old));
  stubServer({
    ...signInRoutes,
    "POST /auth/v1/token": () => {
      throw new TypeError("Failed to fetch");
    },
  });
  vi.useFakeTimers();
  const tab = await openTab();
  const states: ReturnType<typeof tab.session>[] = [];
  tab.subscribe(() => states.push(tab.session()));
  await tab.connect();
  // The sign-in library tries again for half a minute first.
  await vi.advanceTimersByTimeAsync(40_000);
  return { tab, states };
}

test("when a stored session can't be renewed for want of a connection, it says so and can try again", async () => {
  const { tab, states } = await offlineTab();
  expect(states).toEqual([{ offline: true, samples }]);

  stubServer(signInRoutes);
  await tab.connect();
  await vi.advanceTimersByTimeAsync(1_000);

  expect(tab.session()).toMatchObject({ ready: true, account: { email: MAYA, token: "token-1" }, samples });
  expect(tab.session().offline).toBeUndefined();
});

test("a stored session comes back by itself once the sign-in service can be reached", async () => {
  const { tab } = await offlineTab();
  stubServer(signInRoutes);

  await vi.advanceTimersByTimeAsync(120_000);

  expect(tab.session()).toMatchObject({ ready: true, account: { email: MAYA }, samples });
  expect(tab.session().offline).toBeUndefined();
});

test("a request with a token that ran out renews it and goes again, once for several requests", async () => {
  let token = "token-1";
  const { tab, calls } = await signedInTab({
    "GET /deals": (call: { token: string | null }) =>
      call.token === "token-2" ? { items: [] } : failure(401, { form: "Sign in to continue." }),
    "POST /auth/v1/token": () => {
      const answer = granted(token);
      token = "token-2";
      return answer;
    },
  });

  await expect(Promise.all([tab.api.get("/deals"), tab.api.get("/deals")])).resolves.toEqual([
    { items: [] },
    { items: [] },
  ]);

  expect(tab.session().account?.token).toBe("token-2");
  // One to sign in and one to renew.
  expect(calls.filter((call) => call.path === "/auth/v1/token")).toHaveLength(2);
});

test("a request that was sent as one person is never sent again as the next", async () => {
  const { tab, calls } = await signedInTab({
    "POST /auth/v1/token": ({ body }: { body: unknown }) =>
      (body as { email: string }).email === TOM ? granted("token-tom", TOM, "tom") : granted(),
    "POST /deals": async () => {
      // Meanwhile Maya signs out and Tom signs in.
      await tab.signOut();
      await tab.signIn(TOM, samples.password);
      return failure(401, { form: "Sign in to continue." });
    },
  });

  await expect(tab.api.post("/deals", { name: "Maya's" })).rejects.toMatchObject({ status: 401 });

  expect(calls.filter((call) => call.path === "/deals").map((call) => call.token)).toEqual(["token-1"]);
  expect(tab.session().account?.email).toBe(TOM);
});

/** What the sign-in service grants: Tom his own session, and Maya a first token and then a renewed one. */
const grantedTo = (body: unknown) => {
  if ((body as { email?: string }).email === TOM) return granted("token-tom", TOM, "tom");
  return granted((body as { email?: string }).email ? "token-1" : "token-2");
};

test("a request refused again only after someone else has signed in leaves them signed in", async () => {
  const { tab } = await signedInTab({
    "POST /auth/v1/token": ({ body }: { body: unknown }) => grantedTo(body),
    "GET /deals": async ({ token }: { token: string | null }) => {
      if (token === "token-2") {
        await tab.signOut();
        await tab.signIn(TOM, samples.password);
      }
      return failure(401, { form: "Sign in to continue." });
    },
  });

  await expect(tab.api.get("/deals")).rejects.toMatchObject({ status: 401 });

  expect(tab.session().account?.email).toBe(TOM);
});

test("a renewal refused only after someone else has signed in leaves them signed in", async () => {
  const { tab, calls } = await signedInTab({
    "POST /auth/v1/token": async ({ body }: { body: unknown }) => {
      if ("email" in (body as object)) return grantedTo(body);
      await tab.signOut();
      await tab.signIn(TOM, samples.password);
      return refused();
    },
    "GET /deals": () => failure(401, { form: "Sign in to continue." }),
  });

  await expect(tab.api.get("/deals")).rejects.toMatchObject({ status: 401 });

  expect(tab.session().account?.email).toBe(TOM);
  expect(calls.filter((call) => call.path === "/deals")).toHaveLength(1);
});

test("a token that is still refused after it was renewed ends the session", async () => {
  const { tab } = await signedInTab({ "GET /deals": () => failure(401, { form: "Sign in to continue." }) });

  await expect(tab.api.get("/deals")).rejects.toMatchObject({ status: 401 });

  expect(tab.session()).toMatchObject({ account: undefined, ended: true, samples });
});

test("a token that can't be renewed ends the session", async () => {
  let first = true;
  const { tab } = await signedInTab({
    "GET /deals": () => failure(401, { form: "Sign in to continue." }),
    "POST /auth/v1/token": () => {
      if (!first) return refused();
      first = false;
      return granted();
    },
  });

  await expect(tab.api.get("/deals")).rejects.toMatchObject({ status: 401 });

  expect(tab.session()).toMatchObject({ account: undefined, ended: true });
});

test("when the token can't be renewed for want of a connection, the person stays signed in", async () => {
  const { tab } = await signedInTab();
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.startsWith("/api")) return failure(401, { form: "Sign in to continue." });
    throw new TypeError("Failed to fetch");
  });

  vi.useFakeTimers();
  const failed = expect(tab.api.get("/deals")).rejects.toMatchObject({ status: 0, message: tab.offline });
  // The sign-in library tries again for half a minute first.
  await vi.advanceTimersByTimeAsync(60_000);
  await failed;

  expect(tab.session().account?.email).toBe(MAYA);
});
