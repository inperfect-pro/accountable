import { expect, test } from "vitest";
import { activitySchema } from "./schema";

test("an activity for a contact sends the contact's id and keeps its follow-up date", () => {
  expect(
    activitySchema.parse({
      record: { kind: "contact", id: 7, name: "Nora Quinn" },
      type: "email",
      description: "Sent the brochure",
      happened_at: "2026-06-15T09:30",
      follow_up_date: "2026-06-22",
    }),
  ).toEqual({
    contact_id: 7,
    type: "email",
    description: "Sent the brochure",
    happened_at: new Date(2026, 5, 15, 9, 30).toISOString(),
    follow_up_date: "2026-06-22",
  });
});
