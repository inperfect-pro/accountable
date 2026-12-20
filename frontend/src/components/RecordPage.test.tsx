import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { PanelPages, usePanelPage } from "./RecordPage";

const rows = (total: number, page: number) => ({ total, page, page_size: 25 });

/** A panel's list of `total` rows, which serves whichever page is asked for. */
function List({ record, total }: { record: number; total: number }) {
  const [page, setPage] = usePanelPage(record);
  return (
    <>
      <p>page {page}</p>
      <PanelPages data={rows(total, page)} onPage={setPage} />
    </>
  );
}

test("a list that fits on one page has no page controls", () => {
  render(<PanelPages data={rows(25, 1)} onPage={() => {}} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("a longer list pages through every row", async () => {
  const user = userEvent.setup();
  render(<List record={1} total={30} />);
  expect(screen.getByText("1–25 of 30")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Next" }));

  expect(screen.getByText("page 2")).toBeVisible();
  expect(screen.getByText("26–30 of 30")).toBeVisible();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("opening another record starts again at page 1", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<List record={1} total={30} />);
  await user.click(screen.getByRole("button", { name: "Next" }));

  rerender(<List record={2} total={30} />);

  expect(screen.getByText("page 1")).toBeVisible();
});
