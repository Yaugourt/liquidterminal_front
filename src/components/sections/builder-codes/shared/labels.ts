import { compactCount, formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { BUILDER_CODES_REASON, type BuilderCodesWindow } from "@/services/builder-codes";

/** Dollars, as the data panels write them ($571K, $1.59B). Never called with an unknown figure: an unknown figure is a `NoData`. */
export const usdText = (value: number) => formatUsdFigure(value);
/** A count, compact (2.40M fills). */
export const countText = (value: number) => compactCount(value, { fallback: "" });
/** A count in full (38,207 users). */
export const fullCountText = (value: number) => formatCount(value, { fallback: "" });

export const WINDOW_TEXT: Record<BuilderCodesWindow, string> = { "1h": "1 hour", "24h": "24 hours", "7d": "7 days", "30d": "30 days" };

/** The words of a machine code, for the tooltip and accessible name of an en dash. Unknown codes read as a generic reason. */
const REASON_TEXT: Record<string, string> = {
  [BUILDER_CODES_REASON.STATS_NOT_READ]: "The totals of the windows could not be read",
  [BUILDER_CODES_REASON.STATS_STALE]: "The totals are from an older read",
  [BUILDER_CODES_REASON.RANKING_NOT_READ]: "This ranking could not be read",
  [BUILDER_CODES_REASON.RANKING_STALE]: "This ranking is from an older read",
  [BUILDER_CODES_REASON.READS_APART]: "The ranking and the total were not read in the same minute, so one is not compared with the other",
  [BUILDER_CODES_REASON.VOLUME_PERIMETER_UNCONFIRMED]: "Builder volume counts every fill that carries a builder code, buys and sells; which side and which markets Hyperliquid's own volume counts is not confirmed yet",
  [BUILDER_CODES_REASON.PREVIOUS_WEEK_UNVERIFIED]: "The previous week the data source returns is not verified, so no change over 7 days is given",
  [BUILDER_CODES_REASON.WINDOW_UNDER_A_DAY]: "A window shorter than a day has no figure per day",
  [BUILDER_CODES_REASON.NO_PREVIOUS_PERIOD]: "The data source gives no previous period to compare with",
  [BUILDER_CODES_REASON.USERS_NOT_ADDITIVE]: "Users are counted per builder: one user of two builders is in both, so they are never added up",
  [BUILDER_CODES_REASON.ZERO_TOTAL]: "The total is zero",
  [BUILDER_CODES_REASON.HISTORY_NOT_READ]: "The daily history could not be read",
  [BUILDER_CODES_REASON.HISTORY_STALE]: "The daily history is from an older read",
  [BUILDER_CODES_REASON.HISTORY_EMPTY]: "No day is stored yet",
  [BUILDER_CODES_REASON.NOT_TRACKED]: "Liquid Terminal reads the daily files of the largest builders, today's and past ones. This address is not one of them, so there is no figure day by day",
  [BUILDER_CODES_REASON.HISTORY_BEHIND]: "The daily files of this builder are being read again from the past. The panel comes back once the last weeks are in",
  [BUILDER_CODES_REASON.WEEK_PARTIAL]: "A day of this week was not read, so the week has no figure",
  [BUILDER_CODES_REASON.WEEK_RUNNING]: "This week is in progress: its figures come with its last day",
  [BUILDER_CODES_REASON.WEEK_LATE]: "This week is over but its last files are not in yet: its figures come with them",
  [BUILDER_CODES_REASON.WEEK_BUILDERS_MISSING]: "The files of some builders were not read for the whole week, so the week has no figure",
  [BUILDER_CODES_REASON.PREVIOUS_WEEK_PARTIAL]: "The week before is not fully read, so there is no change",
  CONTRACT_MISMATCH: "The answer did not have the expected shape",
};
export const reasonText = (reason: string | null | undefined) => (reason ? (REASON_TEXT[reason] ?? "Not available") : "Not available");
