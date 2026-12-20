import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { toISODate } from "../../lib/dates";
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

function renderForm() {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DealForm onClose={() => {}} />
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
