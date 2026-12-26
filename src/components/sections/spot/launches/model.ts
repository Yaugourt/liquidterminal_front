import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type {
  SpotBand,
  SpotCurrency,
  SpotLaunchWindow,
  SpotMaxSupplyReason,
  SpotMonths,
  SpotOutcome,
  SpotRefusalCause,
  SpotSale,
  SpotSaleTokenReason,
  SpotSaleVolumeReason,
  SpotSlot,
} from "@/services/spot";
import { spanText } from "../../hip4/settled/labels";
import { amountText, dayText, hypeAmount } from "../shared/labels";
import type { SortChoice } from "../shared/sort";

/** The pure figures and words of the Launches tab: nothing here reads or draws. */

const DAY_MS = 86_400_000;
/** The length of a slot the rule speaks of. The back computes no past slot while the open one lasts something else. */
const RULE_SLOT_MS = 31 * 3_600_000;

/** Whether the open slot lasts what the rule says: only then are the rule's words true. */
export const holdsRule = (slot: { startAt: number; endAt: number }): boolean => slot.endAt - slot.startAt === RULE_SLOT_MS;

/** `26 Dec 2026, 00:00`, in UTC (the heading says so). */
export const minuteText = (at: number): string => `${dayText(at)}, ${formatUtcClock(at)}`;
/** `26 Dec 00:00 UTC`. */
export const stampText = (at: number): string => formatReadTime(at, "stamp");
/** `May 2025`. */
export const monthText = (month: number): string => `${formatUtcDay(month).split(" ")[1]} ${new Date(month).getUTCFullYear()}`;

/** An amount paid at the auction with its unit: the two units are never added. */
export const paidText = (paid: number, currency: SpotCurrency): string => `${hypeAmount(paid)} ${currency}`;
/** A sum of amounts paid: whole HYPE with their decimals, USDC compact (`21.90M`). */
export const totalText = (total: number, currency: SpotCurrency): string => (currency === "HYPE" ? hypeAmount(total) : amountText(total));
/** How long before the read something happened. */
export const agoText = (readAt: number, at: number): string => spanText(Math.max(0, readAt - at));

export interface Words {
  word: string;
  reason: string;
}

/** What stands where a sale gives no token. The first is all the page says of that sale's token. */
export const SALE_TOKEN_WORDS: Readonly<Record<SpotSaleTokenReason, Words>> = {
  not_listed: { word: "token not listed", reason: "Token not listed" },
  unmatched: { word: "not matched", reason: "No token is tied to this sale" },
  market_unread: { word: "not read", reason: "The list of tokens is not read" },
};

export const SALE_VOLUME_WORDS: Readonly<Record<SpotSaleVolumeReason, Words>> = {
  not_listed: { word: "not listed", reason: "Token not listed" },
  unmatched: { word: "not matched", reason: "No token is tied to this sale" },
  no_pair: { word: "no pair", reason: "Hyperliquid lists no pair for this token at the read" },
  unpriced_quote: { word: "no price", reason: "The quote token of its pair has no price against USDC" },
  no_context: { word: "not read", reason: "The figures of its pair are not read" },
};

export const SUPPLY_WORDS: Readonly<Record<SpotMaxSupplyReason, Words>> = {
  details_unread: { word: "not read", reason: "The details of this token are not read" },
  no_details: { word: "no details", reason: "Hyperliquid gives no details for this token" },
  placeholder_supply: { word: "no limit", reason: "The supply is the technical maximum Hyperliquid writes when no limit is set" },
};

export const CAUSE_TEXT: Readonly<Record<SpotRefusalCause, { name: string; tip: string }>> = {
  unified_account: { name: "Unified account active", tip: "The purchase is refused while the account is a unified account" },
  auction_completed: { name: "Auction already completed", tip: "The slot was already sold" },
  price_too_low: { name: "Offer below the auction price", tip: "The gas offered was below the price of the auction at that moment" },
  other: { name: "Another cause", tip: "A refusal with a message this page does not sort" },
};

export const OUTCOMES: ReadonlyArray<{ id: SpotOutcome; count: "trading" | "noTrade" | "noPair"; label: string; tip: string; fill: string }> = [
  { id: "trading", count: "trading", label: "Trading", tip: "Traded in the 24 hours before the read", fill: "bg-series-1" },
  { id: "no_trade", count: "noTrade", label: "Pair, no trade", tip: "Has a pair, with no trade in the 24 hours before the read", fill: "bg-series-5" },
  { id: "no_pair", count: "noPair", label: "No pair", tip: "On no pair Hyperliquid lists at the read", fill: "bg-surface-3" },
];

export const WINDOW_LABEL: Readonly<Record<SpotLaunchWindow, string>> = { "30d": "30 days", "90d": "90 days", hype: "HYPE era", usdc: "USDC era" };

/** The sales of one window, the same the back counts (`asOf` is its clock). The order given is kept. */
export function windowSales(rows: readonly SpotSale[], window: SpotLaunchWindow, asOf: number): SpotSale[] {
  if (window === "usdc") return rows.filter((row) => row.currency === "USDC");
  const days = window === "30d" ? 30 : window === "90d" ? 90 : null;
  return rows.filter((row) => row.currency === "HYPE" && (days === null || (row.at > asOf - days * DAY_MS && row.at <= asOf)));
}

