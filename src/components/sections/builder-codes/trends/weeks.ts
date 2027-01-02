import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { pctText } from "../../hip3/shared/labels";
import { usdText } from "../shared/labels";
import { BUILDER_CODES_REASON, type BuilderCodesWeek, type BuilderCodesWeeks } from "@/services/builder-codes/types";

/* What each of the 13 weeks says of itself. The panel, the line a phone shows and the Report take their words from here. */

/** `30 Nov to 6 Dec`. */
export const weekText = (week: Pick<BuilderCodesWeek, "start" | "end">) => `${formatUtcDay(week.start)} to ${formatUtcDay(week.end)}`;

export const NO_WHOLE_WEEK = "No week of the last 13 is fully read";

/** `running`: its Sunday has not closed. `late`: it is over, its last files are not in. `builders`: its days are in, not for every builder. `hole`: a day was not read. */
export type WeekState = "complete" | "running" | "late" | "builders" | "hole";

export function weekState(week: BuilderCodesWeek): WeekState {
  if (week.complete) return "complete";
  const reason = week.builderFees.reason;
  if (reason === BUILDER_CODES_REASON.WEEK_RUNNING) return "running";
  if (reason === BUILDER_CODES_REASON.WEEK_LATE) return "late";
  return reason === BUILDER_CODES_REASON.WEEK_BUILDERS_MISSING ? "builders" : "hole";
}

const buildersMissing = (week: BuilderCodesWeek) => (week.buildersMissing ? `the files of ${formatCount(week.buildersMissing)} ${week.buildersMissing === 1 ? "builder" : "builders"} missing` : "the files of some builders missing");

/** Why a week has no figure, in a few words; null for a complete one. */
export function weekNote(week: BuilderCodesWeek): string | null {
  const state = weekState(week);
  if (state === "complete") return null;
  if (state === "running") return `In progress: ${week.daysRead} of 7 days so far`;
  if (state === "late") return `Not fully read yet: ${week.daysRead} of 7 days in`;
  return state === "builders" ? `Not fully read: ${buildersMissing(week)}` : `Not fully read: ${week.daysRead} of 7 days read`;
}

/** The weeks that carry figures, the last one when it is in progress or its last files are not in, and the others without figures. */
export function weeksView(data: BuilderCodesWeeks) {
  const complete = data.rows.filter((row) => row.complete);
  const pending = data.rows.find((row) => weekState(row) === "running" || weekState(row) === "late") ?? null;
  const partial = data.rows.filter((row) => !row.complete && row !== pending);
  const max = Math.max(1, ...complete.map((row) => row.builderFees.value ?? 0));
  return { complete, pending, partial, max };
}

export const pendingLine = (week: BuilderCodesWeek) =>
  weekState(week) === "running"
    ? `The week of ${weekText(week)} is in progress: ${week.daysRead} of its 7 days so far. Its figures come with the last one.`
    : `The week of ${weekText(week)} is over but not fully read yet: ${week.daysRead} of its 7 days are in. Its figures come with the last files.`;

export function partialLine(partial: readonly BuilderCodesWeek[]): string {
  const started = partial.filter((week) => week.daysRead > 0);
  const before = partial.length - started.length;
  const parts = started.map((week) => `${weekText(week)} (${weekState(week) === "builders" ? buildersMissing(week) : `${week.daysRead} of 7 days read`})`);
  if (before > 0) parts.push(`${before} earlier ${before === 1 ? "week" : "weeks"} with no stored day`);
  return `No figure for ${partial.length} ${partial.length === 1 ? "week" : "weeks"} not fully read: ${parts.join(", ")}.`;
}

/** What the Report says of the weeks: a rise or a fall only between two weeks fully read. Null when no week is. */
export function weeksStory(data: BuilderCodesWeeks, followed: string): { title: string; text: string } | null {
  const { complete, pending, partial } = weeksView(data);
  const latest = complete[0];
  if (!latest || latest.builderFees.value === null) return null;
  const fees = usdText(latest.builderFees.value);
  const change = latest.change.value;
  const gaps = partial.length;
  const title = change === null ? `The builders followed earned ${fees} in the last complete week` : `Builder fees ${change < 0 ? "fell" : "rose"} ${pctText(Math.abs(change))} in the last complete week`;
  const read = gaps > 0 ? `${gaps} of the last ${data.rows.length} weeks ${gaps === 1 ? "is" : "are"} not fully read and ${gaps === 1 ? "has" : "have"} no figure.` : pending ? "" : `The last ${data.rows.length} weeks are all fully read.`;
  return { title, text: [`The last complete week ran ${weekText(latest)}, with ${fees} in the fees of ${followed}.`, read, pending && pendingLine(pending)].filter(Boolean).join(" ") };
}

/** What a hatched bar means, for the key of the chart; null when every week is complete. */
export function hatchText({ pending, partial }: Pick<ReturnType<typeof weeksView>, "pending" | "partial">): string | null {
  if (pending && partial.length === 0) return weekNote(pending);
  if (pending && weekState(pending) === "running") return "No figure: in progress, or not fully read";
  return partial.length > 0 || pending ? "Not fully read: no figure" : null;
}
