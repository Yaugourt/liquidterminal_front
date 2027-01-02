"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, TwapFlowBlock } from "@/services/perps";
import { statusRows, twapFigures, type StatusRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.twap;
const isEmpty = (data: TwapFlowBlock) => data.started === 0;

/**
 * The TWAP orders started over the day, by status: how many, how much they executed and their share. The rows the
 * source holds can cover less than 24 hours: the suffix then says how many, and every figure is of those orders.
 */
export function TwapPanel({ read }: { read: OrderFlowRead }) {
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const block = read.data?.twap.data ?? null;
  const facts = useMemo(() => (block ? twapFigures(block) : null), [block]);
  const rows = useMemo(() => (block ? statusRows(block) : []), [block]);
  const columns = useMemo<DataTableColumn<StatusRow>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.orders));
    return [
      { id: "status", header: "Status", width: "minmax(72px,max-content)", sortValue: (row) => row.label, cell: (row) => row.label },
      { id: "bar", header: "", width: "minmax(32px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.orders, tone: "native" }]} max={max} /> },
      { id: "orders", header: "Orders", width: "auto", numeric: true, sortValue: (row) => row.orders, cell: (row) => formatCount(row.orders) },
      { id: "share", header: "Share", width: "auto", numeric: true, sortValue: (row) => row.share, cell: (row) => formatShare(row.share, 1, { decimals: 0 }) },
      { id: "executed", header: "Executed", width: "auto", numeric: true, sortValue: (row) => row.executedUsd, cell: (row) => formatUsdFigure(row.executedUsd) },
    ];
  }, [rows]);

  return (
    <Panel
      id="perps-of-twap"
      title="TWAP orders"
      suffix={facts?.span.label ?? "24h"}
      emptyLabel="No TWAP order started"
      capture={{ filename: "order-flow-twap", claim: facts ? `${formatCount(facts.started)} TWAP orders started in ${facts.span.words} and executed ${formatUsdFigure(facts.executedUsd)}.` : undefined }}
      figures={
        facts && (
          <Figures>
            <Figure label="Orders started" value={formatCount(facts.started)} sub={`${formatCount(facts.errors)} ended in error`} />
            <Figure size="sm" label="Executed" value={formatUsdFigure(facts.executedUsd)} sub="by those orders" />
            <Figure size="sm" label="Running now" value={formatCount(facts.runningNow)} sub={`${formatCount(facts.runningStarted)} started here`} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Perpetual markets only" }, { label: "Executed by the orders started" }]} />
            {facts.otherStatuses.length > 0 && <Legend items={[{ label: `Other: ${facts.otherStatuses.join(", ")}` }]} />}
            {facts.refused > 0 && <Legend items={[{ label: `Not counted: ${formatCount(facts.refused)} refused at their start, nothing executed` }]} />}
          </>
        )
      }
      skeletonSize={6}
      reserveHeight={420}
      {...state}
    >
      {block && <DataTable caption="TWAP orders started in the window, by status" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={32} captureRows={8} emptyLabel="No order" />}
    </Panel>
  );
}
