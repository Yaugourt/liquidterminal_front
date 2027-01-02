import { compactUsd, formatMarketPrice, signedCompactUsd } from "@/lib/formatters/numberFormatting";
import type { PositioningSeries } from "@/services/perps";
import type { Block, ExposureFunding, ExposureLeverage, ExposureMarkets, ExposurePositionRow, ExposurePositions, ExposureWallet } from "@/services/traders";

/** The words of the leverage buckets the API cuts at (whole leverage steps). */
export const LEVERAGE_TEXT: Record<string, string> = { "1to3": "1x to 3x", "4to5": "4x to 5x", "6to10": "6x to 10x", "11to20": "11x to 20x", "21plus": "21x and above" };
/** The words of the distance buckets (fractions of the mark price). */
export const DISTANCE_TEXT: Record<string, string> = { under5: "Under 5%", "5to10": "5% to 10%", "10to20": "10% to 20%", "20to50": "20% to 50%", "50to100": "50% to 100%" };

/** Positions the list shows at a time, and the markets before "Show all". */
export const POSITIONS_STEP = 20;
export const MARKETS_STEP = 15;

export const WHY_NO_PRICE = "Hyperliquid gives no liquidation price for this position";
export const NATIVE_NOTE = "Native markets only";
export const TOP_TRADERS_NOTE = "Top traders, not the market";
export const INDICATIVE_NOTE = "Indicative with cross margin";
/** The question of the liquidation curves, one title for the panel and for its fold on a phone. */
export const DISTANCE_QUESTION = "How far is each liquidation price?";

export const priceText = (value: number | null) => (value === null ? "" : formatMarketPrice(value, { fallback: "" }));

/** The side filter of the positions list. */
export type SideFilter = "all" | "long" | "short";

/** The distance of a row as the cell says it: a percent up to 100, "> 100%" above, "Past mark" when already past. Empty for a missing price (the cell draws its reason). */
export function distanceText(row: ExposurePositionRow, pct: (fraction: number) => string): string {
  if (row.distance === null) return "";
  if (row.distance < 0) return "Past mark";
  return row.distance > 1 ? "> 100%" : pct(row.distance);
}

/** Rows of the list that pass the side filter and the market search (case-insensitive, start or part of a market name). */
export function filterPositions(rows: readonly ExposurePositionRow[], side: SideFilter, search: string): ExposurePositionRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => (side === "all" || row.side === side) && (q === "" || row.coin.toLowerCase().includes(q)));
}

/** Markets whose name matches the search. */
export const filterMarkets = (rows: ExposureMarkets["rows"], search: string) => {
  const q = search.trim().toLowerCase();
  return q === "" ? rows : rows.filter((row) => row.coin.toLowerCase().includes(q));
};

/** Shares under this fraction of the largest value are written but not drawn (never a bar of one pixel, never one for zero). */
export const BAR_MIN = 0.005;

/** What the price did since a position was entered, on its side: +0.03 is 3 % in its favour, before leverage and funding. */
export interface EntryMove {
  row: ExposurePositionRow;
  move: number;
}

export function entryMove(row: ExposurePositionRow): number | null {
  if (row.entryPx === null || row.entryPx <= 0) return null;
  return (row.markPx / row.entryPx - 1) * (row.side === "long" ? 1 : -1);
}

export interface EntryLane {
  coin: string;
  side: "long" | "short";
  moves: EntryMove[];
  /** The move of the side as one position: each entry weighs by the money that went in. */
  average: number;
  pnl: number;
}

/** The two sides of the largest markets, the market order of the answer. A side nobody holds has no lane. */
export function entryLanes(markets: ExposureMarkets["rows"], positions: readonly ExposurePositionRow[], count: number): EntryLane[] {
  return markets.slice(0, count).flatMap((market) =>
    (["long", "short"] as const).flatMap((side) => {
      const moves = positions.flatMap((row): EntryMove[] => {
        const move = row.coin === market.coin && row.side === side ? entryMove(row) : null;
        return move === null ? [] : [{ row, move }];
      });
      if (moves.length === 0) return [];
      const entered = moves.reduce((sum, { row }) => sum + row.size * (row.entryPx ?? 0), 0);
      return [{ coin: market.coin, side, moves, average: moves.reduce((sum, { row, move }) => sum + move * row.size * (row.entryPx ?? 0), 0) / entered, pnl: moves.reduce((sum, { row }) => sum + (row.unrealizedPnl ?? 0), 0) }];
    })
  );
}

