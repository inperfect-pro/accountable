import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { type Call, failure, type Handler, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import { OrganizationPage } from "./OrganizationPage";

const stamp = { ...revision, created_at: "2026-11-02T09:30:00Z", updated_at: "2026-12-01T14:05:00Z" };

const atlas = {
  id: 1,
  name: "Atlas Dental Group",
  website: "atlasdental.com",
  industry: "Healthcare",
  notes: null,
  contact_count: 2,
  open_deal_count: 1,
  open_value_cents: 1_200_000,
  ...stamp,
};

const nora = {
  id: 7,
  name: "Nora Quinn",
  email: "nora@atlasdental.com",
  phone: "555-0142",
  job_title: "Office Manager",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  status: "customer",
  ...stamp,
};

const renewal = {
  id: 3,
  name: "Atlas renewal",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: 7,
  contact_name: "Nora Quinn",
  stage: "proposal",
  value_cents: 1_200_000,
  probability: 40,
  expected_cents: 480_000,
  close_date: "2027-02-15",
  position: 1,
  ...stamp,
};

const call = {
  id: 11,
  type: "call",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: "Atlas Dental Group" },
  description: "Talked through the renewal.",
  happened_at: "2026-12-10T15:00:00Z",
  follow_up_date: null,
  done: false,
  ...revision,
};

/** A page of a list, which serves whichever page was asked for. */
const pageOf =
  <Item,>(items: (page: number) => Item[], total: number): Handler =>
  ({ search }) => {
    const number = Number(search.get("page")) || 1;
    return { items: items(number), total, page: number, page_size: 25 };
  };

function server(routes: Record<string, Handler | object> = {}) {
  return stubServer({
    "GET /organizations/1": atlas,
    "GET /contacts": pageOf(() => [nora], 1),
    "GET /deals": pageOf(() => [renewal], 1),
    "GET /organizations/1/timeline": [call],
    ...routes,
  });
}

const open = () => renderApp(<OrganizationPage />, { path: "/organizations/1", route: "/organizations/:id" });
const panel = (name: string) => screen.getByRole("region", { name });
const asked = (calls: Call[], path: string) => calls.filter((each) => each.path === path).at(-1)!.search;

test("shows the organization's details, contacts, deals and activity", async () => {
  const calls = server();
  open();

  expect(await screen.findByRole("heading", { level: 1, name: "Atlas Dental Group" })).toBeVisible();
  const details = panel("Details");
  expect(within(details).getByText("atlasdental.com")).toBeVisible();
  expect(within(details).getByText("Not given")).toBeVisible();

  const contacts = panel("Contacts");
  expect(await within(contacts).findByRole("link", { name: "Nora Quinn" })).toHaveAttribute("href", "/contacts/7");
  expect(within(contacts).getByText("Office Manager")).toBeVisible();
  expect(within(contacts).getByText("Customer")).toBeVisible();

  expect(await within(panel("Deals")).findByRole("link", { name: "Atlas renewal" })).toHaveAttribute(
    "href",
    "/deals/3",
  );
  expect(await within(panel("Activity")).findByText("Talked through the renewal.")).toBeVisible();

  expect(asked(calls, "/contacts").get("organization_id")).toBe("1");
  expect(asked(calls, "/deals").get("organization_id")).toBe("1");
});

test("says when it has no contacts, deals or activity yet", async () => {
  server({
    "GET /contacts": pageOf(() => [], 0),
    "GET /deals": pageOf(() => [], 0),
    "GET /organizations/1/timeline": [],
  });
  open();

  expect(
    await within(await screen.findByRole("region", { name: "Contacts" })).findByText("No contacts yet."),
  ).toBeVisible();
  expect(await within(panel("Deals")).findByText("No deals yet.")).toBeVisible();
  expect(await within(panel("Activity")).findByText("Nothing logged yet.")).toBeVisible();
});

test("an organization that can't be loaded says why and links back to the list", async () => {
  server({ "GET /organizations/1": failure(404, { form: "This organization no longer exists." }) });
  open();

  expect(await screen.findByText("This organization no longer exists.")).toBeVisible();
  expect(screen.getByRole("link", { name: "All organizations" })).toHaveAttribute("href", "/organizations");
});

test("pages through a long list of contacts", async () => {
  const calls = server({
    "GET /contacts": pageOf((number) => [number === 1 ? nora : { ...nora, id: 8, name: "Omar Haddad" }], 30),
  });
  const { user } = open();
  const contacts = await screen.findByRole("region", { name: "Contacts" });
  expect(await within(contacts).findByText("1–25 of 30")).toBeVisible();

  await user.click(within(contacts).getByRole("button", { name: "Next" }));

  expect(await within(contacts).findByRole("link", { name: "Omar Haddad" })).toBeVisible();
  expect(asked(calls, "/contacts").get("page")).toBe("2");
});

test("pages through a long list of deals", async () => {
  const calls = server({
    "GET /deals": pageOf((number) => [number === 1 ? renewal : { ...renewal, id: 4, name: "Atlas expansion" }], 26),
  });
  const { user } = open();
  const deals = await screen.findByRole("region", { name: "Deals" });

  await user.click(await within(deals).findByRole("button", { name: "Next" }));

  expect(await within(deals).findByRole("link", { name: "Atlas expansion" })).toBeVisible();
  expect(asked(calls, "/deals").get("page")).toBe("2");
});

test("a panel's page past the end, such as after deleting its last row, goes back to one with rows", async () => {
  const calls = server({
    "GET /contacts": pageOf((number) => (number === 1 ? [nora] : []), 26),
    "GET /deals": pageOf((number) => (number === 1 ? [renewal] : []), 26),
  });
  const { user } = open();
  const contacts = await screen.findByRole("region", { name: "Contacts" });
  const deals = panel("Deals");

  await user.click(await within(contacts).findByRole("button", { name: "Next" }));
  await user.click(await within(deals).findByRole("button", { name: "Next" }));

  await waitFor(() => expect(asked(calls, "/contacts").get("page")).toBe("1"));
  await waitFor(() => expect(asked(calls, "/deals").get("page")).toBe("1"));
  expect(calls.some((each) => each.path === "/contacts" && each.search.get("page") === "2")).toBe(true);
  expect(within(contacts).getByRole("link", { name: "Nora Quinn" })).toBeVisible();
  expect(within(deals).getByRole("link", { name: "Atlas renewal" })).toBeVisible();
});

test("Edit opens the organization's form", async () => {
  server();
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("dialog", { name: "Edit organization" });
  await user.click(within(form).getByRole("button", { name: "Close" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting it says what happens to its records, then goes back to the list", async () => {
  server({
    "GET /organizations/1/delete-impact": { contacts: 2, deals: 1 },
    "DELETE /organizations/1": () => undefined,
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Atlas Dental Group?" });
  expect(
    await within(dialog).findByText("Its 2 contacts and 1 deal will be kept without an organization."),
  ).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
  expect(await screen.findByText("Organization deleted")).toBeVisible();
});

test("Cancel in the delete dialog keeps the organization", async () => {
  server({ "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 } });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { level: 1, name: "Atlas Dental Group" })).toBeVisible();
});

test("an organization that a teammate deletes says so on return to the tab, instead of the old details", async () => {
  let deleted = false;
  server({
    "GET /organizations/1": () => (deleted ? failure(404, { form: "This organization no longer exists." }) : atlas),
  });
  open();
  await screen.findByRole("heading", { level: 1, name: "Atlas Dental Group" });

  deleted = true;
  window.dispatchEvent(new Event("visibilitychange"));

  expect(await screen.findByText("This organization no longer exists.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
});
