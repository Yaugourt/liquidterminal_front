import type { PanelState } from "@/components/socle/panel-state";
import { formatReadTime } from "@/lib/formatters/dateFormatting";

/**
 * What the API says when its recording of liquidations cannot speak for a window: the reason codes of
 * `GET /perps/overview` and `/perps/liquidations`. The API decides both (late after 15 minutes without an
 * event on any market); the front only words them, so a stopped recording never reads as a calm market.
 */
const FEED_LATE = "LIQUIDATIONS_FEED_LATE";
const NO_EVENTS = "LIQUIDATIONS_NO_EVENTS";

export const isFeedLate = (reasons: readonly string[] | undefined) => reasons?.includes(FEED_LATE) ?? false;

/** The feed in a label, or `null` when it is fine: "Feed late, last event 5 Dec, 12:30 UTC", "Liquidations not read". */
export function feedLabel(reasons: readonly string[] | undefined, lastEventAt: number | null | undefined): string | null {
  if (reasons?.includes(NO_EVENTS)) return "Liquidations not read";
  if (!isFeedLate(reasons)) return null;
  return lastEventAt == null ? "Feed late" : `Feed late, last event ${formatReadTime(lastEventAt, "stamp")}`;
}

/** The feed in one word, for a line under a figure: "late", "not read", or `null`. */
export function feedWord(reasons: readonly string[] | undefined): string | null {
  if (reasons?.includes(NO_EVENTS)) return "not read";
  return isFeedLate(reasons) ? "late" : null;
}

/**
 * The state of a liquidation panel once the feed is taken into account: with no event recorded at all, or a
 * late feed and nothing to show in the window, the panel says so in place of zeros. A late feed with figures
 * keeps them, dated as stale.
 */
export function withFeedState<S extends PanelState>(state: S, hasNothing: boolean, lastEventAt: number | null | undefined): S & { emptyLabel?: string } {
  const label = feedLabel(state.reasons, lastEventAt);
  if (label === null || (isFeedLate(state.reasons) && !hasNothing)) return state;
  return { ...state, status: "empty", emptyLabel: label };
}
