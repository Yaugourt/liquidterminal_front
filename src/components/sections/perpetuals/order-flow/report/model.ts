import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillFloor, PerpsOrderFlow } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import {
  closedFigures,
  closedWords,
  DEFAULT_FLOOR,
  DEFAULT_CLOSED_WINDOW,
  fillClass,
  floorWords,
  largeFigures,
  largeMarketRows,
  oldestRead,
  pnlFigures,
  pressureFigures,
  runningFigures,
  runningRows,
  statusRows,
  twapFigures,
  windowWords,
  type ClosedFigures,
  type LargeFigures,
  type LargeMarketRow,
  type PnlFigures,
  type PressureFigures,
  type RunningFigures,
  type RunningRow,
  type StatusRow,
  type TwapFigures,
} from "../model";

export type OrderFlowChapterId = "running" | "twap" | "large" | "closed" | "pnl";
export type ChapterText = SharedChapterText<OrderFlowChapterId>;

/** Rows of the Report's tables. */
export const REPORT_RUNNING = 10;
export const REPORT_TRADES = 10;
export const REPORT_MARKETS = 10;

/** What the Report draws, from the answer once. A block that was not read gives `null`: its chapter is not written. */
export interface OrderFlowReportFacts {
  floor: FillFloor;
  running: { figures: RunningFigures; rows: RunningRow[] } | null;
  twap: { figures: TwapFigures; status: StatusRow[]; pressure: PressureFigures } | null;
  large: { figures: LargeFigures; markets: LargeMarketRow[] } | null;
  closed: ClosedFigures | null;
  pnl: PnlFigures | null;
}

