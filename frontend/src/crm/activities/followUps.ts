import { addDays, compareDates } from "../../lib/dates";
import { formatDate, plural } from "../../lib/format";

type FollowUp = { follow_up_date: string | null; done: boolean };

export type Group = "overdue" | "today" | "next_7_days";

/** Which group a follow-up falls in, or null when there is nothing to do yet. */
export function followUpGroup({ follow_up_date, done }: FollowUp, today: string): Group | null {
  if (!follow_up_date || done) return null;
  const difference = compareDates(follow_up_date, today);
  if (difference < 0) return "overdue";
  if (difference === 0) return "today";
  return compareDates(follow_up_date, addDays(today, 7)) <= 0 ? "next_7_days" : null;
}

export function groupFollowUps<Item extends FollowUp>(items: Item[], today: string): Record<Group, Item[]> {
  const groups: Record<Group, Item[]> = { overdue: [], today: [], next_7_days: [] };
  for (const item of items) {
    const group = followUpGroup(item, today);
    if (group) groups[group].push(item);
  }
  return groups;
}

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** "4 days overdue", "Today" or "Tue, Jun 16". */
export function dueLabel(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days < 0) return `${plural(-days, "day")} overdue`;
  if (days === 0) return "Today";
  if (days > 300) return formatDate(date);
  const [year, month, day] = date.split("-").map(Number);
  return weekday.format(new Date(year, month - 1, day));
}
