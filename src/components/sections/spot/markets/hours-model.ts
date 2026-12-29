import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotBookHour, SpotBookHoursData, SpotBookHoursPair } from "@/services/spot/book-hours";
import { bookBpText, pairText } from "../shared/labels";

/* The words and the choices of the panel "Cheapest hour to trade". Every figure and the verdict are the back's. */

export const hourText = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;
export const hourSpan = (hour: number): string => `${hourText(hour)} to ${hourText((hour + 1) % 24)} UTC`;
export const bpText = (bp: number): string => `${bookBpText(bp)} bp`;
const days = (n: number): string => `${formatCount(n)} ${n === 1 ? "day" : "days"}`;

/** `14:00`, and under it how many other hours share the very same median. */
export const sharedText = (hours: readonly number[]): string => (hours.length > 1 ? `, same at ${hours.length - 1} more` : "");

/** What a pair without a curve says instead: since when it is recorded and how many full days it has. */
export function collectingText(pair: SpotBookHoursPair, minDays: number): string {
  if (pair.since === null) return "Nothing recorded yet";
  return `Collecting since ${formatUtcDay(pair.since)}: ${formatCount(pair.days)} of ${days(minDays)}`;
}

/** The pair shown before the reader picks one: the most traded with a curve, else the most traded. */
export const defaultPair = (data: SpotBookHoursData, picked: string | null): SpotBookHoursPair | null =>
  data.pairs.find((pair) => pair.coin === picked) ?? data.pairs.find((pair) => pair.hours.length > 0) ?? data.pairs[0] ?? null;

/** Every hour with a point has the same three figures: a curve would be a flat line. */
export function isFlat(hours: readonly SpotBookHour[]): boolean {
  const read = hours.filter((row) => row.bp !== null);
  return read.length > 1 && read.every((row) => row.bp === read[0].bp && row.q1 === row.bp && row.q3 === row.bp);
}

/** One sentence on a pair with a curve; a cheapest hour is named only when the back says the gap is clear. */
export function verdictText(pair: SpotBookHoursPair): string {
  const { verdict } = pair;
  const name = pairText(pair);
  if (!verdict) return `No hour is named for ${name}: some hours have too few readings.`;
  if (!verdict.clear) {
    // Two lines at most under the title of a Capture image: a third one pushes the legend out.
    return `No hour is clearly cheaper for ${name}: hours differ by ${bpText(verdict.gapBp)}, and over ${days(pair.days)} only more than ${bpText(verdict.neededBp)} would stand out.`;
  }
  return `${name} orders cost least in the hour from ${hourText(verdict.cheapestHours[0])} UTC (${bpText(verdict.cheapestBp)}) and most from ${hourText(verdict.dearestHours[0])} UTC (${bpText(verdict.dearestBp)}), median of ${days(pair.days)}.`;
}

/** The line of the panel folded on a phone. */
export function hoursSummary(data: SpotBookHoursData | null, off: boolean): string {
  if (off) return "Not collected yet";
  const pair = data && defaultPair(data, null);
  if (!data || !pair) return "Cost of an order by UTC hour";
  if (pair.hours.length === 0) return collectingText(pair, data.rules.minDays);
  return pair.verdict?.clear ? `${pairText(pair)}: cheapest from ${hourText(pair.verdict.cheapestHours[0])} UTC` : `${pairText(pair)}: no clear hour`;
}
