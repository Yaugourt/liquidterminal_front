"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiAtCap, PerpsOi } from "@/services/perps";
import { pressureRows, underFivePercent, type PressureFacts } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.atCap;
const isEmpty = (data: OiAtCap) => data.pressure.length === 0;

const columns = (max: number): DataTableColumn<PressureFacts>[] => [
  { id: "band", header: "Cap used", width: "minmax(96px,auto)", cell: (row) => row.label },
  { id: "bar", header: "", width: "minmax(40px,1fr)", cell: (row) => <BarCell segments={[{ value: row.markets, tone: "hip3" }]} max={max} /> },
  { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (row) => formatCount(row.markets) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
];

/** How close the HIP-3 markets that have a cap in dollars are to it: the markets and their open interest by class of cap used. */
export function PressurePanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const block = read.data?.atCap.data ?? null;
  const rows = useMemo(() => (block ? pressureRows(block.pressure) : []), [block]);
  const under = useMemo(() => (block ? underFivePercent(rows, block.withCap) : null), [block, rows]);
  const max = Math.max(1, ...rows.map((row) => row.markets));

  return (
    <Panel
      id="perps-oi-pressure"
      title="Cap pressure"
      suffix="HIP-3 markets"
      capture={{
        filename: "open-interest-cap-pressure",
        claim: block ? `${formatCount(block.aboveHalf)} of ${formatCount(block.withCap)} HIP-3 markets that have a cap use half of it or more.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="Above half" value={formatCount(block.aboveHalf)} sub={`of ${formatCount(block.withCap)} markets`} />
            <Figure size="sm" label="Under 5%" value={under ? formatCount(under.markets) : ""} sub={under?.share == null ? undefined : `${formatShare(under.share, 1)} of the markets`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Open interest over the cap of the market" }]} />}
      skeletonSize={5}
      reserveHeight={260}
      emptyLabel="No HIP-3 market has a cap"
      {...state}
    >
      {block && <DataTable caption="HIP-3 markets by share of their cap used" columns={columns(max)} rows={rows} rowId={(row) => row.key} rowHeight={32} />}
    </Panel>
  );
}
