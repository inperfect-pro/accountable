import { expect, test } from "vitest";
import { compareDates, fromLocalDateTime, toISODate, toLocalDateTime } from "./dates";

test("a date is the local calendar day", () => {
  expect(toISODate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});

test("plain dates compare as calendar days", () => {
  expect(compareDates("2026-06-14", "2026-06-15")).toBeLessThan(0);
  expect(compareDates("2026-06-15", "2026-06-15")).toBe(0);
  expect(compareDates("2026-10-01", "2026-09-30")).toBeGreaterThan(0);
});

test("a local date and time goes to UTC and back", () => {
  const utc = fromLocalDateTime("2026-06-15T09:30");

  expect(utc).toBe(new Date(2026, 5, 15, 9, 30).toISOString());
  expect(toLocalDateTime(utc)).toBe("2026-06-15T09:30");
});
