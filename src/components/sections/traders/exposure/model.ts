import { compactUsd, formatMarketPrice, signedCompactUsd } from "@/lib/formatters/numberFormatting";
import type { ExposureFunding, ExposureMarkets, ExposurePositionRow } from "@/services/traders";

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
