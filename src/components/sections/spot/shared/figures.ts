import { formatCount } from "@/lib/formatters/numberFormatting";
import { amountText } from "./labels";

/** How the sizes and the prices of orders and trades are written, on every page of the section. */

/**
 * The least 24 hour volume of a pair the section sets apart: the first floor of the list of pairs, and what a pair needs
 * to be put forward for a ratio to its volume (a few dollars of trades make any order weigh thousands of percent).
 */
export const VOLUME_FLOOR_USD = 10_000;

/** What stands beside the dash of a bridged figure the API cannot give yet, and in its tip. */
export const BRIDGED_WAIT = { words: "deployers being read", reason: "The deployers of the tokens are being read" } as const;

/** False only when the API says the bridged figures are not ready: its zeros are then not measures. */
export const bridgedReady = (data: { figuresReady?: boolean } | null | undefined): boolean => data?.figuresReady !== false;

/**
 * A size of an order, a trade or a balance in the token: whole from 1,000, two decimals from 1, four significant digits
 * under it, so a small size never reads 0.
 */
export function sizeText(size: number): string {
  // Eight digits and more do not fit a column on a phone.
  if (Math.abs(size) >= 10_000_000) return amountText(size);
  if (Math.abs(size) >= 1000) return formatCount(size);
  if (size !== 0 && Math.abs(size) < 1) return size.toLocaleString("en-US", { maximumSignificantDigits: 4 });
  return size.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const decimalsOf = (value: number): number => value.toFixed(10).replace(/0+$/, "").split(".")[1]?.length ?? 0;

/** The decimals that write every price of a column the same way, at most ten. */
export const priceDecimals = (prices: readonly number[]): number => Math.max(0, ...prices.map(decimalsOf));

/** A price with a fixed number of decimals, so a column of the book or of the trades reads down. */
export const fixedPrice = (price: number, decimals: number): string => price.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
