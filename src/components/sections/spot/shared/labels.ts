import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { changeText, pctText } from "../../hip3/shared/labels";
import { SPOT_CAP_REASONS, SPOT_NEW_TOKEN_DAYS, type SpotCapReason, type SpotMarketCap, type SpotQuoteRow, type SpotSupplyBasis, type SpotTokenRef } from "@/services/spot";

/** The quote token Hyperliquid numbers 0, USDC: a pair quoted in it is written by its base alone. */
const USDC_INDEX = 0;

export const isUsdc = (token: SpotTokenRef): boolean => token.index === USDC_INDEX;

/** A pair as a cell writes it: its base, and its quote when it is not USDC (`HYPE`, `HYPE/USDT0`). */
export const pairText = ({ base, quote }: { base: SpotTokenRef; quote: SpotTokenRef }): string => (isUsdc(quote) ? base.name : `${base.name}/${quote.name}`);

/** An amount of HYPE, two decimals only when it has some: `500`, `546.28`. */
export const hypeAmount = (value: number): string => value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });

/** A share of the volume with one decimal. A share that is not the whole never reads 100%. */
export const shareText = (share: number): string => (share < 1 && share >= 0.9995 ? ">99.9%" : pctText(share));

/** A dollar volume. One under a dollar reads `<$1`: only a real zero reads `$0`. */
export const volumeText = (usd: number): string => (usd > 0 && usd < 1 ? "<$1" : formatUsdFigure(usd));

/** An amount of a token, compact, as the dollar figures of the section are written, without the sign: `21.0M`, `8.1K`, `1.00T`. */
export function amountText(amount: number): string {
  if (amount > 0 && amount < 1) return "<1";
  // Supplies go past what the dollar figures are written for. From 999.995 billion the two decimals read 1,000.00.
  if (amount >= 999.995e9) return `${formatUsdFigure(amount / 1e3).slice(1, -1)}T`;
  return formatUsdFigure(amount).slice(1);
}

/** A UTC day with its year: `29 Nov 2024`. */
export const dayText = (at: number): string => `${formatUtcDay(at)} ${new Date(at).getUTCFullYear()}`;

/** A move of a price over 24 hours, signed. One that rounds to zero is written flat, with no sign. */
export const moveText = (fraction: number): string => (isFlat(fraction) ? "0.0%" : changeText(fraction));
/** The colour of that move: none for a flat one. */
export const moveClass = (fraction: number): string => (isFlat(fraction) ? "" : fraction > 0 ? "text-up" : "text-down");
const isFlat = (fraction: number) => Math.abs(fraction) < 0.0005;

