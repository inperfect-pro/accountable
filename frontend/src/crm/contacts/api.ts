import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Revision, api, type Page, type Params } from "../../api/client";
import type { CONTACT_STATUSES, ContactData } from "./schema";

export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export type Contact = Revision & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
};

export type ContactImpact = { deals: number; activities: number };

export const listContacts = (params: Params) => api.get<Page<Contact>>("/contacts", params);

export const useContacts = (params: Params) =>
  useQuery({
    queryKey: ["contacts", "list", params],
    queryFn: () => listContacts(params),
    placeholderData: keepPreviousData,
  });

export const useContact = (id: number) =>
  useQuery({ queryKey: ["contacts", id], queryFn: () => api.get<Contact>(`/contacts/${id}`) });

export const useContactImpact = (id: number) =>
  useQuery({
    queryKey: ["contacts", id, "delete-impact"],
    queryFn: () => api.get<ContactImpact>(`/contacts/${id}/delete-impact`),
  });

export const useSaveContact = (id?: number, version?: number) =>
  useMutation({
    mutationFn: (data: ContactData) =>
      id ? api.patch<Contact>(`/contacts/${id}`, { ...data, version }) : api.post<Contact>("/contacts", data),
  });

export function useDeleteContact(id: number, version: number, onDeleted: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/contacts/${id}`, version);
      await client.cancelQueries({ queryKey: ["contacts", id] });
    },
    onSuccess: () => {
      // Leave first: what is left of this record on screen must not be fetched again.
      onDeleted();
      client.removeQueries({ queryKey: ["contacts", id] });
    },
  });
}
