import { describe, expect, test } from "vitest";
import { dealSchema } from "./schema";

const form = {
  name: "Expansion",
  organization: { id: 1, name: "Atlas" },
  contact: null,
  stage: "proposal",
  value: "72,000",
  probability: "40",
  close_date: "2027-01-15",
};

test("turns dollars into cents and pickers into ids", () => {
  expect(dealSchema.parse(form)).toEqual({
    name: "Expansion",
    organization_id: 1,
    contact_id: null,
    stage: "proposal",
    value_cents: 7_200_000,
    probability: 40,
    close_date: "2027-01-15",
  });
});

function messages(change: Partial<Record<keyof typeof form, string>>) {
  return dealSchema.safeParse({ ...form, ...change }).error?.issues.map((issue) => [issue.path[0], issue.message]);
}

describe("refuses", () => {
  test("missing fields", () => {
    expect(messages({ name: "", value: "", close_date: "" })).toEqual([
      ["name", "This field is required."],
      ["value", "This field is required."],
      ["close_date", "This field is required."],
    ]);
  });

  test("a name that is too long", () => {
    expect(messages({ name: "x".repeat(256) })).toEqual([["name", "Must be 255 characters or fewer."]]);
    expect(messages({ name: "x".repeat(255) })).toBeUndefined();
  });

  test("a value below 0 or not a number", () => {
    for (const value of ["-1", "lots"]) {
      expect(messages({ value })).toEqual([["value", "Enter an amount of 0 or more, such as 12,500."]]);
    }
  });

  test("a value over $100,000,000,000", () => {
    expect(messages({ value: "100,000,000,000.01" })).toEqual([["value", "Enter an amount up to $100,000,000,000."]]);
    expect(messages({ value: "100,000,000,000" })).toBeUndefined();
  });

  test("a probability outside 0 to 100", () => {
    for (const probability of ["101", "-1", "12.5", ""]) {
      expect(messages({ probability })).toEqual([["probability", "Enter a whole number from 0 to 100."]]);
    }
    expect(messages({ probability: "0" })).toBeUndefined();
    expect(messages({ probability: "100" })).toBeUndefined();
  });
});
