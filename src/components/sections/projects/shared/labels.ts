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
};

/** The longer reason, for a tip and a screen reader. */
export const GAP_TITLE: Record<IndexGap, string> = {
  not_reported: "The third-party index gives no figure for this protocol",
  several_chains: "The protocol is on several chains: the index's change is not a change on Hyperliquid, so none is shown",
};

/** The source label of the index's figures. Its name is never written: it is a third party. */
export const INDEX_LABEL = "Third-party index";
