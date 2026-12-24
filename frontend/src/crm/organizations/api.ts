import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Revision, api, type Page, type Params } from "../../api/client";
import type { OrganizationData } from "./schema";

export type Organization = Revision & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type OrganizationImpact = { contacts: number; deals: number };

export const listOrganizations = (params: Params) => api.get<Page<Organization>>("/organizations", params);

export const useOrganizations = (params: Params) =>
  useQuery({
    queryKey: ["organizations", "list", params],
    queryFn: () => listOrganizations(params),
    placeholderData: keepPreviousData,
  });

export const useOrganization = (id: number) =>
  useQuery({ queryKey: ["organizations", id], queryFn: () => api.get<Organization>(`/organizations/${id}`) });

export const useOrganizationImpact = (id: number) =>
  useQuery({
    queryKey: ["organizations", id, "delete-impact"],
    queryFn: () => api.get<OrganizationImpact>(`/organizations/${id}/delete-impact`),
  });

export const useSaveOrganization = (id?: number, version?: number) =>
  useMutation({
    mutationFn: (data: OrganizationData) =>
      id
        ? api.patch<Organization>(`/organizations/${id}`, { ...data, version })
        : api.post<Organization>("/organizations", data),
  });

export function useDeleteOrganization(id: number, version: number, onDeleted: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/organizations/${id}`, version);
      // Nothing about this record is left to fetch again.
      await client.cancelQueries({ queryKey: ["organizations", id] });
    },
    onSuccess: () => {
      // Leave first: what is left of this record on screen must not be fetched again.
      onDeleted();
      client.removeQueries({ queryKey: ["organizations", id] });
    },
  });
}
