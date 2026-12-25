"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningCoins } from "@/services/perps";
import { useMinWidth } from "../../shared/useMinWidth";
import { HistoryButton } from "../../shared/history/MarketHistory";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { coinFacts, coinSummary, COHORT_NOT_MARKET, COINS_PAGE_SIZE, filterCoins, SIDE_FILTERS, type CoinFacts, type SideFilter } from "../model";
import { usePositioningPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.coins;
const isEmpty = (data: PositioningCoins) => data.rows.length === 0;

/** The cohort's own long share of a coin, a whole percent. */
const longShare = (row: CoinFacts) => (row.longShare === null ? null : formatPct(row.longShare, { decimals: 0 }));

function claim(rows: readonly CoinFacts[], total: number): string {
  const lead = rows[0];
  return lead
    ? `${marketText(lead.coin)} leads this view by the cohort's exposure, ${formatUsdFigure(lead.grossNotional)}, among ${formatCount(rows.length)} of ${formatCount(total)} coins held by the top traders, not the market.`
    : "No coin matches the filters.";
}

/**
 * Every coin the cohort holds: long, short, net, the cohort's own long share and the share of the market's open
 * interest it holds on each side, with the wallets on it. A search by name, a net side filter, 20 rows then "Show
 * all". A coin with at least three wallets has a button that opens its hourly history. The two shares of open
 * interest are the cohort's long (short) over the market's whole open interest: not the cohort's own long share.
 */
export function MarketsPanel({ read }: { read: PositioningRead }) {
  const state = usePositioningPanel(read, pick, { isEmpty });
  const [side, setSide] = useState<SideFilter>("all");
  const [query, setQuery] = useState("");
  const coins = read.data?.coins.data ?? null;
  const all = useMemo(() => (coins ? coinFacts(coins) : null), [coins]);
  const summary = useMemo(() => (all ? coinSummary(all) : null), [all]);
  const rows = useMemo(() => (all ? filterCoins(all, side, query) : []), [all, side, query]);
  const desk = useMinWidth(1280);
  // On a phone every column is kept: the table folds what it cannot show into each row.
  const phone = !useMinWidth(761);
  const columns = useMemo<DataTableColumn<CoinFacts>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.grossNotional));
    const all: DataTableColumn<CoinFacts>[] = [
      { id: "market", header: "Market", width: "minmax(88px,.9fr)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      {
        id: "bar",
        header: "",
        width: "minmax(56px,2fr)",
        cell: (row) => (
          <BarCell
            segments={[
              { value: row.longNotional, tone: "native" },
              { value: row.shortNotional, tone: "muted" },
            ]}
            max={max}
          />
        ),
      },
      { id: "gross", header: "Exposure", width: "auto", numeric: true, sortValue: (row) => row.grossNotional, cell: (row) => formatUsdFigure(row.grossNotional) },
      { id: "long", header: "Long", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.longNotional, cell: (row) => formatUsdFigure(row.longNotional) },
      { id: "short", header: "Short", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.shortNotional, cell: (row) => formatUsdFigure(row.shortNotional) },
      { id: "net", header: "Net", width: "auto", numeric: true, sortValue: (row) => row.netNotional, cell: (row) => formatUsdFigure(row.netNotional, { signed: true }) },
      { id: "share", header: "Long share", width: "auto", numeric: true, sortValue: (row) => row.longShare, cell: longShare },
      { id: "longOi", header: "Long of OI", width: "auto", numeric: true, sortValue: (row) => row.longShareOfOi, cell: (row) => formatShareFine(row.longShareOfOi, 1) },
      { id: "shortOi", header: "Short of OI", width: "auto", numeric: true, sortValue: (row) => row.shortShareOfOi, cell: (row) => formatShareFine(row.shortShareOfOi, 1) },
      { id: "longs", header: "Longs", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.longCount, cell: (row) => formatCount(row.longCount) },
      { id: "shorts", header: "Shorts", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.shortCount, cell: (row) => formatCount(row.shortCount) },
      { id: "traders", header: "Wallets", width: "auto", numeric: true, sortValue: (row) => row.traderCount, cell: (row) => formatCount(row.traderCount) },
      // The history button only exists where the hourly table keeps the coin (three wallets or more).
      { id: "history", header: "History", headerHidden: true, width: "28px", captureHide: true, cell: (row) => (row.hasHistory ? <HistoryButton market={row.coin} /> : null) },
    ];
    // Between a phone and 1280 px the counts of long and short wallets give way, so the table fits its panel.
    return desk || phone ? all : all.filter((column) => !["longs", "shorts"].includes(column.id));
  }, [rows, desk, phone]);

  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2 max-[1359px]:justify-start max-[760px]:flex-col max-[760px]:items-stretch">
      <PanelSearch value={query} onChange={setQuery} placeholder="Search coin" />
      <PanelSegment label="Net side" options={SIDE_FILTERS} value={side} onChange={setSide} />
    </div>
  );

  return (
    <Panel
      id="perps-pos-markets"
      title="Long and short"
      suffix="by coin, cohort only"
      control={control}
      controlWraps
      capture={{ filename: "positioning-by-coin", claim: all ? claim(rows, all.length) : undefined }}
      door={doorToTab("Open interest")}
      figures={
        summary && (
          <Figures>
            <Figure label="Coins held" value={formatCount(summary.coins)} sub={`${formatCount(summary.withHistory)} with a history`} />
            <Figure size="sm" label="One wallet only" value={formatCount(summary.oneTrader)} sub="coins" />
            <Figure size="sm" label="Largest" value={summary.largest ? marketText(summary.largest.coin) : ""} sub={summary.largest ? formatUsdFigure(summary.largest.grossNotional) : ""} word />
            <Figure size="sm" label="Ten largest" value={formatPct(summary.top10Share, { decimals: 1, fallback: "" })} sub="of the cohort's exposure" />
          </Figures>
        )
      }
      legend={
        all && (
          <Legend
            items={[
              { label: "Long", tone: "native" },
              { label: "Short", tone: "muted" },
              { label: "Long of OI, Short of OI:" },
              { label: "the cohort's side over the market's open interest" },
              { label: COHORT_NOT_MARKET },
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={560}
      emptyLabel="The cohort holds no coin"
      {...state}
    >
      {all && (
        <DataTable phoneColumns={["market", "gross", "net"]}
          caption="Every coin the cohort of top traders holds, long and short"
          columns={columns}
          rows={rows}
          rowId={(row) => row.coin}
          rowHeight={32}
          defaultSort={{ column: "gross", direction: "desc" }}
          pageSize={COINS_PAGE_SIZE}
          emptyLabel="No coin matches"
          rowTip={(row) => (
            <>
              <TipTitle>{marketText(row.coin)}</TipTitle>
              <TipLine>
                <TipFigure label="Long" value={formatUsdFigure(row.longNotional)} />
                <TipFigure label="Short" value={formatUsdFigure(row.shortNotional)} />
                <TipFigure label="Market OI" value={formatUsdFigure(row.oiUsd)} />
              </TipLine>
              <TipLine>
                <TipFigure label="Longs" value={formatCount(row.longCount)} />
                <TipFigure label="Shorts" value={formatCount(row.shortCount)} />
                <TipFigure label="Of the book" value={formatPct(row.shareOfBook, { decimals: 1, fallback: "" })} />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
