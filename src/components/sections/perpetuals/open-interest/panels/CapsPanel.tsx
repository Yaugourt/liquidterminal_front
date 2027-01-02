"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { MarketName } from "@/components/socle/DexTag";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiAtCap, OiCapRow, PerpsOi } from "@/services/perps";
import { capUsedCell } from "../../shared/cells";
import { marketHref, marketText } from "../../shared/labels";
import { capFigures, capUsedForBar } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.atCap;
const isEmpty = (data: OiAtCap) => data.rows.length === 0 && data.count === 0;

const columns: DataTableColumn<OiCapRow>[] = [
  { id: "market", header: "Closest to its cap", width: "minmax(104px,1.1fr)", cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
  { id: "bar", header: "", width: "minmax(56px,2fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: capUsedForBar(row), tone: row.dex === null ? "native" : "hip3" }]} max={100} /> },
  { id: "used", header: "Used", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, cell: (row) => capUsedCell(row.atCap, row.capUsedPct) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "cap", header: "Cap", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.capUsd) },
  { id: "room", header: "Room left", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.roomUsd) },
];

/**
 * The markets at their open interest cap, then the HIP-3 markets closest to theirs. A native market has no cap in
 * dollars (Hyperliquid only lists the ones at it), so its cap cells are empty.
 */
export function CapsPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const block = read.data?.atCap.data ?? null;
  const figures = useMemo(() => (block ? capFigures(block) : null), [block]);
  const closest = figures?.closest ?? null;

  return (
    <Panel
      id="perps-oi-caps"
      title="Open interest caps"
      capture={{
        filename: "open-interest-caps",
        claim: figures ? `${formatCount(figures.counts.total)} tradable markets sit at their open interest cap${closest ? `; the HIP-3 market closest to its cap is ${marketText(closest.id)}, at ${formatShare(closest.capUsedPct, 100)}` : ""}.` : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="At cap" value={`${figures.counts.complete ? "" : "≥ "}${formatCount(figures.counts.total)}`} sub={`${formatCount(figures.counts.native)} native, ${formatCount(figures.counts.hip3)} HIP-3`} />
            <Figure size="sm" label="Closest HIP-3" value={closest ? formatShare(closest.capUsedPct, 100) : ""} sub={closest ? marketText(closest.id) : undefined} />
            <Figure size="sm" label="Room left, closest" value={closest ? formatUsdFigure(closest.roomUsd) : ""} sub={closest ? `of ${formatUsdFigure(closest.capUsd)}` : undefined} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Cap in dollars: HIP-3 markets" }, { label: "Native: at cap or not" }]} />}
      skeletonSize={10}
      reserveHeight={520}
      emptyLabel="No market at its cap"
      {...state}
    >
      {figures && <DataTable phoneColumns={["market", "used", "room"]} caption="Markets at or closest to their open interest cap" columns={columns} rows={figures.rows} rowId={(row) => row.id} rowHeight={28} />}
    </Panel>
  );
}
