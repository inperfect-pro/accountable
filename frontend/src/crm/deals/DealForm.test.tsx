import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { toISODate } from "../../lib/dates";
import { revision } from "../../test/records";
import type { Deal } from "./api";
import { DealForm } from "./DealForm";

const atlas = { id: 1, name: "Atlas Dental Group" };
const lumen = { id: 2, name: "Lumen Energy" };
const nora = { id: 7, name: "Nora Quinn", organization_id: 1, organization_name: "Atlas Dental Group" };

let saved: Record<string, unknown> | undefined;

beforeEach(() => {
  saved = undefined;
  // The server, at the network boundary.
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (options?.method === "POST") {
      saved = JSON.parse(options.body as string);
      return reply({ id: 1, ...saved }, 201);
    }
    const items = url.startsWith("/api/contacts") ? [nora] : [atlas, lumen];
    return reply({ items, total: items.length, page: 1, page_size: 25 });
  });
});

function renderForm(deal?: Deal) {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DealForm deal={deal} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return user;
}

const field = (name: string) => screen.getByLabelText(name);

test("choosing a stage fills in its probability, and a typed one is saved", async () => {
  const user = renderForm();
  expect(field("Probability (%)")).toHaveValue("5");

  await user.selectOptions(field("Stage"), "Proposal");
  expect(field("Probability (%)")).toHaveValue("40");

  await user.clear(field("Probability (%)"));
  await user.type(field("Probability (%)"), "55");
  await user.type(field("Name"), "Expansion");
  await user.type(field("Value ($)"), "1,000");
  await user.type(field("Close date"), "2027-01-15");
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(saved).toMatchObject({ stage: "proposal", probability: 55, value_cents: 100_000 }));
});

test("choosing Won fills in today as the close date", async () => {
  const user = renderForm();

  await user.selectOptions(field("Stage"), "Won");

  expect(field("Close date")).toHaveValue(toISODate(new Date()));
  expect(field("Probability (%)")).toHaveValue("100");
});

test("going back to an open stage before saving brings back the close date Won replaced", async () => {
  const user = renderForm();
  await user.type(field("Close date"), "2027-01-15");

  await user.selectOptions(field("Stage"), "Won");
  await user.selectOptions(field("Stage"), "Lost");
  await user.selectOptions(field("Stage"), "Negotiation");

  expect(field("Close date")).toHaveValue("2027-01-15");
});

test("a close date typed after choosing Won stays when an open stage is chosen again", async () => {
  const user = renderForm();
  await user.type(field("Close date"), "2027-01-15");

  await user.selectOptions(field("Stage"), "Won");
  await user.clear(field("Close date"));
  await user.type(field("Close date"), "2026-05-04");
  await user.selectOptions(field("Stage"), "Proposal");

  expect(field("Close date")).toHaveValue("2026-05-04");
});

test("reopening a deal that was already won keeps its close date", async () => {
  const won: Deal = {
    ...revision,
    id: 4,
    name: "Renewal",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage: "won",
    value_cents: 500_000,
    probability: 100,
    expected_cents: 500_000,
    close_date: "2026-03-02",
    position: 0,
  };
  const user = renderForm(won);

  await user.selectOptions(field("Stage"), "Negotiation");

  expect(field("Close date")).toHaveValue("2026-03-02");
  expect(field("Probability (%)")).toHaveValue("70");
});

test("picking a contact fills in an empty organization", async () => {
  const user = renderForm();

  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  await user.click(await screen.findByRole("option", { name: /Nora Quinn/ }));

  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveValue("Atlas Dental Group");
});

test("picking a contact keeps the organization already chosen", async () => {
  const user = renderForm();

  await user.click(screen.getByRole("combobox", { name: "Organization" }));
  await user.click(await screen.findByRole("option", { name: "Lumen Energy" }));
  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  await user.click(await screen.findByRole("option", { name: /Nora Quinn/ }));

  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveValue("Lumen Energy");
});
