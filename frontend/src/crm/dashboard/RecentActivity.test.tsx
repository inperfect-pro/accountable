import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderApp } from "../../test/app";
import { MAYA, revision } from "../../test/records";
import type { Activity, RecordLink } from "../activities/api";
import { RecentActivity } from "./RecentActivity";

const priya: RecordLink = { kind: "contact", id: 8, name: "Priya Raman", organization_name: "Lumen Energy" };
const renewal: RecordLink = { kind: "deal", id: 5, name: "Atlas renewal", organization_name: null };

let next = 0;
function entry(type: Activity["type"], record: RecordLink, description: string): Activity {
  next += 1;
  return {
    ...revision,
    id: next,
    type,
    record,
    description,
    // Midday in another year reads the same in any time zone.
    happened_at: "2025-03-04T12:00:00Z",
    follow_up_date: null,
    done: false,
  };
}

const headings = () => screen.getAllByRole("listitem").map((item) => item.querySelector("p")!.textContent);

test("each entry says what happened, to whom, and when", () => {
  renderApp(
    <RecentActivity
      entries={[
        entry("call", priya, "Talked through pricing"),
        entry("email", priya, "Sent the contract"),
        entry("note", priya, "Prefers mornings"),
        entry("call", renewal, "Checked the timeline"),
        entry("email", renewal, "Shared the proposal"),
        entry("stage_change", renewal, "Moved from New to Proposal"),
      ]}
    />,
  );

  expect(screen.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  expect(headings()).toEqual([
    "Call with Priya Raman · Talked through pricing",
    "Email to Priya Raman · Sent the contract",
    "Note · Prefers mornings",
    "Call · Checked the timeline",
    "Email · Shared the proposal",
    "Moved from New to Proposal",
  ]);
  expect(screen.getAllByRole("link", { name: "Priya Raman" })[0]).toHaveAttribute("href", "/contacts/8");
  expect(screen.getAllByRole("link", { name: "Atlas renewal" })[0]).toHaveAttribute("href", "/deals/5");
  expect(screen.getAllByText(/· Lumen Energy/)).toHaveLength(3);
  expect(screen.getAllByText("Mar 4, 2025")).toHaveLength(6);
  expect(screen.getAllByText(`by ${MAYA}`)).toHaveLength(6);
  expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
});

test("with nothing logged it says so", () => {
  renderApp(<RecentActivity entries={[]} />);

  expect(screen.getByText("Nothing logged yet.")).toBeVisible();
});

test("the first 8 entries show, and Show more shows the rest", async () => {
  const entries = Array.from({ length: 12 }, (_, index) => entry("note", priya, `Note ${index + 1}`));
  const { user } = renderApp(<RecentActivity entries={entries} />);

  expect(screen.getAllByRole("listitem")).toHaveLength(8);

  await user.click(screen.getByRole("button", { name: "Show more" }));

  expect(screen.getAllByRole("listitem")).toHaveLength(12);
  expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
});
