import { formatMarketPrice } from "@/lib/formatters/numberFormatting";
import type { ExposureMarkets, ExposurePositionRow } from "@/services/traders";

/** The words of the leverage buckets the API cuts at (whole leverage steps). */
export const LEVERAGE_TEXT: Record<string, string> = { "1to3": "1x to 3x", "4to5": "4x to 5x", "6to10": "6x to 10x", "11to20": "11x to 20x", "21plus": "21x and above" };
/** The words of the distance buckets (fractions of the mark price). */
export const DISTANCE_TEXT: Record<string, string> = { under5: "Under 5%", "5to10": "5% to 10%", "10to20": "10% to 20%", "20to50": "20% to 50%", "50to100": "50% to 100%" };

/** Positions the list shows at a time, and the markets before "Show all". */
export const POSITIONS_STEP = 50;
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
