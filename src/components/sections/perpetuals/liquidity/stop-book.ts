import { formatCount, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { StopBookData, StopBookLevel, StopBookRead } from "@/services/perps/stop-book";

/** The sums and the words of "Where the stops wait", for its panel and its chapter of the Report. */

/** Under this many stops with a size, a drawing says nothing. */
export const MIN_STOPS_TO_DRAW = 10;

export const sizedStops = (data: StopBookData) => data.levels.reduce((sum, level) => sum + level.sell.count + level.buy.count, 0);
export const drawable = (data: StopBookData) => sizedStops(data) >= MIN_STOPS_TO_DRAW;
/** Dollars of the stops within the levels, one side. */
export const withinUsd = (data: StopBookData, side: "sell" | "buy") => data.levels.reduce((sum, level) => sum + level[side].usd, 0);
/** How far the levels go, as written: "20%". */
export const reachText = (data: StopBookData) => `${Math.round(Math.max(...data.levels.map((level) => level.offset), 0) * 100)}%`;
export const usdText = (usd: number) => (usd === 0 ? "$0" : formatUsdFigure(usd));
export const levelPrice = (data: StopBookData, level: StopBookLevel) => formatMarketPrice(data.price * (1 + level.offset));
/** The word under a bar: short, so the levels of a five figure price do not touch. */
export const axisPrice = (price: number) => (price >= 10_000 ? `${(price / 1000).toFixed(1)}K` : price >= 1000 ? formatCount(Math.round(price)) : formatMarketPrice(price));
/** The prices a level runs between, half a step on each side of its middle. */
export const levelRange = (data: StopBookData, level: StopBookLevel) => `${formatMarketPrice(data.price * (1 + level.offset - 0.005))} to ${formatMarketPrice(data.price * (1 + level.offset + 0.005))}`;
/** The level holding the most dollars, both sides together; null when none holds any. */
export function largestLevel(data: StopBookData): StopBookLevel | null {
  const usd = (level: StopBookLevel) => level.sell.usd + level.buy.usd;
  const top = [...data.levels].sort((a, b) => usd(b) - usd(a))[0];
  return top && usd(top) > 0 ? top : null;
}
export const stopsText = (count: number) => `${formatCount(count)} ${count === 1 ? "order" : "orders"}`;

/** The markets with a book to speak of; none while nothing is collected, or without the route. */
export const readBooks = (answer: StopBookRead | null) =>
  answer?.route ? answer.markets.flatMap(({ coin, block }) => (block.data && drawable(block.data) ? [{ coin, data: block.data, readAt: block.readAt }] : [])) : [];
export type ReadBook = ReturnType<typeof readBooks>[number];
