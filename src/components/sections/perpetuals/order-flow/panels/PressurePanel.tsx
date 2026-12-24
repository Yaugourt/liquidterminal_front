"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, TwapFlowBlock, TwapTopRow } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { pressureFigures, twapSpan } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.twap;
const isEmpty = (data: TwapFlowBlock) => data.top.length === 0;

/**
 * Where the TWAP orders pushed the market: what the finished and stopped orders bought and sold on each market, and
 * the net, for the markets with the largest net. These are executed amounts (exact: the orders have ended), over the
 * orders the source holds for the day; the suffix says how many hours of the day that is.
 */
export function PressurePanel({ read }: { read: OrderFlowRead }) {
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const block = read.data?.twap.data ?? null;
  const facts = useMemo(() => (block ? pressureFigures(block) : null), [block]);
  const columns = useMemo<DataTableColumn<TwapTopRow>[]>(() => {
    const max = Math.max(1, ...(block?.top ?? []).map((row) => row.boughtUsd + row.soldUsd));
    return [
      { id: "market", header: "Market", width: "minmax(88px,max-content)", sortValue: (row) => marketText(row.id), cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
      {
        id: "bar",
        header: "",
        width: "minmax(32px,1fr)",
        captureHide: true,
        cell: (row) => (
          <BarCell
            segments={[
              { value: row.boughtUsd, tone: "native" },
              { value: row.soldUsd, tone: "muted" },
            ]}
            max={max}
          />
        ),
      },
      { id: "bought", header: "Bought", width: "auto", numeric: true, sortValue: (row) => row.boughtUsd, cell: (row) => formatUsdFigure(row.boughtUsd) },
      { id: "sold", header: "Sold", width: "auto", numeric: true, sortValue: (row) => row.soldUsd, cell: (row) => formatUsdFigure(row.soldUsd) },
      { id: "net", header: "Net", width: "auto", numeric: true, sortValue: (row) => row.netUsd, cell: (row) => formatUsdFigure(row.netUsd, { signed: true }) },
      { id: "orders", header: "Orders", width: "auto", numeric: true, sortValue: (row) => row.orders, cell: (row) => formatCount(row.orders) },
    ];
  }, [block]);
  const span = block ? twapSpan(block) : null;

  return (
    <Panel
      id="perps-of-pressure"
      title="Pressure by market"
      suffix={span ? `executed, ${span.label}` : "executed"}
      emptyLabel="No TWAP order ended"
      capture={{
        filename: "order-flow-pressure",
        claim: facts?.mostBought ? `TWAP orders bought ${formatUsdFigure(block?.boughtUsd ?? null)} and sold ${formatUsdFigure(block?.soldUsd ?? null)}; the largest net purchase was ${formatUsdFigure(facts.mostBought.netUsd)} on ${marketText(facts.mostBought.id)}.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="Net bought" value={formatUsdFigure(block.netUsd, { signed: true })} sub={`${formatCount(block.orders)} orders`} />
            <Figure size="sm" label="Bought" value={formatUsdFigure(block.boughtUsd)} sub={`${formatCount(block.users)} traders`} />
            <Figure size="sm" label="Sold" value={formatUsdFigure(block.soldUsd)} sub={`${formatCount(block.markets)} markets`} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Bought", tone: "native" }, { label: "Sold", tone: "muted" }]} />
            <Legend items={[{ label: "Finished and stopped orders" }, { label: `Largest ${formatCount(facts.rows.length)} of ${formatCount(block?.markets ?? null)} markets, ${formatShare(facts.listedShare, 1, { decimals: 0 })} of the flow` }]} />
          </>
        )
      }
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {block && <DataTable phoneColumns={["market", "net", "orders"]} caption="What the TWAP orders bought and sold, by market" columns={columns} rows={block.top} rowId={(row) => row.id} rowHeight={32} defaultSort={{ column: "net", direction: "desc" }} captureRows={8} emptyLabel="No market" />}
    </Panel>
  );
}
