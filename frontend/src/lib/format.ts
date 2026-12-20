import { addDays, toISODate } from "./dates";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dollarsAndCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const short = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
});
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short" });
const longMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const longDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const clockTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** "$12,500", with cents only when they aren't zero. */
export function formatMoney(cents: number): string {
  return (cents % 100 === 0 ? dollars : dollarsAndCents).format(cents / 100);
}

/** "$1.2M", "$950K": for figures where the full amount is shown in a tooltip. */
export function formatShortMoney(cents: number): string {
  return short.format(cents / 100);
}

/** "2026-12-20" as "Dec 20, 2026". */
export function formatDate(isoDate: string): string {
  const [year, month, date] = isoDate.split("-").map(Number);
  return day.format(new Date(year, month - 1, date));
}

export function formatTime(isoDateTime: string): string {
  return clockTime.format(new Date(isoDateTime));
}

export function formatDateTime(isoDateTime: string): string {
  const moment = new Date(isoDateTime);
  return `${day.format(moment)}, ${clockTime.format(moment)}`;
}

/** "Today, 9:15 AM", "Yesterday, 4:30 PM", "Dec 18, 11:20 AM", or the date for another year. */
export function formatWhen(isoDateTime: string, today: string): string {
  const moment = new Date(isoDateTime);
  const date = toISODate(moment);
  if (date === today) return `Today, ${clockTime.format(moment)}`;
  if (date === addDays(today, -1)) return `Yesterday, ${clockTime.format(moment)}`;
  if (date.slice(0, 4) !== today.slice(0, 4)) return day.format(moment);
  return `${monthDay.format(moment)}, ${clockTime.format(moment)}`;
}

/** "2026-06" as "Jun", or as "June 2026". */
export function formatMonth(month: string, length: "short" | "long" = "short"): string {
  const [year, number] = month.split("-").map(Number);
  return (length === "short" ? shortMonth : longMonth).format(new Date(year, number - 1, 1));
}

/** "Sunday, December 20, 2026". */
export function formatLongDate(isoDate: string): string {
  const [year, month, date] = isoDate.split("-").map(Number);
  return longDate.format(new Date(year, month - 1, date));
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** What was typed in a money field, as cents, or null if it isn't an amount of 0 or more. */
export function parseDollars(text: string): number | null {
  const match = /^\$?(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.exec(text.trim());
  return match ? Math.round(Number(text.replace(/[$,\s]/g, "")) * 100) : null;
}

/** Cents as they would be typed in a money field. */
export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}
