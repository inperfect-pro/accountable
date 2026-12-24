import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { actionError, type Revision, api } from "../../api/client";
import type { ActivityData, ACTIVITY_TYPES } from "./schema";

export type ActivityType = (typeof ACTIVITY_TYPES)[number] | "stage_change";

export const TYPE_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};

export type RecordLink = { kind: "contact" | "deal"; id: number; name: string; organization_name: string | null };

export type Activity = Revision & {
  id: number;
  type: ActivityType;
  record: RecordLink;
  description: string;
  happened_at: string;
  follow_up_date: string | null;
  done: boolean;
};

export const recordPath = (record: RecordLink) => `/${record.kind}s/${record.id}`;

export const useTimeline = (section: "organizations" | "contacts" | "deals", id: number) =>
  useQuery({
    queryKey: [section, id, "timeline"],
    queryFn: () => api.get<Activity[]>(`/${section}/${id}/timeline`),
  });

export const useSaveActivity = (id?: number, version?: number) =>
  useMutation({
    mutationFn: (data: ActivityData) => {
      if (!id) return api.post<Activity>("/activities", data);
      // An entry stays with its contact or deal: only its own details can change.
      const { type, description, happened_at, follow_up_date } = data;
      return api.patch<Activity>(`/activities/${id}`, { type, description, happened_at, follow_up_date, version });
    },
  });

/** Marks a follow-up done. A failure says so, wherever the checkbox or button is. */
export const useMarkDone = () =>
  useMutation({
    mutationFn: ({ id, version }: Activity) => api.patch<Activity>(`/activities/${id}`, { done: true, version }),
    onError: (error) => toast.error(`It wasn't marked done. ${actionError(error)}`),
  });

export const useDeleteActivity = () =>
  useMutation({ mutationFn: ({ id, version }: Activity) => api.delete(`/activities/${id}`, version) });
