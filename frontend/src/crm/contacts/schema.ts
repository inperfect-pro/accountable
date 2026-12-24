import { z } from "zod";
import { optionalShortText, requiredShortText, shortText } from "../../lib/fields";

export const CONTACT_STATUSES = ["lead", "qualified", "customer"] as const;

export const contactSchema = z
  .object({
    name: requiredShortText,
    email: shortText
      .refine(
        (text) => text === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text),
        "Enter an email address like name@company.com.",
      )
      .transform((text) => text || null),
    phone: optionalShortText,
    job_title: optionalShortText,
    status: z.enum(CONTACT_STATUSES),
    organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  })
  .transform(({ organization, ...contact }) => ({ ...contact, organization_id: organization?.id ?? null }));

export type ContactFields = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
