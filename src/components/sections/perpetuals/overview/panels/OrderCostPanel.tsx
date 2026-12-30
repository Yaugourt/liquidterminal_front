"use client";

import { DataTable } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatBasisPoints, formatCount, formatMarketPrice } from "@/lib/formatters/numberFormatting";
import type { OrderCostBlock, OrderCostRow, PerpsOverview } from "@/services/perps";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hypedexer"];
const pick = (overview: PerpsOverview) => overview.orderCost;
const isEmpty = (data: OrderCostBlock) => data.rows.length === 0;

/** The backend gives the cost in basis points; the formatter takes the ratio. An order larger than the recorded book has no cost: an empty cell, never 0. */
const cost = (bps: number | null) => formatBasisPoints(bps === null ? null : bps / 1e4, { decimals: 2, signed: false });

function OrderCostTip({ row }: { row: OrderCostRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        {row.spreadBps !== null && <TipFigure label="Spread" value={`${cost(row.spreadBps)} bp`} />}
        {row.midPx !== null && <TipFigure label="Mid" value={formatMarketPrice(row.midPx)} />}
      </TipLine>
      <TipLine>
        {row.minutes !== null && <TipFigure label="Recorded" value={`${formatCount(row.minutes)} min of the hour`} />}
        {row.measurablePct.usd1m !== null && <TipFigure label="Measurable" value={`${formatCount(row.measurablePct.usd1m)}%`} />}
      </TipLine>
    </>
  );
}

/** O7, "Market order cost": what a market order of $10K, $100K and $1M costs on the eight largest markets, in basis points. */
export function OrderCostPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.orderCost.data ?? null;
  const btc = block?.rows.find((row) => row.id === "BTC") ?? null;
  const dearest = block?.mostExpensive ?? null;
  const minutes = block ? block.rows.map((row) => row.minutes).filter((m): m is number => m !== null) : [];

  return (
    <Panel
      id="perps-order-cost"
      title="Market order cost"
      suffix="bp"
      capture={{
        filename: "market-order-cost",
        claim: btc?.costBps.usd1m != null ? `A one-million-dollar market order on BTC costs about ${cost(btc.costBps.usd1m)} basis points.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="BTC · $1M" value={cost(btc?.costBps.usd1m ?? null)} sub="basis points" />
            <Figure label="Highest · $1M" value={cost(dearest?.costBps ?? null)} sub={dearest ? marketText(dearest.id) : undefined} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: minutes.length > 0 ? `Current hour · ${Math.min(...minutes)} min` : "Current hour" }]} />}
      door={doorToTab("Liquidity")}
      skeletonSize={8}
      {...state}
    >
      {block && (
        <DataTable
          fill
          caption="Order cost by size"
          rowHeight={28}
          rowId={(row) => row.id}
          rows={block.rows}
          rowTip={(row) => <OrderCostTip row={row} />}
          columns={[
            { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
            { id: "c10k", header: "$10K", width: "minmax(40px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd10k) },
            { id: "c100k", header: "$100K", width: "minmax(40px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd100k) },
            { id: "c1m", header: "$1M", width: "minmax(40px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd1m) },
          ]}
        />
      )}
    </Panel>
  );
}
