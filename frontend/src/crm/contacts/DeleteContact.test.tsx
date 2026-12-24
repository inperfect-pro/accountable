import { screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import { DeleteContact } from "./DeleteContact";

const nora = { id: 7, name: "Nora Quinn", version: 4 };

function open({ onDeleted }: { onDeleted?: () => void } = {}) {
  const onClose = vi.fn();
  const view = renderApp(<DeleteContact contact={nora} onClose={onClose} onDeleted={onDeleted} />);
  const dialog = screen.getByRole("dialog", { name: "Delete Nora Quinn?" });
  return { ...view, onClose, dialog };
}

test.each([
  [{ deals: 0, activities: 0 }, "They have no deals or activities."],
  [{ deals: 1, activities: 0 }, "1 deal will be kept without a main contact."],
  [{ deals: 0, activities: 1 }, "Their 1 activity will be deleted."],
  [{ deals: 3, activities: 2 }, "3 deals will be kept without a main contact. Their 2 activities will be deleted."],
])("with %o linked, says: %s", async (impact, text) => {
  stubServer({ "GET /contacts/7/delete-impact": impact });
  const { dialog } = open();

  expect(dialog).toHaveAccessibleDescription("Checking linked records…");
  expect(await within(dialog).findByText(text)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled();
});

test("when the linked records can't be counted, says why and can't delete", async () => {
  stubServer({ "GET /contacts/7/delete-impact": failure(404, { form: "This contact no longer exists." }) });
  const { dialog } = open();

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This contact no longer exists.");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("a failed delete says why and leaves the dialog open", async () => {
  stubServer({
    "GET /contacts/7/delete-impact": { deals: 0, activities: 0 },
    "DELETE /contacts/7": failure(404, { form: "This contact no longer exists." }),
  });
  const { user, dialog, onClose } = open();
  await within(dialog).findByText("They have no deals or activities.");

  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This contact no longer exists.");
  expect(onClose).not.toHaveBeenCalled();
});

test("a delete closes the dialog, or does what the page asked instead", async () => {
  stubServer({ "GET /contacts/7/delete-impact": { deals: 0, activities: 0 }, "DELETE /contacts/7": () => undefined });

  const closing = open();
  await within(closing.dialog).findByText("They have no deals or activities.");
  await closing.user.click(within(closing.dialog).getByRole("button", { name: "Delete" }));
  await vi.waitFor(() => expect(closing.onClose).toHaveBeenCalledOnce());
  expect(await screen.findByText("Contact deleted")).toBeVisible();
  closing.unmount();

  const onDeleted = vi.fn();
  const leaving = open({ onDeleted });
  await within(leaving.dialog).findByText("They have no deals or activities.");
  await leaving.user.click(within(leaving.dialog).getByRole("button", { name: "Delete" }));
  await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
  expect(leaving.onClose).not.toHaveBeenCalled();
});
