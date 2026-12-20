import { z } from "zod";

const optional = z
  .string()
  .trim()
  .transform((text) => text || null);

export const organizationSchema = z.object({
  name: z.string().trim().min(1, "This field is required."),
  website: optional,
  industry: optional,
  notes: optional,
});

export type OrganizationFields = z.input<typeof organizationSchema>;
export type OrganizationData = z.output<typeof organizationSchema>;
