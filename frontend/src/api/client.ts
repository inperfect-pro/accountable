import { offline, renew, session, signOut } from "../auth/session";

export type FieldErrors = Record<string, string>;

export type Page<Item> = { items: Item[]; total: number; page: number; page_size: number };

export type Params = Record<string, string | number | undefined | null>;

export class ApiError extends Error {
  readonly status: number;
  readonly errors: FieldErrors;

  constructor(status: number, errors: FieldErrors) {
    super(errors.form ?? Object.values(errors)[0] ?? "Something went wrong. Try again.");
    this.status = status;
    this.errors = errors;
  }
}

async function send(method: string, path: string, body: unknown, token: string | undefined): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      // The token goes to this server only, never on to another address.
      redirect: "error",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { form: "Can't reach the server. Check that the app is running, then try again." });
  }
}

async function request<Result>(method: string, path: string, body?: unknown): Promise<Result> {
  const { account } = session();
  let response = await send(method, path, body, account?.token);
  if (response.status === 401 && account) {
    const renewed = await renew(account.token).catch(() => {
      throw new ApiError(0, { form: offline });
    });
    // Someone else may have signed in meanwhile: this request isn't theirs.
    if (renewed && session().account?.id === account.id) {
      response = await send(method, path, body, renewed);
      // The answer can come after that session is over, and must not end the next one.
      if (response.status === 401 && session().account?.token === renewed) await signOut(true);
    }
  }
  if (response.status === 204) return undefined as Result;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.errors ?? {});
  return data as Result;
}

function query(params: Params = {}): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(name, String(value));
  }
  const text = search.toString();
  return text && `?${text}`;
}

export const api = {
  get: <Result>(path: string, params?: Params) => request<Result>("GET", path + query(params)),
  post: <Result>(path: string, body: unknown) => request<Result>("POST", path, body),
  patch: <Result>(path: string, body: unknown) => request<Result>("PATCH", path, body),
  delete: (path: string, version: number) => request<void>("DELETE", path + query({ version })),
};

export type Revision = { version: number; created_by: string; updated_by: string; created_at: string };

/** What to say when an action outside a form fails: there is no form to load the latest version into. */
export function actionError(error: Error) {
  return error instanceof ApiError && error.status === 409
    ? "This record has changed. Refresh the page and try again."
    : error.message;
}
