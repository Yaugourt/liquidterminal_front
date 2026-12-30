import type { FlowsHistory } from "@/services/stable";
import { DAY_MS, dayMs, HOUR_MS } from "../shared/format";
import type { FlowSlot } from "./HourFlow";

/*
 * What the panel of the kept flows computes. A day or an hour that was not read is null, never a zero, and a day kept in part
 * says so. Checked by `scripts/charts/stable-flows.check.mjs`.
 */

/** Fewer than two days of hours, or than seven days, are said in a sentence and not drawn. */
export const ENOUGH_HOURS = 48;
export const ENOUGH_DAYS = 7;

export type FlowDay = FlowsHistory["days"][number];
export type FlowStep = "hour" | "day";

/** The steps there is enough to draw for, the longest first. */
export const stepsOf = (d: FlowsHistory): FlowStep[] => [...(d.days.length >= ENOUGH_DAYS ? (["day"] as const) : []), ...(d.hours.length >= ENOUGH_HOURS ? (["hour"] as const) : [])];

export interface FlowSlots {
  from: number;
  step: number;
  slots: (FlowSlot | null)[];
}

function evenly(rows: readonly FlowSlot[], step: number): FlowSlots {
  if (rows.length === 0) return { from: 0, step, slots: [] };
  const [from, to] = [rows[0].at, rows[rows.length - 1].at];
  const slots: (FlowSlot | null)[] = Array.from({ length: Math.round((to - from) / step) + 1 }, () => null);
  for (const row of rows) slots[Math.round((row.at - from) / step)] = row;
  return { from, step, slots };
}

/** One slot an hour or a day, from the first kept to the last. */
export const slotsOf = (d: FlowsHistory, step: FlowStep): FlowSlots =>
  step === "hour"
    ? evenly(d.hours.map(({ at, inUsd, outUsd, netUsd, linkedUsd }) => ({ at, usd: inUsd, outUsd, netUsd, linkedUsd, credits: null, sends: null })), HOUR_MS)
    : evenly(d.days.map((one) => ({ at: dayMs(one.day), usd: one.inUsd, outUsd: one.outUsd, netUsd: one.netUsd, linkedUsd: one.linkedUsd, credits: one.credits, sends: one.sends })), DAY_MS);

export interface FlowsKept {
  netUsd: number;
  /** Hours between the first and the last kept ones that were not read. */
  missingHours: number;
  /** Days whose 24 hours are all kept, and among them those that ended under zero. */
  wholeDays: number;
  outDays: number;
}

export function flowsKept(d: FlowsHistory, readAt: number): FlowsKept {
  const whole = d.days.filter((one) => one.hours === 24);
  // The first day starts with the record and the last one is running: their missing hours are not holes.
  const inner = d.days.slice(1, -1);
  const span = d.days.length > 2 ? Math.round((dayMs(d.days[d.days.length - 1].day) - dayMs(d.days[0].day)) / DAY_MS) - 1 : 0;
  const lastDay = d.days[d.days.length - 1];
  const due = lastDay && Math.floor(readAt / DAY_MS) > Math.floor(dayMs(lastDay.day) / DAY_MS) ? 24 : null;
  return {
    netUsd: d.days.reduce((sum, one) => sum + one.netUsd, 0),
    missingHours: Math.max(0, span * 24 - inner.reduce((sum, one) => sum + one.hours, 0)) + (due !== null && d.days.length > 1 ? due - lastDay.hours : 0),
    wholeDays: whole.length,
    outDays: whole.filter((one) => one.netUsd < 0).length,
  };
}