const REACHES = [0.02, 0.05, 0.1, 0.2, 0.5];
/** The half width of the scale: the smallest step that holds 95 % of the value drawn, so one old entry does not crush the rest. */
export function entryReach(lanes: readonly EntryLane[]): number {
  const all = lanes.flatMap((lane) => lane.moves);
  const total = all.reduce((sum, { row }) => sum + row.value, 0);
  return REACHES.find((reach) => all.reduce((sum, { row, move }) => sum + (Math.abs(move) <= reach ? row.value : 0), 0) >= total * 0.95) ?? 1;
}

/** How the whole book read stands: shares in profit, the sum, and the one position that weighs most in it. */
export function bookResult(positions: readonly ExposurePositionRow[]) {
  const read = positions.filter((row): row is ExposurePositionRow & { unrealizedPnl: number } => row.unrealizedPnl !== null);
  const value = read.reduce((sum, row) => sum + row.value, 0);
  const winning = read.filter((row) => row.unrealizedPnl > 0);
  const largest = read.reduce<(typeof read)[number] | null>((best, row) => (best === null || Math.abs(row.unrealizedPnl) > Math.abs(best.unrealizedPnl) ? row : best), null);
  return {
    read: read.length,
    winning: winning.length,
    winningShare: value > 0 ? winning.reduce((sum, row) => sum + row.value, 0) / value : null,
    total: read.reduce((sum, row) => sum + row.unrealizedPnl, 0),
    largest,
  };
}

/** Markets the funding drawing names; the others are one line. */
const FUNDING_MARKETS = 10;

export interface FundingLine {
  label: string;
  markets: number;
  /** Hourly rate; `null` for the line that sums several markets. */
  rate: number | null;
  received: number;
  paid: number;
  net: number;
}

/** The markets where most dollars move, the order of the answer, then the sum of the others: the lines add up to the totals. */
export function fundingLines(data: ExposureFunding, most = FUNDING_MARKETS): FundingLine[] {
  // One market left alone keeps its own name.
  const named = data.rows.length <= most + 1 ? data.rows.length : most;
  const lines = data.rows.slice(0, named).map(({ coin, rate, received, paid, net }): FundingLine => ({ label: coin, markets: 1, rate, received, paid, net }));
  const rest = data.rows.slice(named);
  const sum = (key: "received" | "paid" | "net") => rest.reduce((total, row) => total + row[key], 0);
  return rest.length === 0 ? lines : [...lines, { label: `${rest.length} other markets`, markets: rest.length, rate: null, received: sum("received"), paid: sum("paid"), net: sum("net") }];
}

/** Dollars an hour: whole dollars from $10 to $1K, two decimals under, compact above. Under half a cent is said so, not rounded to zero. */
export function hourText(usd: number, signed = false): string {
  const decimals = Math.abs(usd) >= 10 && Math.abs(usd) < 999.5 ? 0 : 2;
  if (usd === 0) return "$0";
  if (Math.abs(usd) < 0.005) return "<$0.01";
  return signed ? signedCompactUsd(usd, { decimals, fallback: "" }) : compactUsd(usd, { decimals, fallback: "" });
}

/** Heights of the charts of the page in Both, px: the two of a row end level. */
export const CHART_HEIGHT = 252;
/** Ten names and the line of the others. */
export const LIST_HEIGHT = 376;
/** Names a mirror draws before the others are one line. */
const NAMED = 10;

/** The two sides of a line, dollars. */
export interface SideLine {
  id: string;
  label: string;
  /** How many markets or wallets the line stands for. */
  count: number;
  long: number;
  short: number;
}

