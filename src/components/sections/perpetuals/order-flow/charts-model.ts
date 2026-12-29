import type { FillClass, FillFloor, RunningBlockData, TradeSide } from "@/services/perps";

/**
 * What the two charts of the Order flow tab draw, worked out from the blocks of `GET /perps/order-flow`. Pure: no
 * HTTP layer, so `scripts/charts/perpetuals-order-flow.check.mjs` runs it on the recorded answers.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

/** Above this span between now and the last end, a slot is a UTC day; up to it, an hour. */
const HOURLY_UP_TO_MS = 48 * HOUR_MS;
/** The least slots drawn: hours after the last end are real zeros. */
const LEAST_SLOTS = 6;
/** Fewer running orders than this are listed, not charted. */
export const MIN_ENDING_ORDERS = 5;

/** What is left on the listed orders that end in one slot of time. */
export interface EndSlot {
  /** Start of the UTC hour or day. */
  t: number;
  buyUsd: number;
  sellUsd: number;
  buys: number;
  sells: number;
  /** The order with the most left among those ending in the slot. */
  largest: { market: string; side: TradeSide; leftUsd: number } | null;
}

export interface TwapEnds {
  slotMs: number;
  /** From the slot running at `nowMs` to the slot of the last end, empty ones included. */
  slots: EndSlot[];
  orders: number;
  buyUsd: number;
  sellUsd: number;
  /** Left on the listed orders, and on every running perpetual order (listed or not). */
  listedUsd: number;
  totalUsd: number;
  share: number | null;
  /** Of the listed orders, those ending within 24 hours of `nowMs`. */
  soonOrders: number;
  soonUsd: number;
}

/**
 * The money left on the listed running perpetual orders, by when they end: buys and sells apart. Spot orders and
 * orders with no price are left out. Null with no order to place. An end already past counts in the running slot.
 */
export function twapEnds(running: RunningBlockData, nowMs: number): TwapEnds | null {
  const orders = running.orders.flatMap((order) => (order.isPerp && order.remainingUsd !== null && order.remainingUsd > 0 ? [{ ...order, left: order.remainingUsd, at: Math.max(order.endsMs, nowMs) }] : []));
  if (orders.length === 0) return null;
  const last = Math.max(...orders.map((order) => order.at));
  const slotMs = last - nowMs <= HOURLY_UP_TO_MS ? HOUR_MS : DAY_MS;
  const first = Math.floor(nowMs / slotMs) * slotMs;
  const count = Math.max(LEAST_SLOTS, Math.floor((last - first) / slotMs) + 1);
  const slots: EndSlot[] = Array.from({ length: count }, (_, index) => ({ t: first + index * slotMs, buyUsd: 0, sellUsd: 0, buys: 0, sells: 0, largest: null }));
  const totals = { buyUsd: 0, sellUsd: 0, soonOrders: 0, soonUsd: 0 };
  for (const order of orders) {
    const slot = slots[Math.floor((order.at - first) / slotMs)];
    if (order.side === "B") {
      slot.buyUsd += order.left;
      slot.buys += 1;
      totals.buyUsd += order.left;
    } else {
      slot.sellUsd += order.left;
      slot.sells += 1;
      totals.sellUsd += order.left;
    }
    if (!slot.largest || order.left > slot.largest.leftUsd) slot.largest = { market: order.market, side: order.side, leftUsd: order.left };
    if (order.at - nowMs <= DAY_MS) {
      totals.soonOrders += 1;
      totals.soonUsd += order.left;
    }
  }
  const listedUsd = totals.buyUsd + totals.sellUsd;
  const totalUsd = running.perp.remainingUsd;
  return { slotMs, slots, orders: orders.length, ...totals, listedUsd, totalUsd, share: totalUsd > 0 ? listedUsd / totalUsd : null };
}

/** A mirror of fewer markets than this says no more than the table. */
export const MIN_TAKER_MARKETS = 5;

export interface TakerMarket {
  id: string;
  /** What takers sold and bought, in dollars, of the trades held. */
  sold: number;
  bought: number;
  trades: number;
  volumeUsd: number;
}

export interface LargeTakers {
  rows: TakerMarket[];
  /** Markets listed with no trade whose taker is known: not drawn. */
  leftOut: number;
}

/** Who took on each of the markets with the most large trade dollars (10 at most, as the back lists them). */
export function largeTakers(entry: FillClass): LargeTakers {
  const rows = entry.topCoins.flatMap((row) => (row.takerBuyUsd + row.takerSellUsd > 0 ? [{ id: row.coin, sold: row.takerSellUsd, bought: row.takerBuyUsd, trades: row.count, volumeUsd: row.volumeUsd }] : []));
  return { rows, leftOut: entry.topCoins.length - rows.length };
}

/** The size to open on: the one asked if it has enough markets, else the largest under it that has, else the one asked. */
export function floorWithTakers(block: { classes: readonly FillClass[] }, asked: FillFloor): FillFloor {
  const enough = block.classes.filter((entry) => entry.floorUsd <= asked && largeTakers(entry).rows.length >= MIN_TAKER_MARKETS);
  return enough.length > 0 ? (Math.max(...enough.map((entry) => entry.floorUsd)) as FillFloor) : asked;
}
