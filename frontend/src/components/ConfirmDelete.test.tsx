import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ConfirmDelete } from "./ConfirmDelete";

function renderDialog(props: Partial<Parameters<typeof ConfirmDelete>[0]> = {}) {
  const handlers = { onConfirm: vi.fn(), onCancel: vi.fn() };
  const user = userEvent.setup();
  render(<ConfirmDelete name="Nora Quinn" message="They have no deals." pending={false} {...handlers} {...props} />);
  const dialog = screen.getByRole("dialog", { name: "Delete Nora Quinn?" });
  return { user, dialog, ...handlers };
}

test("can't delete while linked records are being counted", () => {
  const { dialog } = renderDialog({ message: undefined });
  expect(dialog).toHaveAccessibleDescription("Checking linked records…");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("says what happens to linked records, and deletes when asked", async () => {
  const { user, dialog, onConfirm } = renderDialog();
  expect(dialog).toHaveAccessibleDescription("They have no deals.");

  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(onConfirm).toHaveBeenCalledOnce();
});

test("can't delete twice while deleting", () => {
  const { dialog } = renderDialog({ pending: true });
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("shows what went wrong", () => {
  const { dialog } = renderDialog({ error: "This contact no longer exists." });
  expect(within(dialog).getByRole("alert")).toHaveTextContent("This contact no longer exists.");
});

test("Cancel and Escape both close it without deleting", async () => {
  const { user, dialog, onCancel, onConfirm } = renderDialog();

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await user.keyboard("{Escape}");

  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onConfirm).not.toHaveBeenCalled();
});
