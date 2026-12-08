"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { ClosedBlockData, PerpsOrderFlow } from "@/services/perps";
import { directionTone, resultCell } from "../../shared/cells";
import { marketHref, marketText } from "../../shared/labels";
import { CLOSED_WINDOWS, closedFigures, closedWords, DEFAULT_CLOSED_WINDOW, type ClosedWindow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.closed;
const isEmpty = (data: ClosedBlockData) => data["24h"] === null && data.all === null;

type MarketRow = ReturnType<typeof closedFigures>["markets"][number];

const toneOf = (value: number) => directionTone(value) ?? "neutral";

/**
 * The round trips traders closed, over 24 hours or all time: how many, the net result (before fees), the fees, the
 * volume, how long a trade was held and how the longs and the shorts did, then the markets with the most closed
 * trades. A closed trade is a position taken and closed, whatever its size: this is the whole market, not the large
 * trades. A window the back has no copy of is an empty panel, never zeros.
 */
export function ClosedPanel({ read }: { read: OrderFlowRead }) {
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const [window, setWindow] = useState<ClosedWindow>(DEFAULT_CLOSED_WINDOW);
  const summary = read.data?.closed.data?.[window] ?? null;
  const facts = useMemo(() => (summary ? closedFigures(summary) : null), [summary]);
  const columns = useMemo<DataTableColumn<MarketRow>[]>(() => {
    const max = Math.max(1, ...(facts?.markets ?? []).map((row) => row.volumeUsd));
    return [
      { id: "market", header: "Market", width: "minmax(88px,max-content)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      { id: "bar", header: "", width: "minmax(32px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.volumeUsd, tone: "native" }]} max={max} /> },
      { id: "trades", header: "Closed trades", width: "auto", numeric: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
      { id: "volume", header: "Volume", width: "auto", numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "result", header: "Result", width: "auto", numeric: true, sortValue: (row) => row.pnlUsd, cell: (row) => resultCell(row.pnlUsd) },
    ];
  }, [facts]);
  // The panel is empty when the window asked for has no copy, even if the other has one.
  const missing = state.status === "ready" || state.status === "partial" || state.status === "stale" ? summary === null : false;
  const shown = missing ? { ...state, status: "empty" as const } : state;

  return (
    <Panel
      id="perps-of-closed"
      title="Closed trades"
      suffix={closedWords(window)}
      emptyLabel="Window not read yet"
      control={<PanelSegment label="Window" options={CLOSED_WINDOWS} value={window} onChange={setWindow} />}
      capture={{ filename: "order-flow-closed-trades", claim: facts ? `${formatCount(facts.trades)} round trips closed over ${closedWords(window)} with a net result of ${formatUsdFigure(facts.pnlUsd, { signed: true })}.` : undefined }}
      figures={
        facts && (
          <Figures>
            <Figure label="Closed trades" value={formatCount(facts.trades)} sub={facts.avgHoldS === null ? undefined : `${formatDuration(facts.avgHoldS)} average hold`} />
            <Figure size="sm" label="Net result" value={formatUsdFigure(facts.pnlUsd, { signed: true })} sub="before fees" tone={toneOf(facts.pnlUsd)} />
            <Figure size="sm" label="Fees" value={formatUsdFigure(facts.feesUsd)} />
            <Figure size="sm" label="Volume" value={formatUsdFigure(facts.volumeUsd)} sub="traded by them" />
            <Figure size="sm" label="Longs" value={formatUsdFigure(facts.long.pnlUsd, { signed: true })} sub={`${formatCount(facts.long.count)} trades`} tone={toneOf(facts.long.pnlUsd)} />
            <Figure size="sm" label="Shorts" value={formatUsdFigure(facts.short.pnlUsd, { signed: true })} sub={`${formatCount(facts.short.count)} trades`} tone={toneOf(facts.short.pnlUsd)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "All trades, whatever their size" }, { label: `${formatCount(facts.markets.length)} markets with the most closed trades` }]} />
            {facts.avgPnlPct !== null && <Legend items={[{ label: `Average result ${formatPct(facts.avgPnlPct, { from: "percent", decimals: 2, signed: true })}, the provider's figure` }]} />}
          </>
        )
      }
      skeletonSize={8}
      reserveHeight={420}
      {...shown}
    >
      {facts && <DataTable caption={`Markets with the most closed trades, ${closedWords(window)}`} columns={columns} rows={facts.markets} rowId={(row) => row.coin} rowHeight={32} defaultSort={{ column: "trades", direction: "desc" }} captureRows={8} emptyLabel="No market" />}
    </Panel>
  );
}
