import { vi } from "vitest";
import { type Handler, stubServer } from "./app";
import { MAYA } from "./records";

export const samples = { teammates: [MAYA], password: "sample teammate" };

/** What the sign-in service answers to a right password or a good refresh token. */
export const granted = (token = "token-1", email = MAYA, id = "maya") => ({
  access_token: token,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: `refresh-${token}`,
  user: { id, email, aud: "authenticated" },
});

/** A refused sign-in or renewal, as the sign-in service sends it. */
export const refused = () =>
  new Response(JSON.stringify({ code: "invalid_credentials", message: "Invalid credentials" }), { status: 400 });

export const signInRoutes = {
  "GET /config.json": samples,
  "POST /auth/v1/token": () => granted(),
  "POST /auth/v1/logout": () => undefined,
};

/** The sign-in code as one browser tab loads it. The tabs share what the browser has stored. */
export async function openTab() {
  vi.resetModules();
  const session = await import("../auth/session");
  const { api } = await import("../api/client");
  return { ...session, api };
}

/** A tab where Maya has signed in, with the server answering `routes` too. */
export async function signedInTab(routes: Record<string, Handler | object> = {}) {
  const calls = stubServer({ ...signInRoutes, ...routes });
  const tab = await openTab();
  await tab.connect();
  await tab.signIn(MAYA, samples.password);
  return { tab, calls };
}
