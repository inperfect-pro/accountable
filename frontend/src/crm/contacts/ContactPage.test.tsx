import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { type Call, failure, type Handler, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import { ContactPage } from "./ContactPage";

const stamp = { ...revision, created_at: "2026-11-02T09:30:00Z", updated_at: "2026-12-01T14:05:00Z" };

const nora = {
  id: 7,
  name: "Nora Quinn",
  email: "nora@atlasdental.com",
  phone: "555-0142",
  job_title: "Office Manager",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  status: "qualified",
  ...stamp,
};

const renewal = {
  id: 3,
  name: "Atlas renewal",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: 7,
  contact_name: "Nora Quinn",
  stage: "negotiation",
  value_cents: 1_200_000,
  probability: 70,
  expected_cents: 840_000,
  close_date: "2027-02-15",
  position: 1,
  ...stamp,
};

const note = {
  id: 11,
  type: "note",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: "Atlas Dental Group" },
  description: "Prefers email in the mornings.",
  happened_at: "2026-12-10T15:00:00Z",
  follow_up_date: null,
  done: false,
  ...revision,
};

const pageOf =
  <Item,>(items: (page: number) => Item[], total: number): Handler =>
  ({ search }) => {
    const number = Number(search.get("page")) || 1;
    return { items: items(number), total, page: number, page_size: 25 };
  };

function server(routes: Record<string, Handler | object> = {}) {
  return stubServer({
    "GET /contacts/7": nora,
    "GET /deals": pageOf(() => [renewal], 1),
    "GET /contacts/7/timeline": [note],
    ...routes,
  });
}

const open = () => renderApp(<ContactPage />, { path: "/contacts/7", route: "/contacts/:id" });
const panel = (name: string) => screen.getByRole("region", { name });
const asked = (calls: Call[], path: string) => calls.filter((each) => each.path === path).at(-1)!.search;

test("shows the contact's details, deals and activity", async () => {
  const calls = server();
  open();

  expect(await screen.findByRole("heading", { level: 1, name: "Nora Quinn" })).toBeVisible();
  expect(screen.getByText("Office Manager · Atlas Dental Group")).toBeVisible();
  const details = panel("Details");
  expect(within(details).getByRole("link", { name: "Atlas Dental Group" })).toHaveAttribute("href", "/organizations/1");
  expect(within(details).getByText("Qualified")).toBeVisible();
  expect(within(details).getByText("555-0142")).toBeVisible();
  expect(within(details).getByText("nora@atlasdental.com")).toBeVisible();
  expect(details).toHaveTextContent(/Added by maya\.collins@accountable\.example, \w+ \d+, \d{4}/);
  expect(await within(panel("Deals")).findByRole("link", { name: "Atlas renewal" })).toHaveAttribute(
    "href",
    "/deals/3",
  );
  expect(await within(panel("Activity")).findByText("Prefers email in the mornings.")).toBeVisible();
  // The entry is the contact's own, so it doesn't link back to her.
  expect(within(panel("Activity")).queryByRole("link", { name: "Nora Quinn" })).not.toBeInTheDocument();
  expect(asked(calls, "/deals").get("contact_id")).toBe("7");
});

test("a contact with only a name says the rest isn't given", async () => {
  server({
    "GET /contacts/7": {
      ...nora,
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      organization_name: null,
      status: "lead",
    },
    "GET /deals": pageOf(() => [], 0),
    "GET /contacts/7/timeline": [],
  });
  open();

  await screen.findByRole("heading", { level: 1, name: "Nora Quinn" });
  expect(within(panel("Details")).getAllByText("Not given")).toHaveLength(4);
  expect(within(panel("Details")).getByText("Lead")).toBeVisible();
  expect(screen.queryByText("·", { exact: false })).not.toBeInTheDocument();
  expect(await within(panel("Deals")).findByText("No deals yet.")).toBeVisible();
  expect(await within(panel("Activity")).findByText("Nothing logged yet.")).toBeVisible();
});

test("a contact that can't be loaded says why and links back to the list", async () => {
  server({ "GET /contacts/7": failure(404, { form: "This contact no longer exists." }) });
  open();

  expect(await screen.findByText("This contact no longer exists.")).toBeVisible();
  expect(screen.getByRole("link", { name: "All contacts" })).toHaveAttribute("href", "/contacts");
});

test("pages through a long list of deals", async () => {
  const calls = server({
    "GET /deals": pageOf((number) => [number === 1 ? renewal : { ...renewal, id: 4, name: "Atlas expansion" }], 30),
  });
  const { user } = open();
  const deals = await screen.findByRole("region", { name: "Deals" });

  await user.click(await within(deals).findByRole("button", { name: "Next" }));

  expect(await within(deals).findByRole("link", { name: "Atlas expansion" })).toBeVisible();
  expect(asked(calls, "/deals").get("page")).toBe("2");
});

test("a deals page past the end goes back to one with rows", async () => {
  const calls = server({ "GET /deals": pageOf((number) => (number === 1 ? [renewal] : []), 26) });
  const { user } = open();
  const deals = await screen.findByRole("region", { name: "Deals" });

  await user.click(await within(deals).findByRole("button", { name: "Next" }));

  await waitFor(() => expect(asked(calls, "/deals").get("page")).toBe("1"));
  expect(within(deals).getByRole("link", { name: "Atlas renewal" })).toBeVisible();
});

test.each([
  ["Edit", "Edit contact"],
  ["Log activity", "Log activity"],
])("%s opens its form, and closing it goes back to the page", async (button, title) => {
  server();
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: button }));
  const form = await screen.findByRole("dialog", { name: title });
  await user.click(within(form).getByRole("button", { name: "Close" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting the contact says what happens to their records, then goes back to the list", async () => {
  server({ "GET /contacts/7/delete-impact": { deals: 1, activities: 1 }, "DELETE /contacts/7": () => undefined });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Nora Quinn?" });
  expect(
    await within(dialog).findByText("1 deal will be kept without a main contact. Their 1 activity will be deleted."),
  ).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
  expect(await screen.findByText("Contact deleted")).toBeVisible();
});

test("Cancel in the delete dialog keeps the contact", async () => {
  server({ "GET /contacts/7/delete-impact": { deals: 0, activities: 0 } });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { level: 1, name: "Nora Quinn" })).toBeVisible();
});

test("a contact that a teammate deletes says so on return to the tab, instead of the old details", async () => {
  let deleted = false;
  server({
    "GET /contacts/7": () => (deleted ? failure(404, { form: "This contact no longer exists." }) : nora),
  });
  open();
  await screen.findByRole("heading", { level: 1, name: "Nora Quinn" });

  deleted = true;
  window.dispatchEvent(new Event("visibilitychange"));

  expect(await screen.findByText("This contact no longer exists.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
});
