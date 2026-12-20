import { describe, expect, test } from "vitest";
import {
  formatDate,
  formatLongDate,
  formatMoney,
  formatMonth,
  formatShortMoney,
  formatTime,
  formatWhen,
  parseDollars,
} from "./format";

test.each([
  [1_250_000, "$12,500"],
  [1_250_050, "$12,500.50"],
  [5, "$0.05"],
  [0, "$0"],
])("money %i cents is %s", (cents, text) => {
  expect(formatMoney(cents)).toBe(text);
});

test.each([
  [120_000_000, "$1.2M"],
  [95_000_000, "$950K"],
  [2_500_000, "$25K"],
  [100_000_000, "$1M"],
  [99_000, "$990"],
  [0, "$0"],
])("short money %i cents is %s", (cents, text) => {
  expect(formatShortMoney(cents)).toBe(text);
});

test("dates and times", () => {
  expect(formatDate("2026-12-20")).toBe("Dec 20, 2026");
  expect(formatDate("2026-01-05")).toBe("Jan 5, 2026");
  expect(formatTime(new Date(2026, 11, 20, 15, 45).toISOString())).toBe("3:45 PM");
});

describe("typed dollars become cents", () => {
  test.each([
    ["12500", 1_250_000],
    ["12,500.50", 1_250_050],
    ["$1,200", 120_000],
    [" 0.5 ", 50],
    ["0", 0],
  ])("%s", (text, cents) => {
    expect(parseDollars(text)).toBe(cents);
  });

  test.each(["", "abc", "-5", "12.345", "1.2.3", "1,2"])("%s is refused", (text) => {
    expect(parseDollars(text)).toBeNull();
  });
});

test("when something happened, relative to today", () => {
  const at = (month: number, day: number, year = 2026) => new Date(year, month - 1, day, 9, 15).toISOString();

  expect(formatWhen(at(6, 15), "2026-06-15")).toBe("Today, 9:15 AM");
  expect(formatWhen(at(6, 14), "2026-06-15")).toBe("Yesterday, 9:15 AM");
  expect(formatWhen(at(6, 12), "2026-06-15")).toBe("Jun 12, 9:15 AM");
  expect(formatWhen(at(12, 30, 2025), "2026-06-15")).toBe("Dec 30, 2025");
});

test("a month and a long date", () => {
  expect(formatMonth("2026-06")).toBe("Jun");
  expect(formatMonth("2026-06", "long")).toBe("June 2026");
  expect(formatLongDate("2026-12-20")).toBe("Sunday, December 20, 2026");
});
