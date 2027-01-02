import { UNKNOWN_MARKET_REASON, type Block, type HourlyCoverage } from "@/services/perps";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { marketText } from "../../shared/labels";
import { MIN_HOURS_TO_DRAW } from "../model";

/** What an hourly history is: a chart to draw, one line that says why there is none, or still loading. */
export type LineView<S> = { kind: "chart"; series: S } | { kind: "loading" } | { kind: "line"; title: string; text: string; retry: boolean };

/** The first hour recorded as a status line writes it: `21 Nov 19:00 UTC`. */
export const sinceText = (ms: number): string => `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;

/**
 * Decides what an hourly history shows. A table with no hour, or fewer hours than a line needs, is one status line
 * that says what is missing and since when it is recorded; a failed read is a line with a Retry; a market the list does
 * not know says so; a series with enough hours is drawn, holes as holes.
 */
export function lineView<S extends { coverage: HourlyCoverage }>(args: {
  block: Block<S> | null;
  failed: boolean;
  market: string;
  /** What the history is, for the lines: "Price history", "Funding history". */
  subject: string;
  /** The reason the route gives while its hourly table has no row for the market. */
  warmingReason: string;
  /** How the hours are stored, said once while the history is short. */
  recording: string;
}): LineView<S> {
  const { block, failed, market, subject, warmingReason, recording } = args;
  const name = marketText(market);
  if (!block) return failed ? { kind: "line", title: `${subject} unavailable`, text: `The hourly ${subject.toLowerCase()} of ${name} could not be read.`, retry: true } : { kind: "loading" };
  if (block.reasons.includes(UNKNOWN_MARKET_REASON)) return { kind: "line", title: `No ${subject.toLowerCase()}`, text: `${name} is not in the list of markets.`, retry: false };
  if (block.status === "unavailable" || block.data === null) {
    return block.reasons.includes(warmingReason)
      ? { kind: "line", title: `${subject} is being recorded`, text: `No hour of ${name} is stored yet. ${recording}`, retry: false }
      : { kind: "line", title: `${subject} unavailable`, text: `The hourly ${subject.toLowerCase()} of ${name} has no copy to read yet.`, retry: true };
  }
  const { coverage } = block.data;
  if (coverage.present < MIN_HOURS_TO_DRAW) {
    const since = coverage.firstHourMs === null ? "" : `, since ${sinceText(coverage.firstHourMs)}`;
    return { kind: "line", title: `${subject} is being recorded`, text: `${formatCount(coverage.present)} ${coverage.present === 1 ? "hour" : "hours"} of ${name} stored${since}. ${recording}`, retry: false };
  }
  return { kind: "chart", series: block.data };
}
