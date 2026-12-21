import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Segmented } from "./Segmented";

const options = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

test("shows which option is chosen, and reports another one when it is clicked", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Segmented label="Show" options={options} value="open" onChange={onChange} />);
  const group = screen.getByRole("group", { name: "Show" });

  expect(within(group).getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true");
  expect(within(group).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

  await user.click(within(group).getByRole("button", { name: "Closed" }));

  expect(onChange).toHaveBeenCalledWith("closed");
});
