import { z } from "zod";
import { requiredShortText } from "../../lib/fields";
import { parseDollars } from "../../lib/format";
import { STAGES } from "./stages";

/** The largest value the server takes: $100,000,000,000. */
const MAX_CENTS = 10 ** 13;

const picked = z.object({ id: z.number(), name: z.string() }).nullable();

export const dealSchema = z
  .object({
    name: requiredShortText,
    organization: picked,
    contact: picked,
    stage: z.enum(STAGES),
    value: z.string().transform((text, context) => {
      const cents = parseDollars(text);
      if (cents === null) {
        const message =
          text.trim() === "" ? "This field is required." : "Enter an amount of 0 or more, such as 12,500.";
        context.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      if (cents > MAX_CENTS) {
        context.addIssue({ code: "custom", message: "Enter an amount up to $100,000,000,000." });
        return z.NEVER;
      }
      return cents;
    }),
    probability: z
      .string()
      .trim()
      .refine((text) => /^\d+$/.test(text) && Number(text) <= 100, "Enter a whole number from 0 to 100.")
      .transform(Number),
    close_date: z.string().min(1, "This field is required."),
  })
  .transform(({ organization, contact, value, ...deal }) => ({
    ...deal,
    organization_id: organization?.id ?? null,
    contact_id: contact?.id ?? null,
    value_cents: value,
  }));

export type DealFields = z.input<typeof dealSchema>;
export type DealData = z.output<typeof dealSchema>;
