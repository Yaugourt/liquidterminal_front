import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4ActivitySizes, Hip4SizeClass } from "@/services/hip4";
import { coversWindow, type Measure } from "./model";

/** The words of the Activity tab: the measures, the days and hours, the reasons of its dashes. */

interface MeasureWords {
  value: Measure;
  /** The switch. */
  label: string;
  /** The column or figure heading, with its unit. */
  head: string;
  text: (value: number) => string;
  /** A mark of a chart's scale. */
  axis: (value: number) => string;
}

export const MEASURES: readonly MeasureWords[] = [
  { value: "fills", label: "Fills", head: "Fills", text: (v) => compactCount(v), axis: (v) => compactCount(v) },
  { value: "buy", label: "Buy notional", head: "Buy notional, USDC", text: (v) => formatUsdFigure(v), axis: (v) => formatUsdAxis(v) },
  { value: "fees", label: "Fees", head: "Fees, USDC", text: (v) => formatUsdFigure(v), axis: (v) => formatUsdAxis(v) },
  { value: "users", label: "Users", head: "Distinct users", text: (v) => formatCount(v), axis: (v) => compactCount(v) },
];

export const measureWords = (measure: Measure): MeasureWords => MEASURES.find((entry) => entry.value === measure) ?? MEASURES[0];

/** `6.1`, `563`: a mean number of fills per user; under 10 the decimal is what tells two days apart. */
export const perUserText = (value: number): string => (value < 10 ? value.toFixed(1) : formatCount(Math.round(value)));

/** `6 Dec 2026`: a day of the series, with its year since the series will run over more than one. */
export const dayWithYear = (at: number): string => `${formatUtcDay(at)} ${new Date(at).getUTCFullYear()}`;

/** `07:00`, the UTC hour of the day. */
export const hourText = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;

/** `20:45:07`, the UTC time of a fill to the second. */
export const secondsText = (at: number): string => formatReadTime(at, "clock").replace(" UTC", "");

/** `6h 12m`, how much of a window was covered. */
export function durationText(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** `20 Dec 09:00 UTC`: the hour the counts of the fill sizes begin at. */
const countedSince = (from: number): string => `${formatUtcDay(from)} ${hourText(new Date(from).getUTCHours())} UTC`;

/** What the fill sizes count: `since 20 Dec 09:00 UTC`, or how much of that window when a part of it is missing. */
export const sizesWindowText = (sizes: Pick<Hip4ActivitySizes, "from" | "to" | "coveredMs">): string =>
  coversWindow(sizes) ? `since ${countedSince(sizes.from)}` : `${durationText(sizes.coveredMs)} of the ${durationText(sizes.to - sizes.from)} since ${countedSince(sizes.from)}`;

/** `1`, `2 to 9`, `1,000 or more`: a class of size, in contracts. */
export function sizeText({ min, max }: Pick<Hip4SizeClass, "min" | "max">): string {
  if (max === null) return `${formatCount(min)} or more`;
  return min === max ? formatCount(min) : `${formatCount(min)} to ${formatCount(max)}`;
}

/** The side of an outcome a fill was on. */
export const sideText = (side: 0 | 1): string => (side === 0 ? "Yes" : "No");

/** Each dash says why: the full sentence in its tip, two words under it. */
export const WHY = {
  contracts: { reason: "The contracts are not read: the 24 hour volumes are missing", words: "not read" },
  traded: { reason: "The traded markets are not counted: the 24 hour volumes are missing", words: "not read" },
  share: { reason: "The share is not computed: the total is 0 or not read", words: "not read" },
  noMarket: { reason: "No open market, and a registry entry holds no fee scale", words: "no market" },
  market: { reason: "The market list does not know this outcome, so it has no title", words: "not listed" },
  fee: { reason: "The source gives no fee in USDC for this fill", words: "not given" },
} as const;
