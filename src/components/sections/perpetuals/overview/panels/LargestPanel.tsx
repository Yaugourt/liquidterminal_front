"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Spark } from "@/components/socle/Spark";
import type { SourceId } from "@/components/socle/sources";
import { formatBasisPoints, formatCount, formatFundingYearPercent, formatMarketPrice, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Largest, MarketRow, PerpsOverview, PerpsSeries } from "@/services/perps";
import { doorToTab, marketHref, marketText } from "../labels";
import { priceLine } from "../series";
import { useBlockPanel, type OverviewRead } from "../useBlockPanel";
import { changeCell } from "./MovesPanel";

type Measure = "volume" | "openInterest";

const EXPECTED: readonly SourceId[] = ["hyperliquid", "hypedexer"];
const pick = (overview: PerpsOverview) => overview.largest;
const isEmpty = (data: Largest) => data.byVolume.rows.length === 0 && data.byOi.rows.length === 0;

const MEASURES = [
  { value: "volume", label: "Volume" },
  { value: "openInterest", label: "OI" },
] as const;

const valueOf = (row: MarketRow, measure: Measure) => (measure === "volume" ? row.volume24hUsd : row.oiUsd);

function columns(measure: Measure, rows: readonly MarketRow[], series: PerpsSeries | null): DataTableColumn<MarketRow>[] {
  const max = Math.max(1, ...rows.map((row) => valueOf(row, measure) ?? 0));
  const first = measure === "volume" ? "24h volume" : "Open interest";
  const second = measure === "volume" ? "Open interest" : "24h volume";
  const firstValue = (row: MarketRow) => valueOf(row, measure);
  const secondValue = (row: MarketRow) => valueOf(row, measure === "volume" ? "openInterest" : "volume");
  return [
    { id: "market", header: "Market", width: "minmax(104px,1.1fr)", sortValue: (m) => marketText(m.id), cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "bar", header: "", width: "minmax(56px,2fr)", cell: (m) => <BarCell segments={[{ value: firstValue(m) ?? 0, tone: m.dex === null ? "native" : "hip3" }]} max={max} /> },
    { id: "first", header: first, width: "auto", numeric: true, sortValue: firstValue, cell: (m) => formatUsdFigure(firstValue(m)) },
    { id: "second", header: second, width: "auto", numeric: true, sortValue: secondValue, cell: (m) => formatUsdFigure(secondValue(m)) },
    { id: "cap", captureHide: true, header: "Cap used", width: "auto", numeric: true, sortValue: (m) => m.capUsedPct, cell: (m) => (m.capUsedPct === null ? null : formatShare(m.capUsedPct, 100)) },
    { id: "price", header: "Price", width: "auto", numeric: true, sortValue: (m) => m.markPx, cell: (m) => formatMarketPrice(m.markPx) },
    { id: "change", header: "24h", width: "auto", numeric: true, sortValue: (m) => m.chg24h, cell: (m) => changeCell(m.chg24h) },
    { id: "spark", header: "7d", width: "64px", cell: (m) => <Spark width={64} values={priceLine(series, m.id)} label={`${marketText(m.id)} 7 day price`} /> },
    { id: "funding", header: "Funding · yr", width: "auto", numeric: true, sortValue: (m) => m.fundingYr, cell: (m) => formatFundingYearPercent(m.fundingYr) },
    { id: "premium", captureHide: true, header: "Premium · bp", width: "auto", numeric: true, sortValue: (m) => m.premium, cell: (m) => formatBasisPoints(m.premium) },
    { id: "leverage", captureHide: true, header: "Max lev.", width: "auto", numeric: true, sortValue: (m) => m.maxLeverage, cell: (m) => (m.maxLeverage === null ? null : `${m.maxLeverage}x`) },
  ];
}

/** Every figure we read for a market and have no column for. */
function MarketTip({ row }: { row: MarketRow }) {
  return (
    <>
      <TipTitle>
        {marketText(row.id)}
        {row.onlyIsolated ? " · isolated only" : ""}
      </TipTitle>
      <TipLine>
        <TipFigure label="Mark" value={formatMarketPrice(row.markPx)} />
        <TipFigure label="Oracle" value={formatMarketPrice(row.oraclePx)} />
        <TipFigure label="Mid" value={formatMarketPrice(row.midPx)} />
      </TipLine>
      <TipLine>
        {row.impactPxs && <TipFigure label="Impact" value={`${formatMarketPrice(row.impactPxs[0])} / ${formatMarketPrice(row.impactPxs[1])}`} />}
        <TipFigure label="Hourly funding" value={formatPct(row.fundingRate, { signed: true, decimals: 4 })} />
      </TipLine>
      <TipLine>
        {row.chg7d !== null && <TipFigure label="7d" value={formatPct(row.chg7d, { signed: true, decimals: 2 })} />}
        {row.dayBaseVlm !== null && <TipFigure label="Base volume" value={formatCount(row.dayBaseVlm)} />}
        {row.capUsd !== null && <TipFigure label="Cap" value={formatUsdFigure(row.capUsd)} />}
      </TipLine>
    </>
  );
}

/**
 * O4, "Largest markets": the ten largest by volume or by open interest, with every field we read per
 * market, in a dense table that sorts on each column. The measure switch picks the list the backend ranked.
 */
export function LargestPanel({ read, series }: { read: OverviewRead; series: PerpsSeries | null }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const [measure, setMeasure] = useState<Measure>("volume");
  const largest = read.data?.largest.data ?? null;
  const rows = useMemo(() => (largest ? (measure === "volume" ? largest.byVolume.rows : largest.byOi.rows) : []), [largest, measure]);
  const tableColumns = useMemo(() => columns(measure, rows, series), [measure, rows, series]);
  const top = rows[0];

  return (
    <Panel
      id="perps-largest"
      title="Largest markets"
      suffix="24h"
      capture={{
        filename: "largest-markets",
        claim: top ? `${marketText(top.id)} is the largest market by ${measure === "volume" ? `24-hour volume, with ${formatUsdFigure(top.volume24hUsd)}` : `open interest, with ${formatUsdFigure(top.oiUsd)}`}.` : undefined,
      }}
      control={<PanelSegment label="Rank by" options={MEASURES} value={measure} onChange={setMeasure} />}
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "7d: hourly price" }, { label: "Cap used: HIP-3 caps" }]} />}
      door={doorToTab(measure === "volume" ? "Markets" : "Open interest")}
      reserveHeight={420}
      skeletonSize={10}
      {...state}
    >
      {largest && (
        <DataTable
          key={measure}
          caption="Largest perpetual markets"
          columns={tableColumns}
          rows={rows}
          rowId={(m) => m.id}
          rowHeight={32}
          defaultSort={{ column: "first", direction: "desc" }}
          rowTip={(m) => <MarketTip row={m} />}
        />
      )}
    </Panel>
  );
}
