"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationClasses, PerpsLiquidations } from "@/services/perps";
import { sizes, windowTitle, type SizeFacts } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.classes;
const isEmpty = (data: LiquidationClasses) => sizes(data).events === 0;

/** Events and dollars by the size of the event, over the whole window; the bounds of the classes come from the answer. */
export function SizesPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const block = read.data?.classes.data ?? null;
  const facts = useMemo(() => (block ? sizes(block) : null), [block]);
  const max = facts ? Math.max(1, ...facts.rows.map((row) => row.usd)) : 1;
  const columns = useMemo<DataTableColumn<SizeFacts>[]>(
    () => [
      { id: "size", header: "Size", width: "minmax(0,auto)", cell: (row) => row.label },
      { id: "bar", header: "", width: "minmax(24px,1fr)", cell: (row) => <BarCell segments={[{ value: row.usd, tone: "native" }]} max={max} /> },
      { id: "events", header: "Events", width: "auto", numeric: true, cell: (row) => formatCount(row.events) },
      { id: "eventShare", header: "% events", width: "auto", numeric: true, cell: (row) => formatShare(row.eventShare, 1, { decimals: 1 }) },
      { id: "usd", header: "Amount", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.usd) },
      { id: "usdShare", header: "% amount", width: "auto", numeric: true, cell: (row) => formatShare(row.usdShare, 1, { decimals: 1 }) },
    ],
    [max]
  );

  return (
    <Panel
      id="perps-liquidations-sizes"
      title="By size"
      suffix={windowTitle(read.period, read.scope)}
      emptyLabel="Nothing was liquidated in this window"
      capture={{
        filename: "liquidations-by-size",
        claim: facts?.mostEvents && facts.mostUsd ? `Most liquidations were ${facts.mostEvents.label.toLowerCase()}; most of the amount came from ${facts.mostUsd.label.toLowerCase()}.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Most events" value={facts.mostEvents?.label ?? ""} sub={facts.mostEvents ? `${formatShare(facts.mostEvents.eventShare, 1, { decimals: 1 })} of events` : undefined} word />
            <Figure label="Most dollars" value={facts.mostUsd?.label ?? ""} sub={facts.mostUsd ? `${formatShare(facts.mostUsd.usdShare, 1, { decimals: 1 })} of the amount` : undefined} size="sm" word />
            <Figure label="Largest" value={formatUsdFigure(facts.largestUsd)} sub="single event" size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Amount bars" }, { label: "Every event of the window" }]} />}
      skeletonSize={8}
      reserveHeight={300}
      {...state}
    >
      {facts && (
        <DataTable
          caption="Liquidations by size of the event"
          columns={columns}
          rows={facts.rows}
          rowId={(row) => String(row.fromUsd)}
          rowHeight={32}
          rowTip={(row) => (
            <>
              <TipTitle>{row.label}</TipTitle>
              <TipLine>
                <TipFigure label="Largest" value={formatUsdFigure(row.largestUsd)} />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
