import { z } from "zod";
import { fromLocalDateTime } from "../../lib/dates";

export const ACTIVITY_TYPES = ["note", "call", "email"] as const;

export const activitySchema = z
  .object({
    record: z
      .object({ kind: z.enum(["contact", "deal"]), id: z.number(), name: z.string() })
      .nullable()
      .refine((record) => record !== null, "Choose a contact or a deal."),
    type: z.enum(ACTIVITY_TYPES),
    description: z.string().trim().min(1, "This field is required."),
    happened_at: z.string().min(1, "This field is required."),
    follow_up_date: z.string().transform((date) => date || null),
  })
  .transform(({ record, happened_at, ...activity }) => ({
    ...(record!.kind === "contact" ? { contact_id: record!.id } : { deal_id: record!.id }),
    ...activity,
    happened_at: fromLocalDateTime(happened_at),
  }));

export type ActivityFields = z.input<typeof activitySchema>;
export type ActivityData = z.output<typeof activitySchema>;
