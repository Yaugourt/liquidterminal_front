"use client";

import { BreadthBar } from "@/components/socle/BreadthBar";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Spark } from "@/components/socle/Spark";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatMarketPrice, formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, Moves, PerpsOverview, PerpsSeries } from "@/services/perps";
import { doorToTab, marketHref, marketText } from "../labels";
import { priceLine } from "../series";
import { useBlockPanel, type OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid"];
const pick = (overview: PerpsOverview) => overview.moves;
const isEmpty = (data: Moves) => data.all.markets === 0;

export const directionTone = (value: number | null) => (value === null ? undefined : value > 0 ? ("up" as const) : value < 0 ? ("down" as const) : undefined);

/** A signed change, coloured by its direction. */
export const changeCell = (value: number | null) => {
  if (value === null) return null;
  const tone = directionTone(value);
  return <span className={tone === "up" ? "text-up" : tone === "down" ? "text-down" : undefined}>{formatPct(value, { signed: true, decimals: 2 })}</span>;
};

function columns(heading: string, series: PerpsSeries | null): DataTableColumn<MarketRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={priceLine(series, m.id)} label={`${marketText(m.id)} 7 day price`} /> },
    { id: "change", header: "24h", width: "minmax(56px,auto)", numeric: true, cell: (m) => changeCell(m.chg24h) },
  ];
}

/** What a gains or drops row says on hover. */
export function MoveTip({ row }: { row: MarketRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Price" value={formatMarketPrice(row.markPx)} />
        <TipFigure label="24h ago" value={formatMarketPrice(row.prevDayPx)} />
        {row.chg7d !== null && <TipFigure label="7d" value={formatPct(row.chg7d, { signed: true, decimals: 2 })} />}
        <TipFigure label="Volume" value={formatUsdFigure(row.volume24hUsd)} />
      </TipLine>
    </>
  );
}

/** O2, "Price moves": the volume weighted move of the markets above the floor, its breadth, and the five largest gains and drops. */
export function MovesPanel({ read, series }: { read: OverviewRead; series: PerpsSeries | null }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const moves = read.data?.moves.data ?? null;
  const head = moves?.all.stats.head ?? null;
  const headTone = directionTone(head);

  return (
    <Panel
      id="perps-moves"
      title="Price moves"
      suffix="24h"
      capture={{
        filename: "price-moves",
        claim: moves && head !== null ? `Prices fell on ${formatCount(moves.down)} of ${formatCount(moves.all.markets)} markets with ${formatUsdAxis(moves.floorUsd)} of volume or more; the volume-weighted move was ${formatPct(head, { signed: true, decimals: 2 })}.` : undefined,
      }}
      figures={
        moves && (
          <Figures>
            <Figure label={moves.all.stats.headKind === "med" ? "Median move" : "Average move"} value={formatPct(head, { signed: true, decimals: 2 })} sub="volume weighted" tone={headTone ?? "neutral"} />
            <Figure label="Native" value={formatPct(moves.native?.stats.head ?? null, { signed: true, decimals: 2 })} sub={moves.native ? `${formatCount(moves.native.markets)} markets` : undefined} size="sm" tone={directionTone(moves.native?.stats.head ?? null) ?? "neutral"} />
            <Figure label="HIP-3" value={formatPct(moves.hip3?.stats.head ?? null, { signed: true, decimals: 2 })} sub={moves.hip3 ? `${formatCount(moves.hip3.markets)} markets` : undefined} size="sm" tone={directionTone(moves.hip3?.stats.head ?? null) ?? "neutral"} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `${formatUsdAxis(moves?.floorUsd ?? 1e6)}+ volume` }, { label: "7d: hourly price" }]} />}
      door={doorToTab("Markets")}
      skeleton="rows"
      skeletonSize={10}
      reserveHeight={360}
      {...state}
    >
      {moves && (
        <>
          <BreadthBar left={{ label: "up", count: moves.up, tone: "up" }} right={{ label: "down", count: moves.down, tone: "down" }} />
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
            <DataTable caption="Largest gains" columns={columns("Largest gains", series)} rows={moves.gainers} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <MoveTip row={m} />} />
            <DataTable caption="Largest drops" columns={columns("Largest drops", series)} rows={moves.losers} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <MoveTip row={m} />} />
          </div>
        </>
      )}
    </Panel>
  );
}

