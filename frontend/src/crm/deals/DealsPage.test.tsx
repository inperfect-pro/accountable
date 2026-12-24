import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Deal } from "./api";
import { DealsPage } from "./DealsPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

const deal = (id: number, name: string, changes: Partial<Deal> = {}): Deal => ({
  ...revision,
  id,
  name,
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: 7,
  contact_name: "Nora Quinn",
  stage: "proposal",
  value_cents: 1_250_000,
  probability: 40,
  expected_cents: 500_000,
  close_date: "2099-03-01",
  position: 0,
  ...changes,
});

const renewal = deal(1, "Renewal");
const expansion = deal(2, "Expansion", {
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "negotiation",
  close_date: "2020-01-15",
});

const open = () => renderApp(<DealsPage />, { path: "/deals", route: "/deals" });

test("lists deals with their links, stage, figures and a Late tag on an open deal past its close date", async () => {
  stubServer({ "GET /deals": page([renewal, expansion]) });
  open();

  const row = (await screen.findByRole("link", { name: "Renewal" })).closest("tr")!;
  expect(screen.getByRole("heading", { name: "Deals" })).toBeVisible();
  expect(screen.getByText("2 deals")).toBeVisible();
  expect(within(row).getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/1");
  expect(within(row).getByRole("link", { name: "Atlas Dental Group" })).toHaveAttribute("href", "/organizations/1");
  expect(within(row).getByRole("link", { name: "Nora Quinn" })).toHaveAttribute("href", "/contacts/7");
  expect(within(row).getByText("Proposal")).toBeVisible();
  expect(within(row).getByText("$12,500")).toBeVisible();
  expect(within(row).getByText("40%")).toBeVisible();
  expect(within(row).getByText("$5,000")).toBeVisible();
  expect(within(row).getByText("Mar 1, 2099")).toBeVisible();
  expect(within(row).queryByText("Late")).not.toBeInTheDocument();

  const late = screen.getByRole("link", { name: "Expansion" }).closest("tr")!;
  expect(within(late).getByText("Late")).toBeVisible();
  expect(within(late).getByText("Jan 15, 2020")).toBeVisible();
  expect(within(late).queryAllByRole("link")).toHaveLength(1);
});

test("a won deal past its close date isn't late", async () => {
  stubServer({ "GET /deals": page([deal(3, "Signed", { stage: "won", close_date: "2020-01-15" })]) });
  open();

  const row = (await screen.findByRole("link", { name: "Signed" })).closest("tr")!;
  expect(within(row).getByText("Won")).toBeVisible();
  expect(within(row).queryByText("Late")).not.toBeInTheDocument();
});

test("with no deals yet, the page offers to make one", async () => {
  stubServer({ "GET /deals": page([]) });
  const { user } = open();

  expect(await screen.findByText("No deals yet.")).toBeVisible();
  expect(screen.getByText("0 deals")).toBeVisible();
  expect(screen.getAllByRole("button", { name: "New deal" })).toHaveLength(2);

  await user.click(screen.getAllByRole("button", { name: "New deal" })[1]);
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeVisible();
});

test("a search sends its text, and one that finds nothing says so", async () => {
  const calls = stubServer({
    "GET /deals": ({ search }) => (search.get("q") ? page([]) : page([renewal])),
  });
  const { user } = open();
  await screen.findByRole("link", { name: "Renewal" });

  await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "zzz");

  expect(await screen.findByText("No deals match your search.")).toBeVisible();
  expect(screen.getAllByRole("button", { name: "New deal" })).toHaveLength(1);
  expect(calls.at(-1)!.search.get("q")).toBe("zzz");
});

test("a list that can't be loaded says why", async () => {
  stubServer({ "GET /deals": failure(500, { form: "The database is busy." }) });
  open();

  expect(await screen.findByText("The database is busy.")).toBeVisible();
});

test("sorting by a column and turning the page ask the server", async () => {
  const calls = stubServer({ "GET /deals": page([renewal], 30) });
  const { user } = open();
  await screen.findByRole("link", { name: "Renewal" });
  expect(calls[0].search.get("sort")).toBe("close_date");

  await user.click(screen.getByRole("button", { name: "Value" }));
  await waitFor(() => expect(calls.at(-1)!.search.get("sort")).toBe("value_cents"));

  await user.click(screen.getByRole("button", { name: /Next/ }));
  await waitFor(() => expect(calls.at(-1)!.search.get("page")).toBe("2"));
});

test("clicking a row opens the deal", async () => {
  stubServer({ "GET /deals": page([renewal]) });
  const { user } = open();

  await user.click(await screen.findByText("$12,500"));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
});

test("a deal's edit button opens it in the form", async () => {
  stubServer({ "GET /deals": page([renewal]) });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Edit Renewal" }));

  const form = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Renewal");
  await user.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting a deal says how many activities go with it, then removes it", async () => {
  let deleted = false;
  const calls = stubServer({
    "GET /deals": () => page(deleted ? [expansion] : [renewal, expansion]),
    "GET /deals/1/delete-impact": { activities: 3 },
    "DELETE /deals/1": () => {
      deleted = true;
    },
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Renewal" }));

  const dialog = await screen.findByRole("dialog", { name: "Delete Renewal?" });
  expect(await within(dialog).findByText("Its 3 activities will be deleted.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Deal deleted")).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(screen.queryByRole("link", { name: "Renewal" })).not.toBeInTheDocument());
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/deals/1")).toBe(true);
});

test("a deal with no activities says so before it is deleted", async () => {
  stubServer({ "GET /deals": page([renewal]), "GET /deals/1/delete-impact": { activities: 0 } });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Renewal" }));

  expect(await screen.findByText("It has no activities.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("a delete that fails keeps the dialog open and says why", async () => {
  stubServer({
    "GET /deals": page([renewal]),
    "GET /deals/1/delete-impact": { activities: 1 },
    "DELETE /deals/1": failure(404, { form: "This deal no longer exists." }),
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Renewal" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Renewal?" });
  expect(await within(dialog).findByText("Its 1 activity will be deleted.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This deal no longer exists.");
  expect(dialog).toBeVisible();
});

test("when the linked records can't be counted, the dialog says why and can't delete", async () => {
  stubServer({
    "GET /deals": page([renewal]),
    "GET /deals/1/delete-impact": failure(500, { form: "Couldn't count the activities." }),
  });
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "Delete Renewal" }));

  const dialog = await screen.findByRole("dialog", { name: "Delete Renewal?" });
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn't count the activities.");
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
});
