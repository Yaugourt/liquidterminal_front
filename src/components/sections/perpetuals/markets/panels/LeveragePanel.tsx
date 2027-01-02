"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { marketText } from "../../shared/labels";
import { leverage, type LeverageFacts } from "../model";
import { useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

function LeverageTip({ row }: { row: LeverageFacts }) {
  return (
    <>
      <TipTitle>
        {row.leverage}x · {formatCount(row.markets)} markets
      </TipTitle>
      <TipLine>
        <TipFigure label="Native" value={formatCount(row.native)} />
        <TipFigure label="HIP-3" value={formatCount(row.hip3)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Largest" value={marketText(row.top.id)} />
        <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />
      </TipLine>
    </>
  );
}

/** Markets, volume and open interest by the highest leverage Hyperliquid allows on them. */
export function LeveragePanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => data.readAt, isEmpty: (data) => leverage(data.rows).list.length === 0 });
  const data = read.data;
  const figures = useMemo(() => (data ? leverage(data.rows) : null), [data]);
  const max = figures ? Math.max(1, ...figures.list.map((row) => row.volumeUsd ?? 0)) : 1;
  const { mostCommon, highest } = figures ?? { mostCommon: null, highest: null };

  return (
    <Panel
      id="perps-markets-leverage"
      title="By max leverage"
      suffix="24h"
      capture={{
        filename: "markets-by-max-leverage",
        claim:
          mostCommon && highest
            ? `${formatCount(mostCommon.markets)} markets allow ${mostCommon.leverage}x at most, the most common limit; the highest limit, ${highest.leverage}x, applies to ${formatCount(highest.markets)} markets.`
            : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="Most common" value={mostCommon ? `${mostCommon.leverage}x` : ""} sub={mostCommon ? `${formatCount(mostCommon.markets)} markets · ${formatShare(mostCommon.markets, figures.markets)}` : undefined} />
            <Figure label="Highest" value={highest ? `${highest.leverage}x` : ""} sub={highest ? `${formatCount(highest.markets)} markets` : undefined} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Volume bars" }]} />}
      skeletonSize={10}
      {...state}
    >
      {figures && (
        <DataTable
          caption="Markets, volume and open interest by maximum leverage"
          rowHeight={28}
          rowId={(row) => String(row.leverage)}
          rows={figures.list}
          rowTip={(row) => <LeverageTip row={row} />}
          columns={[
            { id: "leverage", header: "Max leverage", width: "minmax(0,auto)", cell: (row) => `${row.leverage}x` },
            {
              id: "bar",
              header: "",
              width: "minmax(24px,1fr)",
              cell: (row) => (
                <BarCell
                  segments={[
                    { value: row.nativeVolumeUsd ?? 0, tone: "native" },
                    { value: row.hip3VolumeUsd ?? 0, tone: "hip3" },
                  ]}
                  max={max}
                />
              ),
            },
            { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (row) => formatCount(row.markets) },
            { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.volumeUsd) },
            { id: "oi", header: "OI", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
          ]}
        />
      )}
    </Panel>
  );
}
