import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { type Column, DataTable } from "./DataTable";
import type { Order } from "./useListParams";

type Row = { id: number; name: string; city: string; deals: number };

const rows: Row[] = [
  { id: 1, name: "Atlas Dental Group", city: "Denver", deals: 2 },
  { id: 2, name: "Lumen Energy", city: "Austin", deals: 0 },
];

const columns: Column<Row>[] = [
  { key: "name", title: "Name", cell: (row) => row.name },
  { key: "city", title: "City", cell: (row) => <button type="button">{row.city}</button> },
  { key: "deals", title: "Deals", numeric: true, cell: (row) => row.deals },
];

afterEach(() => vi.restoreAllMocks());

function renderTable(sort = "name", order: Order = "asc") {
  const handlers = { onSort: vi.fn(), onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  const user = userEvent.setup();
  render(<DataTable columns={columns} rows={rows} sort={sort} order={order} {...handlers} />);
  return { user, ...handlers };
}

const row = (name: string) => screen.getByRole("row", { name: new RegExp(name) });

test("shows a row for each record and a column for each field", () => {
  renderTable();
  expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
    "Name",
    "City",
    "Deals",
    "Actions",
  ]);
  expect(within(row("Atlas Dental Group")).getByText("Denver")).toBeVisible();
  expect(within(row("Lumen Energy")).getByText("0")).toBeVisible();
});

test("marks the column it is sorted by, and which way", () => {
  const { unmount } = render(
    <DataTable
      columns={columns}
      rows={rows}
      sort="city"
      order="desc"
      onSort={() => {}}
      onOpen={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
    />,
  );
  expect(screen.getByRole("columnheader", { name: "City" })).toHaveAttribute("aria-sort", "descending");
  expect(screen.getByRole("columnheader", { name: "Name" })).not.toHaveAttribute("aria-sort");
  unmount();

  renderTable("name", "asc");
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
});

test("clicking a header sorts by that column", async () => {
  const { user, onSort } = renderTable();
  await user.click(screen.getByRole("button", { name: "Deals" }));
  expect(onSort).toHaveBeenCalledWith("deals");
});

test("clicking a row opens its record", async () => {
  const { user, onOpen } = renderTable();
  await user.click(screen.getByText("Lumen Energy"));
  expect(onOpen).toHaveBeenCalledWith(rows[1]);
});

test("buttons in a row do their own thing instead of opening the record", async () => {
  const { user, onOpen, onEdit, onDelete } = renderTable();

  await user.click(screen.getByRole("button", { name: "Denver" }));
  await user.click(screen.getByRole("button", { name: "Edit Atlas Dental Group" }));
  await user.click(screen.getByRole("button", { name: "Delete Lumen Energy" }));

  expect(onEdit).toHaveBeenCalledWith(rows[0]);
  expect(onDelete).toHaveBeenCalledWith(rows[1]);
  expect(onOpen).not.toHaveBeenCalled();
});

test("selecting text in a row doesn't open the record", async () => {
  const { user, onOpen } = renderTable();
  vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "Atlas" } as Selection);

  await user.click(screen.getByText("Atlas Dental Group"));

  expect(onOpen).not.toHaveBeenCalled();
});
