"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationByMarket, PerpsLiquidations } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { marketRows, marketTotals, windowTitle, type MarketFacts } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 50;

const pick = (answer: PerpsLiquidations) => answer.byMarket;
const isEmpty = (data: LiquidationByMarket) => data.rows.length === 0;

/** The part of the amount as a figure with one decimal, and `<0.1%` for a part that exists but rounds to nothing. */
const part = (value: number | null) => (value === null ? "" : value > 0 && value < 0.0005 ? "<0.1%" : formatShare(value, 1, { decimals: 1 }));

function MarketTip({ row }: { row: MarketFacts }) {
  return (
    <>
      <TipTitle>{marketText(row.market)}</TipTitle>
      <TipLine>
        <TipFigure label="Longs" value={`${formatUsdFigure(row.longUsd)} · ${formatCount(row.longCount)}`} tone="down" />
        <TipFigure label="Shorts" value={`${formatUsdFigure(row.shortUsd)} · ${formatCount(row.shortCount)}`} tone="up" />
        {row.noSideCount > 0 && <TipFigure label="No side" value={`${formatUsdFigure(row.noSideUsd)} · ${formatCount(row.noSideCount)}`} />}
      </TipLine>
      <TipLine>
        <TipFigure label="Average" value={formatUsdFigure(row.events > 0 ? row.usd / row.events : null)} />
        <TipFigure label="Largest" value={formatUsdFigure(row.largestUsd)} />
      </TipLine>
    </>
  );
}

/**
 * Every market that had a liquidation in the window, sortable on each column: the amount, its share, the events,
 * the longs' part of the amount, the largest event and the amount over the market's open interest (empty without
 * one). A HIP-3 market carries the tag of its DEX.
 */
export function MarketsPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const block = read.data?.byMarket.data ?? null;
  const rows = useMemo(() => (block ? marketRows(block) : []), [block]);
  const totals = useMemo(() => marketTotals(rows), [rows]);
  const max = Math.max(1, ...rows.map((row) => row.usd));
  const columns = useMemo<DataTableColumn<MarketFacts>[]>(
    () => [
      { id: "market", header: "Market", width: "minmax(104px,1.1fr)", sortValue: (row) => marketText(row.market), cell: (row) => <MarketName id={row.market} href={marketHref(row.market)} /> },
      {
        id: "bar",
        header: "",
        width: "minmax(56px,2fr)",
        cell: (row) => (
          <BarCell
            segments={[
              { value: row.longUsd, tone: "down" },
              { value: row.shortUsd, tone: "up" },
            ]}
            max={max}
          />
        ),
      },
      { id: "usd", header: "Liquidated", width: "auto", numeric: true, sortValue: (row) => row.usd, cell: (row) => formatUsdFigure(row.usd) },
      { id: "share", header: "Share", width: "auto", numeric: true, sortValue: (row) => row.share, cell: (row) => part(row.share) },
      { id: "events", header: "Events", width: "auto", numeric: true, sortValue: (row) => row.events, cell: (row) => formatCount(row.events) },
      { id: "longs", header: "Longs", width: "auto", numeric: true, sortValue: (row) => row.longShare, cell: (row) => formatShare(row.longShare, 1) },
      { id: "largest", captureHide: true, header: "Largest", width: "auto", numeric: true, sortValue: (row) => row.largestUsd, cell: (row) => formatUsdFigure(row.largestUsd) },
      { id: "oi", captureHide: true, header: "Liq. / OI", width: "auto", numeric: true, sortValue: (row) => row.liqToOi, cell: (row) => (row.liqToOi === null ? null : formatPct(row.liqToOi, { decimals: 2 })) },
    ],
    [max]
  );
  const lead = totals.lead;

  return (
    <Panel
      id="perps-liquidations-markets"
      title="By market"
      suffix={windowTitle(read.period, read.scope)}
      emptyLabel="No market had a liquidation"
      capture={{ filename: "liquidations-by-market", claim: lead ? `${marketText(lead.market)} took ${formatUsdFigure(lead.usd)} of the liquidations, ${formatShare(lead.share, 1)} of the window.` : undefined }}
      figures={
        block && (
          <Figures>
            <Figure label="Top market" value={formatShare(lead?.share ?? null, 1, { decimals: 1 })} sub={lead ? marketText(lead.market) : undefined} />
            <Figure label="Markets" value={formatCount(totals.markets)} sub={`${formatCount(totals.native)} native · ${formatCount(totals.hip3)} HIP-3`} size="sm" />
            <Figure label="HIP-3" value={formatUsdFigure(totals.hip3Usd)} sub={totals.hip3Share === null ? undefined : formatShare(totals.hip3Share, 1, { decimals: 1 })} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: "Longs column: share of the amount" }]} />}
      skeletonSize={10}
      reserveHeight={480}
      {...state}
    >
      {block && (
        <DataTable
          caption="Liquidations by market"
          columns={columns}
          rows={rows}
          rowId={(row) => row.market}
          rowHeight={32}
          defaultSort={{ column: "usd", direction: "desc" }}
          pageSize={PAGE_SIZE}
          emptyLabel="No market"
          rowTip={(row) => <MarketTip row={row} />}
        />
      )}
    </Panel>
  );
}
