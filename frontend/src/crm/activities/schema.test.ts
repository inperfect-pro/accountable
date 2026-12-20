import { expect, test } from "vitest";
import { activitySchema } from "./schema";

const form = {
  record: { kind: "deal" as const, id: 4, name: "Renewal" },
  type: "call",
  description: " Rang about terms. ",
  happened_at: "2026-06-15T09:30",
  follow_up_date: "",
};

test("sends the record's id and the time in UTC", () => {
  expect(activitySchema.parse(form)).toEqual({
    deal_id: 4,
    type: "call",
    description: "Rang about terms.",
    happened_at: new Date(2026, 5, 15, 9, 30).toISOString(),
    follow_up_date: null,
  });
});

test.each([
  [{ description: "  " }, "description", "This field is required."],
  [{ happened_at: "" }, "happened_at", "This field is required."],
  [{ record: null }, "record", "Choose a contact or a deal."],
])("refuses %o", (change, field, message) => {
  const issues = activitySchema.safeParse({ ...form, ...change }).error?.issues;

  expect(issues?.map((issue) => [issue.path[0], issue.message])).toEqual([[field, message]]);
});
