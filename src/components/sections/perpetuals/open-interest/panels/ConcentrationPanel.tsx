"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiConcentration, OiCumulative, PerpsOi } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { concentrationFigures } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.concentration;
const isEmpty = (data: OiConcentration) => data.markets === 0;

const share = (value: number | null) => formatShare(value, 1);

type SizeRow = ReturnType<typeof concentrationFigures>["classes"][number];

const largestColumns = (max: number): DataTableColumn<OiCumulative>[] => [
  { id: "k", header: "Largest", width: "minmax(80px,auto)", cell: (row) => (row.k === 1 ? "1 market" : `${formatCount(row.k)} markets`) },
  { id: "bar", header: "", width: "minmax(40px,1fr)", cell: (row) => <BarCell segments={[{ value: row.oiUsd, tone: "native" }]} max={max} /> },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "share", header: "Share", width: "auto", numeric: true, cell: (row) => share(row.share) },
];

const classColumns = (max: number): DataTableColumn<SizeRow>[] => [
  { id: "size", header: "Size of a market", width: "minmax(100px,auto)", cell: (row) => row.label },
  { id: "bar", header: "", width: "minmax(40px,1fr)", cell: (row) => <BarCell segments={[{ value: row.oiUsd, tone: "native" }]} max={max} /> },
  { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (row) => formatCount(row.markets) },
  { id: "share", header: "Share", width: "auto", numeric: true, cell: (row) => share(row.share) },
];

/**
 * How the open interest is spread: how many markets hold half of it, the median market, the share held by the 1,
 * 3, 5 ... 100 largest, and the markets by size of their open interest. Every figure covers the markets that
 * have an open interest, all of them (no history is needed).
 */
export function ConcentrationPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const block = read.data?.concentration.data ?? null;
  const figures = useMemo(() => (block ? concentrationFigures(block) : null), [block]);
  const top = figures?.largest ?? null;

  return (
    <Panel
      id="perps-oi-concentration"
      title="Concentration"
      capture={{
        filename: "open-interest-concentration",
        claim: figures && figures.halfOfTotal !== null && top ? `${formatCount(figures.halfOfTotal)} markets hold half of the open interest; ${marketText(top.id)} alone holds ${formatShare(top.share, 1)}.` : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="Half of the total" value={figures.halfOfTotal === null ? "" : formatCount(figures.halfOfTotal)} sub="markets" />
            <Figure size="sm" label="Median market" value={formatUsdFigure(figures.median)} sub={`of ${formatCount(figures.markets)}`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Cumulative, largest first" }, { label: "Size: open interest of a market" }]} />}
      skeletonSize={10}
      reserveHeight={420}
      emptyLabel="No open interest"
      {...state}
    >
      {figures && (
        <div className="space-y-3">
          <DataTable caption="Open interest held by the largest markets" columns={largestColumns(figures.totalUsd)} rows={figures.cumulative} rowId={(row) => String(row.k)} rowHeight={28} />
          <DataTable caption="Markets by size of their open interest" columns={classColumns(figures.totalUsd)} rows={figures.classes} rowId={(row) => row.key} rowHeight={28} />
        </div>
      )}
    </Panel>
  );
}
