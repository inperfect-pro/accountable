import { z } from "zod";
import { optionalShortText, requiredShortText } from "../../lib/fields";

export const organizationSchema = z.object({
  name: requiredShortText,
  website: optionalShortText,
  industry: optionalShortText,
  notes: z
    .string()
    .trim()
    .transform((text) => text || null),
});

export type OrganizationFields = z.input<typeof organizationSchema>;
export type OrganizationData = z.output<typeof organizationSchema>;