/** The largest names, then the sum of the others: the lines add up to the whole. One name left alone keeps its own. */
export function foldSides(lines: readonly SideLine[], what: string, most = NAMED): SideLine[] {
  const sorted = [...lines].sort((a, b) => b.long + b.short - (a.long + a.short));
  if (sorted.length <= most + 1) return sorted;
  const rest = sorted.slice(most);
  return [...sorted.slice(0, most), { id: "others", label: `${rest.length} other ${what}`, count: rest.length, long: rest.reduce((sum, row) => sum + row.long, 0), short: rest.reduce((sum, row) => sum + row.short, 0) }];
}

export const marketSides = (markets: ExposureMarkets["rows"]) => markets.map((row): SideLine => ({ id: row.coin, label: row.coin, count: 1, long: row.longValue, short: row.shortValue }));

/** The value of each leverage bucket on both sides, from the positions: the buckets of the answer carry their sum only. */
export function leverageSides(buckets: ExposureLeverage["buckets"], positions: readonly ExposurePositionRow[]): SideLine[] {
  return buckets.map((bucket) => {
    const own = positions.filter((row) => row.leverage >= bucket.min && (bucket.max === null || row.leverage <= bucket.max));
    const side = (of: "long" | "short") => own.filter((row) => row.side === of).reduce((sum, row) => sum + row.value, 0);
    return { id: bucket.key, label: LEVERAGE_TEXT[bucket.key] ?? bucket.key, count: own.length, long: side("long"), short: side("short") };
  });
}

/** One wallet of the read, all its positions together. */
export interface WalletBook {
  wallet: ExposureWallet;
  positions: number;
  long: number;
  short: number;
  /** The sum of its unrealized results; null when none is given. */
  result: number | null;
  /** The market it holds the most of. */
  largest: string;
}

export function walletBooks({ wallets, rows }: ExposurePositions): WalletBook[] {
  return wallets
    .flatMap((wallet, index): WalletBook[] => {
      const own = rows.filter((row) => row.wallet === index);
      if (own.length === 0) return [];
      const side = (of: "long" | "short") => own.filter((row) => row.side === of).reduce((sum, row) => sum + row.value, 0);
      const results = own.flatMap((row) => (row.unrealizedPnl === null ? [] : [row.unrealizedPnl]));
      return [{ wallet, positions: own.length, long: side("long"), short: side("short"), result: results.length > 0 ? results.reduce((sum, value) => sum + value, 0) : null, largest: own.reduce((best, row) => (row.value > best.value ? row : best)).coin }];
    })
    .sort((a, b) => b.long + b.short - (a.long + a.short));
}

/** The unrealized result of the read wallets in a market. */
export interface MarketResult {
  coin: string;
  positions: number;
  result: number;
}

/** The markets that make and lose them the most, best first, and what all the others add up to. */
export function marketResults(positions: readonly ExposurePositionRow[], each = 5): { best: MarketResult[]; worst: MarketResult[]; others: { markets: number; result: number } } {
  const byCoin = new Map<string, MarketResult>();
  for (const row of positions) {
    if (row.unrealizedPnl === null) continue;
    const own = byCoin.get(row.coin) ?? { coin: row.coin, positions: 0, result: 0 };
    byCoin.set(row.coin, { ...own, positions: own.positions + 1, result: own.result + row.unrealizedPnl });
  }
  const sorted = [...byCoin.values()].sort((a, b) => b.result - a.result);
  const best = sorted.filter((row) => row.result > 0).slice(0, each);
  const worst = sorted.filter((row) => row.result < 0).slice(-each);
  const named = new Set([...best, ...worst]);
  const rest = sorted.filter((row) => !named.has(row));
  return { best, worst, others: { markets: rest.length, result: rest.reduce((sum, row) => sum + row.result, 0) } };
}

/** The furthest move the liquidation curves go to: past it a liquidation price says little of the days ahead. */
export const MOVE_REACH = 0.5;
export const MOVE_STOPS = Array.from({ length: 11 }, (_, index) => index * 0.05);

/** The positions the liquidation curves are made of: a price on the losing side, within the furthest move drawn. */
const withinReach = (row: ExposurePositionRow, move = MOVE_REACH): row is ExposurePositionRow & { distance: number } => row.distance !== null && row.distance >= 0 && row.distance <= move + 1e-9;

