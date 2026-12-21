import { expect, test } from "vitest";
import { dueLabel, followUpGroup, groupFollowUps } from "./followUps";

const today = "2026-06-15"; // a Monday

test.each([
  ["2026-06-14", "overdue"],
  ["2026-06-15", "today"],
  ["2026-06-16", "next_7_days"],
  ["2026-06-22", "next_7_days"],
  ["2026-06-23", null],
])("a follow-up on %s is %s", (follow_up_date, group) => {
  expect(followUpGroup({ follow_up_date, done: false }, today)).toBe(group);
});

test("done ones and activities without a follow-up are left out", () => {
  const entries = [
    { id: 1, follow_up_date: "2026-06-14", done: true },
    { id: 2, follow_up_date: null, done: false },
    { id: 3, follow_up_date: "2026-06-14", done: false },
    { id: 4, follow_up_date: "2026-06-15", done: false },
    { id: 5, follow_up_date: "2026-06-22", done: false },
  ];

  const groups = groupFollowUps(entries, today);

  expect(
    Object.fromEntries(Object.entries(groups).map(([name, items]) => [name, items.map((item) => item.id)])),
  ).toEqual({ overdue: [3], today: [4], next_7_days: [5] });
});

test.each([
  ["2026-06-11", "4 days overdue"],
  ["2026-06-14", "1 day overdue"],
  ["2026-06-15", "Today"],
  ["2026-06-16", "Tue, Jun 16"],
])("%s is labelled %s", (date, label) => {
  expect(dueLabel(date, today)).toBe(label);
});
