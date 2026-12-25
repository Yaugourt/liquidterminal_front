"use client";

import { useMemo } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationCascades, PerpsLiquidations } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { cascades, windowTitle, type CascadeFacts } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.cascades;
const isEmpty = (data: LiquidationCascades) => data.rows.length === 0;

/**
 * The busiest calendar minutes of the window: the minutes that liquidated at least the floor the answer gives,
 * with the market that led each. They are fixed UTC minutes of the stored events, not the sliding 60 seconds of
 * the alerts, so the list does not depend on when the page was opened.
 */
export function CascadesPanel({ read }: { read: LiquidationsRead }) {
  const block = read.data?.cascades.data ?? null;
  const floor = block ? formatUsdAxis(block.floorUsd) : null;
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const facts = useMemo(() => (block ? cascades(block) : null), [block]);
  const lead = facts?.rows[0] ?? null;
  const max = Math.max(1, ...(facts?.rows.map((row) => row.usd) ?? []));
  const largest = read.data?.totals.data?.largestUsd ?? null;
  const columns = useMemo<DataTableColumn<CascadeFacts>[]>(
    () => [
      { id: "minute", header: "Minute · UTC", width: "minmax(0,auto)", sortValue: (row) => row.startMs, firstDirection: "desc", cell: (row) => `${formatUtcDay(row.startMs)} ${formatUtcClock(row.startMs)}` },
      {
        id: "bar",
        header: "",
        width: "minmax(48px,2fr)",
        cell: (row) => (
          <BarCell
            segments={[
              { value: row.longUsd, tone: "down" },
              { value: row.shortUsd, tone: "up" },
            ]}
            max={max}
          />
        ),
      },
      { id: "usd", header: "Liquidated", width: "auto", numeric: true, sortValue: (row) => row.usd, cell: (row) => formatUsdFigure(row.usd) },
      { id: "events", header: "Events", width: "auto", numeric: true, sortValue: (row) => row.count, cell: (row) => formatCount(row.count) },
      { id: "longs", header: "Longs", width: "auto", numeric: true, sortValue: (row) => (row.usd === 0 ? null : row.longUsd / row.usd), cell: (row) => formatShare(row.longUsd, row.usd) },
      { id: "leader", header: "Top market", width: "minmax(96px,.8fr)", sortValue: (row) => (row.topMarket === null ? null : marketText(row.topMarket)), cell: (row) => (row.topMarket === null ? null : <MarketName id={row.topMarket} href={marketHref(row.topMarket)} />) },
      { id: "leaderUsd", header: "Its amount", width: "auto", numeric: true, sortValue: (row) => row.topMarketUsd, cell: (row) => formatUsdFigure(row.topMarketUsd) },
    ],
    [max]
  );

  return (
    <Panel
      id="perps-liquidations-cascades"
      title="Busiest minutes"
      suffix={floor ? `${floor}+ a minute` : undefined}
      emptyLabel={floor ? `No minute reached ${floor}` : "No busy minute"}
      capture={{
        filename: "liquidations-busiest-minutes",
        claim: lead ? `The busiest minute, ${formatUtcDay(lead.startMs)} ${formatUtcClock(lead.startMs)} UTC, liquidated ${formatUsdFigure(lead.usd)} in ${formatCount(lead.count)} events.` : undefined,
      }}
      bell={
        <AlertBell
          preset={{
            type: "liq_cascade",
            label: "Alert on a liquidation cascade",
            reference: largest === null ? undefined : { label: `Largest single liquidation, ${read.period}`, value: formatUsdFigure(largest) },
          }}
        />
      }
      figures={
        facts && (
          <Figures>
            <Figure label="Busiest minute" value={formatUsdFigure(lead?.usd)} sub={lead ? `${formatUtcDay(lead.startMs)} ${formatUtcClock(lead.startMs)} UTC` : undefined} />
            <Figure label="Minutes listed" value={formatCount(facts.rows.length)} sub={block ? `of at most ${formatCount(block.limit)}` : undefined} size="sm" />
            <Figure label="In those minutes" value={formatUsdFigure(facts.usd)} sub={`${formatCount(facts.events)} events`} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: windowTitle(read.period, read.scope) }]} />}
      skeletonSize={8}
      reserveHeight={320}
      {...state}
    >
      {facts && <DataTable phoneColumns={["minute", "usd", "events"]} caption="The busiest minutes of the window" columns={columns} rows={facts.rows} rowId={(row) => String(row.startMs)} rowHeight={32} defaultSort={{ column: "usd", direction: "desc" }} />}
    </Panel>
  );
}
