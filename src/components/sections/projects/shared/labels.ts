import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { IndexGap } from "@/services/projects";
import { dateText } from "../../hip3/shared/labels";

/** Money as the data panels write it (`$653.6M`), empty when unknown. */
export const usdText = (value: number | null | undefined) => formatUsdFigure(value);

/** One date format for the whole section: day, month and year (`1 Nov 2026`). */
export const dayText = (value: number | string) => dateText(value);

/** "1 project", "26 projects". */
export const projectsText = (n: number) => `${formatCount(n)} ${n === 1 ? "project" : "projects"}`;

/** The written reason of an absent figure of the index. */
export const GAP_TEXT: Record<IndexGap, string> = {
  not_reported: "not reported",
  several_chains: "several chains",
  not_stored: "no stored day",
  not_read: "not read",
  small_before: "under $1,000",
};

/** The longer reason, for a tip and a screen reader. */
export const GAP_TITLE: Record<IndexGap, string> = {
  not_reported: "The third-party index gives no figure for this protocol",
  several_chains: "The protocol is on several chains: the index's change is not a change on Hyperliquid, so none is shown",
  not_stored: "The change is that of the days we store: one of its two days is not stored",
  not_read: "The stored days could not be read: the change will come back on the next read",
  small_before: "Under $1,000 at the start of the 7 days: a change from so little says nothing",
};

/** What the "7 days" of a figure are: the window of the stored days, or nothing when no change is given. */
export const weekNote = (to: string | null | undefined): string | null => (to ? `7 days to ${dayText(to)}, 00:00 UTC, in dollars` : null);

/** Said wherever a TVL stands for deposits. */
export const LENDING_NOTE = "A lending market's TVL is its deposits less what is borrowed";

/** The source label of the index's figures. Its name is never written: it is a third party. */
export const INDEX_LABEL = "Third-party index";
