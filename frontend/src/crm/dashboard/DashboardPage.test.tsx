import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { addDays, today } from "../../lib/dates";
import { formatLongDate } from "../../lib/format";
import { failure, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Activity } from "../activities/api";
import type { Dashboard } from "./api";
import { DashboardPage } from "./DashboardPage";

const followUp: Activity = {
  ...revision,
  id: 3,
  type: "call",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: "Atlas Dental Group" },
  description: "Send the revised quote",
  happened_at: "2025-03-04T12:00:00Z",
  follow_up_date: addDays(today(), -2),
  done: false,
};

const logged: Activity = {
  ...revision,
  id: 4,
  type: "email",
  record: { kind: "contact", id: 8, name: "Priya Raman", organization_name: null },
  description: "Sent the contract",
  happened_at: "2025-03-04T12:00:00Z",
  follow_up_date: null,
  done: false,
};

function dashboard(changes: Partial<Dashboard> = {}): Dashboard {
  return {
    open: { count: 3, value_cents: 8_000_00, expected_cents: 1_800_00 },
    stages: [
      { stage: "new", count: 2, value_cents: 4_000_00, expected_cents: 200_00 },
      { stage: "qualified", count: 0, value_cents: 0, expected_cents: 0 },
      { stage: "proposal", count: 1, value_cents: 4_000_00, expected_cents: 1_600_00 },
      { stage: "negotiation", count: 0, value_cents: 0, expected_cents: 0 },
    ],
    won_this_month_cents: 1_500_00,
    won_last_month_cents: 1_000_00,
    won_90_days: 3,
    lost_90_days: 2,
    win_rate: 0.6,
    months: Array.from({ length: 12 }, (_, index) => ({
      month: `2026-${String(index + 1).padStart(2, "0")}`,
      revenue_cents: index * 100_00,
      won: index % 3,
      lost: index % 2,
    })),
    funnel: [
      { stage: "new", count: 5, value_cents: 10_000_00, share: null },
      { stage: "qualified", count: 4, value_cents: 8_000_00, share: 0.8 },
      { stage: "proposal", count: 2, value_cents: 4_000_00, share: 0.5 },
      { stage: "negotiation", count: 1, value_cents: 2_000_00, share: 0.5 },
      { stage: "won", count: 1, value_cents: 1_000_00, share: 0.5 },
    ],
    follow_ups: { overdue: [followUp], today: [], next_7_days: [] },
    recent: [logged],
    ...changes,
  };
}

function open(data: Dashboard | Response = dashboard()) {
  stubServer({ "GET /dashboard": data });
  return renderApp(<DashboardPage />);
}

const region = (name: string) => screen.getByRole("region", { name });

test("the dashboard shows the open pipeline, revenue, win rate and every panel", async () => {
  open();

  expect(screen.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  expect(screen.getByText(formatLongDate(today()))).toBeVisible();

  const pipeline = await screen.findByRole("region", { name: "Open pipeline" });
  expect(within(pipeline).getByText("$8,000")).toHaveAttribute("title", "$8,000");
  expect(pipeline).toHaveTextContent("3 open deals");
  expect(pipeline).toHaveTextContent("$1,800 expected revenue");

  const revenue = region("Revenue won this month");
  expect(within(revenue).getByText("$1,500")).toBeVisible();
  expect(within(revenue).getByLabelText("Up")).toBeInTheDocument();
  expect(revenue).toHaveTextContent("50%");
  expect(revenue).toHaveTextContent("Last month $1,000");

  const winRate = region("Win rate, last 90 days");
  expect(within(winRate).getByText("60%")).toBeVisible();
  expect(within(winRate).getByRole("meter", { name: "Win rate" })).toHaveAttribute("aria-valuenow", "60");
  expect(winRate).toHaveTextContent("3 won, 2 lost");

  for (const panel of ["Pipeline by stage", "Revenue won", "Deals won and lost", "Sales funnel"]) {
    expect(region(panel)).toBeVisible();
  }
  expect(within(region("Follow-ups")).getByText("Send the revised quote")).toBeVisible();
  expect(within(region("Recent activity")).getByText("Email to Priya Raman")).toBeVisible();
});

test("a month worse than the last shows the drop, and a huge pipeline is shortened", async () => {
  open(
    dashboard({
      open: { count: 1, value_cents: 120_000_000_00, expected_cents: 6_000_000_00 },
      won_this_month_cents: 500_00,
      won_last_month_cents: 1_000_00,
    }),
  );

  const pipeline = await screen.findByRole("region", { name: "Open pipeline" });
  expect(within(pipeline).getByText("$120M")).toHaveAttribute("title", "$120,000,000");
  expect(pipeline).toHaveTextContent("1 open deal");
  expect(pipeline).not.toHaveTextContent("1 open deals");

  const revenue = region("Revenue won this month");
  expect(within(revenue).getByLabelText("Down")).toBeInTheDocument();
  expect(revenue).toHaveTextContent("50%");
});

test("with nothing won last month or closed lately there is no change or win rate", async () => {
  open(dashboard({ won_last_month_cents: 0, win_rate: null, won_90_days: 0, lost_90_days: 0 }));

  const revenue = await screen.findByRole("region", { name: "Revenue won this month" });
  expect(within(revenue).queryByLabelText("Up")).not.toBeInTheDocument();
  expect(within(revenue).queryByLabelText("Down")).not.toBeInTheDocument();
  expect(revenue).toHaveTextContent("Last month $0");

  const winRate = region("Win rate, last 90 days");
  expect(winRate).toHaveTextContent("No closed deals in the last 90 days");
  expect(within(winRate).queryByRole("meter")).not.toBeInTheDocument();
});

test("a dashboard that can't be loaded says why", async () => {
  open(failure(500, { form: "The database is busy." }));

  expect(await screen.findByText("The database is busy.")).toBeVisible();
  expect(screen.queryByRole("region", { name: "Open pipeline" })).not.toBeInTheDocument();
});

test("New deal and Log activity open their forms", async () => {
  const { user } = open();
  await screen.findByRole("region", { name: "Open pipeline" });

  await user.click(screen.getByRole("button", { name: "New deal" }));
  const deal = await screen.findByRole("dialog", { name: "New deal" });
  await user.click(within(deal).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  await user.click(screen.getByRole("button", { name: "Log activity" }));
  const activity = await screen.findByRole("dialog", { name: "Log activity" });
  await user.click(within(activity).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
