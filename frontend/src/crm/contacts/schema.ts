import { z } from "zod";

const optional = z
  .string()
  .trim()
  .transform((text) => text || null);

export const CONTACT_STATUSES = ["lead", "qualified", "customer"] as const;

export const contactSchema = z
  .object({
    name: z.string().trim().min(1, "This field is required."),
    email: z
      .string()
      .trim()
      .refine(
        (text) => text === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text),
        "Enter an email address like name@company.com.",
      )
      .transform((text) => text || null),
    phone: optional,
    job_title: optional,
    status: z.enum(CONTACT_STATUSES),
    organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  })
  .transform(({ organization, ...contact }) => ({ ...contact, organization_id: organization?.id ?? null }));

export type ContactFields = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
