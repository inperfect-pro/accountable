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
