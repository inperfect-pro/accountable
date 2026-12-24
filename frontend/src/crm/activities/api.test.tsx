import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { makeQueryClient } from "../../queryClient";
import { stubServer } from "../../test/app";
import { recordPath, useSaveActivity, useTimeline } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={makeQueryClient()}>{children}</QueryClientProvider>;
}

const data = {
  deal_id: 3,
  type: "call" as const,
  description: "Talked through the terms",
  happened_at: "2026-06-15T09:30:00.000Z",
  follow_up_date: "2026-06-22",
};

test("a new activity is posted with its contact or deal", async () => {
  const calls = stubServer({ "POST /activities": ({ body }) => ({ id: 20, ...(body as object) }) });
  const { result } = renderHook(() => useSaveActivity(), { wrapper });

  await result.current.mutateAsync(data);

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
    { method: "POST", path: "/activities", body: data },
  ]);
});

test("an edited activity sends only its own details: it stays with its contact or deal", async () => {
  const calls = stubServer({ "PATCH /activities/20": { id: 20 } });
  const { result } = renderHook(() => useSaveActivity(20, 3), { wrapper });

  await result.current.mutateAsync(data);

  expect(calls[0]).toMatchObject({ method: "PATCH", path: "/activities/20" });
  expect(calls[0].body).toEqual({
    type: "call",
    description: "Talked through the terms",
    happened_at: "2026-06-15T09:30:00.000Z",
    follow_up_date: "2026-06-22",
    version: 3,
  });
});

test("a record's timeline is fetched from its own section", async () => {
  stubServer({ "GET /organizations/1/timeline": [] });
  const { result } = renderHook(() => useTimeline("organizations", 1), { wrapper });

  await waitFor(() => expect(result.current.data).toEqual([]));
});

test("a record's path is its kind and id", () => {
  expect(recordPath({ kind: "contact", id: 7, name: "Nora Quinn", organization_name: null })).toBe("/contacts/7");
  expect(recordPath({ kind: "deal", id: 3, name: "Renewal", organization_name: null })).toBe("/deals/3");
});