/** A spread or a cost in basis points, two decimals, no unit (the column says "bp"). One too small to write reads `<0.01`. */
export const bookBpText = (bp: number): string => (bp > 0 && bp < 0.005 ? "<0.01" : bp.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** The span of several reads, to the minute: `01:22 UTC`, or `01:22 to 01:23 UTC`. */
export const readSpanText = (from: number, to: number): string => (formatUtcClock(from) === formatUtcClock(to) ? `${formatUtcClock(from)} UTC` : `${formatUtcClock(from)} to ${formatUtcClock(to)} UTC`);

/** A price with the decimals of the market tables, and four significant digits under 0.001 so a tiny price never reads 0. */
export const priceText = (price: number): string => (price !== 0 && Math.abs(price) < 0.001 ? price.toLocaleString("en-US", { maximumSignificantDigits: 4 }) : formatMarketPrice(price));

/** The price a quote token's volume is converted at: `0.99919 USDC`. */
export const priceAgainstUsdc = (row: SpotQuoteRow): string => (row.priceUsdc === null ? "no price against USDC" : row.token.index === USDC_INDEX ? "1 USDC" : `${priceText(row.priceUsdc)} USDC`);

const holderShare = (share: number | null): string => (share === null ? "more than half" : formatPct(share, { decimals: 1 }));

/**
 * Why a token has no market cap, in the words of the section: the short one a cell carries and the whole sentence of its
 * tip. The order of the reasons is the back's (`SPOT_CAP_REASONS`): the first that holds is the one given, on every page.
 */
const CAP_REASON_TEXT: Readonly<Record<SpotCapReason, { short: string; long: (share: number | null) => string }>> = {
  details_unread: { short: "not read", long: () => "The details of this token are not read" },
  placeholder_supply: { short: "no supply limit", long: () => "The supply is the technical maximum Hyperliquid writes when no limit is set" },
  bridged: { short: "bridged", long: () => "A bridged asset: it declares the supply of the asset it is meant to follow" },
  new_token: { short: "new token", long: () => `The token is under ${SPOT_NEW_TOKEN_DAYS} days old` },
  no_price: { short: "no price", long: () => "The token has no price against USDC" },
  holders_unread: { short: "holders not read", long: () => "Holder list not available for this token yet" },
  system_reserve: { short: "system reserve", long: (share) => `The system address of the token holds ${holderShare(share)} of the balances, which the circulating supply still counts` },
  one_holder: { short: "one holder", long: (share) => `One holder has ${holderShare(share)} of the balances` },
};

/** The words of a row for a token whose holder list is not read, at or over the volume the lists are read from. */
export const LIST_NOT_AVAILABLE = CAP_REASON_TEXT.holders_unread.long(null);

/** What a market cap stands on, in the short words of a filter or a table row. */
export const BASIS_LABEL: Readonly<Record<SpotSupplyBasis, string>> = {
  verified: "Holder list read",
  details_unread: "Details not read",
  placeholder_supply: "No supply limit",
  bridged: "Bridged",
  new_token: `Under ${SPOT_NEW_TOKEN_DAYS} days old`,
  no_price: "No price against USDC",
  holders_unread: "Holder list not read",
  system_reserve: "System reserve",
  one_holder: "One holder over half",
};

/** The same reasons as a heading over several tokens; the share in brackets is the one the reason speaks of. */
const CAP_GROUP_TEXT: Readonly<Record<SpotCapReason, string>> = {
  details_unread: "Details not read",
  placeholder_supply: "No supply limit, only the technical maximum",
  bridged: "Bridged, the supply is that of the asset it is meant to follow",
  new_token: `Under ${SPOT_NEW_TOKEN_DAYS} days old`,
  no_price: "No price against USDC",
  holders_unread: "Holder list not available yet",
  system_reserve: "A reserve at the system address is still counted as circulating (share of the largest holder)",
  one_holder: "One holder has more than half of the balances (its share)",
};

/** The one place a missing market cap is put in words, shared by every page of the section; null when the cap is there. */
export function capReason(cap: SpotMarketCap): { short: string; long: string } | null {
  if (cap.reason === null) return null;
  const text = CAP_REASON_TEXT[cap.reason];
  return { short: text.short, long: text.long(cap.largestHolderShare) };
}

/**
 * Why tokens have no market cap, each reason written once with the tokens it holds for: the note under a table of the
 * Report. A share of balances stays with its token.
 */
export function capReasonsByGroup(rows: ReadonlyArray<{ token: SpotTokenRef; marketCap: SpotMarketCap }>): string[] {
  const groups = new Map<SpotCapReason, string[]>();
  for (const { token, marketCap } of rows) {
    if (marketCap.reason === null) continue;
    const share = marketCap.largestHolderShare;
    const name = share === null ? token.name : `${token.name} (${holderShare(share)})`;
    groups.set(marketCap.reason, [...(groups.get(marketCap.reason) ?? []), name]);
  }
  return SPOT_CAP_REASONS.flatMap((reason) => {
    const names = groups.get(reason);
    return names ? [`${CAP_GROUP_TEXT[reason]}: ${names.join(", ")}`] : [];
  });
}
