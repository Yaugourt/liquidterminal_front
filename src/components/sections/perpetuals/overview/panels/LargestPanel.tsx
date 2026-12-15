"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { Spark } from "@/components/socle/Spark";
import type { SourceId } from "@/components/socle/sources";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Largest, MarketRow, PerpsOverview, PerpsSeries } from "@/services/perps";
import { doorToTab, marketText } from "../../shared/labels";
import { MarketTip } from "../../shared/MarketTip";
import { marketColumns, type MarketMeasure } from "../../shared/market-columns";
import { priceLine } from "../series";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid", "hypedexer"];
const pick = (overview: PerpsOverview) => overview.largest;
const isEmpty = (data: Largest) => data.byVolume.rows.length === 0 && data.byOi.rows.length === 0;

const MEASURES = [
  { value: "volume", label: "Volume" },
  { value: "openInterest", label: "OI" },
] as const;

function columns(measure: MarketMeasure, rows: readonly MarketRow[], series: PerpsSeries | null): DataTableColumn<MarketRow>[] {
  return marketColumns({
    measure,
    rows,
    spark: { id: "spark", header: "7d", width: "64px", cell: (m) => <Spark width={64} values={priceLine(series, m.id)} label={`${marketText(m.id)} 7 day price`} /> },
  });
}

/**
 * O4, "Largest markets": the ten largest by volume or by open interest, with every field we read per
 * market, in a dense table that sorts on each column. The measure switch picks the list the backend ranked.
 */
export function LargestPanel({ read, series }: { read: OverviewRead; series: PerpsSeries | null }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const [measure, setMeasure] = useState<MarketMeasure>("volume");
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
        <DataTable phoneColumns={["market", "first", "change"]}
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
