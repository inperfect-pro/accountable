import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Stage } from "../deals/stages";

/** A record found by its name. Only a contact or a deal has an organization, and only a deal a stage. */
export type Found = { id: number; name: string; organization_name: string | null; stage: Stage | null };

export type Matches = { items: Found[]; total: number };

export type SearchResults = Record<"organizations" | "contacts" | "deals", Matches>;

export const useSearch = (text: string) =>
  useQuery({
    queryKey: ["search", text],
    queryFn: async () => ({ text, results: await api.get<SearchResults>("/search", { q: text }) }),
    enabled: text !== "",
    // While someone types on, the last results stay until the new ones come. Those of another search don't.
    placeholderData: (last) => (last && text.startsWith(last.text) ? last : undefined),
  });
