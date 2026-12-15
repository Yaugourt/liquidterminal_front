import { formatDuration, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type {
  ClosedBlockData,
  ClosedSummary,
  FillClass,
  FillFloor,
  FillsBlockData,
  LargeTrade,
  OrderFlowWindow,
  PerpsOrderFlow,
  PnlBlockData,
  PnlDay,
  RunningBlockData,
  RunningOrder,
  RunningSummary,
  TradeSide,
  TwapFlowBlock,
  TwapTopRow,
} from "@/services/perps";
import { fractionOf } from "../shared/figures";

/**
 * Every figure of the Order flow tab, worked out from the blocks of `GET /perps/order-flow` and nothing else. Pure and
 * typed, so a component only draws what is here. A figure with no input is `null`, never 0.
 *
 * Three rules the figures keep, said once here:
 * - Large trades are "of the trades held". The back holds large trades from the moment it started (and from a short
 *   gap-fill before): `fills.coverage` says since when each size class is held, and `held()` words it. A count or a
 *   sum of large trades is never presented as the whole window unless the coverage says it is.
 * - A running TWAP's executed amount is an estimate (the share of the time elapsed) until the back counts it from its
 *   live book: `executedKind()` says which, and the row carries it.
 * - A buy and a sell are a side, not good or bad. Only a result (a gain or a loss) takes a colour of direction.
 */

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** The windows of the large trades: the switch's label and the words a sentence says. */
export const WINDOWS: ReadonlyArray<{ value: OrderFlowWindow; label: string; words: string }> = [
  { value: "1h", label: "1h", words: "1 hour" },
  { value: "24h", label: "24h", words: "24 hours" },
];

/** The window the page opens on, the one the back answers by default. */
export const DEFAULT_WINDOW: OrderFlowWindow = "24h";

export const windowWords = (window: OrderFlowWindow) => WINDOWS.find((entry) => entry.value === window)?.words ?? window;

/** The size classes of a large trade: the switch's label and the words a sentence says. */
export const FLOORS: ReadonlyArray<{ value: FillFloor; label: string; words: string }> = [
  { value: 100_000, label: "$100K", words: "$100,000" },
  { value: 500_000, label: "$500K", words: "$500,000" },
  { value: 1_000_000, label: "$1M", words: "$1,000,000" },
];

/** The size class the page opens on. */
export const DEFAULT_FLOOR: FillFloor = 1_000_000;

export const floorLabel = (floor: FillFloor) => FLOORS.find((entry) => entry.value === floor)?.label ?? `$${formatCount(floor)}`;
export const floorWords = (floor: FillFloor) => FLOORS.find((entry) => entry.value === floor)?.words ?? `$${formatCount(floor)}`;

/** What the two sides of a trade or an order are called, and the tone the page draws them with (a side, not good or bad). */
export const SIDE_WORDS: Record<TradeSide, string> = { B: "Buy", A: "Sell" };
export const SIDE_TONE: Record<TradeSide, "native" | "muted"> = { B: "native", A: "muted" };

/** A span of time in words, for a sentence: `14 minutes`, `1 h 16 min`, `4 h 42 min`. */
export function spanWords(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${formatCount(minutes)} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${formatCount(hours)} h` : `${formatCount(hours)} h ${formatCount(rest)} min`;
}

/** A UTC moment as a label: the clock, with the day when it is not the day of `nowMs`. */
function momentLabel(ms: number, nowMs: number): string {
  return formatUtcDay(ms) === formatUtcDay(nowMs) ? `${formatUtcClock(ms)} UTC` : `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;
}

/** A trade or a round trip as a table cell writes its time: `6 Dec 11:10`. */
export const timeCell = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;

/* ------------------------------------------------------------------ */
/* Since when the large trades are held                                */
/* ------------------------------------------------------------------ */

/** How much of the window the back holds of one size class. */
export interface Held {
  floorUsd: FillFloor;
  /** The class is held for the whole window. */
  complete: boolean;
  fromMs: number;
  /** Now while the feed is connected; the moment it went down otherwise. */
  toMs: number;
  connected: boolean;
  /** How long the class is held, and how long the window is. */
  heldMs: number;
  windowMs: number;
  /** What a panel writes, labels only: `since 11:02 UTC`, or `whole 24h` when the window is held in full. */
  label: string;
  /** The same for a Report, as a clause of a sentence: `held since 11:02 UTC, 14 minutes of the 24 hours asked`. */
  clause: string;
}

/** The coverage of one size class of the large trades, worded once for the Screen and the Report. */
export function held(fills: FillsBlockData, floor: FillFloor, nowMs: number): Held | null {
  const entry = fills.coverage.classes.find((candidate) => candidate.floorUsd === floor);
  if (!entry) return null;
  const { windowMs, toMs, connected } = fills.coverage;
  const complete = entry.complete;
  const heldMs = Math.max(0, toMs - entry.fromMs);
  const asked = windowWords(fills.window);
  const downNote = connected ? "" : `, the feed was down from ${momentLabel(toMs, nowMs)}`;
  return {
    floorUsd: floor,
    complete,
    fromMs: entry.fromMs,
    toMs,
    connected,
    heldMs,
    windowMs,
    label: complete ? `whole ${fills.window}` : `since ${momentLabel(entry.fromMs, nowMs)}`,
    clause: complete ? `held for the whole ${asked}${downNote}` : `held since ${momentLabel(entry.fromMs, nowMs)}, ${spanWords(heldMs)} of the ${asked} asked${downNote}`,
  };
}

/** The class of a floor, or null when the answer has none. */
export const fillClass = (fills: FillsBlockData, floor: FillFloor): FillClass | null => fills.classes.find((candidate) => candidate.floorUsd === floor) ?? null;

/* ------------------------------------------------------------------ */
/* Running TWAP orders                                                 */
/* ------------------------------------------------------------------ */

/** How the executed amount of a running order is known: counted (`exact`), counted in part (`partial`) or estimated. */
export type ExecutedKind = "exact" | "partial" | "estimate";

export const executedKind = (order: Pick<RunningOrder, "basis" | "exact">): ExecutedKind => (order.basis === "estimate" ? "estimate" : order.exact ? "exact" : "partial");

/** The small tag a row writes after an executed or left figure that is not measured. An exact figure has none. */
export const EXECUTED_TAG: Record<ExecutedKind, string | null> = { exact: null, partial: "live, partial", estimate: "est." };

/** What a tip says of how the amount is known. */
export const EXECUTED_WORDS: Record<ExecutedKind, string> = {
  exact: "Counted from the order's start",
  partial: "Counted from the live book, but not from the order's start",
  estimate: "Estimated: the size at the market's mid, times the share of the time elapsed",
};

/** The running orders as the table lists them: the largest by what is left (at most 50). */
export interface RunningRow {
  id: number;
  market: string;
  isPerp: boolean;
  side: TradeSide;
  orderedUsd: number | null;
  executedUsd: number | null;
  leftUsd: number | null;
  /** Executed over ordered, 0 to 1. */
  pctDone: number;
  lengthMs: number;
  /** What is left of the order's time, from the moment the answer was built; 0 once the end has passed. */
  endsInMs: number;
  startedMs: number;
  endsMs: number;
  user: string;
  sz: number;
  midPx: number | null;
  kind: ExecutedKind;
}

export function runningRows(running: RunningBlockData, nowMs: number): RunningRow[] {
  return running.orders.map((order) => ({
    id: order.twapId,
    market: order.market,
    isPerp: order.isPerp,
    side: order.side,
    orderedUsd: order.totalUsd,
    executedUsd: order.executedUsd,
    leftUsd: order.remainingUsd,
    pctDone: order.pctDone,
    lengthMs: Math.max(0, order.endsMs - order.startedMs),
    endsInMs: Math.max(0, order.endsMs - nowMs),
    startedMs: order.startedMs,
    endsMs: order.endsMs,
    user: order.user,
    sz: order.sz,
    midPx: order.midPx,
    kind: executedKind(order),
  }));
}

/** The running orders, in figures. The perpetual ones are counted and valued; the spot ones are counted only (they have no mid). */
export interface RunningFigures {
  orders: number;
  buys: number;
  sells: number;
  leftUsd: number;
  buyLeftUsd: number;
  sellLeftUsd: number;
  /** Left to buy minus left to sell. */
  netLeftUsd: number;
  /** Orders whose executed amount is counted, not estimated, and the share of them. */
  exact: number;
  /** True while some order's executed amount is an estimate: the figures that rest on it say so. */
  estimated: boolean;
  spotOrders: number;
  spotWithoutMid: number;
  listed: number;
  /** False when the source holds more running orders than the back keeps: the counts are of the orders it keeps. */
  complete: boolean;
  /** The back's live book of TWAPs is attached and says since when. */
  live: { connected: boolean; sinceMs: number | null };
}

export function runningFigures(running: RunningBlockData): RunningFigures {
  const perp: RunningSummary = running.perp;
  return {
    orders: perp.orders,
    buys: perp.buys,
    sells: perp.sells,
    leftUsd: perp.remainingUsd,
    buyLeftUsd: perp.buyRemainingUsd,
    sellLeftUsd: perp.sellRemainingUsd,
    netLeftUsd: perp.buyRemainingUsd - perp.sellRemainingUsd,
    exact: perp.exact,
    estimated: perp.exact < perp.orders,
    spotOrders: running.spot.orders,
    spotWithoutMid: running.spot.withoutMid,
    listed: running.orders.length,
    complete: running.complete,
    live: running.live,
  };
}

/* ------------------------------------------------------------------ */
/* TWAP orders of the last 24 hours                                    */
/* ------------------------------------------------------------------ */

/** How much of the 24 hours the TWAP rows cover, as a label: `24h` when complete, `last 4.7h` when the source holds fewer. */
export interface TwapSpan {
  complete: boolean;
  hours: number;
  label: string;
  /** For a sentence: `the last 24 hours`, `the last 4.7 hours the source holds`. */
  words: string;
}

export function twapSpan(twap: TwapFlowBlock): TwapSpan {
  const { complete, hours } = twap.coverage;
  const shown = formatDuration(hours * 3600);
  return { complete, hours, label: complete ? "24h" : `last ${shown}`, words: complete ? "the last 24 hours" : `the last ${shown} of the 24 hours (the rows the source holds)` };
}

/** One row of the status table. */
export interface StatusRow {
  id: "finished" | "stopped" | "running" | "error" | "waiting" | "other";
  label: string;
  orders: number;
  executedUsd: number;
  /** Share of the orders started in the window. */
  share: number | null;
}

const STATUS_LABELS: ReadonlyArray<{ id: StatusRow["id"]; label: string }> = [
  { id: "finished", label: "Finished" },
  { id: "stopped", label: "Stopped" },
  { id: "running", label: "Running" },
  { id: "error", label: "Errors" },
  { id: "waiting", label: "Waiting" },
  { id: "other", label: "Other" },
];

/** The orders started in the window by status, with the group `other` left out when it is empty. */
export function statusRows(twap: TwapFlowBlock): StatusRow[] {
  const total = STATUS_LABELS.reduce((sum, { id }) => sum + twap.byStatus[id].n, 0);
  return STATUS_LABELS.filter(({ id }) => id !== "other" || twap.byStatus.other.n > 0).map(({ id, label }) => ({
    id,
    label,
    orders: twap.byStatus[id].n,
    executedUsd: twap.byStatus[id].usd,
    share: fractionOf(twap.byStatus[id].n, total),
  }));
}

export interface TwapFigures {
  started: number;
  executedUsd: number;
  /** Running now, whenever they started. */
  runningNow: number;
  /** Of the orders started in the window, those still running. */
  runningStarted: number;
  errors: number;
  errorShare: number | null;
  /** Refused at their start: never traded, so in neither `started` nor the error share. */
  refused: number;
  /** What the finished and stopped orders bought and sold: the flow. */
  flowOrders: number;
  users: number;
  markets: number;
  boughtUsd: number;
  soldUsd: number;
  netUsd: number;
  span: TwapSpan;
  otherStatuses: readonly string[];
}

export function twapFigures(twap: TwapFlowBlock): TwapFigures {
  return {
    started: twap.started,
    executedUsd: twap.executedUsd,
    runningNow: twap.running,
    runningStarted: twap.byStatus.running.n,
    errors: twap.byStatus.error.n,
    errorShare: fractionOf(twap.byStatus.error.n, twap.started),
    refused: twap.refused ?? 0,
    flowOrders: twap.orders,
    users: twap.users,
    markets: twap.markets,
    boughtUsd: twap.boughtUsd,
    soldUsd: twap.soldUsd,
    netUsd: twap.netUsd,
    span: twapSpan(twap),
    otherStatuses: twap.otherStatuses,
  };
}

/** The markets the TWAP orders bought and sold most, and how much of the flow they hold. */
export interface PressureFigures {
  rows: readonly TwapTopRow[];
  /** What the listed markets bought plus sold, over everything bought plus sold. */
  listedShare: number | null;
  /** The market with the largest net purchase and the one with the largest net sale. */
  mostBought: TwapTopRow | null;
  mostSold: TwapTopRow | null;
}

export function pressureFigures(twap: TwapFlowBlock): PressureFigures {
  const rows = twap.top;
  const listed = rows.reduce((sum, row) => sum + row.boughtUsd + row.soldUsd, 0);
  const net = (best: TwapTopRow | null, row: TwapTopRow, sign: 1 | -1) => (row.netUsd * sign > 0 && (best === null || row.netUsd * sign > best.netUsd * sign) ? row : best);
  return {
    rows,
    listedShare: fractionOf(listed, twap.boughtUsd + twap.soldUsd),
    mostBought: rows.reduce<TwapTopRow | null>((best, row) => net(best, row, 1), null),
    mostSold: rows.reduce<TwapTopRow | null>((best, row) => net(best, row, -1), null),
  };
}

/* ------------------------------------------------------------------ */
/* Large trades                                                        */
/* ------------------------------------------------------------------ */

/** One large trade as the table lists it. */
export interface TradeRow {
  id: number;
  timeMs: number;
  market: string;
  sizeUsd: number;
  px: number;
  /** Null when the side that took the liquidity is not known: the cell is empty, never a guessed side. */
  takerSide: TradeSide | null;
  /** The taker's direction ("Open Short"); null when not known. */
  action: string | null;
  /** True for a liquidation; null when not known, false when it is known not to be one. */
  liquidation: boolean | null;
  buyer: string | null;
  seller: string | null;
  /** How the taker is known: the fill's own flag, or the higher fee rate of the two fills (an inference). */
  takerBasis: LargeTrade["takerBasis"];
}

export const tradeRows = (trades: readonly LargeTrade[]): TradeRow[] =>
  trades.map((trade) => ({
    id: trade.tid,
    timeMs: trade.time,
    market: trade.coin,
    sizeUsd: trade.notionalUsd,
    px: trade.px,
    takerSide: trade.takerSide,
    action: trade.dir,
    liquidation: trade.liquidation,
    buyer: trade.buyer,
    seller: trade.seller,
    takerBasis: trade.takerBasis,
  }));

/** The large trades of one size class, in figures: all of them are of the trades held. */
export interface LargeFigures {
  floorUsd: FillFloor;
  trades: number;
  volumeUsd: number;
  takerBuy: { count: number; usd: number };
  takerSell: { count: number; usd: number };
  liquidations: { count: number; usd: number };
  /** Trades whose taker is not known; they are in neither side. */
  unclassified: number;
  /** At least one trade of the class says who took: the taker figures are drawn only then, never as zeros. */
  takerSeen: boolean;
  /** Trades whose liquidation marker is not known. */
  liquidationUnknown: number;
  takerBuyShare: number | null;
  largest: TradeRow | null;
  firstMs: number | null;
  lastMs: number | null;
  /** Between the first and the last trade held. */
  spanMs: number | null;
  /** The newest trades listed (at most 50), against the trades held. */
  listed: number;
  /** True when every trade held says who took, and how many say so from the fee rate. */
  takerInferred: number;
  takerKnown: number;
  held: Held | null;
}

export function largeFigures(fills: FillsBlockData, floor: FillFloor, nowMs: number): LargeFigures | null {
  const entry = fillClass(fills, floor);
  if (!entry) return null;
  const largest = entry.largest ? tradeRows([entry.largest])[0] : null;
  return {
    floorUsd: floor,
    trades: entry.count,
    volumeUsd: entry.volumeUsd,
    takerBuy: entry.takerBuy,
    takerSell: entry.takerSell,
    liquidations: entry.liquidation,
    unclassified: entry.unclassified.count,
    takerSeen: entry.takerBuy.count + entry.takerSell.count > 0,
    liquidationUnknown: entry.liquidationUnknown.count,
    takerBuyShare: entry.takerBuyShare,
    largest,
    firstMs: entry.firstMs,
    lastMs: entry.lastMs,
    spanMs: entry.firstMs !== null && entry.lastMs !== null ? entry.lastMs - entry.firstMs : null,
    listed: entry.newest.length,
    takerInferred: fills.coverage.classification.takerInferred,
    takerKnown: fills.coverage.classification.takerKnown,
    held: held(fills, floor, nowMs),
  };
}

/** The wallet that took the liquidity and the one that made it, when the taker is known. */
export function takerWallet(row: TradeRow): string | null {
  return row.takerSide === "B" ? row.buyer : row.takerSide === "A" ? row.seller : null;
}
export function makerWallet(row: TradeRow): string | null {
  return row.takerSide === "B" ? row.seller : row.takerSide === "A" ? row.buyer : null;
}

/** One market of the large trades of a class. The taker figures are null when no trade of the market has a known taker. */
export interface LargeMarketRow {
  coin: string;
  trades: number;
  volumeUsd: number;
  takerBuyUsd: number | null;
  takerSellUsd: number | null;
  /** The market's part of the class's dollars. */
  share: number | null;
}

export function largeMarketRows(entry: FillClass): LargeMarketRow[] {
  return entry.topCoins.map((row) => {
    const known = row.takerBuyUsd + row.takerSellUsd > 0;
    return { coin: row.coin, trades: row.count, volumeUsd: row.volumeUsd, takerBuyUsd: known ? row.takerBuyUsd : null, takerSellUsd: known ? row.takerSellUsd : null, share: fractionOf(row.volumeUsd, entry.volumeUsd) };
  });
}

/* ------------------------------------------------------------------ */
/* Closed trades                                                       */
/* ------------------------------------------------------------------ */

/** The windows of the closed trades. */
export type ClosedWindow = "24h" | "all";
export const CLOSED_WINDOWS: ReadonlyArray<{ value: ClosedWindow; label: string; words: string }> = [
  { value: "24h", label: "24h", words: "24 hours" },
  { value: "all", label: "All time", words: "all time" },
];
export const DEFAULT_CLOSED_WINDOW: ClosedWindow = "24h";
export const closedWords = (window: ClosedWindow) => CLOSED_WINDOWS.find((entry) => entry.value === window)?.words ?? window;

/** The summary of a window, null when the back has no copy of it. */
export const closedSummary = (closed: ClosedBlockData, window: ClosedWindow): ClosedSummary | null => closed[window];

export interface ClosedFigures {
  trades: number;
  pnlUsd: number;
  feesUsd: number;
  volumeUsd: number;
  long: { count: number; pnlUsd: number };
  short: { count: number; pnlUsd: number };
  longShare: number | null;
  /** The provider's average result in percent; its base is not documented. */
  avgPnlPct: number | null;
  /** Average time a round trip was held, null when the provider's figure is not a duration of a trade. */
  avgHoldS: number | null;
  markets: ClosedSummary["topCoins"];
}

export function closedFigures(summary: ClosedSummary): ClosedFigures {
  return {
    trades: summary.totalTrades,
    pnlUsd: summary.totalPnlUsd,
    feesUsd: summary.totalFeesUsd,
    volumeUsd: summary.totalVolumeUsd,
    long: summary.long,
    short: summary.short,
    longShare: summary.longShare,
    avgPnlPct: summary.avgPnlPct,
    avgHoldS: summary.avgDurationS,
    markets: summary.topCoins,
  };
}

/* ------------------------------------------------------------------ */
/* Daily realized result                                               */
/* ------------------------------------------------------------------ */

/** The daily result is switched off on the back: a known state, not a failure. */
export const PNL_OFF = "ORDER_FLOW_PNL_OFF";
export const pnlIsOff = (reasons: readonly string[]) => reasons.includes(PNL_OFF);

export interface PnlFigures {
  days: readonly PnlDay[];
  /** The last day that is complete (the day in progress is left out). */
  lastFullDay: PnlDay | null;
  best: PnlDay | null;
  worst: PnlDay | null;
  /** The whole span, the day in progress included. */
  totalUsd: number;
  /** The day in progress, when the span ends on one. */
  partialDay: PnlDay | null;
  markets: number;
  marketsInGain: number;
  topGainers: PnlBlockData["topGainers"];
  topLosers: PnlBlockData["topLosers"];
}

export function pnlFigures(pnl: PnlBlockData): PnlFigures {
  const complete = pnl.days.filter((day) => !day.partial);
  return {
    days: pnl.days,
    lastFullDay: complete.length > 0 ? complete[complete.length - 1] : null,
    best: pnl.best,
    worst: pnl.worst,
    totalUsd: pnl.totalPnlUsd,
    partialDay: pnl.days.find((day) => day.partial) ?? null,
    markets: pnl.markets,
    marketsInGain: pnl.marketsInGain,
    topGainers: pnl.topGainers,
    topLosers: pnl.topLosers,
  };
}

/** The markets of the 10 day result, gainers then losers, on one list. */
export interface PnlMarketRow {
  coin: string;
  pnlUsd: number;
}
export const pnlMarketRows = (pnl: PnlBlockData): PnlMarketRow[] => [...pnl.topGainers, ...pnl.topLosers];

/* ------------------------------------------------------------------ */
/* The page                                                            */
/* ------------------------------------------------------------------ */

/** The oldest read time of the blocks the page holds: what the top bar says the page's age is. */
export function oldestRead(answer: PerpsOrderFlow): number | null {
  const reads = [answer.twap, answer.running, answer.fills, answer.closed, answer.pnl].flatMap((block) => (block.readAt === null ? [] : [block.readAt]));
  return reads.length === 0 ? null : Math.min(...reads);
}

/** The newest read of the page's blocks, for the top bar's "updated": each panel shows its own read time and says when it is stale. */
export function newestRead(answer: PerpsOrderFlow): number | null {
  const reads = [answer.twap, answer.running, answer.fills, answer.closed, answer.pnl].flatMap((block) => (block.readAt === null ? [] : [block.readAt]));
  return reads.length === 0 ? null : Math.max(...reads);
}
