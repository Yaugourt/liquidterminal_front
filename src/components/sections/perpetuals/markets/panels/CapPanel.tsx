"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";
import { capUsedCell } from "../../shared/cells";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { CAP_LIST_USED, CAP_LIST_USED_TALL, capRows, type CapRows } from "../model";
import { useMinWidth } from "../../shared/useMinWidth";
import { oldestOf, useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

const used = (row: MarketRow) => (row.atCap === true ? 100 : (row.capUsedPct ?? 0));

const COLUMNS: DataTableColumn<MarketRow>[] = [
  { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
  { id: "bar", header: "", width: "minmax(36px,.8fr)", cell: (m) => <BarCell segments={[{ value: used(m), tone: m.dex === null ? "native" : "hip3" }]} max={100} /> },
  { id: "used", header: "Used", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, cell: (m) => capUsedCell(m.atCap, m.capUsedPct) },
  { id: "cap", header: "Cap", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, cell: (m) => formatUsdFigure(m.capUsd) },
];

function CapTip({ row }: { row: MarketRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />
        {row.capUsd !== null ? (
          <>
            <TipFigure label="Cap" value={formatUsdFigure(row.capUsd)} />
            <TipFigure label="Room left" value={formatUsdFigure(row.oiUsd === null ? null : Math.max(0, row.capUsd - row.oiUsd))} />
          </>
        ) : (
          <span>At its cap</span>
        )}
      </TipLine>
    </>
  );
}

function claim(caps: CapRows): string | undefined {
  if (caps.at.length === 0) return undefined;
  const closest = caps.used[0];
  const names = caps.at.map((row) => marketText(row.id));
  const list = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${formatCount(caps.at.length)} tradable markets sit at their open interest cap: ${list}.${closest ? ` The HIP-3 market closest to its cap is ${marketText(closest.id)}, at ${formatShare(closest.capUsedPct, 100)}.` : ""}`;
}

/** The markets at their open interest cap, then the HIP-3 markets that use the most of theirs. It needs the caps copy: without it the panel fails alone. */
export function CapPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, {
    readAt: (data) => oldestOf(data.readAt, data.capsReadAt),
    unavailable: (data) => data.capsReadAt === null,
    isEmpty: (data) => capRows(data.rows).list.length === 0,
  });
  const data = read.data;
  // From 901 to 1,400 px Price moves, beside this panel, stacks its two lists: list more markets so both keep one
  // height. Above, its lists sit side by side; below, the two panels stack and the short list is enough.
  const movesSideBySide = useMinWidth(1401);
  const besideMoves = useMinWidth(901);
  const tall = besideMoves && !movesSideBySide;
  const caps = useMemo(() => (data ? capRows(data.rows, tall ? CAP_LIST_USED_TALL : CAP_LIST_USED) : null), [data, tall]);
  const closest = caps?.used[0];

  return (
    <Panel
      id="perps-markets-cap"
      title="Open interest cap"
      capture={{ filename: "open-interest-cap", claim: caps ? claim(caps) : undefined }}
      figures={
        caps && (
          <Figures>
            <Figure label="At cap" value={formatCount(caps.at.length)} sub={`${formatCount(caps.at.filter((m) => m.dex === null).length)} native · ${formatCount(caps.at.filter((m) => m.dex !== null).length)} HIP-3`} />
            <Figure label="Closest" value={closest ? formatShare(closest.capUsedPct, 100) : ""} sub={closest ? marketText(closest.id) : undefined} size="sm" />
            <Figure label="Above half" value={formatCount(caps.aboveHalf)} sub="HIP-3 markets" size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Cap in dollars: HIP-3" }]} />}
      door={doorToTab("Open interest")}
      skeletonSize={11}
      reserveHeight={420}
      emptyLabel="No market at its cap"
      {...state}
    >
      {caps && <DataTable caption="Markets at their open interest cap" columns={COLUMNS} rows={caps.list} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <CapTip row={m} />} />}
    </Panel>
  );
}
