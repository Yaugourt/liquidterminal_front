"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { MarketName } from "@/components/socle/DexTag";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiMoverRow, OiMovers, PerpsOi } from "@/services/perps";
import { changeCell } from "../../shared/cells";
import { marketHref, marketText } from "../../shared/labels";
import { moverFigures } from "../model";
import { useOiHistoryBlockPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.movers;
const isEmpty = (data: OiMovers) => data.up.length === 0 && data.down.length === 0;

function columns(heading: string): DataTableColumn<OiMoverRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
    { id: "oi", header: "Open interest", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
    { id: "delta", header: "Change · $", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.deltaUsd, { signed: true }) },
    { id: "change", header: "24h", width: "minmax(60px,auto)", numeric: true, cell: (row) => changeCell(row.change) },
  ];
}

/**
 * The markets whose open interest rose and fell most over 24 hours. Only the markets the hourly table has a row for
 * can be in it (the largest ones), each with at least the floor of open interest at both ends: the panel says how
 * many markets were compared.
 */
export function MoversPanel({ read }: { read: OiRead }) {
  const state = useOiHistoryBlockPanel(read, pick, { isEmpty });
  const block = read.data?.movers.data ?? null;
  const figures = useMemo(() => (block ? moverFigures(block) : null), [block]);
  const top = figures?.up[0] ?? null;
  const low = figures?.down[0] ?? null;

  return (
    <Panel
      id="perps-oi-movers"
      title="Moves"
      suffix="24h"
      capture={{
        filename: "open-interest-moves",
        claim: top && low ? `Open interest rose most on ${marketText(top.id)}, ${formatUsdFigure(top.deltaUsd, { signed: true })}, and fell most on ${marketText(low.id)}, ${formatUsdFigure(low.deltaUsd, { signed: true })}, over 24 hours.` : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="Markets compared" value={formatCount(figures.eligible)} sub="with an hourly history" />
          </Figures>
        )
      }
      legend={figures && <Legend items={[{ label: `${formatUsdAxis(figures.floorUsd)}+ open interest at both ends` }]} />}
      skeletonSize={10}
      reserveHeight={380}
      emptyLabel="No market moved"
      {...state}
    >
      {figures && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
          <DataTable caption="Largest rises of open interest" columns={columns("Largest rises")} rows={figures.up} rowId={(row) => row.id} rowHeight={30} />
          <DataTable caption="Largest falls of open interest" columns={columns("Largest falls")} rows={figures.down} rowId={(row) => row.id} rowHeight={30} />
        </div>
      )}
    </Panel>
  );
}
