import { expect, test } from "vitest";
import { organizationSchema } from "./schema";

test("only the name is required, and blanks are sent as nothing", () => {
  const form = { name: "  Northwind Ltd ", website: "", industry: "Retail", notes: "  " };

  expect(organizationSchema.parse(form)).toEqual({
    name: "Northwind Ltd",
    website: null,
    industry: "Retail",
    notes: null,
  });
  expect(organizationSchema.safeParse({ ...form, name: "  " }).error?.issues[0].message).toBe(
    "This field is required.",
  );
});

test.each(["name", "website", "industry"])("refuses a %s that is too long, but notes can be longer", (field) => {
  const form = { name: "Northwind", website: "", industry: "", notes: "n".repeat(5000) };
  const long = (length: number) => organizationSchema.safeParse({ ...form, [field]: "x".repeat(length) });

  expect(long(255).success).toBe(true);
  expect(long(256).error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
    [field, "Must be 255 characters or fewer."],
  ]);
});
