import type { FlowsHistory } from "@/services/stable";
import { DAY_MS, dayMs, HOUR_MS, plural } from "../shared/format";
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
  /** The first day the answer holds: the start of the record, or later once the answer no longer goes back that far. */
  from: number;
  /** The first day started with the record; the last one is running. Neither is a whole day, and neither has a hole. */
  firstIsPart: boolean;
  lastIsPart: boolean;
  /** Hours between the first and the last kept ones that were not read. */
  missingHours: number;
  /** Days whose 24 hours are all kept, and among them those that ended under zero. */
  wholeDays: number;
  outDays: number;
}

export function flowsKept(d: FlowsHistory, readAt: number): FlowsKept {
  const whole = d.days.filter((one) => one.hours === 24);
  const [firstDay, lastDay] = [d.days[0], d.days[d.days.length - 1]];
  // The day the record started and the running one are parts of a day: their missing hours are not holes. The service answers
  // a limited number of days, so the first one may be any day, and a whole one.
  const isStart = firstDay !== undefined && (d.since === null || dayMs(d.since) >= dayMs(firstDay.day));
  const inner = d.days.slice(isStart ? 1 : 0, -1);
  const span = d.days.length > 1 ? Math.round((dayMs(lastDay.day) - dayMs(firstDay.day)) / DAY_MS) - (isStart ? 1 : 0) : 0;
  const due = lastDay && Math.floor(readAt / DAY_MS) > Math.floor(dayMs(lastDay.day) / DAY_MS) ? 24 : null;
  return {
    netUsd: d.days.reduce((sum, one) => sum + one.netUsd, 0),
    from: firstDay ? dayMs(firstDay.day) : 0,
    firstIsPart: isStart && firstDay.hours < 24,
    lastIsPart: lastDay !== undefined && due === null && lastDay.hours < 24,
    missingHours: Math.max(0, span * 24 - inner.reduce((sum, one) => sum + one.hours, 0)) + (due !== null && d.days.length > 1 ? due - lastDay.hours : 0),
    wholeDays: whole.length,
    outDays: whole.filter((one) => one.netUsd < 0).length,
  };
}

/** What the days drawn leave out, in one sentence; empty when they leave out nothing. */
export function keptWords({ firstIsPart, lastIsPart, missingHours }: FlowsKept): string {
  const ends = firstIsPart && lastIsPart ? "The first and the last day are part of a day" : firstIsPart ? "The first day is part of a day" : lastIsPart ? "The last day is part of a day" : "";
  const holes = missingHours > 0 ? `${plural(missingHours, "hour")} ${missingHours === 1 ? "was" : "were"} not read` : "";
  return [ends, holes].filter(Boolean).join(". ");
}
