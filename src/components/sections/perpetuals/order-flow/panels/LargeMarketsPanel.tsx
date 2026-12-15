"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillsBlockData, PerpsOrderFlow } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { fillClass, floorLabel, floorWords, held, largeMarketRows, type LargeMarketRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";
import type { LargeSelection } from "./LargePanel";

const pick = (answer: PerpsOrderFlow) => answer.fills;

/**
 * The markets that large trades print on most, for the size class and window of the Large trades panel: how many
 * trades, how many dollars, and how much of it the taker bought and sold. Every figure is of the trades held; the
 * suffix says since when. A market whose trades have no known taker has empty taker cells.
 */
export function LargeMarketsPanel({ read, selection }: { read: OrderFlowRead; selection: LargeSelection }) {
  const isEmpty = useMemo(() => (data: FillsBlockData) => (fillClass(data, selection.floor)?.topCoins.length ?? 0) === 0, [selection.floor]);
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const block = read.data?.fills.data ?? null;
  const entry = block ? fillClass(block, selection.floor) : null;
  const when = block && read.data ? held(block, selection.floor, read.data.updatedAt) : null;
  const rows = useMemo(() => (entry ? largeMarketRows(entry) : []), [entry]);
  const columns = useMemo<DataTableColumn<LargeMarketRow>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.volumeUsd));
    return [
      { id: "market", header: "Market", width: "minmax(88px,max-content)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      {
        id: "bar",
        header: "",
        width: "minmax(32px,1fr)",
        captureHide: true,
        // No taker known on a market: no bar, rather than a bar that reads as a side.
        cell: (row) =>
          row.takerBuyUsd === null || row.takerSellUsd === null ? null : (
            <BarCell
              segments={[
                { value: row.takerBuyUsd, tone: "native" },
                { value: row.takerSellUsd, tone: "muted" },
              ]}
              max={max}
            />
          ),
      },
      { id: "trades", header: "Trades", width: "auto", numeric: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
      { id: "traded", header: "Traded", width: "auto", numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "buys", header: "Taker buys", absent: "Taker side not known for these trades", width: "auto", numeric: true, sortValue: (row) => row.takerBuyUsd, cell: (row) => formatUsdFigure(row.takerBuyUsd) },
      { id: "sells", header: "Taker sells", absent: "Taker side not known for these trades", width: "auto", numeric: true, sortValue: (row) => row.takerSellUsd, cell: (row) => formatUsdFigure(row.takerSellUsd) },
      { id: "share", header: "Share", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.share, cell: (row) => formatShare(row.share, 1, { decimals: 0 }) },
    ];
  }, [rows]);
  const lead = rows[0];

  return (
    <Panel
      id="perps-of-large-markets"
      title="Large trades by market"
      suffix={`${floorLabel(selection.floor)} and over`}
      emptyLabel="No large trade held"
      capture={{ filename: "order-flow-large-trades-by-market", claim: lead && when ? `Of the trades of ${floorWords(selection.floor)} or more held ${when.label}, ${marketText(lead.coin)} printed the most: ${formatCount(lead.trades)} trades, ${formatUsdFigure(lead.volumeUsd)}.` : undefined }}
      figures={
        entry && (
          <Figures>
            <Figure label="Markets listed" value={formatCount(rows.length)} sub="with the most dollars" />
            <Figure size="sm" label="Top market" value={lead ? marketText(lead.coin) : ""} sub={lead ? formatUsdFigure(lead.volumeUsd) : undefined} word />
            <Figure size="sm" label="Of the class" value={lead ? formatShare(lead.share, 1, { decimals: 0 }) : ""} sub="in the top market" />
          </Figures>
        )
      }
      legend={
        <>
          <Legend items={[{ label: "Taker buy", tone: "native" }, { label: "Taker sell", tone: "muted" }]} />
          <Legend items={[{ label: when ? `Of the trades held, ${when.label}` : "Of the trades held" }]} />
        </>
      }
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {block && <DataTable phoneColumns={["market", "traded", "share"]} caption="Large trades by market" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} defaultSort={{ column: "traded", direction: "desc" }} captureRows={8} emptyLabel="No market" />}
    </Panel>
  );
}
