"use client";

import { BreadthBar } from "@/components/socle/BreadthBar";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Spark } from "@/components/socle/Spark";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatPct, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { MarketRow, Moves, PerpsOverview, PerpsSeries } from "@/services/perps";
import { changeCell, directionTone } from "../../shared/cells";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { MoveTip } from "../../shared/MarketTip";
import { priceLine } from "../series";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid"];
const pick = (overview: PerpsOverview) => overview.moves;
const isEmpty = (data: Moves) => data.all.markets === 0;

function columns(heading: string, series: PerpsSeries | null): DataTableColumn<MarketRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={priceLine(series, m.id)} label={`${marketText(m.id)} 7 day price`} /> },
    { id: "change", header: "24h", width: "minmax(56px,auto)", numeric: true, cell: (m) => changeCell(m.chg24h) },
  ];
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

