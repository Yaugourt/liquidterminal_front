"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidityBandBp, LiquidityGroup, PerpsLiquidity } from "@/services/perps";
import { NoData } from "../../shared/checkup/NoData";
import { bpText } from "../model";
import { useLiquidityPanel, type LiquidityRead } from "../useLiquidityPanel";

const pick = (answer: PerpsLiquidity) => answer.groups;

/** A group as the table names it: the back's `all` is the total, `native` Hyperliquid's own markets, the rest a HIP-3 DEX by its name. */
export const groupName = (group: LiquidityGroup) => (group.key === "all" ? "All markets" : group.key === "native" ? "Native" : group.key);

/** The depth of a group within a band: a sum, with the number of markets it counts in the tip. */
function depthSum(group: LiquidityGroup, bp: LiquidityBandBp) {
  const value = group.depthUsd[bp];
  return value === null ? <NoData reason="No market of this group has both sides of this band" /> : <span title={`Sum over ${formatCount(group.depthMarkets[bp])} of ${formatCount(group.markets)} markets that have both sides read`}>{formatUsdFigure(value)}</span>;
}

/** The groups, by DEX: how many markets, the median spread, and the depth within each band summed over the markets that have both sides. */
export function DexPanel({ read }: { read: LiquidityRead }) {
  const state = useLiquidityPanel(read, pick);
  const groups = read.data?.groups.data ?? null;
  const rows = useMemo(() => (groups ? [groups.total, ...groups.byDex] : []), [groups]);
  const columns = useMemo<DataTableColumn<LiquidityGroup>[]>(
    () => [
      { id: "dex", header: "Group", width: "minmax(96px,1.4fr)", cell: (group) => groupName(group) },
      { id: "markets", header: "Markets", width: "minmax(64px,.6fr)", numeric: true, cell: (group) => formatCount(group.markets) },
      { id: "spread", header: "Median spread · bp", width: "minmax(120px,1fr)", numeric: true, cell: (group) => (group.medianSpreadBp === null ? <NoData reason="No market of this group has a spread" /> : bpText(group.medianSpreadBp)) },
      { id: "d10", header: "Depth 10 bp", width: "minmax(88px,1fr)", numeric: true, cell: (group) => depthSum(group, 10) },
      { id: "d50", header: "Depth 50 bp", width: "minmax(88px,1fr)", numeric: true, cell: (group) => depthSum(group, 50) },
      { id: "d100", header: "Depth 100 bp", width: "minmax(96px,1fr)", numeric: true, cell: (group) => depthSum(group, 100) },
    ],
    []
  );
  const lead = groups?.byDex[0];
  return (
    <Panel
      id="perps-lq-dex"
      title="Liquidity by DEX"
      suffix={groups ? `${formatCount(groups.total.markets)} markets` : undefined}
      capture={{ filename: "liquidity-by-dex", claim: groups && lead ? `${groupName(lead)} has ${formatCount(lead.markets)} of the ${formatCount(groups.total.markets)} markets read, with a median spread of ${bpText(lead.medianSpreadBp)} bp.` : undefined }}
      legend={
        groups && (
          <Legend items={[{ label: "Depth is summed over the markets that have both sides of the band, at least where a book is aggregated" }]} />
        )
      }
      skeletonSize={3}
      reserveHeight={160}
      {...state}
    >
      {groups && <DataTable caption="Liquidity by DEX" columns={columns} rows={rows} rowId={(group) => group.key} rowHeight={32} captureRows={8} emptyLabel="No DEX" />}
    </Panel>
  );
}
