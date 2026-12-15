import type { ReactNode } from "react";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { BarCell } from "@/components/socle/RankBar";
import { formatBasisPoints, formatFundingYearPercent, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";
import { capUsedCell, changeCell } from "./cells";
import { marketHref, marketText } from "./labels";

export type MarketMeasure = "volume" | "openInterest";

/** A market's size by one of the two measures. */
export const measureOf = (row: MarketRow, measure: MarketMeasure) => (measure === "volume" ? row.volume24hUsd : row.oiUsd);

interface Options {
  /** The measure that leads: its column comes first and the bar draws it. */
  measure: MarketMeasure;
  /** The rows of the table: the longest bar is the largest of them. */
  rows: readonly MarketRow[];
  /** A drawing that goes after the 24h change (the Overview has 7 day lines, the Markets tab none). */
  spark?: DataTableColumn<MarketRow>;
  /** The Cap used column: false when the caps were not read, so the column is not drawn half empty. */
  cap?: boolean;
  /** Says "At cap" in the Cap used cell of a market Hyperliquid lists at its cap (the Markets tab does; the Overview shows the share only). */
  showAtCap?: boolean;
}

/**
 * The columns of a table of markets, the same on every tab that lists them: market (a door to its page),
 * a bar, the two sizes, cap used, price, 24h change, funding per year, premium and maximum leverage.
 * An absent value is an empty cell, never 0.
 */
export function marketColumns({ measure, rows, spark, cap = true, showAtCap = false }: Options): DataTableColumn<MarketRow>[] {
  const max = Math.max(1, ...rows.map((row) => measureOf(row, measure) ?? 0));
  const other: MarketMeasure = measure === "volume" ? "openInterest" : "volume";
  const label = (m: MarketMeasure) => (m === "volume" ? "24h volume" : "Open interest");
  const columns: DataTableColumn<MarketRow>[] = [
    { id: "market", header: "Market", width: "minmax(104px,1.1fr)", sortValue: (m) => marketText(m.id), cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "bar", header: "", width: "minmax(56px,2fr)", cell: (m) => <BarCell segments={[{ value: measureOf(m, measure) ?? 0, tone: m.dex === null ? "native" : "hip3" }]} max={max} /> },
    { id: "first", header: label(measure), width: "auto", numeric: true, sortValue: (m) => measureOf(m, measure), cell: (m) => formatUsdFigure(measureOf(m, measure)) },
    { id: "second", header: label(other), width: "auto", numeric: true, sortValue: (m) => measureOf(m, other), cell: (m) => formatUsdFigure(measureOf(m, other)) },
  ];
  if (cap) {
    columns.push({
      id: "cap",
      captureHide: true,
      header: "Cap used",
      absent: "No cap in dollars: Hyperliquid publishes none for a native market",
      width: "auto",
      numeric: true,
      // A HIP-3 market shows how much of its cap in dollars it uses; a native market has no cap in dollars, so it only says "At cap" when Hyperliquid lists it there.
      sortValue: (m) => (showAtCap && m.atCap === true ? 100 : m.capUsedPct),
      cell: (m): ReactNode => capUsedCell(showAtCap ? m.atCap : null, m.capUsedPct),
    });
  }
  columns.push(
    { id: "price", header: "Price", width: "auto", numeric: true, sortValue: (m) => m.markPx, cell: (m) => formatMarketPrice(m.markPx) },
    { id: "change", header: "24h", width: "auto", numeric: true, sortValue: (m) => m.chg24h, cell: (m) => changeCell(m.chg24h) }
  );
  if (spark) columns.push(spark);
  columns.push(
    { id: "funding", header: "Funding · yr", width: "auto", numeric: true, sortValue: (m) => m.fundingYr, cell: (m) => formatFundingYearPercent(m.fundingYr) },
    { id: "premium", captureHide: true, header: "Premium · bp", width: "auto", numeric: true, sortValue: (m) => m.premium, cell: (m) => formatBasisPoints(m.premium) },
    { id: "leverage", captureHide: true, header: "Max lev.", width: "auto", numeric: true, sortValue: (m) => m.maxLeverage, cell: (m) => (m.maxLeverage === null ? null : `${m.maxLeverage}x`) }
  );
  return columns;
}
