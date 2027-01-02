import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesCoverage, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { dateText } from "../../hip3/shared/labels";
import type { DayStack } from "./charts/BuilderDayBars";

export { medianOf } from "../shared/median";

/** The ranges of the page, in the order of the switch. */
export const RANGES: ReadonlyArray<{ value: BuilderCodesTrendsRange; label: string; words: string }> = [
  { value: "30d", label: "30d", words: "30 days" },
  { value: "90d", label: "90d", words: "90 days" },
  { value: "180d", label: "180d", words: "180 days" },
  { value: "all", label: "All", words: "all stored days" },
];
export const rangeWords = (range: BuilderCodesTrendsRange) => RANGES.find((entry) => entry.value === range)?.words ?? range;

/** The same range after "over": `the last 30 days`, `all the days stored`. */
export const overRange = (range: BuilderCodesTrendsRange) => (range === "all" ? "all the days stored" : `the last ${rangeWords(range)}`);

/** Whom the sums of the daily series are over: the builders whose files we read, not every builder. */
export const followedText = (data: BuilderCodesTrends | null) => (data?.coverage.data ? `the ${formatCount(data.coverage.data.tracked)} builders followed` : "the builders followed");

/** The days whose sums are too low because some builders are missing from them, or null. A builder is counted once, however many days it lacks. */
function behindText({ behind, tracked }: BuilderCodesCoverage): string | null {
  if (!behind) return null;
  const { builders, from, sinceFrom } = behind;
  const isMissing = (n: number) => `${formatCount(n)} of the ${formatCount(tracked)} builders ${n === 1 ? "is" : "are"} missing`;
  const since = `From ${dateText(from)} on the sums are too low:`;
  // An older back gives the builders missing on the last day, not how many of them are missing since the first.
  if (sinceFrom === undefined) return `${since} at least one builder is missing since that day, and ${isMissing(builders)} on the last day read.`;
  return builders === sinceFrom ? `${since} ${isMissing(builders)} since that day.` : `${since} ${isMissing(sinceFrom)} since that day, and ${formatCount(builders)} on the last day read.`;
}

/** What the daily history of the range lacks, in one or two sentences; null when nothing. The screen and the Report both print it. */
export function coverageGaps(data: BuilderCodesCoverage): string | null {
  const { length } = data.missingDays;
  const days = length === 0 ? null : `Not read: ${missingText(data.missingDays)} (${length} ${length === 1 ? "day" : "days"}).`;
  return [days, behindText(data)].filter((text) => text !== null).join(" ") || null;
}

const blocks = (data: BuilderCodesTrends) => [data.coverage, data.fees, data.pairs, data.active, data.concentration, data.rates, data.weeks, data.recent];

/** The newest read time of the answer: the time the page header shows as "updated". */
export function newestReadAt(data: BuilderCodesTrends): number | null {
  const times = blocks(data).map((block) => block.readAt).filter((at): at is number => at !== null);
  return times.length === 0 ? null : Math.max(...times);
}
/** The oldest read time of the answer: the Report is dated by it. */
export function oldestReadAt(data: BuilderCodesTrends): number | null {
  const times = blocks(data).map((block) => block.readAt).filter((at): at is number => at !== null);
  return times.length === 0 ? null : Math.min(...times);
}

/** The colours of the largest builders, largest first (the bottom of each bar). Five series colours exist: the next four rounds reuse them, lighter, so two neighbours in a bar never share a tone. */
export interface BuilderTone {
  fill: string;
  swatch: string;
  opacity: number;
}
const BASE = [
  { fill: "fill-series-1", swatch: "bg-series-1" },
  { fill: "fill-series-2", swatch: "bg-series-2" },
  { fill: "fill-series-3", swatch: "bg-series-3" },
  { fill: "fill-series-4", swatch: "bg-series-4" },
] as const;
const OPACITY = [1, 0.55, 0.32] as const;
export function builderTone(rank: number): BuilderTone {
  return { ...BASE[rank % BASE.length], opacity: OPACITY[Math.floor(rank / BASE.length) % OPACITY.length] };
}
export const OTHERS_TONE: BuilderTone = { fill: "fill-series-5", swatch: "bg-series-5", opacity: 1 };

export const stackOf = (key: string, tone: BuilderTone, values: ReadonlyArray<number | null>): DayStack => ({ key, fill: tone.fill, opacity: tone.opacity, values });

/** Consecutive days as runs: `["7 to 8 Dec", "19 Dec"]`. */
export function dayRuns(days: readonly string[]): string[] {
  const runs: Array<[string, string]> = [];
  const next = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  for (const day of days) {
    const last = runs[runs.length - 1];
    if (last && next(last[1]) === day) last[1] = day;
    else runs.push([day, day]);
  }
  return runs.map(([from, to]) => (from === to ? formatUtcDay(from) : `${formatUtcDay(from)} to ${formatUtcDay(to)}`));
}

/** The days not read as one line: the first runs, then how many more. */
export function missingText(days: readonly string[], show = 4): string {
  const runs = dayRuns(days);
  return runs.length <= show ? runs.join(", ") : `${runs.slice(0, show).join(", ")} and ${runs.length - show} more`;
}

/** The sum of the days that carry a value, and how many there are. */
export function sumOf(values: ReadonlyArray<number | null>): { total: number; days: number } {
  let total = 0;
  let days = 0;
  for (const value of values) {
    if (value === null) continue;
    total += value;
    days += 1;
  }
  return { total, days };
}

/** Index of the last day with a value, or -1. */
export function lastIndexWith(values: ReadonlyArray<number | null>): number {
  for (let index = values.length - 1; index >= 0; index--) if (values[index] !== null) return index;
  return -1;
}
