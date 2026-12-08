"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, PnlBlockData } from "@/services/perps";
import { resultCell } from "../../shared/cells";
import { marketHref, marketText } from "../../shared/labels";
import { pnlFigures, pnlIsOff, pnlMarketRows, type PnlMarketRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.pnl;
const isEmpty = (data: PnlBlockData) => data.topGainers.length + data.topLosers.length === 0;

/**
 * The markets that gained most and lost most over the ten days, six of each, in the colours of a result. Same block,
 * same switched-off state as the daily chart beside it.
 */
export function PnlMarketsPanel({ read }: { read: OrderFlowRead }) {
  const live = useOrderFlowPanel(read, pick, { isEmpty });
  const off = read.data !== null && read.data.pnl.status === "unavailable" && pnlIsOff(read.data.pnl.reasons);
  const state = off ? { ...live, status: "empty" as const } : live;
  const block = read.data?.pnl.data ?? null;
  const facts = useMemo(() => (block ? pnlFigures(block) : null), [block]);
  const rows = useMemo(() => (block ? pnlMarketRows(block) : []), [block]);
  const columns = useMemo<DataTableColumn<PnlMarketRow>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => Math.abs(row.pnlUsd)));
    return [
      { id: "market", header: "Market", width: "minmax(88px,max-content)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      { id: "bar", header: "", width: "minmax(32px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: Math.abs(row.pnlUsd), tone: row.pnlUsd >= 0 ? "up" : "down" }]} max={max} /> },
      { id: "result", header: "Result", width: "auto", numeric: true, sortValue: (row) => row.pnlUsd, cell: (row) => resultCell(row.pnlUsd) },
    ];
  }, [rows]);
  const best = facts?.topGainers[0] ?? null;
  const worst = facts?.topLosers[facts.topLosers.length - 1] ?? null;

  return (
    <Panel
      id="perps-of-pnl-markets"
      title="By market"
      suffix="10 days"
      emptyLabel={off ? "Daily result off" : "No result read"}
      capture={{ filename: "order-flow-result-by-market", claim: best && worst ? `Over ten days ${marketText(best.coin)} gained most (${formatUsdFigure(best.pnlUsd, { signed: true })}) and ${marketText(worst.coin)} lost most (${formatUsdFigure(worst.pnlUsd, { signed: true })}).` : undefined }}
      figures={
        facts && (
          <Figures>
            <Figure label="Best market" value={best ? marketText(best.coin) : ""} sub={best ? formatUsdFigure(best.pnlUsd, { signed: true }) : undefined} word />
            <Figure size="sm" label="Worst market" value={worst ? marketText(worst.coin) : ""} sub={worst ? formatUsdFigure(worst.pnlUsd, { signed: true }) : undefined} word />
            <Figure size="sm" label="In gain" value={formatCount(facts.marketsInGain)} sub={`of ${formatCount(facts.markets)} markets`} />
          </Figures>
        )
      }
      legend={facts && <Legend items={[{ label: "Net gain", tone: "up" }, { label: "Net loss", tone: "down" }, { label: `${formatCount(facts.topGainers.length)} best and ${formatCount(facts.topLosers.length)} worst` }]} />}
      skeletonSize={8}
      reserveHeight={320}
      {...state}
    >
      {block && <DataTable caption="Realized result by market over ten days" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} defaultSort={{ column: "result", direction: "desc" }} captureRows={8} emptyLabel="No market" />}
    </Panel>
  );
}
