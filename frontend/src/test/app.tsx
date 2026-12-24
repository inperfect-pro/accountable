import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { vi } from "vitest";
import { makeQueryClient } from "../queryClient";

export type Call = { method: string; path: string; search: URLSearchParams; body: unknown; token: string | null };

/** Answers one request: the body to send back, or a Response for anything unusual (an error, a 204). */
export type Handler = (call: Call) => unknown;

/**
 * Stands in for the server, at the network boundary. Each key is "METHOD /path" without `/api`
 * or the query string, such as "GET /deals/3". Returns every call made, in order.
 */
export function stubServer(routes: Record<string, Handler | object>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (input: string, options?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    const method = options?.method ?? "GET";
    const path = url.pathname.replace(/^\/api/, "");
    const body = typeof options?.body === "string" ? JSON.parse(options.body) : undefined;
    const token = new Headers(options?.headers).get("Authorization")?.replace("Bearer ", "") ?? null;
    const call = { method, path, search: url.searchParams, body, token };
    calls.push(call);
    const route = routes[`${method} ${path}`];
    if (route === undefined)
      return new Response(JSON.stringify({ errors: { form: `No stub for ${method} ${path}` } }), { status: 404 });
    const result = await (typeof route === "function" ? (route as Handler)(call) : route);
    if (result instanceof Response) return result;
    if (result === undefined) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(result), { status: method === "POST" ? 201 : 200 });
  });
  return calls;
}

/** A failed request, as the server sends it. */
export function failure(status: number, errors: Record<string, string>): Response {
  return new Response(JSON.stringify({ errors }), { status });
}

/** One page of a list, as the server sends it. */
export function page<Item>(items: Item[], total = items.length) {
  return { items, total, page: 1, page_size: 25 };
}

/**
 * Renders `ui` as the app would: with the real query client, a router at `path`, and the toaster.
 * Give `route` (such as "/deals/:id") when the component reads URL parameters.
 */
export function renderApp(ui: ReactNode, { path = "/", route }: { path?: string; route?: string } = {}) {
  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route ?? "*"} element={ui} />
          <Route path="*" element={<p>Somewhere else</p>} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { user, ...result };
}
