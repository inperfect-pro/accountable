import { expect, test } from "vitest";
import { contactSchema } from "./schema";

const form = {
  name: "Lena Ortiz",
  email: "",
  phone: "",
  job_title: "",
  status: "lead",
  organization: { id: 3, name: "Brightline Studio" },
};

test("sends the organization's id", () => {
  expect(contactSchema.parse(form)).toEqual({
    name: "Lena Ortiz",
    email: null,
    phone: null,
    job_title: null,
    status: "lead",
    organization_id: 3,
  });
});

test("needs a name", () => {
  expect(contactSchema.safeParse({ ...form, name: "" }).success).toBe(false);
});

test.each(["lena", "lena@studio", "le na@studio.example"])("refuses the email %s", (email) => {
  expect(contactSchema.safeParse({ ...form, email }).error?.issues[0].message).toBe(
    "Enter an email address like name@company.com.",
  );
});

test("accepts an email", () => {
  expect(contactSchema.parse({ ...form, email: " lena@studio.example " }).email).toBe("lena@studio.example");
});

test.each(["name", "email", "phone", "job_title"])("refuses a %s that is too long", (field) => {
  const long = (length: number) =>
    contactSchema.safeParse({ ...form, [field]: "a@studio.example".padStart(length, "x") });

  expect(long(255).success).toBe(true);
  expect(long(256).error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
    [field, "Must be 255 characters or fewer."],
  ]);
});
