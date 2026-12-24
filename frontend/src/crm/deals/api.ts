import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Revision, api, type Page, type Params } from "../../api/client";
import type { DealData } from "./schema";
import type { Stage } from "./stages";

export type Deal = Revision & {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string;
  position: number;
};

export type DealImpact = { activities: number };

export const useDeals = (params: Params) =>
  useQuery({
    queryKey: ["deals", "list", params],
    queryFn: () => api.get<Page<Deal>>("/deals", params),
    placeholderData: keepPreviousData,
  });

export const useDeal = (id: number) =>
  useQuery({ queryKey: ["deals", id], queryFn: () => api.get<Deal>(`/deals/${id}`) });

export const useDealImpact = (id: number) =>
  useQuery({
    queryKey: ["deals", id, "delete-impact"],
    queryFn: () => api.get<DealImpact>(`/deals/${id}/delete-impact`),
  });

export const useSaveDeal = (id?: number, version?: number) =>
  useMutation({
    mutationFn: (data: Partial<DealData>) =>
      id ? api.patch<Deal>(`/deals/${id}`, { ...data, version }) : api.post<Deal>("/deals", data),
  });

export function useDeleteDeal(id: number, version: number, onDeleted: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/deals/${id}`, version);
      await client.cancelQueries({ queryKey: ["deals", id] });
    },
    onSuccess: () => {
      // Leave first: what is left of this record on screen must not be fetched again.
      onDeleted();
      client.removeQueries({ queryKey: ["deals", id] });
    },
  });
}
