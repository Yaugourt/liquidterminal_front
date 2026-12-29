import type { SpotSale } from "@/services/spot";
import { median } from "../markets/breadth";

/** The figures of the two charts drawn from the list of sales. Only types are imported, so the chart check runs it as it is. */

/** A month of sales in HYPE, `month` its first instant (UTC). */
export interface PaidMonth {
  month: number;
  paid: number;
  sales: number;
  /** The sale that paid most in the month; null with no sale. */
  largest: SpotSale | null;
  /** The month is not whole: the auction took HYPE from inside it, or it is not over at the read. */
  partial: boolean;
}

const monthStart = (at: number, add = 0): number => {
  const date = new Date(at);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + add, 1);
};

/**
 * The HYPE paid at the auction per UTC month of the sale, from the month the auction started to take HYPE to the month of
 * the read. A month with no sale is a true 0. The sales in USDC are another unit: they are never in it.
 */
export function hypePaidByMonth(rows: readonly SpotSale[], splitAt: number, readAt: number): PaidMonth[] {
  const sales = rows.filter((row) => row.currency === "HYPE");
  if (sales.length === 0) return [];
  const byMonth = new Map<number, SpotSale[]>();
  for (const sale of sales) {
    const month = monthStart(sale.at);
    byMonth.set(month, [...(byMonth.get(month) ?? []), sale]);
  }
  const out: PaidMonth[] = [];
  const last = Math.max(monthStart(readAt), ...byMonth.keys());
  for (let month = Math.min(monthStart(splitAt), ...byMonth.keys()); month <= last; month = monthStart(month, 1)) {
    const own = byMonth.get(month) ?? [];
    out.push({
      month,
      paid: own.reduce((sum, sale) => sum + sale.paid, 0),
      sales: own.length,
      largest: own.reduce<SpotSale | null>((best, sale) => (best === null || sale.paid > best.paid ? sale : best), null),
      partial: splitAt > month || monthStart(month, 1) > readAt,
    });
  }
  return out;
}

/** The months in which one sale of several paid at least half of the HYPE. */
export const oneSaleMonths = (months: readonly PaidMonth[]): PaidMonth[] => months.filter((month) => month.sales > 1 && month.largest !== null && month.largest.paid >= month.paid / 2);

export interface SlotSale {
  sale: SpotSale;
  /** Hours from the start of its slot to the sale. */
  hours: number;
  /** The slot opened above the floor, so its price was falling; null when the floor is not read. */
  falling: boolean | null;
}

export interface SlotQuarter {
  /** First instant of the quarter (UTC) of the sales. */
  quarter: number;
  sales: SlotSale[];
  /** Median hours of the sales whose price was falling (of every sale when the floor is not read); null with none. */
  median: number | null;
}

export interface SlotTimes {
  /** The oldest quarter first. */
  quarters: SlotQuarter[];
  drawn: number;
  /** Median hours of the slots that opened above the floor, and of those that opened at it. */
  falling: { sales: number; median: number | null };
  atFloor: { sales: number; median: number | null };
  /** Left out: the price of the sale does not fit the rule; no slot is computed for it. */
  offRule: number;
  noSlot: number;
}

const HOUR_MS = 3_600_000;
const hoursOf = (sales: readonly SlotSale[]) => sales.map((sale) => sale.hours);

/** How long into its slot each sale in HYPE was made, by quarter: do buyers buy early, or wait for the price to fall? */
export function slotTimes(rows: readonly SpotSale[], floorHype: number | null): SlotTimes {
  let offRule = 0;
  let noSlot = 0;
  const sales = rows.flatMap((sale): SlotSale[] => {
    if (sale.currency !== "HYPE") return [];
    if (!sale.slot) noSlot += 1;
    else if (sale.slot.offRule) offRule += 1;
    else {
      const start = sale.slot.startHype;
      return [{ sale, hours: sale.slot.soldAfterMs / HOUR_MS, falling: floorHype === null || start === null ? null : start > floorHype }];
    }
    return [];
  });
  const byQuarter = new Map<number, SlotSale[]>();
  for (const one of sales) {
    const date = new Date(one.sale.at);
    const quarter = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - (date.getUTCMonth() % 3), 1);
    byQuarter.set(quarter, [...(byQuarter.get(quarter) ?? []), one]);
  }
  const quarters = [...byQuarter]
    .sort(([a], [b]) => a - b)
    .map(([quarter, own]): SlotQuarter => ({ quarter, sales: own, median: median(hoursOf(floorHype === null ? own : own.filter((one) => one.falling))) }));
  const group = (falling: boolean) => {
    const own = sales.filter((one) => one.falling === falling);
    return { sales: own.length, median: median(hoursOf(own)) };
  };
  return { quarters, drawn: sales.length, falling: group(true), atFloor: group(false), offRule, noSlot };
}
