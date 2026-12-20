import { compareDates } from "../../lib/dates";

export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: readonly Stage[] = ["new", "qualified", "proposal", "negotiation"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

/** For dots, bars and bands. A stage's name is always in the ink color beside it. */
export const STAGE_COLORS: Record<Stage, string> = {
  new: "var(--stage-new)",
  qualified: "var(--stage-qualified)",
  proposal: "var(--stage-proposal)",
  negotiation: "var(--stage-negotiation)",
  won: "var(--stage-won)",
  lost: "var(--stage-lost)",
};

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 20,
  proposal: 40,
  negotiation: 70,
  won: 100,
  lost: 0,
};

export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);

/** Still open after its close date. */
export function isLate(deal: { stage: Stage; close_date: string }, today: string): boolean {
  return isOpen(deal.stage) && compareDates(deal.close_date, today) < 0;
}
