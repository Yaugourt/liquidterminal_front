"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMultiple, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationChart, PerpsLiquidations } from "@/services/perps";
import { stepWords, timeline, type BusyBar } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.chart;
/** No complete period with a liquidation in it: there is nothing to rank. */
const isEmpty = (data: LiquidationChart) => timeline(data).busiest.length === 0;

/** The busiest complete periods of the timeline, with how many times the median period each one is. */
export function BusiestPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const chart = read.data?.chart.data ?? null;
  const facts = useMemo(() => (chart ? timeline(chart) : null), [chart]);
  const max = facts ? Math.max(1, ...facts.busiest.map((bar) => bar.drawnUsd)) : 1;
  const columns: DataTableColumn<BusyBar>[] = [
    { id: "period", header: "Period", width: "minmax(0,auto)", cell: (bar) => `${formatUtcDay(bar.t)}, ${formatUtcClock(bar.t)}` },
    {
      id: "bar",
      header: "",
      width: "minmax(24px,1fr)",
      cell: (bar) => (
        <BarCell
          segments={[
            { value: bar.longUsd, tone: "down" },
            { value: bar.shortUsd, tone: "up" },
          ]}
          max={max}
        />
      ),
    },
    { id: "usd", header: "Liquidated", width: "auto", numeric: true, cell: (bar) => formatUsdFigure(bar.drawnUsd) },
    { id: "multiple", header: "x median", width: "auto", numeric: true, cell: (bar) => formatMultiple(bar.drawnUsd, facts?.medianUsd) },
  ];

  return (
    <Panel
      id="perps-liquidations-busiest"
      title="Busiest periods"
      suffix={facts ? stepWords(facts.stepMinutes) : undefined}
      emptyLabel="No complete period with a liquidation"
      capture={{ filename: "liquidations-busiest-periods" }}
      legend={<Legend items={[{ label: "Complete periods, UTC" }, { label: "Longs", tone: "down" }, { label: "Shorts", tone: "up" }]} />}
      skeletonSize={8}
      reserveHeight={320}
      {...state}
    >
      {facts && (
        <DataTable
          caption="The busiest periods of the timeline"
          columns={columns}
          rows={facts.busiest}
          rowId={(bar) => String(bar.t)}
          rowHeight={32}
          rowTip={(bar) => (
            <>
              <TipTitle>{`${formatUtcDay(bar.t)}, ${formatUtcClock(bar.t)} UTC`}</TipTitle>
              <TipLine>
                <TipFigure label="Longs" value={`${formatUsdFigure(bar.longUsd)} · ${formatCount(bar.longCount)}`} tone="down" />
                <TipFigure label="Shorts" value={`${formatUsdFigure(bar.shortUsd)} · ${formatCount(bar.shortCount)}`} tone="up" />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
