import type { HypeFund, HypeOverviewIncome, HypePrice, HypeSupplyParts } from "@/services/hype";
import { daysBetween } from "../shared/format";
import type { FundSlot } from "../shared/fund";
import type { InkId } from "../shared/ink";
import { heldTop, medianOf } from "../revenue/model";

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

/* ---- HYPE on the days BTC falls ---- */

/** A day BTC lost this much or more is a big fall. */
export const BIG_FALL = -0.03;
/** Under this many days there is nothing to count. */
const FALL_NEEDS = 10;
/** One day: how much each moved from the close before to its own. */
export interface DayPair {
  day: string;
  btc: number;
  hype: number;
}
export const fellMore = (pair: DayPair) => pair.btc < 0 && pair.hype < pair.btc;
export interface BtcFalls {
  pairs: DayPair[];
  /** Days of the range without two closes in a row of both. */
  notKnown: number;
  /** The days BTC fell: how many, on how many HYPE fell more, on how many it rose, and the median day. */
  falls: { days: number; more: number; rose: number; btc: number; hype: number };
  big: { days: number; more: number };
  /** Ends of the two scales, the same on both sides of zero, and the days past one of them. */
  scale: { btc: number; hype: number; held: number };
}

/** HYPE against BTC day by day. Null with too few days on which BTC fell. */
export function btcFalls(price: HypePrice, key: PriceRangeKey): BtcFalls | null {
  const { days, closes } = priceRange(price, key);
  const pairs = days.slice(1).flatMap((day, i): DayPair[] => {
    const [b0, b1, h0, h1] = [closes.btc[i], closes.btc[i + 1], closes.hype[i], closes.hype[i + 1]];
    return b0 && b1 && h0 && h1 ? [{ day, btc: b1 / b0 - 1, hype: h1 / h0 - 1 }] : [];
  });
  const fell = pairs.filter((pair) => pair.btc < 0);
  if (fell.length < FALL_NEEDS) return null;
  const big = fell.filter((pair) => pair.btc <= BIG_FALL);
  const end = (values: readonly number[]) => heldTop(values)?.cap ?? Math.max(...values) * 1.04;
  const scale = { btc: end(pairs.map((pair) => Math.abs(pair.btc))), hype: end(pairs.map((pair) => Math.abs(pair.hype))) };
  return {
    pairs,
    notKnown: days.length - 1 - pairs.length,
    falls: { days: fell.length, more: fell.filter(fellMore).length, rose: fell.filter((pair) => pair.hype > 0).length, btc: medianOf(fell.map((pair) => pair.btc)) ?? 0, hype: medianOf(fell.map((pair) => pair.hype)) ?? 0 },
    big: { days: big.length, more: big.filter(fellMore).length },
    scale: { ...scale, held: pairs.filter((pair) => Math.abs(pair.btc) > scale.btc || Math.abs(pair.hype) > scale.hype).length },
  };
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
