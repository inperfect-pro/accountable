import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { toLocalDateTime } from "../../lib/dates";
import { failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import { ActivityForm } from "./ActivityForm";
import type { Activity } from "./api";

const nora = { kind: "contact" as const, id: 7, name: "Nora Quinn" };

const call: Activity = {
  ...revision,
  id: 5,
  type: "call",
  record: { ...nora, organization_name: "Atlas Dental Group" },
  description: "Talked about the renewal",
  happened_at: "2026-03-02T14:30:00Z",
  follow_up_date: "2026-03-09",
  done: false,
};

const search = {
  "GET /contacts": page([{ id: 7, name: "Nora Quinn" }]),
  "GET /deals": page([{ id: 3, name: "Atlas renewal" }]),
};

const field = (label: string) => screen.getByLabelText(label);
const picker = () => screen.queryByRole("combobox", { name: "Contact or deal" });
const save = () => screen.getByRole("button", { name: "Save" });

test("logged from a contact's page, the activity is saved to that contact, and the panel closes", async () => {
  const calls = stubServer({ "POST /activities": { ...call, id: 9 } });
  const onClose = vi.fn();
  const { user } = renderApp(<ActivityForm record={nora} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeVisible();
  expect(picker()).not.toBeInTheDocument();
  expect(field("Type")).toHaveValue("note");
  expect(field("Follow-up date")).toHaveValue("");

  await user.selectOptions(field("Type"), "Email");
  await user.type(field("Description"), "Sent the proposal");
  await user.type(field("Follow-up date"), "2027-01-15");
  await user.click(save());

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(calls[0].body).toMatchObject({
    contact_id: 7,
    type: "email",
    description: "Sent the proposal",
    follow_up_date: "2027-01-15",
  });
  expect(await screen.findByText("Activity saved")).toBeVisible();
});

test("logged from nowhere in particular, it asks for a contact or deal", async () => {
  const calls = stubServer({ ...search, "POST /activities": { ...call, id: 9 } });
  const { user } = renderApp(<ActivityForm onClose={() => {}} />);

  await user.click(save());
  expect(await screen.findByText("Choose a contact or a deal.")).toBeVisible();
  expect(screen.getByText("This field is required.")).toBeVisible();

  await user.click(picker()!);
  await user.click(await screen.findByRole("option", { name: /Atlas renewal/ }));
  expect(picker()).toHaveValue("Atlas renewal");
  await user.type(field("Description"), "Kick-off");
  await user.click(save());

  await waitFor(() => expect(calls.some((each) => each.method === "POST")).toBe(true));
  expect(calls.find((each) => each.method === "POST")?.body).toMatchObject({ deal_id: 3, follow_up_date: null });
});

test("an activity opens with its details, and only those are saved", async () => {
  const calls = stubServer({ "PATCH /activities/5": call });
  const { user } = renderApp(<ActivityForm activity={call} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeVisible();
  expect(picker()).not.toBeInTheDocument();
  expect(field("Type")).toHaveValue("call");
  expect(field("When")).toHaveValue(toLocalDateTime(call.happened_at));
  expect(field("Description")).toHaveValue("Talked about the renewal");
  expect(field("Follow-up date")).toHaveValue("2026-03-09");

  await user.clear(field("Follow-up date"));
  await user.click(save());

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0].body).toEqual({
    type: "call",
    description: "Talked about the renewal",
    happened_at: new Date(toLocalDateTime(call.happened_at)).toISOString(),
    follow_up_date: null,
    version: 1,
  });
});

test("a stage change opens as a note, the type it can be changed to", () => {
  stubServer({});
  renderApp(<ActivityForm activity={{ ...call, type: "stage_change", follow_up_date: null }} onClose={() => {}} />);

  expect(field("Type")).toHaveValue("note");
  expect(field("Follow-up date")).toHaveValue("");
});

test("the server's error about the contact shows at the picker, and the panel stays open", async () => {
  stubServer({ ...search, "POST /activities": failure(422, { contact_id: "That contact was deleted." }) });
  const onClose = vi.fn();
  const { user } = renderApp(<ActivityForm onClose={onClose} />);
  await user.click(picker()!);
  await user.click(await screen.findByRole("option", { name: /Nora Quinn/ }));
  await user.type(field("Description"), "Call back");

  await user.click(save());

  expect(await screen.findByText("That contact was deleted.")).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
});

test("an error for no field shows above the buttons", async () => {
  stubServer({ "POST /activities": failure(500, { form: "The server had a problem." }) });
  const { user } = renderApp(<ActivityForm record={nora} onClose={() => {}} />);
  await user.type(field("Description"), "Call back");

  await user.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent("The server had a problem.");
});

test("Cancel closes the panel without saving", async () => {
  const calls = stubServer({});
  const onClose = vi.fn();
  const { user } = renderApp(<ActivityForm record={nora} onClose={onClose} />);

  await user.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(calls).toHaveLength(0);
});
