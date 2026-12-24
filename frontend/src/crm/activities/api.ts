import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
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

/** Marks a follow-up done and says how it went, wherever the checkbox or button is. */
export function useMarkDone() {
  const { mutate } = useMutation({
    mutationKey: ["mark-done"],
    mutationFn: ({ id, version }: Activity) => api.patch<Activity>(`/activities/${id}`, { done: true, version }),
    onSuccess: () => toast.success("Marked done"),
    onError: (error) => toast.error(`It wasn't marked done. ${actionError(error)}`),
  });
  const sent = useMutationState({
    filters: { mutationKey: ["mark-done"], predicate: ({ state }) => state.status !== "error" },
    select: ({ state }) => state.variables as Activity,
  });
  /** Until the page shows its next version, a follow-up that was sent can't be sent again. */
  const isMarked = ({ id, version }: Activity) => sent.some((one) => one.id === id && one.version === version);
  return { markDone: (activity: Activity) => mutate(activity), isMarked };
}

export const useDeleteActivity = () =>
  useMutation({ mutationFn: ({ id, version }: Activity) => api.delete(`/activities/${id}`, version) });
