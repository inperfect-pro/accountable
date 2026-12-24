import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Activity } from "../activities/api";
import type { Deal } from "./api";
import { DealPage } from "./DealPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

const renewal: Deal = {
  ...revision,
  id: 3,
  name: "Renewal",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: 7,
  contact_name: "Nora Quinn",
  stage: "negotiation",
  value_cents: 1_250_050,
  probability: 70,
  expected_cents: 875_035,
  close_date: "2020-01-15",
  position: 0,
};

const record = { kind: "deal" as const, id: 3, name: "Renewal", organization_name: "Atlas Dental Group" };

const call: Activity = {
  ...revision,
  id: 11,
  type: "call",
  record,
  description: "Talked through the terms",
  happened_at: "2026-06-15T09:30:00Z",
  follow_up_date: null,
  done: false,
};

const moved = (id: number, description: string): Activity => ({
  ...revision,
  id,
  type: "stage_change",
  record,
  description,
  happened_at: "2026-06-16T10:00:00Z",
  follow_up_date: null,
  done: false,
});

const open = () => renderApp(<DealPage />, { path: "/deals/3", route: "/deals/:id" });

test("shows the deal's details, a Late tag, and its timeline", async () => {
  stubServer({
    "GET /deals/3": renewal,
    "GET /deals/3/timeline": [call, moved(10, "Moved from Proposal to Negotiation")],
  });
  open();

  expect(await screen.findByRole("heading", { name: "Renewal", level: 1 })).toBeVisible();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByRole("link", { name: "Atlas Dental Group" })).toHaveAttribute("href", "/organizations/1");
  expect(within(details).getByRole("link", { name: "Nora Quinn" })).toHaveAttribute("href", "/contacts/7");
  expect(within(details).getByRole("combobox", { name: "Stage" })).toHaveValue("negotiation");
  expect(within(details).getByText("Late")).toBeVisible();
  expect(within(details).getByText("Jan 15, 2020")).toBeVisible();
  expect(within(details).getByText("$12,500.50")).toBeVisible();
  expect(within(details).getByText("70%")).toBeVisible();
  expect(within(details).getByText("$8,750.35")).toBeVisible();

  const timeline = await screen.findByRole("list", { name: "Timeline" });
  expect(within(timeline).getByText("Talked through the terms")).toBeVisible();
  expect(within(timeline).getByText("Moved from Proposal to Negotiation")).toBeVisible();
  // The page's own deal isn't named on its entries.
  expect(within(timeline).queryByRole("link", { name: "Renewal" })).not.toBeInTheDocument();
});

test("a deal without an organization or contact says they aren't given", async () => {
  stubServer({
    "GET /deals/3": {
      ...renewal,
      organization_id: null,
      organization_name: null,
      contact_id: null,
      contact_name: null,
      close_date: "2099-01-15",
    },
    "GET /deals/3/timeline": [],
  });
  open();

  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getAllByText("Not given")).toHaveLength(2);
  expect(within(details).queryByText("Late")).not.toBeInTheDocument();
  expect(await screen.findByText("Nothing logged yet.")).toBeVisible();
});

test("a deal that isn't there says so, with a way back to all deals", async () => {
  stubServer({
    "GET /deals/3": failure(404, { form: "This deal no longer exists." }),
    "GET /deals/3/timeline": failure(404, { form: "This deal no longer exists." }),
  });
  open();

  expect(await screen.findByText("This deal no longer exists.")).toBeVisible();
  expect(screen.getByRole("link", { name: "All deals" })).toHaveAttribute("href", "/deals");
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
});

test("choosing a stage saves it at once, and the timeline shows the change", async () => {
  let stage: Deal["stage"] = "negotiation";
  const calls = stubServer({
    "GET /deals/3": () => ({ ...renewal, stage }),
    "GET /deals/3/timeline": () => (stage === "won" ? [moved(12, "Moved from Negotiation to Won"), call] : [call]),
    "PATCH /deals/3": ({ body }) => {
      stage = (body as { stage: Deal["stage"] }).stage;
      return { ...renewal, stage };
    },
  });
  const { user } = open();

  await user.selectOptions(await screen.findByRole("combobox", { name: "Stage" }), "Won");

  expect(await screen.findByText("Deal saved")).toBeVisible();
  expect(calls.find((one) => one.method === "PATCH")).toMatchObject({ path: "/deals/3", body: { stage: "won" } });
  expect(screen.getByRole("combobox", { name: "Stage" })).toHaveValue("won");
  const entry = (await screen.findByText("Moved from Negotiation to Won")).closest("li")!;
  // The app adds stage changes by itself: they can't be edited or deleted.
  expect(within(entry).queryByRole("button")).not.toBeInTheDocument();
  expect(within(entry).queryByText("Stage change")).not.toBeInTheDocument();
});

