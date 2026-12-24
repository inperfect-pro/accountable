import { z } from "zod";

/** Text that tables sort by. The server has the same limit. */
export const shortText = z.string().trim().max(255, "Must be 255 characters or fewer.");

export const requiredShortText = shortText.min(1, "This field is required.");

export const optionalShortText = shortText.transform((text) => text || null);
