"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { usePerpsLiquidityMarket, type LiquidityBandBp, type PerpsLiquidityMarket } from "@/services/perps";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { useMatchedReadState } from "../../shared/read";
import { useBlocksPanel } from "../../shared/useBlocksPanel";
import { costCell, depthCell, imbalanceCell, spreadCell } from "../../liquidity/cells";
import { bpText, COST_SIZES, type LiquidityMarket } from "../../liquidity/model";
import { marketText } from "../../shared/labels";
import { firstReason, liquidityDoor } from "../model";
import { useReportedRead } from "../reads";

const EXPECTED = ["hyperliquid"] as const;
/** The cost is read for the largest markets only, and only while the paid read is on: for the others the figure is a dash that says so. */
const ROUTINE: ReadonlySet<string> = new Set(["LIQUIDITY_COST_NOT_TIER_A", "LIQUIDITY_COST_EXTENDED_OFF", "LIQUIDITY_COST_NOT_READ", "LIQUIDITY_COST_NO_COPY"]);
// A cost block that is not read does not make the panel partial: each cost figure says why it is a dash.
const pick = (answer: PerpsLiquidityMarket) => (answer.cost.data ? [answer.row, answer.cost] : [answer.row]);

interface DepthRow {
  band: LiquidityBandBp;
}

/**
 * What it costs to trade the market now: the spread, the cost of a market order of $10K, $100K and $1M, and the depth
 * within 10, 50 and 100 basis points of the mid, from the market's own row (not the whole list). A market whose books
 * were not read yet is one status line; an order cost that is not read is a dash with its reason, never a 0.
 */
export function CostPanel({ market }: { market: string }) {
  const hook = usePerpsLiquidityMarket(market);
  const read = useMatchedReadState(hook, (answer) => answer.market.toLowerCase() === market.toLowerCase());
  const state = useBlocksPanel(read, pick, EXPECTED, ROUTINE);
  const answer = read.data;
  useReportedRead("cost", state.readAt);
  const row = answer?.row.data ?? null;
  const costRow = answer?.cost.data?.row ?? null;
  const costWhy = answer ? firstReason(answer.cost.reasons) : "";
  const entry = useMemo<LiquidityMarket | null>(() => (row ? { id: row.row.id, name: row.row.name, dex: row.row.dex, row: row.row, cost: costRow } : null), [row, costRow]);
  const columns = useMemo<DataTableColumn<DepthRow>[]>(
    () => [
      { id: "band", header: "Within", width: "minmax(64px,1fr)", cell: (r) => `${r.band} bp` },
      { id: "depth", header: "Depth, both sides", width: "minmax(120px,auto)", numeric: true, cell: (r) => (entry ? depthCell(entry, r.band) : null) },
      { id: "imbalance", header: "Imbalance", width: "minmax(72px,auto)", numeric: true, cell: (r) => (entry ? imbalanceCell(entry, r.band) : null) },
    ],
    [entry]
  );
  const costColumns = useMemo<DataTableColumn<(typeof COST_SIZES)[number]>[]>(
    () => [
      { id: "order", header: "Order", width: "minmax(64px,1fr)", cell: (size) => size.label },
      { id: "cost", header: "Cost · bp", width: "minmax(120px,auto)", numeric: true, cell: (size) => (entry ? costCell(entry, size.value) : null) },
    ],
    [entry]
  );
  const rows = useMemo<DepthRow[]>(() => (row ? row.bandsBp.map((band) => ({ band })) : []), [row]);

  if (answer && answer.row.status === "unavailable") {
    return <StatusLine title="Order book not read yet">{`The books of ${marketText(market)} have not been read yet. The 48 largest markets are read every 5 minutes, the others once an hour.`}</StatusLine>;
  }
  const claim = entry && entry.row.spreadBp !== null ? `${marketText(market)} trades at a spread of ${bpText(entry.row.spreadBp)} bp${costRow?.costBps?.usd100k != null ? `, and a $100K order costs ${bpText(costRow.costBps.usd100k)} bp` : ""}.` : undefined;

  return (
    <Panel
      id="perps-mkt-cost"
      door={liquidityDoor(market)}
      title="Cost to trade"
      suffix="now"
      capture={{ filename: "market-cost-to-trade", claim }}
      skeleton="rows"
      skeletonSize={3}
      reserveHeight={200}
      figures={
        entry && row ? (
          <Figures>
            <Figure label="Spread · bp" value={spreadCell(entry)} sub={row.row.rank === null ? "" : `depth rank ${formatCount(row.row.rank)} of ${formatCount(row.ranked)}`} />
          </Figures>
        ) : undefined
      }
      legend={
        row && (
          <Legend>
            <span>Depth: a lower bound where a book is aggregated</span>
            {costRow ? <span>Cost: what a market order pays against the mid, mean of a buy and a sell</span> : <span>{`Order cost not read: ${costWhy.charAt(0).toLowerCase()}${costWhy.slice(1)}`}</span>}
          </Legend>
        )
      }
      {...state}
    >
      {entry && (
        <div className="grid gap-3">
          <DataTable caption={`Depth of ${marketText(market)} within 10, 50 and 100 basis points of the mid`} columns={columns} rows={rows} rowId={(r) => String(r.band)} rowHeight={32} emptyLabel="No depth" />
          {costRow && <DataTable caption={`Cost of a market order on ${marketText(market)}, in basis points of the mid`} columns={costColumns} rows={COST_SIZES} rowId={(size) => size.value} rowHeight={32} />}
        </div>
      )}
    </Panel>
  );
}
