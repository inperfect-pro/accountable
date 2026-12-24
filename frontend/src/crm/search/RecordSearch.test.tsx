import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { failure, type Handler, renderApp, stubServer } from "../../test/app";
import type { Found, SearchResults } from "./api";
import { RecordSearch } from "./RecordSearch";

afterEach(() => {
  vi.unstubAllGlobals();
});

const found = (id: number, name: string, changes: Partial<Found> = {}): Found => ({
  id,
  name,
  organization_name: null,
  stage: null,
  ...changes,
});
const matches = (items: Found[] = [], total = items.length) => ({ items, total });

const harbor: SearchResults = {
  organizations: matches([found(1, "Harbor Logistics")]),
  contacts: matches([found(7, "Nora Harborne", { organization_name: "Harbor Logistics" }), found(8, "Al Harbor")]),
  deals: matches([found(3, "Harbor lease", { organization_name: "Harbor Logistics", stage: "proposal" })]),
};
const nothing: SearchResults = { organizations: matches(), contacts: matches(), deals: matches() };

function Address() {
  return <output>{useLocation().pathname}</output>;
}

function open(answer: Handler | object = harbor) {
  const calls = stubServer({ "GET /search": answer });
  const { user } = renderApp(
    <>
      <RecordSearch />
      <Address />
      <button>Elsewhere</button>
    </>,
  );
  return { calls, user };
}

const box = () => screen.getByRole("combobox", { name: "Find an organization, contact or deal" });
const options = () => screen.queryAllByRole("option").map((option) => option.textContent);
const address = () => screen.getByRole("status", { name: "" }).textContent;

test("shows what was found in three groups, with what tells records apart", async () => {
  const leases = [1, 2, 3, 4].map((number) => found(10 + number, `Harbor lease ${number}`, { stage: "new" }));
  const deals12 = matches([...harbor.deals.items, ...leases], 12);
  const { calls, user } = open({ ...harbor, deals: deals12 });

  await user.type(box(), " harbor ");

  const deals = await screen.findByRole("group", { name: "Deals" });
  expect(within(deals).getAllByRole("option")[0]).toHaveTextContent("Harbor leaseHarbor LogisticsProposal");
  expect(within(deals).getByText("First 5 of 12. Keep typing to narrow it down.")).toBeVisible();
  const contacts = screen.getByRole("group", { name: "Contacts" });
  expect(within(contacts).getAllByRole("option")).toHaveLength(2);
  expect(within(contacts).queryByText(/^First/)).not.toBeInTheDocument();
  expect(options()[0]).toBe("Harbor Logistics");
  // One question for the whole word, once typing stops.
  expect(calls.map((call) => call.search.get("q"))).toEqual(["harbor"]);
});

test("leaves out a group without results", async () => {
  const { user } = open({ ...nothing, contacts: harbor.contacts });

  await user.type(box(), "har");

  expect(await screen.findByRole("group", { name: "Contacts" })).toBeVisible();
  expect(screen.getAllByRole("group")).toHaveLength(1);
});

test("clicking a result opens its page, closes the list and empties the box", async () => {
  const { user } = open();

  await user.type(box(), "harbor");
  await user.click(await screen.findByRole("option", { name: /Nora Harborne/ }));

  expect(address()).toBe("/contacts/7");
  expect(box()).toHaveValue("");
  expect(options()).toEqual([]);
});

test("the arrows move through every group, and Enter opens the chosen one", async () => {
  const { user } = open();

  await user.type(box(), "harbor");
  await screen.findAllByRole("option");
  await user.keyboard("{Enter}");
  expect(address()).toBe("/"); // none was chosen yet

  await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}{ArrowDown}");
  expect(screen.getByRole("option", { name: /Harbor lease/ })).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{Enter}");

  expect(address()).toBe("/deals/3");
  expect(box()).toHaveValue("");
});

test("Escape closes the list, and typing on opens it again", async () => {
  const { user } = open();

  await user.type(box(), "harbor");
  await screen.findAllByRole("option");
  await user.keyboard("{Escape}");
  expect(options()).toEqual([]);
  expect(box()).toHaveValue("harbor");
  expect(box()).toHaveAttribute("aria-expanded", "false");

  await user.type(box(), "n");
  expect(await screen.findAllByRole("option")).toHaveLength(4);
});

test("leaving the box with a result chosen by the arrows closes the list and opens nothing", async () => {
  const { user } = open();

  await user.type(box(), "harbor");
  await screen.findAllByRole("option");
  await user.keyboard("{ArrowDown}");
  await user.tab();

  expect(options()).toEqual([]);
  expect(address()).toBe("/");
  expect(box()).toHaveValue("harbor");
});

test("says when nothing matches, and for what", async () => {
  const { user } = open(nothing);

  await user.type(box(), "zzz ");

  expect(await screen.findByText("Nothing found for zzz")).toBeVisible();
});

test("says when the search fails, and typing on tries again", async () => {
  let works = false;
  const { user } = open(() => (works ? harbor : failure(500, { form: "Boom" })));

  await user.type(box(), "harb");
  expect(await screen.findByText("Search didn't work. Try again.")).toBeVisible();

  works = true;
  await user.type(box(), "o");
  expect(await screen.findAllByRole("option")).toHaveLength(4);
  expect(screen.queryByText("Search didn't work. Try again.")).not.toBeInTheDocument();
});

test("spaces alone search for nothing", async () => {
  const { calls, user } = open();

  await user.type(box(), "   ");
  await new Promise((resolve) => setTimeout(resolve, 300));

  expect(calls).toEqual([]);
  expect(box()).toHaveAttribute("aria-expanded", "false");
});

test("emptying the box closes the list at once, and a new search doesn't show the old results", async () => {
  let answer: (value: unknown) => void = () => {};
  const { user } = open(({ search }: { search: URLSearchParams }) =>
    search.get("q") === "harbor" ? harbor : new Promise((resolve) => (answer = resolve)),
  );
  await user.type(box(), "harbor");
  await screen.findAllByRole("option");

  await user.clear(box());
  expect(options()).toEqual([]);

  await user.type(box(), "zen");
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(options()).toEqual([]);
  answer({ ...nothing, organizations: matches([found(2, "Zenith Labs")]) });
  await waitFor(() => expect(options()).toEqual(["Zenith Labs"]));
});
