import { formatCount } from "@/lib/formatters/numberFormatting";
import { amountText } from "../shared/labels";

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

/** A column head with the unit of its figures; a long ticker is left to the head of the panel, so the column keeps its width. */
export const unitHead = (label: string, unit: string): string => (unit.length > 8 ? label : `${label}, ${unit}`);

/** The head of a panel about one pair: a long pair name is left to the strip above, where it wraps. */
export const pairSuffix = (pair: string, rest: string): string => (pair.length > 16 ? rest : `${pair}, ${rest}`);