export function reportFacts(answer: PerpsOrderFlow): OrderFlowReportFacts {
  const floor = DEFAULT_FLOOR;
  const largeEntry = answer.fills.data ? fillClass(answer.fills.data, floor) : null;
  const large = answer.fills.data ? largeFigures(answer.fills.data, floor, answer.updatedAt) : null;
  const closed = answer.closed.data?.[DEFAULT_CLOSED_WINDOW] ?? null;
  return {
    floor,
    running: answer.running.data ? { figures: runningFigures(answer.running.data), rows: runningRows(answer.running.data, answer.updatedAt) } : null,
    twap: answer.twap.data ? { figures: twapFigures(answer.twap.data), status: statusRows(answer.twap.data), pressure: pressureFigures(answer.twap.data) } : null,
    large: large && largeEntry ? { figures: large, markets: largeMarketRows(largeEntry) } : null,
    closed: closed ? closedFigures(closed) : null,
    pnl: answer.pnl.data && answer.pnl.data.days.length > 0 ? pnlFigures(answer.pnl.data) : null,
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const signedUsd = (value: number | null) => formatUsdFigure(value, { signed: true });
const count = (value: number | null) => formatCount(value);
const shareText = (value: number | null, decimals = 0) => formatPct(value, { decimals, fallback: "" });

export interface OrderFlowReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string;
}

/** The Report of the tab, from the same read as the screen. */
export function buildOrderFlowReport(answer: PerpsOrderFlow, facts: OrderFlowReportFacts): OrderFlowReportModel {
  const chapters: ChapterText[] = [];
  const { running, twap, large, closed, pnl } = facts;

  if (running && running.figures.orders > 0) {
    const f = running.figures;
    const lead = running.rows.find((row) => row.leftUsd !== null);
    chapters.push({
      id: "running",
      subject: "Running TWAPs",
      title: `${count(f.orders)} perpetual TWAP orders are running with ${usd(f.leftUsd)} left to execute${f.estimated ? ", an estimate" : ""}: ${usd(f.buyLeftUsd)} to buy and ${usd(f.sellLeftUsd)} to sell.`,
      text: `${count(f.buys)} of them buy and ${count(f.sells)} sell; the net left to buy is ${signedUsd(f.netLeftUsd)}. ${f.estimated ? `The executed and left amounts of ${count(f.orders - f.exact)} of the ${count(f.orders)} orders are estimates: the order's size at the market's mid price, times the share of its time that has elapsed, so they move with the clock and the mid and are not measured.` : "Every executed amount is counted from the live book."} ${lead ? `The order with the most left is ${usd(lead.leftUsd)} on ${marketText(lead.market)}, ${lead.side === "B" ? "a buy" : "a sell"}.` : ""} ${f.spotOrders > 0 ? `${count(f.spotOrders)} spot orders are running too: they have no mid price and are not valued here.` : ""}${f.complete ? "" : " The source holds more running orders than are read, so these counts are of the orders read."}`.replace(/\s+/g, " ").trim(),
    });
  }
  if (twap && twap.figures.started > 0) {
    const f = twap.figures;
    const lead = twap.pressure.mostBought;
    const sold = twap.pressure.mostSold;
    chapters.push({
      id: "twap",
      subject: "TWAP orders",
      title: `${count(f.started)} TWAP orders started over ${f.span.complete ? "24 hours" : `the ${f.span.label}`} and executed ${usd(f.executedUsd)}; the finished and stopped ones bought ${usd(f.boughtUsd)} and sold ${usd(f.soldUsd)}.`,
      text: `The figures are of ${f.span.words}. ${count(f.errors)} orders ended in error${f.errorShare === null ? "" : ` (${shareText(f.errorShare, 1)})`}${f.refused > 0 ? `, ${count(f.refused)} more were refused at their start and are not counted` : ""}, and ${count(f.runningNow)} are running now. The finished and stopped orders of ${count(f.users)} traders bought and sold on ${count(f.markets)} markets, net ${signedUsd(f.netUsd)}.${lead ? ` The largest net purchase is ${usd(lead.netUsd)} on ${marketText(lead.id)}.` : ""}${sold ? ` The largest net sale is ${usd(Math.abs(sold.netUsd))} on ${marketText(sold.id)}.` : ""}`,
    });
  }
  if (large && large.figures.trades > 0 && large.figures.held) {
    const f = large.figures;
    const when = f.held;
    chapters.push({
      id: "large",
      subject: "Large trades",
      title: `${count(f.trades)} trades of ${floorWords(f.floorUsd)} or more are held ${when?.complete ? `for the whole ${windowWords(answer.fills.data?.window ?? "24h")}` : when?.label}, ${usd(f.volumeUsd)} in all.`,
      text: `Every count and sum here is of the trades held and no more: they are ${when?.clause}. ${f.takerSeen ? `Takers bought ${usd(f.takerBuy.usd)} in ${count(f.takerBuy.count)} trades and sold ${usd(f.takerSell.usd)} in ${count(f.takerSell.count)}${f.unclassified > 0 ? `; ${count(f.unclassified)} trades do not say who took and are in neither side` : ""}.` : "No trade held says who took the liquidity, so there is no taker side to report."} ${f.liquidationUnknown > 0 ? `${count(f.liquidationUnknown)} trades do not say whether they were liquidations.` : `${count(f.liquidations.count)} were liquidations, ${usd(f.liquidations.usd)}.`} ${f.largest ? `The largest is ${usd(f.largest.sizeUsd)} on ${marketText(f.largest.market)}.` : ""}`.replace(/\s+/g, " ").trim(),
    });
  }
  if (closed) {
    chapters.push({
      id: "closed",
      subject: "Closed trades",
      title: `Traders closed ${count(closed.trades)} trades over ${closedWords(DEFAULT_CLOSED_WINDOW)} with a net result of ${signedUsd(closed.pnlUsd)}.`,
      text: `That is before ${usd(closed.feesUsd)} of fees, on ${usd(closed.volumeUsd)} traded. Longs closed ${count(closed.long.count)} trades with ${signedUsd(closed.long.pnlUsd)} and shorts ${count(closed.short.count)} with ${signedUsd(closed.short.pnlUsd)}. These are all closed trades whatever their size, not the large trades above.`,
    });
  }
  if (pnl && pnl.lastFullDay && pnl.worst && pnl.best) {
    chapters.push({
      id: "pnl",
      subject: "Daily result",
      title: `Traders realized ${signedUsd(pnl.totalUsd)} over ${count(pnl.days.length)} days; ${count(pnl.marketsInGain)} of ${count(pnl.markets)} markets ended in gain.`,
      text: `The last full day, ${pnl.lastFullDay.date}, ended at ${signedUsd(pnl.lastFullDay.pnlUsd)}. The worst day was ${pnl.worst.date} at ${signedUsd(pnl.worst.pnlUsd)} and the best ${pnl.best.date} at ${signedUsd(pnl.best.pnlUsd)}.${pnl.partialDay ? ` The day in progress, ${pnl.partialDay.date}, is included in the total and is not final.` : ""}${pnl.topGainers[0] ? ` ${marketText(pnl.topGainers[0].coin)} gained most (${signedUsd(pnl.topGainers[0].pnlUsd)}).` : ""}${pnl.topLosers.length > 0 ? ` ${marketText(pnl.topLosers[pnl.topLosers.length - 1].coin)} lost most (${signedUsd(pnl.topLosers[pnl.topLosers.length - 1].pnlUsd)}).` : ""}`,
    });
  }

  // The title is the first finding that says what is queued, then what was seen.
  const title = running && running.figures.orders > 0
    ? `${count(running.figures.orders)} perpetual TWAP orders still have ${usd(running.figures.leftUsd)} to execute${running.figures.estimated ? " (an estimate)" : ""}`
    : large && large.figures.trades > 0
      ? `${count(large.figures.trades)} large trades held, ${usd(large.figures.volumeUsd)} traded`
      : "Order flow on Hyperliquid perpetuals";
  const deck = `The orders that are spread over time and still to come, the large trades that were just printed and who took them, the round trips that closed${pnl ? ", and the realized result by day" : ""}. Large trades and running orders are of what our service holds, and the page says since when.`;
  return { title, deck, chapters, method: methodNote(answer, facts) };
}

function methodNote(answer: PerpsOrderFlow, facts: OrderFlowReportFacts): string {
  const when = facts.large?.figures.held;
  const parts = [
    `A large trade here is a trade of ${floorWords(facts.floor)} or more in notional, on a perpetual market. Our service keeps the large trades it has seen since it started reading them, so a count or a sum is of the trades held and never of the whole window${when ? `: the trades of ${floorWords(facts.floor)} and over are ${when.clause}` : ""}.`,
    "The taker is the side that took liquidity from the book. The exchange flags it on a fill when it can, otherwise we take the fill of the pair that paid the higher fee rate; a trade whose taker is not known is in neither side and its cell shows a dash. A liquidation is counted apart, not in the buys or the sells, and a liquidation marker that is not known shows a dash.",
    "The executed amount of a running TWAP order is an estimate until the order is counted from its live book: it is the order's size at the market's mid price, times the share of its time that has elapsed, and the left to execute is the order's size minus it. An order counted from the live book from its start is exact; a live count that does not cover the whole order is marked partial. Spot orders have no mid price and are counted, not valued.",
    "TWAP orders of the day are the orders the source holds for the last 24 hours; when it holds fewer hours, the label says how many and every figure is of those orders. The finished and stopped orders give what was bought and sold, the others are not counted as flow.",
    "Closed trades are the provider's round trips over 24 hours and over all time, whatever their size; the result is before fees. The daily result is read only when it is switched on in our service; while it is off this Report has no chapter on it.",
  ];
  if (!facts.running) parts.push("The running orders were not available when this Report was written, so it has no chapter on them.");
  if (!facts.twap) parts.push("The TWAP orders were not available when this Report was written, so it has no chapter on them.");
  if (!facts.large) parts.push("The large trades were not available when this Report was written, so it has no chapter on them.");
  if (!facts.closed) parts.push("The closed trades were not available when this Report was written, so it has no chapter on them.");
  return parts.join(" ");
}

export { oldestRead };

/** The markets rows the Report's table lists. */
export type { LargeMarketRow };