/** How many positions stand within a move, and how many of the ones read no curve can hold: written beside the amounts. */
export function drawnPositions(positions: readonly ExposurePositionRow[]) {
  const within = (side: "long" | "short", move: number) => positions.filter((row) => row.side === side && withinReach(row, move)).length;
  const drawn = positions.filter((row) => withinReach(row)).length;
  const above = positions.filter((row) => row.distance !== null && row.distance > 1).length;
  const none = positions.filter((row) => row.distance === null).length;
  const past = positions.filter((row) => row.distance !== null && row.distance < 0).length;
  return { within, read: positions.length, drawn, above, none, past, further: positions.length - drawn - above - none - past };
}

/** Why the other positions are not in the curves, in words. */
export function notDrawnText({ above, none, past, further }: ReturnType<typeof drawnPositions>): string {
  const parts = [...(above > 0 ? [`${above} above 100%`] : []), ...(none > 0 ? [`${none} without a price`] : []), ...(further > 0 ? [`${further} at 50% to 100%`] : []), ...(past > 0 ? [`${past} past the mark`] : [])];
  return parts.length === 0 ? "Every position read is drawn" : `Not drawn: ${parts.join(", ")}`;
}

/**
 * The dollars of a side whose liquidation price stands within a move of the mark, for every distance where one more
 * position is reached. Hyperliquid gives each price for its own market alone, the rest of the account unchanged, so the
 * curve is one market at a time and never the sum of a fall of them all: with cross margin that fall would reach these
 * positions sooner, by an amount that needs the margin of each wallet, which the answer does not hold.
 */
export function liquidationCurve(positions: readonly ExposurePositionRow[], side: "long" | "short"): Array<{ x: number; y: number }> {
  const reached = positions
    .filter((row): row is ExposurePositionRow & { distance: number } => row.side === side && withinReach(row))
    .sort((a, b) => a.distance - b.distance);
  let total = 0;
  const points = [{ x: 0, y: 0 }, ...reached.map((row) => ({ x: row.distance, y: (total += row.value) }))];
  return [...points, { x: MOVE_REACH, y: total }];
}

/** The positions the buckets leave out, as rows of their own, so that the table adds up to every position read. */
export function outsideBuckets(positions: readonly ExposurePositionRow[]) {
  const row = (key: string, label: string, own: readonly ExposurePositionRow[]) => ({ key, label, value: own.reduce((sum, position) => sum + position.value, 0), positions: own.length });
  return [
    row("above", "Above 100%", positions.filter(({ distance }) => distance !== null && distance > 1)),
    row("past", "Past the mark", positions.filter(({ distance }) => distance !== null && distance < 0)),
    row("none", "No price given", positions.filter(({ distance }) => distance === null)),
  ].filter(({ positions: count }) => count > 0);
}

/** The value of a curve at a move: the last step at or under it. */
export const curveAt = (curve: ReadonlyArray<{ x: number; y: number }>, move: number) => curve.reduce((value, point) => (point.x <= move + 1e-9 ? point.y : value), 0);

/** The fewest and the most wallets read in an hour of the history; null when no hour says it. */
export function walletsReadRange(read: readonly (number | null)[]): { least: number; most: number } | null {
  const known = read.filter((count): count is number => count !== null);
  return known.length === 0 ? null : { least: Math.min(...known), most: Math.max(...known) };
}

/** Why the Report has no history: an hour not stored yet is never said to be a read that failed. */
export function historyMissingText(block: Block<PositioningSeries> | null): string {
  if (block === null || (block.data === null && !block.reasons.includes("POSITIONING_HISTORY_WARMING"))) return "The hourly history could not be read for this Report.";
  return block.data === null ? "No hour of this group is stored yet." : "Fewer than two hours of this group are stored: there is nothing to compare yet.";
}

/** The first and the last hour of the history that hold both sides; null with fewer than two. */
export function historyEnds(series: PositioningSeries | null) {
  const hours = (series?.times ?? []).flatMap((at, index) => {
    const [long, short] = [series?.longNotional[index] ?? null, series?.shortNotional[index] ?? null];
    return long !== null && short !== null ? [{ at, long, short }] : [];
  });
  return hours.length < 2 ? null : { from: hours[0], to: hours[hours.length - 1] };
}
