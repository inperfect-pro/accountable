/** Calendar dates are "YYYY-MM-DD" text in this computer's time zone. */

const two = (number: number) => String(number).padStart(2, "0");

export function toISODate(moment: Date): string {
  return `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, date] = isoDate.split("-").map(Number);
  return toISODate(new Date(year, month - 1, date + days));
}

export function compareDates(first: string, second: string): number {
  return first === second ? 0 : first < second ? -1 : 1;
}

/** A moment as the value of a date-and-time field: "YYYY-MM-DDTHH:mm", local. */
export function toLocalDateTime(isoDateTime: string): string {
  const moment = new Date(isoDateTime);
  return `${toISODate(moment)}T${two(moment.getHours())}:${two(moment.getMinutes())}`;
}

/** The value of a date-and-time field, in UTC. */
export function fromLocalDateTime(local: string): string {
  return new Date(local).toISOString();
}
