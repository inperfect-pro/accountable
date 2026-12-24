import { type AuthChangeEvent, GoTrueClient, isAuthRetryableFetchError, type Session } from "@supabase/auth-js";

export type Samples = { teammates: string[]; password: string };
type Config = Samples | { url: string; key: string };
type Account = { id: string; email: string; token: string };
type State = { account?: Account; samples?: Samples; ended?: boolean; ready?: boolean; offline?: boolean };
export const offline = "Can't reach the sign-in service. Check your connection and try again.";
const wrong = "That email and password don't match. Try again.";
const tooMany = "Too many tries. Wait a few minutes, then try again.";

let state: State = {};
let client: GoTrueClient | undefined;
let starting: Promise<void> | undefined;
let signingOut = false;
const listeners = new Set<() => void>();

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const session = () => state;

function publish(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function changed(event: AuthChangeEvent, value: Session | null) {
  const account = value?.user.email
    ? { id: value.user.id, email: value.user.email, token: value.access_token }
    : undefined;
  // Signed out without being asked to here: the session couldn't be renewed, or another tab signed out.
  const lost = event === "SIGNED_OUT" && !signingOut;
  publish({ ready: true, account, samples: state.samples, ended: !account && (lost || state.ended) });
}

function unreachable() {
  starting = undefined;
  publish({ offline: true, samples: state.samples });
}

async function start() {
  try {
    const response = await fetch("/config.json", { redirect: "error" });
    if (!response.ok) throw new Error(offline);
    const config: Config = await response.json();
    if ("teammates" in config) state = { samples: config };
    const storageKey = "key" in config ? "accountable-session" : "accountable-local";
    // A new one tries again at once. The old one would wait a minute after a failure.
    await client?.dispose();
    client = new GoTrueClient({
      url: ("url" in config ? config.url : location.origin) + "/auth/v1",
      headers: "key" in config ? { apikey: config.key } : {},
      storageKey,
      detectSessionInUrl: false,
    });
    client.onAuthStateChange((event, value) => {
      // A session that is over is removed. One that is still stored only couldn't be renewed, for want of a connection.
      if (event === "INITIAL_SESSION" && !value && localStorage.getItem(storageKey)) unreachable();
      else changed(event, value);
    });
  } catch {
    unreachable();
  }
}

export function connect() {
  starting ??= start();
  return starting;
}

/** Returns what went wrong, or nothing once the person is signed in. */
export async function signIn(email: string, password: string): Promise<string | undefined> {
  if (!client) return offline;
  try {
    const { error } = await client.signInWithPassword({ email: email.trim(), password });
    if (error?.status === 429) return tooMany;
    if (error) return error.status === 400 || error.status === 401 ? wrong : offline;
  } catch {
    return offline;
  }
}

export async function signOut(ended = false) {
  publish({ ready: true, account: undefined, samples: state.samples, ended });
  signingOut = true;
  try {
    await client?.signOut({ scope: "local" });
  } finally {
    signingOut = false;
  }
}

/**
 * A new token in place of one that the server refused, which may only have run out while the
 * computer slept. Undefined when the session is over, and an error when it can't be asked for.
 */
export async function renew(token: string): Promise<string | undefined> {
  if (state.account?.token === token) {
    const { error } = await client!.refreshSession();
    if (isAuthRetryableFetchError(error)) throw new Error(offline);
    // Someone else may have signed in while it was asked for: their session goes on.
    if (error && state.account?.token === token) await signOut(true);
  }
  // Otherwise another request has renewed it already, or the person has signed out.
  return state.account?.token;
}
