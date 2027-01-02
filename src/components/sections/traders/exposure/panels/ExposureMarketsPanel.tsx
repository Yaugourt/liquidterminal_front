"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { BarCell } from "@/components/socle/RankBar";
import type { ExposureMarketRow, ExposureMarkets, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { BAR_MIN, filterMarkets, foldSides, LIST_HEIGHT, MARKETS_STEP, marketSides } from "../model";
import type { ExposureRead } from "../read";
import { SidesMirror } from "./SidesMirror";

const pick = (answer: TradersExposure) => answer.markets;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureMarkets) => data.rows.length === 0;

/**
 * The value the read wallets hold in each native market, long and short drawn on one scale (green and red), with how
 * many positions each side has and how much of the market's value the largest position is. Not the Positioning totals:
 * these are the open positions of this read. The chart draws the ten largest markets, the others as one line.
 */
export function ExposureMarketsPanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.markets.data ?? null;
  const [search, setSearch] = useState("");
  const rows = useMemo(() => (data ? filterMarkets(data.rows, search) : []), [data, search]);
  if (!data) return <Panel id="traders-exposure-markets" title="Exposure by market" skeletonSize={10} reserveHeight={LIST_HEIGHT} {...state} />;
  const max = Math.max(0, ...data.rows.map((row) => row.value));
  const sideBar = (row: ExposureMarketRow) => {
    const part = (value: number) => (max > 0 && value / max >= BAR_MIN ? value : 0);
    const segments = [
      { value: part(row.longValue), tone: "up" as const },
      { value: part(row.shortValue), tone: "down" as const },
    ].filter((segment) => segment.value > 0);
    return segments.length > 0 ? <BarCell segments={segments} max={max} /> : null;
  };

  const columns: DataTableColumn<ExposureMarketRow>[] = [
    { id: "coin", header: "Market", width: phone ? "minmax(72px,1fr)" : "72px", cell: (row) => <span className="mono">{row.coin}</span> },
    ...(phone ? [] : [{ id: "bar", header: "Long and short, drawn", headerHidden: true, width: "minmax(80px,1.6fr)", cell: sideBar }]),
    { id: "value", header: "Value", width: "76px", numeric: true, cell: (row) => usdText(row.value) },
    ...(phone ? [] : [{ id: "long", header: "Long", width: "76px", numeric: true, cell: (row: ExposureMarketRow) => usdText(row.longValue) }, { id: "short", header: "Short", width: "76px", numeric: true, cell: (row: ExposureMarketRow) => usdText(row.shortValue) }]),
    { id: "share", header: "Long share", width: "76px", numeric: true, cell: (row) => pctText(row.longShare) },
    ...(phone ? [] : [{ id: "longs", header: "Longs", width: "56px", numeric: true, cell: (row: ExposureMarketRow) => countText(row.longs) }, { id: "shorts", header: "Shorts", width: "56px", numeric: true, cell: (row: ExposureMarketRow) => countText(row.shorts) }]),
    ...(phone ? [] : [{ id: "largest", header: "Largest position", width: "112px", numeric: true, cell: (row: ExposureMarketRow) => pctText(row.largestShare) }]),
  ];

  return (
    <Panel
      id="traders-exposure-markets"
      title={form === "chart" ? "What are they long and short?" : "Exposure by market"}
      suffix="top traders, native"
      control={form === "table" && <PanelSearch value={search} onChange={setSearch} placeholder="Search market" />}
      capture={{ filename: "traders-exposure-markets" }}
      figures={
        <Figures>
          <Figure label="Markets held" value={countText(data.markets)} sub="with a position" />
          {data.largest && <Figure label="Largest market" size="sm" value={usdText(data.largest.value)} sub={data.largest.coin} />}
          {data.topTenShare !== null && <Figure label="Ten largest markets" size="sm" value={pctText(data.topTenShare)} sub="of the value read" />}
          <Figure label="One address only" size="sm" value={countText(data.singleAddress)} sub="markets" />
        </Figures>
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "Short", tone: "down" as const }, { label: "Long", tone: "up" as const }] : [{ label: "Long", tone: "up" as const }, { label: "Short", tone: "down" as const }]), { label: "One scale" }, ...(form === "table" ? [{ label: "Largest position: its share of the value of the market" }] : []), { label: "Not the Positioning totals" }]} />}
      emptyLabel="No market is held by the read wallets"
      skeletonSize={10}
      {...state}
    >
      <Twin
        form={form}
        chart={<ChartFill height={LIST_HEIGHT}>{(height) => <SidesMirror lines={foldSides(marketSides(data.rows), "markets")} head="Market" caption="Value held long and short by the read wallets, by native market" height={height} name={(line) => <span className={line.count === 1 ? "mono" : "text-text-secondary"}>{line.label}</span>} />}</ChartFill>}
        table={
          rows.length === 0 ? (
            <p className="py-6 text-[12px] leading-4 text-text-secondary">{`No market matches "${search}".`}</p>
          ) : (
            <DataTable caption="Value held by the read wallets in each native market" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} pageSize={MARKETS_STEP} />
          )
        }
      />
    </Panel>
  );
}
