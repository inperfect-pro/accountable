import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Pagination } from "./Pagination";

test("shows nothing for an empty list", () => {
  const { container } = render(<Pagination page={1} pageSize={25} total={0} onPage={() => {}} />);
  expect(container).toBeEmptyDOMElement();
});

test("the first page can only go forward", async () => {
  const user = userEvent.setup();
  const onPage = vi.fn();
  render(<Pagination page={1} pageSize={25} total={1234} onPage={onPage} />);

  expect(screen.getByText("1–25 of 1,234")).toBeVisible();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Next" }));

  expect(onPage).toHaveBeenCalledWith(2);
});

test("the last page shows the rows left and can only go back", async () => {
  const user = userEvent.setup();
  const onPage = vi.fn();
  render(<Pagination page={50} pageSize={25} total={1234} onPage={onPage} />);

  expect(screen.getByText("1,226–1,234 of 1,234")).toBeVisible();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Previous" }));

  expect(onPage).toHaveBeenCalledWith(49);
});
