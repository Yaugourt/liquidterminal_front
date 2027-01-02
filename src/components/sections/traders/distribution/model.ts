import type { DistributionConcentration, DistributionMeasure, DistributionResultBySize, DistributionSpreadClass, FileWindow, SizeClassKey } from "@/services/traders";
import { WINDOW_TEXT } from "../shared/labels";

/** The four windows of the ranking file, as a panel's choice. */
export const WINDOW_OPTIONS: ReadonlyArray<{ value: FileWindow; label: string }> = (["day", "week", "month", "allTime"] as const).map((value) => ({ value, label: WINDOW_TEXT[value] }));

/** The edges of the result classes in words (USD): the same steps the API cuts at. */
const EDGE_TEXT: Record<number, string> = { 0: "$0", 10: "$10", 100: "$100", 1_000: "$1K", 10_000: "$10K", 100_000: "$100K", 1_000_000: "$1M" };
const edge = (value: number) => (value < 0 ? `-${EDGE_TEXT[-value] ?? ""}` : (EDGE_TEXT[value] ?? ""));

/** A result class named by its bounds: "-$1K to -$100", "Exactly $0", "$1M or more". */
export function resultClassText(c: DistributionSpreadClass): string {
  if (c.kind === "zero") return "Exactly $0";
  if (c.min === null && c.max !== null) return `${edge(c.max)} or less`;
  if (c.max === null && c.min !== null) return `${edge(c.min)} or more`;
  return `${edge(c.min ?? 0)} to ${edge(c.max ?? 0)}`;
}

/** The ranks of the concentration table in words ("Top 10" on a phone, under a "Largest" head). */
export const topText = (top: number, short = false) => `${short ? "Top" : "Largest"} ${top.toLocaleString("en-US")}`;

/** The precaution of the size classes, written where a reader could take them for a cause. */
export const VALUE_NOW_NOTE = "Accounts are placed by their value now, so a small account may have lost its funds. Not a measure of who loses more.";

/** Heights of the charts of the page in Both, px: the two of a row end level. */
export const CHART_HEIGHT = 252;
/** The two spreads have fifteen classes, a row each. */
export const SPREAD_HEIGHT = 444;

/** The share of the accounts that traded in gain, by window and by size; null where none traded. */
export function winShares(data: DistributionResultBySize) {
  const of = (window: FileWindow) => Object.fromEntries(data.windows[window].classes.map((row) => [row.key, row.traded > 0 ? row.inGain / row.traded : null])) as Record<SizeClassKey, number | null>;
  return { day: of("day"), week: of("week"), month: of("month"), allTime: of("allTime") };
}

/** How few hold the value: of the accounts that have traded, like the three other measures; of all the listed ones from an older back. */
export const valueMeasure = (data: DistributionConcentration): { measure: DistributionMeasure; traded: boolean } => (data.valueTraded ? { measure: data.valueTraded, traded: true } : { measure: data.value, traded: false });

/**
 * The share held by the largest accounts as the points of a curve, by rank. The rank that holds half is one more point,
 * exact, when it stands between the ranks of the table. A rank past the whole population has no share and no point.
 */
export function concentrationPoints(measure: DistributionMeasure): Array<{ x: number; y: number | null }> {
  const points = measure.tops.map(({ top, share }) => ({ x: top, y: share }));
  const { half } = measure;
  if (half !== null && points.length > 0 && half > points[0].x && half < points[points.length - 1].x && points.every(({ x }) => x !== half)) points.push({ x: half, y: 0.5 });
  return points.sort((a, b) => a.x - b.x);
}
