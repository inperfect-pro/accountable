import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Activity } from "../activities/api";
import type { Stage } from "../deals/stages";

export type Totals = { count: number; value_cents: number; expected_cents: number };
export type StageTotals = Totals & { stage: Stage };
export type Month = { month: string; revenue_cents: number; won: number; lost: number };
export type FunnelBand = { stage: Stage; count: number; value_cents: number; share: number | null };

export type Dashboard = {
  open: Totals;
  stages: StageTotals[];
  won_this_month_cents: number;
  won_last_month_cents: number;
  won_90_days: number;
  lost_90_days: number;
  win_rate: number | null;
  months: Month[];
  funnel: FunnelBand[];
  follow_ups: { overdue: Activity[]; today: Activity[]; next_7_days: Activity[] };
  recent: Activity[];
};

export const useDashboard = () =>
  useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") });