test("a stage change that fails says why and goes back to the saved stage", async () => {
  stubServer({
    "GET /deals/3": renewal,
    "GET /deals/3/timeline": [],
    "PATCH /deals/3": failure(404, { form: "This deal no longer exists." }),
  });
  const { user } = open();

  await user.selectOptions(await screen.findByRole("combobox", { name: "Stage" }), "Lost");

  expect(await screen.findByText("This deal no longer exists.")).toBeVisible();
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Stage" })).toHaveValue("negotiation"));
  expect(screen.getByRole("combobox", { name: "Stage" })).toBeEnabled();
});

test("deleting the deal counts its activities, then goes back to all deals", async () => {
  const calls = stubServer({
    "GET /deals/3": renewal,
    "GET /deals/3/timeline": [call],
    "GET /deals/3/delete-impact": { activities: 2 },
    "DELETE /deals/3": () => undefined,
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Renewal?" });
  expect(await within(dialog).findByText("Its 2 activities will be deleted.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
  expect(await screen.findByText("Deal deleted")).toBeVisible();
  expect(calls.filter((one) => one.method === "DELETE").map((one) => one.path)).toEqual(["/deals/3"]);
  // Nothing of the deleted deal is fetched again once it is gone.
  const afterDelete = calls.slice(calls.findIndex((one) => one.method === "DELETE") + 1);
  expect(afterDelete.filter((one) => one.path === "/deals/3")).toEqual([]);
});

test("a failed delete stays on the page and says why", async () => {
  stubServer({
    "GET /deals/3": renewal,
    "GET /deals/3/timeline": [],
    "GET /deals/3/delete-impact": { activities: 0 },
    "DELETE /deals/3": failure(500, { form: "The deal couldn't be deleted. Try again." }),
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Renewal?" });
  expect(await within(dialog).findByText("It has no activities.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("The deal couldn't be deleted. Try again.");

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { name: "Renewal", level: 1 })).toBeVisible();
});

test("Edit opens the deal in the form, and Log activity opens the activity form for this deal", async () => {
  stubServer({ "GET /deals/3": renewal, "GET /deals/3/timeline": [] });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Renewal");
  await user.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  await user.click(screen.getByRole("button", { name: "Log activity" }));
  expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("a deal that a teammate deletes says so on return to the tab, instead of the old details", async () => {
  let deleted = false;
  const gone = () => failure(404, { form: "This deal no longer exists." });
  stubServer({
    "GET /deals/3": () => (deleted ? gone() : renewal),
    "GET /deals/3/timeline": () => (deleted ? gone() : []),
  });
  open();
  await screen.findByRole("heading", { name: "Renewal", level: 1 });

  deleted = true;
  window.dispatchEvent(new Event("visibilitychange"));

  expect(await screen.findByRole("link", { name: "All deals" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
});

test("a page that can't be refreshed for another reason keeps the deal", async () => {
  let down = false;
  const calls = stubServer({
    "GET /deals/3": () => (down ? failure(503, { form: "Can't reach the database." }) : renewal),
    "GET /deals/3/timeline": [],
  });
  open();
  await screen.findByRole("heading", { name: "Renewal", level: 1 });

  down = true;
  window.dispatchEvent(new Event("visibilitychange"));

  await waitFor(() => expect(calls.filter((one) => one.path === "/deals/3")).toHaveLength(2));
  expect(screen.getByRole("heading", { name: "Renewal", level: 1 })).toBeVisible();
});

test.each([
  ["Log activity", "Description"],
  ["Edit", "Name"],
])("what was typed in %s stays when the deal is deleted meanwhile, until the form is closed", async (button, field) => {
  let deleted = false;
  const calls = stubServer({
    "GET /deals/3": () => (deleted ? failure(404, { form: "This deal no longer exists." }) : renewal),
    "GET /deals/3/timeline": [],
  });
  const { user } = open();
  await user.click(await screen.findByRole("button", { name: button }));
  await user.type(await screen.findByLabelText(field), " typed");

  deleted = true;
  window.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => expect(calls.filter((one) => one.path === "/deals/3")).toHaveLength(2));

  expect((screen.getByLabelText(field) as HTMLInputElement).value).toMatch(/ typed$/);
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(await screen.findByRole("link", { name: "All deals" })).toBeVisible();
});
