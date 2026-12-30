import type { TradersDays } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the closed UTC days, shared by the panels of the section that go day by day. */
export type DaysRead = ReadState<TradersDays>;
export const DAYS_WHOLE = { id: "days", name: "The closed days" } as const;

export const DAY_MS = 86_400_000;
export const dayKey = (day: number) => new Date(day).toISOString().slice(0, 10);

/** One slot per UTC day from the first row to the last; a day without a row is null, so nothing drawn joins over it. */
export function daySlots<T extends { day: number }>(rows: readonly T[]): Array<{ day: number; row: T | null }> {
  if (rows.length === 0) return [];
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const out: Array<{ day: number; row: T | null }> = [];
  for (let day = rows[0].day; day <= rows[rows.length - 1].day; day += DAY_MS) out.push({ day, row: byDay.get(day) ?? null });
  return out;
}
