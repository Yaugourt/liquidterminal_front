import type { HypeFund, HypeOverviewIncome, HypePrice, HypeSupplyParts } from "@/services/hype";
import { daysBetween } from "../shared/format";
import type { FundSlot } from "../shared/fund";
import type { InkId } from "../shared/ink";

export type CoinId = keyof Omit<HypePrice["closes"], "days">;
export const COINS: ReadonlyArray<{ id: CoinId; label: string }> = [
  { id: "hype", label: "HYPE" },
  { id: "btc", label: "BTC" },
  { id: "eth", label: "ETH" },
  { id: "sol", label: "SOL" },
];
export type PriceRangeKey = "30d" | "90d" | "52w" | "all";
const RANGE_DAYS: Record<PriceRangeKey, number> = { "30d": 30, "90d": 90, "52w": 364, all: Number.POSITIVE_INFINITY };

type PerCoin<T> = Record<CoinId, T>;
const perCoin = <T>(of: (coin: CoinId) => T): PerCoin<T> => ({ hype: of("hype"), btc: of("btc"), eth: of("eth"), sol: of("sol") });

/** The closes of a range, each coin's change since the first day, and the change over the range (null without both ends). */
export function priceRange(price: HypePrice, key: PriceRangeKey) {
  const { days } = price.closes;
  // N days of change need N + 1 closes.
  const from = Math.max(0, days.length - RANGE_DAYS[key] - 1);
  const closes = perCoin((coin) => price.closes[coin].slice(from));
  const rebased = perCoin((coin) => {
    const first = closes[coin][0];
    return closes[coin].map((value) => (value === null || !first ? null : value / first - 1));
  });
  const real = closes.hype.filter((value): value is number => value !== null);
  return { days: days.slice(from), closes, rebased, change: perCoin((coin) => rebased[coin].at(-1) ?? null), high: real.length > 0 ? Math.max(...real) : null };
}

export const PART: Record<HypeSupplyParts["parts"][number]["key"], { label: string; ink: InkId }> = {
  circulating: { label: "Circulating", ink: "blue" },
  emissionsReserve: { label: "Emissions reserve", ink: "dim" },
  nonCirculatingAddress: { label: "Non-circulating address", ink: "grey" },
  heldByAssistanceFund: { label: "Held by the Assistance Fund", ink: "violet" },
  burnAddresses: { label: "At the zero and dead addresses", ink: "white" },
  removedFromMaxSupply: { label: "Removed from max supply", ink: "amber" },
};

/** The fund's days on one axis: every day of the window, read or not, then the day in progress. */
export function overviewFundSlots(buybacks: NonNullable<HypeFund["buybacks"]>): FundSlot[] {
  const read = new Map(buybacks.days.map((row) => [row.day, row]));
  const slots: FundSlot[] = daysBetween(buybacks.from, buybacks.to).map((day) => ({ day, read: read.get(day) ?? null }));
  if (buybacks.today) slots.push({ day: buybacks.today.day, read: buybacks.today, running: true });
  return slots;
}

export const incomeWindow = (income: HypeOverviewIncome, key: "lastFullDay" | "7d" | "30d") => income.windows.find((window) => window.key === key) ?? null;
