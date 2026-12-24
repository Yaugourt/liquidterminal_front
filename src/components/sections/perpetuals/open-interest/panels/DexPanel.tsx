"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatRatio, formatShare, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiByDex, PerpsOi } from "@/services/perps";
import { dexFigures, type DexFacts } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.byDex;
const isEmpty = (data: OiByDex) => data.rows.length === 0;

const columns = (max: number): DataTableColumn<DexFacts>[] => [
  {
    id: "dex",
    header: "DEX",
    width: "minmax(96px,auto)",
    sortValue: (row) => row.label,
    cell: (row) => (
      <span className="flex min-w-0 flex-col leading-4">
        <span className="truncate">{row.label}</span>
        {row.fullName && <span data-capture-hide className="truncate font-sans text-[12px] text-text-tertiary">{row.fullName}</span>}
      </span>
    ),
  },
  { id: "bar", header: "", width: "minmax(40px,1fr)", cell: (row) => <BarCell segments={[{ value: row.oiUsd ?? 0, tone: row.native ? "native" : "hip3" }]} max={max} /> },
  { id: "markets", header: "Markets", width: "auto", numeric: true, sortValue: (row) => row.markets, cell: (row) => formatCount(row.markets) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "share", header: "Share", width: "auto", numeric: true, sortValue: (row) => row.share, cell: (row) => formatShareFine(row.share, 1) },
  { id: "turnover", header: "Vol / OI", width: "auto", numeric: true, sortValue: (row) => row.volumeOverOi, cell: (row) => formatRatio(row.volumeOverOi) },
];

/** The open interest of the native markets and of each HIP-3 DEX: markets, dollars, share and volume over open interest. */
export function DexPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const block = read.data?.byDex.data ?? null;
  const figures = useMemo(() => (block ? dexFigures(block) : null), [block]);
  const largest = figures?.largest ?? null;
  const max = Math.max(1, ...(figures?.rows.map((row) => row.oiUsd ?? 0) ?? []));

  return (
    <Panel
      id="perps-oi-dex"
      title="By DEX"
      capture={{
        filename: "open-interest-by-dex",
        claim: largest ? `${largest.dex} holds ${formatShare(largest.share, 1)} of the HIP-3 open interest.` : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="Largest HIP-3 DEX" value={largest?.dex ?? ""} sub={largest ? `${formatShare(largest.share, 1)} of HIP-3 open interest` : undefined} word />
            <Figure size="sm" label="Active DEXs" value={figures.active === null ? "" : formatCount(figures.active)} sub={figures.dexes !== null && figures.halted !== null ? `of ${formatCount(figures.dexes)}, ${formatCount(figures.halted)} halted` : undefined} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Vol / OI: 24h volume" }]} />}
      skeletonSize={6}
      reserveHeight={320}
      emptyLabel="No DEX"
      {...state}
    >
      {figures && <DataTable phoneColumns={["dex", "oi", "share"]} caption="Open interest by DEX" columns={columns(max)} rows={figures.rows} rowId={(row) => row.dex} rowHeight={38} />}
    </Panel>
  );
}
