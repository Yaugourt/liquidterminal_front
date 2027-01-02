"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatRatio, formatShare, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiByCategory, PerpsOi } from "@/services/perps";
import { categoryFigures, type CategoryFacts } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.byCategory;
const isEmpty = (data: OiByCategory) => data.rows.length === 0;

const columns = (max: number): DataTableColumn<CategoryFacts>[] => [
  { id: "category", header: "Category", width: "minmax(88px,auto)", sortValue: (row) => row.label, cell: (row) => row.label },
  {
    id: "bar",
    header: "",
    width: "minmax(40px,1fr)",
    cell: (row) => (
      <BarCell
        segments={[
          { value: row.nativeOiUsd ?? 0, tone: "native" },
          { value: row.hip3OiUsd ?? 0, tone: "hip3" },
        ]}
        max={max}
      />
    ),
  },
  { id: "markets", header: "Markets", width: "auto", numeric: true, sortValue: (row) => row.markets, cell: (row) => formatCount(row.markets) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "share", header: "Share", width: "auto", numeric: true, sortValue: (row) => row.share, cell: (row) => formatShareFine(row.share, 1) },
  { id: "turnover", header: "Vol / OI", width: "auto", numeric: true, sortValue: (row) => row.volumeOverOi, cell: (row) => formatRatio(row.volumeOverOi) },
];

/** The open interest by category, native and HIP-3 stacked, and how much of it sits outside crypto. */
export function CategoryPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const block = read.data?.byCategory.data ?? null;
  const figures = useMemo(() => (block ? categoryFigures(block) : null), [block]);
  const outside = figures?.outside ?? null;
  const max = Math.max(1, ...(figures?.rows.map((row) => row.oiUsd ?? 0) ?? []));

  return (
    <Panel
      id="perps-oi-category"
      title="By category"
      capture={{
        filename: "open-interest-by-category",
        claim: outside?.largest ? `${formatUsdFigure(outside.oiUsd)} of open interest, ${formatShare(outside.share, 1)}, sits outside crypto; ${outside.largest.label} is the largest category there.` : undefined,
      }}
      figures={
        outside && (
          <Figures>
            <Figure label="Outside crypto" value={formatUsdFigure(outside.oiUsd)} sub={outside.share === null ? undefined : `${formatShare(outside.share, 1)} of open interest`} />
            <Figure size="sm" label="Largest" value={outside.largest?.label ?? ""} sub={outside.largest ? formatUsdFigure(outside.largest.oiUsd) : undefined} word />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Vol / OI: 24h volume" }]} />}
      skeletonSize={8}
      reserveHeight={320}
      emptyLabel="No category"
      {...state}
    >
      {figures && <DataTable phoneColumns={["category", "oi", "share"]} caption="Open interest by category" columns={columns(max)} rows={figures.rows} rowId={(row) => row.key} rowHeight={32} />}
    </Panel>
  );
}
