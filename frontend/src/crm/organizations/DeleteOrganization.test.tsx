import { screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import { DeleteOrganization } from "./DeleteOrganization";

const atlas = { id: 1, name: "Atlas Dental Group", version: 4 };

function open({ onDeleted }: { onDeleted?: () => void } = {}) {
  const onClose = vi.fn();
  const view = renderApp(<DeleteOrganization organization={atlas} onClose={onClose} onDeleted={onDeleted} />);
  const dialog = screen.getByRole("dialog", { name: "Delete Atlas Dental Group?" });
  return { ...view, onClose, dialog };
}

test.each([
  [{ contacts: 0, deals: 0 }, "It has no contacts or deals."],
  [{ contacts: 1, deals: 0 }, "Its 1 contact will be kept without an organization."],
  [{ contacts: 0, deals: 1 }, "Its 1 deal will be kept without an organization."],
  [{ contacts: 2, deals: 5 }, "Its 2 contacts and 5 deals will be kept without an organization."],
])("with %o linked, says: %s", async (impact, text) => {
  stubServer({ "GET /organizations/1/delete-impact": impact });
  const { dialog } = open();

  expect(dialog).toHaveAccessibleDescription("Checking linked records…");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
  expect(await within(dialog).findByText(text)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled();
});

test("when the linked records can't be counted, says why and can't delete", async () => {
  stubServer({ "GET /organizations/1/delete-impact": failure(404, { form: "This organization no longer exists." }) });
  const { dialog } = open();

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This organization no longer exists.");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("a failed delete says why and leaves the dialog open", async () => {
  stubServer({
    "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 },
    "DELETE /organizations/1": failure(500, { form: "Can't delete right now." }),
  });
  const { user, dialog, onClose } = open();

  await user.click(await within(dialog).findByRole("button", { name: "Delete" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Can't delete right now.");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled();
  expect(onClose).not.toHaveBeenCalled();
});

test("a delete closes the dialog, or does what the page asked instead", async () => {
  stubServer({
    "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 },
    "DELETE /organizations/1": () => undefined,
  });
  const closing = open();
  await closing.user.click(await within(closing.dialog).findByText("Delete", { selector: "button:enabled" }));
  await vi.waitFor(() => expect(closing.onClose).toHaveBeenCalledOnce());
  closing.unmount();

  const onDeleted = vi.fn();
  const leaving = open({ onDeleted });
  await leaving.user.click(await within(leaving.dialog).findByText("Delete", { selector: "button:enabled" }));
  await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
  expect(leaving.onClose).not.toHaveBeenCalled();
});

test("Cancel closes it without deleting", async () => {
  const calls = stubServer({ "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 } });
  const { user, dialog, onClose } = open();

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(calls.some((call) => call.method === "DELETE")).toBe(false);
});
