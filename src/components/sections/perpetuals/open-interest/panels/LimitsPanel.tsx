"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiLimitRow, OiLimits, PerpsOi } from "@/services/perps";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.limits;
const isEmpty = (data: OiLimits) => data.rows.length === 0;

const columns: DataTableColumn<OiLimitRow>[] = [
  {
    id: "dex",
    header: "DEX",
    width: "minmax(96px,auto)",
    cell: (row) => (
      <span className="flex min-w-0 flex-col leading-4">
        <span className="truncate">{row.dex}</span>
        {row.fullName && <span className="truncate font-sans text-[12px] text-text-tertiary">{row.fullName}</span>}
      </span>
    ),
  },
  { id: "bar", header: "", width: "minmax(32px,1fr)", cell: (row) => <BarCell segments={[{ value: row.usedPct ?? 0, tone: "hip3" }]} max={100} /> },
  { id: "used", header: "Used", width: "auto", numeric: true, cell: (row) => formatShare(row.usedPct, 100) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "cap", header: "Cap", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.totalOiCapUsd) },
];

/** The reason the backend gives while it does not read the DEX ceilings: a known state, not a failed read. */
const NOT_READ = "OI_LIMITS_NOT_READ";

/** True while the backend does not read the DEX ceilings: the page then does not draw this panel at all. */
export const limitsNotRead = (data: PerpsOi | null) => data !== null && data.limits.status === "unavailable" && data.limits.reasons.includes(NOT_READ);

/**
 * The open interest cap of each HIP-3 DEX against its open interest. While the backend does not read the DEX
 * ceilings (`limitsNotRead`) the page leaves the panel out; should it be drawn then, it is an empty panel that says
 * so, with no Retry. It draws its table from the first answer that carries rows.
 */
export function LimitsPanel({ read }: { read: OiRead }) {
  const live = useOiPanel(read, pick, { isEmpty });
  const limits = read.data?.limits ?? null;
  const notRead = limits !== null && limits.status === "unavailable" && limits.reasons.includes(NOT_READ);
  const state = notRead ? { ...live, status: "empty" as const } : live;
  const block = read.data?.limits.data ?? null;
  const most = useMemo(() => (block ? block.rows.reduce<OiLimitRow | null>((best, row) => (row.usedPct !== null && (best === null || row.usedPct > (best.usedPct ?? 0)) ? row : best), null) : null), [block]);

  return (
    <Panel
      id="perps-oi-limits"
      title="DEX caps"
      capture={{ filename: "open-interest-dex-caps", claim: most ? `${most.dex} has used ${formatShare(most.usedPct, 100)} of its open interest cap.` : undefined }}
      figures={
        block && (
          <Figures>
            <Figure label="Most used" value={formatShare(most?.usedPct, 100)} sub={most?.dex} />
            <Figure size="sm" label="Above half" value={formatCount(block.rows.filter((row) => (row.usedPct ?? 0) >= 50).length)} sub={`of ${formatCount(block.rows.length)} DEXs`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Cap of the whole DEX" }]} />}
      skeletonSize={4}
      reserveHeight={260}
      emptyLabel={notRead ? "Not read yet" : "No DEX cap"}
      {...state}
    >
      {block && <DataTable caption="Open interest against the cap of each DEX" columns={columns} rows={block.rows} rowId={(row) => row.dex} rowHeight={38} />}
    </Panel>
  );
}
