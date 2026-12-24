import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { type Call, failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Contact } from "./api";
import { ContactsPage } from "./ContactsPage";

const stamp = { created_at: "2026-11-02T09:30:00Z", updated_at: "2026-12-01T14:05:00Z" };

const nora: Contact = {
  ...revision,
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
const omar: Contact = {
  ...revision,
  id: 8,
  name: "Omar Haddad",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  ...stamp,
};

const lists = (calls: Call[]) => calls.filter((call) => call.method === "GET" && call.path === "/contacts");
const lastList = (calls: Call[]) => lists(calls).at(-1)!.search;

const open = (path = "/contacts") => renderApp(<ContactsPage />, { path, route: "/contacts" });

test("lists contacts with their organization and status", async () => {
  const calls = stubServer({ "GET /contacts": page([nora, omar]) });
  open();

  const row = await screen.findByRole("row", { name: /Nora Quinn/ });
  expect(within(row).getByRole("link", { name: "Nora Quinn" })).toHaveAttribute("href", "/contacts/7");
  expect(within(row).getByRole("link", { name: "Atlas Dental Group" })).toHaveAttribute("href", "/organizations/1");
  expect(row).toHaveTextContent("Office Manager");
  expect(row).toHaveTextContent("nora@atlasdental.com");
  expect(row).toHaveTextContent("555-0142");
  expect(row).toHaveTextContent("Customer");
  expect(within(screen.getByRole("row", { name: /Omar Haddad/ })).getAllByRole("link")).toHaveLength(1);
  expect(screen.getByText("2 contacts")).toBeVisible();
  expect(lastList(calls).get("sort")).toBe("name");
  expect(lastList(calls).has("status")).toBe(false);
});

test("with no contacts yet, offers to add one", async () => {
  stubServer({ "GET /contacts": page([]) });
  const { user } = open();

  const empty = await screen.findByText("No contacts yet.");
  await user.click(within(empty.parentElement!).getByRole("button", { name: "New contact" }));

  expect(await screen.findByRole("dialog", { name: "New contact" })).toBeVisible();
});

test("filtering by status asks the server, and All shows everyone again", async () => {
  const calls = stubServer({
    "GET /contacts": ({ search }) => page(search.get("status") === "lead" ? [omar] : [nora, omar]),
  });
  const { user } = open();
  await screen.findByText("Nora Quinn");
  const status = screen.getByRole("group", { name: "Status" });
  expect(within(status).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");

  await user.click(within(status).getByRole("button", { name: "Lead" }));

  await waitFor(() => expect(screen.queryByText("Nora Quinn")).not.toBeInTheDocument());
  expect(lastList(calls).get("status")).toBe("lead");
  expect(within(status).getByRole("button", { name: "Lead" })).toHaveAttribute("aria-pressed", "true");

  await user.click(within(status).getByRole("button", { name: "All" }));

  expect(await screen.findByText("Nora Quinn")).toBeVisible();
  expect(lastList(calls).has("status")).toBe(false);
});

test("a filter that matches nothing says so, without offering to add a contact", async () => {
  stubServer({ "GET /contacts": ({ search }) => page(search.get("status") ? [] : [nora]) });
  open("/contacts?status=qualified");

  expect(await screen.findByText("No contacts match your search.")).toBeVisible();
  expect(screen.getAllByRole("button", { name: "New contact" })).toHaveLength(1);
});

test("searching asks the server and says when nothing matches", async () => {
  const calls = stubServer({ "GET /contacts": ({ search }) => page(search.get("q") ? [] : [nora, omar]) });
  const { user } = open();
  await screen.findByText("Nora Quinn");

  await user.type(screen.getByRole("searchbox", { name: "Search contacts" }), "zed");

  expect(await screen.findByText("No contacts match your search.")).toBeVisible();
  expect(lastList(calls).get("q")).toBe("zed");
});

test("clicking a header sorts by it, and clicking it again reverses the order", async () => {
  const calls = stubServer({ "GET /contacts": page([nora, omar]) });
  const { user } = open();
  await screen.findByText("Nora Quinn");

  await user.click(screen.getByRole("button", { name: "Organization" }));
  await waitFor(() => expect(lastList(calls).get("sort")).toBe("organization_name"));
  expect(screen.getByRole("columnheader", { name: "Organization" })).toHaveAttribute("aria-sort", "ascending");

  await user.click(screen.getByRole("button", { name: "Organization" }));
  await waitFor(() => expect(lastList(calls).get("order")).toBe("desc"));
});

test("pages through a long list, keeping the filter", async () => {
  const calls = stubServer({
    "GET /contacts": ({ search }) => page(search.get("page") === "2" ? [omar] : [nora], 40),
  });
  const { user } = open("/contacts?status=lead");
  expect(await screen.findByText("1–25 of 40")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Omar Haddad")).toBeVisible();
  expect(lastList(calls).get("page")).toBe("2");
  expect(lastList(calls).get("status")).toBe("lead");
});

test("clicking a row opens the contact", async () => {
  stubServer({ "GET /contacts": page([nora]) });
  const { user } = open();

  await user.click(await screen.findByText("Office Manager"));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
});

test("a row's edit button opens it for editing", async () => {
  stubServer({ "GET /contacts": page([nora]) });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Edit Nora Quinn" }));
  const form = await screen.findByRole("dialog", { name: "Edit contact" });
  await user.click(within(form).getByRole("button", { name: "Close" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("says when the list can't be loaded", async () => {
  stubServer({ "GET /contacts": failure(500, { form: "The database is busy. Try again." }) });
  open();

  expect(await screen.findByText("The database is busy. Try again.")).toBeVisible();
});

test("deleting a row says what happens to its deals and activities, then removes it", async () => {
  let deleted = false;
  stubServer({
    "GET /contacts": () => page(deleted ? [omar] : [nora, omar]),
    "GET /contacts/7/delete-impact": { deals: 2, activities: 5 },
    "DELETE /contacts/7": () => {
      deleted = true;
    },
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Nora Quinn" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Nora Quinn?" });
  expect(
    await within(dialog).findByText("2 deals will be kept without a main contact. Their 5 activities will be deleted."),
  ).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Contact deleted")).toBeVisible();
  await waitFor(() => expect(screen.queryByText("Nora Quinn")).not.toBeInTheDocument());
});
