import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { type Call, failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Organization } from "./api";
import { OrganizationsPage } from "./OrganizationsPage";

const stamp = { created_at: "2026-11-02T09:30:00Z", updated_at: "2026-12-01T14:05:00Z" };

const atlas: Organization = {
  ...revision,
  id: 1,
  name: "Atlas Dental Group",
  website: "atlasdental.com",
  industry: "Healthcare",
  notes: null,
  contact_count: 3,
  open_deal_count: 2,
  open_value_cents: 4_850_000,
  ...stamp,
};
const lumen: Organization = {
  ...revision,
  id: 2,
  name: "Lumen Energy",
  website: null,
  industry: "Energy",
  notes: "Met at the expo.",
  contact_count: 1,
  open_deal_count: 0,
  open_value_cents: 0,
  ...stamp,
};

const lists = (calls: Call[]) => calls.filter((call) => call.method === "GET" && call.path === "/organizations");
const lastList = (calls: Call[]) => lists(calls).at(-1)!.search;

function open(path = "/organizations") {
  return renderApp(<OrganizationsPage />, { path, route: "/organizations" });
}

test("lists organizations with their counts and open value", async () => {
  const calls = stubServer({ "GET /organizations": page([atlas, lumen]) });
  open();

  const row = await screen.findByRole("row", { name: /Atlas Dental Group/ });
  expect(within(row).getByRole("link", { name: "Atlas Dental Group" })).toHaveAttribute("href", "/organizations/1");
  expect(row).toHaveTextContent("Healthcare");
  expect(row).toHaveTextContent("atlasdental.com");
  expect(row).toHaveTextContent("$48,500");
  expect(screen.getByText("2 organizations")).toBeVisible();
  expect(lastList(calls).get("sort")).toBe("name");
  expect(lastList(calls).get("page")).toBe("1");
});

test("with no organizations yet, offers to add one", async () => {
  stubServer({ "GET /organizations": page([]) });
  const { user } = open();

  const empty = await screen.findByText("No organizations yet.");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  await user.click(within(empty.parentElement!).getByRole("button", { name: "New organization" }));

  expect(await screen.findByRole("dialog", { name: "New organization" })).toBeVisible();
});

test("searching asks the server and says when nothing matches", async () => {
  const calls = stubServer({
    "GET /organizations": ({ search }) => page(search.get("q") ? [] : [atlas, lumen]),
  });
  const { user } = open();
  await screen.findByText("Atlas Dental Group");

  await user.type(screen.getByRole("searchbox", { name: "Search organizations" }), "zebra");

  expect(await screen.findByText("No organizations match your search.")).toBeVisible();
  expect(lastList(calls).get("q")).toBe("zebra");
  expect(screen.getAllByRole("button", { name: "New organization" })).toHaveLength(1);
});

test("clicking a header sorts by it, and clicking it again reverses the order", async () => {
  const calls = stubServer({ "GET /organizations": page([atlas, lumen]) });
  const { user } = open();
  await screen.findByText("Atlas Dental Group");
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");

  await user.click(screen.getByRole("button", { name: "Open value" }));
  await waitFor(() => expect(lastList(calls).get("sort")).toBe("open_value_cents"));
  expect(lastList(calls).get("order")).toBe("asc");

  await user.click(screen.getByRole("button", { name: "Open value" }));
  await waitFor(() => expect(lastList(calls).get("order")).toBe("desc"));
  expect(screen.getByRole("columnheader", { name: "Open value" })).toHaveAttribute("aria-sort", "descending");
});

test("pages through a long list", async () => {
  const calls = stubServer({
    "GET /organizations": ({ search }) => page(search.get("page") === "2" ? [lumen] : [atlas], 26),
  });
  const { user } = open();
  expect(await screen.findByText("1–25 of 26")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Lumen Energy")).toBeVisible();
  expect(screen.getByText("26–26 of 26")).toBeVisible();
  expect(lastList(calls).get("page")).toBe("2");
});

test("a page past the end, such as after deleting its last row, goes back to one with rows", async () => {
  const calls = stubServer({
    "GET /organizations": ({ search }) => page(search.get("page") === "3" ? [] : [lumen], 26),
  });
  open("/organizations?page=3");

  expect(await screen.findByText("Lumen Energy")).toBeVisible();
  // Back one page, to the new last page, and no further.
  expect(lists(calls).map((call) => call.search.get("page"))).toEqual(["3", "2"]);
});

test("clicking a row opens the organization", async () => {
  stubServer({ "GET /organizations": page([atlas, lumen]) });
  const { user } = open();

  await user.click(await screen.findByText("Energy"));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
});

test("a row's edit button opens it for editing", async () => {
  stubServer({ "GET /organizations": page([atlas]) });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Edit Atlas Dental Group" }));
  const form = await screen.findByRole("dialog", { name: "Edit organization" });
  await user.click(within(form).getByRole("button", { name: "Close" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("says when the list can't be loaded", async () => {
  stubServer({ "GET /organizations": failure(500, { form: "The database is busy. Try again." }) });
  open();

  expect(await screen.findByText("The database is busy. Try again.")).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

test("deleting a row says what happens to its contacts and deals, then removes it", async () => {
  let deleted = false;
  const calls = stubServer({
    "GET /organizations": () => page(deleted ? [lumen] : [atlas, lumen]),
    "GET /organizations/1/delete-impact": { contacts: 3, deals: 2 },
    "DELETE /organizations/1": () => {
      deleted = true;
    },
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Atlas Dental Group" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Atlas Dental Group?" });
  expect(
    await within(dialog).findByText("Its 3 contacts and 2 deals will be kept without an organization."),
  ).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Organization deleted")).toBeVisible();
  await waitFor(() => expect(screen.queryByText("Atlas Dental Group")).not.toBeInTheDocument());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/organizations/1")).toBe(true);
});
