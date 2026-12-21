import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { useLastPageGuard, useListParams } from "./useListParams";

function atUrl(url: string) {
  return ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
}

const listAt = (url: string) => renderHook(() => useListParams("name"), { wrapper: atUrl(url) });

test("with nothing in the URL: no search, the default sort, ascending, page 1", () => {
  const { result } = listAt("/contacts");
  expect(result.current).toMatchObject({ q: "", sort: "name", order: "asc", page: 1 });
  expect(result.current.get("status")).toBeNull();
});

test("reads search, sort, order, page and filters from the URL", () => {
  const { result } = listAt("/contacts?q=nora&sort=email&order=desc&page=3&status=lead");
  expect(result.current).toMatchObject({ q: "nora", sort: "email", order: "desc", page: 3 });
  expect(result.current.get("status")).toBe("lead");
});

test("a page that isn't a number from 1 up is page 1, and an unknown order is ascending", () => {
  for (const page of ["abc", "0", "-4"]) {
    expect(listAt(`/contacts?page=${page}&order=sideways`).result.current).toMatchObject({ page: 1, order: "asc" });
  }
});

test("any change but turning the page starts again at page 1", () => {
  const { result } = listAt("/contacts?page=4");

  act(() => result.current.change({ q: "nora" }));

  expect(result.current).toMatchObject({ q: "nora", page: 1 });
  expect(result.current.get("page")).toBeNull();
});

test("turning the page keeps the rest, and page 1 is left out of the URL", () => {
  const { result } = listAt("/contacts?q=nora");

  act(() => result.current.change({ page: 2 }));
  expect(result.current).toMatchObject({ q: "nora", page: 2 });

  act(() => result.current.change({ page: 1 }));
  expect(result.current.get("page")).toBeNull();
});

test("an empty or null value takes the filter away", () => {
  const { result } = listAt("/contacts?q=nora&status=lead");

  act(() => result.current.change({ q: "", status: null }));

  expect(result.current.q).toBe("");
  expect(result.current.get("status")).toBeNull();
});

test("sorting by a column goes ascending, then descending, then ascending again", () => {
  const { result } = listAt("/contacts");

  act(() => result.current.sortBy("email"));
  expect(result.current).toMatchObject({ sort: "email", order: "asc" });

  act(() => result.current.sortBy("email"));
  expect(result.current).toMatchObject({ sort: "email", order: "desc" });

  act(() => result.current.sortBy("email"));
  expect(result.current).toMatchObject({ sort: "email", order: "asc" });
});

test("sorting by another column starts ascending", () => {
  const { result } = listAt("/contacts?sort=email&order=desc");

  act(() => result.current.sortBy("phone"));

  expect(result.current).toMatchObject({ sort: "phone", order: "asc" });
});

type Data = { items: unknown[]; total: number } | undefined;

function guard(data: Data, page: number, isPlaceholderData = false) {
  const change = vi.fn();
  renderHook(() => useLastPageGuard({ data, isPlaceholderData }, page, change));
  return change;
}

test("an empty page past the end goes back one page", () => {
  expect(guard({ items: [], total: 30 }, 3)).toHaveBeenCalledWith({ page: 2 });
});

test("a page with rows, an empty list, page 1 or no data yet stays where it is", () => {
  expect(guard({ items: [{}], total: 30 }, 2)).not.toHaveBeenCalled();
  expect(guard({ items: [], total: 0 }, 2)).not.toHaveBeenCalled();
  expect(guard({ items: [], total: 30 }, 1)).not.toHaveBeenCalled();
  expect(guard(undefined, 2)).not.toHaveBeenCalled();
});

test("the empty page still shown while the page before loads doesn't send it back again", () => {
  expect(guard({ items: [], total: 30 }, 2, true)).not.toHaveBeenCalled();
});
