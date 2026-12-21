import { expect, test } from "vitest";
import { dueLabel } from "./followUps";

test("a follow-up far ahead is labelled with its full date", () => {
  expect(dueLabel("2027-06-15", "2026-06-15")).toBe("Jun 15, 2027");
});
