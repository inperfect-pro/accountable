import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { addDays, today } from "../../lib/dates";
import { renderApp, stubServer } from "../../test/app";
import { MAYA, revision } from "../../test/records";
import type { Activity, RecordLink } from "../activities/api";
import { FollowUps } from "./FollowUps";

const nora: RecordLink = { kind: "contact", id: 7, name: "Nora Quinn", organization_name: "Atlas Dental Group" };
const renewal: RecordLink = { kind: "deal", id: 5, name: "Atlas renewal", organization_name: null };

let next = 0;
function followUp(description: string, inDays: number, record: RecordLink = nora): Activity {
  next += 1;
  return {
    ...revision,
    id: next,
    type: "call",
    record,
    description,
    happened_at: "2025-03-04T12:00:00Z",
    follow_up_date: addDays(today(), inDays),
    done: false,
  };
}

test("follow-ups show what to do, for whom, and when it is due", () => {
  renderApp(
    <FollowUps
      groups={{
        overdue: [followUp("Send the revised quote", -3)],
        today: [followUp("Call back", 0, renewal)],
        next_7_days: [followUp("Book the demo", 2)],
      }}
    />,
  );

  expect(screen.getByText("1 overdue · 2 in the next 7 days")).toBeVisible();
  expect(screen.getByText("3 days overdue")).toBeVisible();
  expect(screen.getByText("Today")).toBeVisible();
  expect(screen.getAllByRole("link", { name: "Nora Quinn" })[0]).toHaveAttribute("href", "/contacts/7");
  expect(screen.getByRole("link", { name: "Atlas renewal" })).toHaveAttribute("href", "/deals/5");
  expect(screen.getAllByText(/· Atlas Dental Group/)).toHaveLength(2);
  expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  expect(screen.getAllByText(`by ${MAYA}`)).toHaveLength(3);
});

test("with nothing due it says how to add one", () => {
  renderApp(<FollowUps groups={{ overdue: [], today: [], next_7_days: [] }} />);

  expect(screen.getByText("0 overdue · 0 in the next 7 days")).toBeVisible();
  expect(screen.getByText("No follow-ups due. Log an activity with a follow-up date.")).toBeVisible();
});

test("a follow-up can't be ticked again while it is saved", async () => {
  const item = followUp("Send the revised quote", -1);
  stubServer({ [`PATCH /activities/${item.id}`]: () => new Promise(() => {}) });
  const { user } = renderApp(<FollowUps groups={{ overdue: [item], today: [], next_7_days: [] }} />);

  await user.click(screen.getByRole("checkbox"));

  await waitFor(() => expect(screen.getByRole("checkbox")).toBeDisabled());
});

test("marking a follow-up done saves it and says so", async () => {
  const item = followUp("Send the revised quote", -1);
  const calls = stubServer({ [`PATCH /activities/${item.id}`]: { ...item, done: true } });
  const { user } = renderApp(<FollowUps groups={{ overdue: [item], today: [], next_7_days: [] }} />);

  await user.click(screen.getByRole("checkbox", { name: "Mark done: Send the revised quote" }));

  expect(await screen.findByText("Marked done")).toBeVisible();
  await waitFor(() => expect(calls.find((call) => call.method === "PATCH")).toMatchObject({ body: { done: true } }));
});

test("the first 8 follow-ups show, and Show more shows the rest", async () => {
  const items = Array.from({ length: 10 }, (_, index) => followUp(`Task ${index + 1}`, 1));
  const { user } = renderApp(<FollowUps groups={{ overdue: [], today: [], next_7_days: items }} />);

  expect(screen.getAllByRole("checkbox")).toHaveLength(8);

  await user.click(screen.getByRole("button", { name: "Show more" }));

  expect(screen.getAllByRole("checkbox")).toHaveLength(10);
  expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
});

test("while one follow-up is being saved, only that one is ticked", async () => {
  const first = followUp("Send the revised quote", 0);
  const second = followUp("Book the demo", 1);
  let answer!: () => void;
  // The server, at the network boundary, takes its time to answer.
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise<Response>((resolve) => {
        answer = () => resolve(new Response(JSON.stringify({ ...first, done: true })));
      }),
  );
  const { user } = renderApp(<FollowUps groups={{ overdue: [], today: [first], next_7_days: [second] }} />);

  await user.click(screen.getByRole("checkbox", { name: "Mark done: Send the revised quote" }));

  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Mark done: Send the revised quote" })).toBeChecked(),
  );
  expect(screen.getByRole("checkbox", { name: "Mark done: Book the demo" })).not.toBeChecked();
  await waitFor(() => expect(answer).toBeDefined());
  answer();
  expect(await screen.findByText("Marked done")).toBeVisible();
});
