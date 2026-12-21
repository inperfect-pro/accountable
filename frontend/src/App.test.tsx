import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { App } from "./App";
import type { Dashboard } from "./crm/dashboard/api";
import { makeQueryClient } from "./queryClient";
import { page, stubServer } from "./test/app";

const nothing = { count: 0, value_cents: 0, expected_cents: 0 };

const dashboard: Dashboard = {
  open: nothing,
  stages: (["new", "qualified", "proposal", "negotiation"] as const).map((stage) => ({ stage, ...nothing })),
  won_this_month_cents: 0,
  won_last_month_cents: 0,
  won_90_days: 0,
  lost_90_days: 0,
  win_rate: null,
  months: Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    revenue_cents: 0,
    won: 0,
    lost: 0,
  })),
  funnel: (["new", "qualified", "proposal", "negotiation", "won"] as const).map((stage) => ({
    stage,
    count: 0,
    value_cents: 0,
    share: null,
  })),
  follow_ups: { overdue: [], today: [], next_7_days: [] },
  recent: [],
};

const deal = {
  id: 3,
  name: "Atlas renewal",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "new",
  value_cents: 100_000,
  probability: 5,
  expected_cents: 5_000,
  close_date: "2099-01-15",
  position: 1,
};

const contact = {
  id: 4,
  name: "Nora Quinn",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
};

const organization = {
  id: 5,
  name: "Lumen Energy",
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
};

function openApp(path: string) {
  stubServer({
    "GET /dashboard": dashboard,
    "GET /pipeline": { columns: [] },
    "GET /deals": page([]),
    "GET /contacts": page([]),
    "GET /organizations": page([]),
    "GET /deals/3": deal,
    "GET /deals/3/timeline": [],
    "GET /contacts/4": contact,
    "GET /contacts/4/timeline": [],
    "GET /organizations/5": organization,
    "GET /organizations/5/timeline": [],
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return user;
}

test.each([
  ["/", "Dashboard"],
  ["/pipeline", "Pipeline"],
  ["/deals", "Deals"],
  ["/contacts", "Contacts"],
  ["/organizations", "Organizations"],
  ["/deals/3", "Atlas renewal"],
  ["/contacts/4", "Nora Quinn"],
  ["/organizations/5", "Lumen Energy"],
])("%s opens its page", async (path, heading) => {
  openApp(path);

  expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeVisible();
});

test.each(["/nowhere", "/deals/abc", "/contacts/0", "/organizations/1.5"])("%s is a page that isn't there", (path) => {
  openApp(path);

  expect(screen.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
});

test("the rail links to every section and opens it", async () => {
  const user = openApp("/");
  const rail = screen.getByRole("navigation", { name: "Sections" });

  expect(
    within(rail)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Dashboard", "Pipeline", "Deals", "Contacts", "Organizations"]);
  expect(screen.getByRole("img", { name: "Accountable" })).toBeVisible();

  await user.click(within(rail).getByRole("link", { name: "Organizations" }));

  expect(await screen.findByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
  expect(within(rail).getByRole("link", { name: "Organizations" })).toHaveAttribute("aria-current", "page");
  expect(within(rail).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});