/** The days a window of the last N days covers: `26 Nov to 26 Dec`. */
export const spanDays = (from: number, to: number): string => `${formatUtcDay(from)} to ${formatUtcDay(to)}`;
/** The first day a window of 30 or 90 days counts. */
export const windowStart = (window: "30d" | "90d", asOf: number): number => asOf - (window === "30d" ? 30 : 90) * DAY_MS;

const bound = (value: number, unit: SpotCurrency): string => (unit === "USDC" && value >= 1000 ? `${formatCount(value / 1000)}K` : formatCount(value));

/** A band of prices in words. The first range is above its lower bound, the others hold theirs; none holds its upper one. */
export function bandName(band: SpotBand, index: number, unit: SpotCurrency): string {
  if (band.kind === "floor") return "At the floor";
  if (band.kind === "free") return "Free";
  if (index === 1) return band.max === null ? `Over ${bound(band.min, unit)}` : `Over ${bound(band.min, unit)}, under ${bound(band.max, unit)}`;
  return band.max === null ? `${bound(band.min, unit)} or more` : `${bound(band.min, unit)} to under ${bound(band.max, unit)}`;
}

type HypeMonth = NonNullable<SpotMonths["hype"]>[number];

/** The month with the largest share of its ended slots unsold; the latest of equals. Null when no month has a slot. */
export function emptiestMonth(months: readonly HypeMonth[]): HypeMonth | null {
  return months.reduce<HypeMonth | null>((worst, month) => (month.ended > 0 && (worst === null || month.noSale / month.ended >= worst.noSale / worst.ended) ? month : worst), null);
}

/** The month of the USDC era with the most sales; the latest of equals. */
export function busiestMonth<M extends { sales: number }>(months: readonly M[]): M | null {
  return months.reduce<M | null>((best, month) => (best === null || month.sales >= best.sales ? month : best), null);
}

/** The slots that have ended (the last row is the open one) and how many of them sold. */
export function endedSlots(rows: readonly SpotSlot[]): { ended: number; sold: number } {
  const ended = rows.slice(0, -1);
  return { ended: ended.length, sold: ended.filter((row) => row.sale !== null).length };
}

/** The sales that do not fit the rule, the latest first. */
export const offRuleSales = (rows: readonly SpotSale[]): SpotSale[] => rows.filter((row) => row.slot?.offRule === true);

export interface SaleFilters {
  q: string;
  outcome: SpotOutcome | null;
  offRule: boolean;
}

export const NO_SALE_FILTERS: SaleFilters = { q: "", outcome: null, offRule: false };

export const saleFiltersSet = (filters: SaleFilters): number => (filters.outcome === null ? 0 : 1) + (filters.offRule ? 1 : 0);

/** A name, a token number (`1457` or `#1457`) or a part of a deployer's address. A sale with no token has no name to find. */
export function filterSales(rows: readonly SpotSale[], filters: SaleFilters): SpotSale[] {
  const q = filters.q.trim().toLowerCase();
  const number = /^#?(\d+)$/.exec(q)?.[1];
  return rows.filter(
    (row) =>
      (filters.outcome === null || row.outcome === filters.outcome) &&
      (!filters.offRule || row.slot?.offRule === true) &&
      (q === "" ||
        (number !== undefined && row.token?.index === Number(number)) ||
        (!q.startsWith("#") && (row.token?.name.toLowerCase().includes(q) === true || row.deployer.toLowerCase().includes(q))))
  );
}

export type SaleSort = "time" | "paid" | "token" | "start" | "after" | "volume";

export const SALE_SORTS: Readonly<Record<SaleSort, SortChoice<SpotSale>>> = {
  time: { label: "Time", value: (row) => row.at, dir: "desc", words: { desc: "Latest first", asc: "Oldest first" } },
  paid: { label: "Paid", value: (row) => row.paid, dir: "desc", words: { desc: "Highest first", asc: "Lowest first" } },
  token: { label: "Token", value: (row) => row.token?.name ?? null, dir: "asc", words: { asc: "A to Z", desc: "Z to A" } },
  start: { label: "Slot start", value: (row) => row.slot?.startHype ?? null, dir: "desc", words: { desc: "Highest first", asc: "Lowest first" } },
  after: { label: "Sold after", value: (row) => row.slot?.soldAfterMs ?? null, dir: "desc", words: { desc: "Longest first", asc: "Shortest first" } },
  volume: { label: "Volume", value: (row) => row.volume24h, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
};

/** True when the slots are computed: with a slot that no longer lasts what the rule says, no sale carries one. */
export const slotsComputed = (rows: readonly SpotSale[]): boolean => rows.some((row) => row.slot !== null);

/** The sorts offered: a sale in USDC has no slot, and neither has any sale while the slots are not computed. */
export function saleSorts(currency: SpotCurrency, computed: boolean): typeof SALE_SORTS {
  if (currency === "HYPE" && computed) return SALE_SORTS;
  const { time, paid, token, volume } = SALE_SORTS;
  return { time, paid, token, volume } as typeof SALE_SORTS;
}
