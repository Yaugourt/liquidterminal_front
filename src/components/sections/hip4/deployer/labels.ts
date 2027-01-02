import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4MarketPrice } from "@/services/hip4";
import { untilText } from "../shared/labels";

/** The words of the page of one deployer: its price, and the reasons of the dashes the tab does not have. */

/**
 * A price between 0 and 1, three decimals. It is never written as a percentage: it is what the last trade paid, not a
 * probability. A trade close to an end keeps a sign instead of rounding to 0.000 or 1.000.
 */
export function priceText(value: number): string {
  if (value < 0.0005) return "<0.001";
  if (value >= 0.9995) return ">0.999";
  return value.toFixed(3);
}

/** How old a trade was when the figures were read (`<1 min`, `12 min`, `9h 26m`). Never counted against the visitor's clock. */
export function ageText(at: number, readAt: number): string {
  return readAt - at < 60_000 ? "<1 min" : untilText(readAt, at);
}

/** The short headers of the permission columns; the whole wording is in each cell's title and in the Report. */
const PERMISSION_SHORT: Readonly<Record<string, string>> = {
  registerStandaloneOutcomeFromTemplate: "Register outcome",
  registerQuestionFromTemplate: "Register question",
  registerAndAssociateNamedOutcomeFromTemplate: "Add outcome",
  settleOutcome: "Settle outcome",
  settleQuestion: "Settle question",
};
export const permissionShort = (permission: string, long: string): string => PERMISSION_SHORT[permission] ?? long;

/**
 * Why a market has no price, from the back's reason. A market with contracts over 24 hours (counted by Hyperliquid) can have
 * no price here (from the trades our own feed received), so the words never say that nobody traded it.
 */
export function priceWhy(price: Hip4MarketPrice): { reason: string; words: string } {
  if (price.reason === "HIP4_NO_TRADE_SEEN") return { reason: "Liquid Terminal's feed has received no trade on this market yet", words: "no price yet" };
  if (price.reason === "HIP4_FILLS_FEED_OFF") return { reason: "The trades are not read, so there is no last price", words: "trades not read" };
  return { reason: "No last price in this answer", words: "not read" };
}

export const NO_CLOSE_DATE = { reason: "The market's description gives no closing time", words: "no date" } as const;

/** The one line that says why the price column is left out. */
export const NO_PRICE_LINE = {
  noTrade: "No price yet: our feed has no trade of these markets",
  feedOff: "No price column: the trades are not read",
  mixed: "No price column: no last price in this answer",
} as const;

/** A ratio of contracts over USDC: `0`, `<0.1`, `2.4`, `203`. */
export function ratioText(value: number): string {
  if (value === 0) return "0";
  if (value < 0.1) return "<0.1";
  return value < 10 ? value.toFixed(1) : formatCount(Math.round(value));
}
