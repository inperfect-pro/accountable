import { useEffect } from "react";
import { useSearchParams } from "react-router";

export type Order = "asc" | "desc";

/** Search, sort, page and filters of a table, kept in the URL so refresh and back keep them. */
export function useListParams(defaultSort: string) {
  const [search, setSearch] = useSearchParams();

  function change(values: Record<string, string | number | null>) {
    setSearch(
      (previous) => {
        const next = new URLSearchParams(previous);
        // Anything but turning the page starts again at page 1.
        next.delete("page");
        for (const [name, value] of Object.entries(values)) {
          if (value === null || value === "" || (name === "page" && value === 1)) next.delete(name);
          else next.set(name, String(value));
        }
        return next;
      },
      { replace: true },
    );
  }

  const q = search.get("q") ?? "";
  const sort = search.get("sort") ?? defaultSort;
  const order: Order = search.get("order") === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number(search.get("page")) || 1);

  return {
    q,
    sort,
    order,
    page,
    get: (name: string) => search.get(name),
    change,
    sortBy: (column: string) =>
      change({ sort: column, order: column === sort && order === "asc" ? "desc" : null }),
  };
}

/** Deleting the last row of the last page leaves the page empty: go back one. */
export function useLastPageGuard(
  data: { items: unknown[]; total: number } | undefined,
  page: number,
  change: (values: Record<string, number>) => void,
) {
  useEffect(() => {
    if (data && data.items.length === 0 && data.total > 0 && page > 1) change({ page: page - 1 });
  }, [data, page, change]);
}
