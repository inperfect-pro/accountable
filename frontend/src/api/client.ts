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

async function request<Result>(method: string, path: string, body?: unknown): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { form: "Can't reach the server. Check that the app is running, then try again." });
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
  delete: (path: string) => request<void>("DELETE", path),
};
