"use client";

import { useMemo } from "react";
import { BreadthBar } from "@/components/socle/BreadthBar";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";
import { changeCell, directionTone } from "../../shared/cells";
import { marketHref } from "../../shared/labels";
import { MoveTip } from "../../shared/MarketTip";
import { moves, movesOf, MOVE_FLOOR_USD, type Moves } from "../model";
import { useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

function columns(heading: string): DataTableColumn<MarketRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "volume", header: "Volume", width: "minmax(56px,auto)", numeric: true, cell: (m) => formatUsdFigure(m.volume24hUsd) },
    { id: "change", header: "24h", width: "minmax(60px,auto)", numeric: true, cell: (m) => changeCell(m.chg24h) },
  ];
}

const move = (value: number | null) => formatPct(value, { signed: true, decimals: 2 });

function claim(figures: Moves): string | undefined {
  const head = figures.all.head;
  if (head === null) return undefined;
  const fell = figures.down >= figures.up;
  return `Prices ${fell ? "fell" : "rose"} on ${formatCount(fell ? figures.down : figures.up)} of ${formatCount(figures.markets)} markets with ${formatUsdAxis(MOVE_FLOOR_USD)} of volume or more; the volume-weighted move was ${move(head)}.`;
}

/** The 24 h move of the markets above the volume floor, weighted by volume, its breadth, and the ten largest gains and drops. */
export function MovesPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => data.readAt, isEmpty: (data) => movesOf(data.rows).length === 0 });
  const data = read.data;
  const figures = useMemo(() => (data ? moves(data.rows) : null), [data]);
  const head = figures?.all.head ?? null;

  return (
    <Panel
      id="perps-markets-moves"
      title="Price moves"
      suffix="24h"
      capture={{ filename: "price-moves", claim: figures ? claim(figures) : undefined }}
      figures={
        figures && (
          <Figures>
            <Figure label={figures.all.headKind === "med" ? "Median move" : "Average move"} value={move(head)} sub="volume weighted" tone={directionTone(head) ?? "neutral"} />
            <Figure label="Native" value={move(figures.native.head)} sub={`${formatCount(figures.native.markets)} markets`} size="sm" tone={directionTone(figures.native.head) ?? "neutral"} />
            <Figure label="HIP-3" value={move(figures.hip3.head)} sub={`${formatCount(figures.hip3.markets)} markets`} size="sm" tone={directionTone(figures.hip3.head) ?? "neutral"} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `${formatUsdAxis(MOVE_FLOOR_USD)}+ volume` }, { label: `${formatCount(figures?.markets ?? 0)} markets` }]} />}
      skeleton="rows"
      skeletonSize={10}
      reserveHeight={420}
      emptyLabel="No market moved"
      {...state}
    >
      {figures && (
        <>
          <BreadthBar left={{ label: "up", count: figures.up, tone: "up" }} right={{ label: "down", count: figures.down, tone: "down" }} />
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
            <DataTable caption="Largest gains" columns={columns("Largest gains")} rows={figures.gainers} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <MoveTip row={m} tab="markets" />} />
            <DataTable caption="Largest drops" columns={columns("Largest drops")} rows={figures.losers} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <MoveTip row={m} tab="markets" />} />
          </div>
        </>
      )}
    </Panel>
  );
}
