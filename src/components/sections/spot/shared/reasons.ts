import { CONTRACT_MISMATCH } from "@/services/spot/parse";
import type { Block } from "@/services/spot/types";

/**
 * The reason codes of the back (`SPOT_REASON`) in plain words: what a visitor is told when a block is partial, stale or
 * unavailable. `scripts/check-spot-contract.mjs` fails on a code of a recorded answer that has no words here.
 */
export const SPOT_REASON_TEXT: Readonly<Record<string, string>> = {
  SPOT_MARKET_NO_COPY: "Hyperliquid's market list is not read yet",
  SPOT_MARKET_STALE: "The market read is more than 3 minutes old",
  SPOT_PAIRS_UNPRICED: "A quote token has no price against USDC: its pairs are left out of the volumes",
  SPOT_FEES_NO_COPY: "The fee counters are not read yet",
  SPOT_FEES_STALE: "The last fee reading is more than 30 minutes old",
  SPOT_FEES_NO_WINDOW: "No fee reading sits 24 hours before the last one",
  SPOT_DAYS_OFF: "The daily volumes are switched off",
  SPOT_DAYS_NO_COPY: "No daily volume is read yet",
  SPOT_DAYS_PAIRS_UNREAD: "Some pairs have no daily candle yet",
  SPOT_DAYS_STALE: "The last complete day is not in yet",
  SPOT_DETAILS_UNREAD: "The details of some tokens are not read",
  SPOT_HOLDERS_UNREAD: "Some holder lists are not read",
  SPOT_HOLDERS_OFF: "Holder lists are switched off: no market cap is verified",
  SPOT_DEPLOYERS_UNREAD: "Some deployers are not read yet: bridged tokens may be missing",
  SPOT_AUCTION_NO_COPY: "The auction is not read yet",
  SPOT_AUCTION_STALE: "The auction read is old, or still shows a slot that has ended",
  SPOT_SALES_NO_COPY: "The list of past sales is not read",
  SPOT_SALES_STALE: "The list of past sales was read more than 10 minutes ago",
  SPOT_SLOT_RULE_CHANGED: "The open slot does not last 31 hours: the past slots are not computed",
  SPOT_DEPLOY_ACTIONS_NO_COPY: "The latest deploy actions are not read",
  SPOT_DEPLOY_ACTIONS_STALE: "The latest deploy actions were read more than an hour ago",
  SPOT_BOOKS_OFF: "The order books are switched off",
  SPOT_BOOKS_NO_COPY: "No order book is read yet",
  SPOT_BOOKS_UNREAD: "Some pairs have no book read yet",
  SPOT_BOOKS_STALE: "Some books are more than 15 minutes old",
  SPOT_BOOK_HOURLY_OFF: "The hourly record of the books is switched off",
  SPOT_BOOK_HOURS_NO_READ: "The hourly record of the books could not be read",
  SPOT_BOOK_HOURS_STALE: "The hourly record of the books is behind",
  SPOT_DETAILS_NONE: "Hyperliquid gives no details for this token",
  SPOT_FILLS_OFF: "The spot trades are switched off",
  SPOT_FILLS_NO_COPY: "No spot trade is read yet",
  SPOT_FILLS_DOWN: "The trades have not been listened to for more than 5 minutes",
  SPOT_FILLS_GAPS: "Some trades of the list's span are missing",
  SPOT_PERPS_NO_COPY: "The perpetual markets are not read yet",
  SPOT_PERPS_STALE: "The perpetual market read is more than 3 minutes old",
  SPOT_CANDLES_OFF: "The spot candles are switched off",
  SPOT_CANDLES_NOT_READ: "The candles of this pair are not read yet",
  SPOT_CANDLES_FAILED: "The candles of this pair could not be read",
  SPOT_CANDLES_STALE: "These candles are older than usual",
  SPOT_TWAP_OFF: "The TWAP orders are switched off",
  SPOT_TWAP_NO_COPY: "The list of TWAP orders is not read yet",
  SPOT_TWAP_STALE: "The list of TWAP orders was read more than 5 minutes ago",
  SPOT_TWAP_CUT: "The source cut its list of TWAP orders: older ones are missing",
  SPOT_TWAP_RUNNING_CUT: "The list of running orders is cut: some are missing",
  SPOT_TWAP_NO_STATUSES: "The orders of the day that ended are not read yet",
  SPOT_TWAP_UNPRICED: "A pair has no price: its orders are in no dollar figure",
  SPOT_FILLS_SHORT: "The trades are not listened to for the whole 24 hours yet",
  SPOT_FILLS_CAPPED: "More large trades came than are kept: the oldest are dropped",
  [CONTRACT_MISMATCH]: "This part of the answer could not be read",
};

const texts = (reasons: readonly string[]): string[] => [...new Set(reasons.flatMap((code) => SPOT_REASON_TEXT[code] ?? []))];

/** The words of an unavailable part, for the tip of its dash. `what` names it: "Fees". */
export const unreadText = (what: string, reasons: readonly string[]): string => texts(reasons).join(". ") || `${what} are not read`;

/** The line a panel writes under its figures when its block is partial or stale; null when it is whole. */
export function blockNote(block: Block<unknown>): string | null {
  if (block.data === null || block.status === "ok") return null;
  const said = texts(block.reasons);
  if (said.length > 0) return said.join(". ");
  return block.status === "stale" ? "These figures are older than usual" : "Some of these figures are missing";
}
