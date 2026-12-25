"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatRatio, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiMarketRow, OiMarkets, PerpsOi } from "@/services/perps";
import { capUsedCell, changeCell } from "../../shared/cells";
import { HistoryButton } from "../../shared/history/MarketHistory";
import { categoryLabel, marketHref, marketText } from "../../shared/labels";
import { filterChoices, filterMarkets, NO_FILTERS, type Scope, type TableFilters } from "../../shared/market-filters";
import { useMinWidth } from "../../shared/useMinWidth";
import { CAP_FILTERS, filterByCap, hasHistory, marketsWithHistory, SCOPES, type CapFilter } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 50;
/** The Category and 1 hour columns need room: under this width they leave the table (the Category filter stays). */
const WIDE_MIN_WIDTH = 1280;

const pick = (answer: PerpsOi) => answer.markets;
const isEmpty = (data: OiMarkets) => data.rows.length === 0;

/** The change over a window, empty for a market the hourly table has no history for: never 0. */
const changeOf = (value: number | null) => changeCell(value);

function MarketTip({ row }: { row: OiMarketRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />
        <TipFigure label="Volume 24h" value={formatUsdFigure(row.volume24hUsd)} />
      </TipLine>
      <TipLine>
        {row.capUsd !== null && <TipFigure label="Cap" value={formatUsdFigure(row.capUsd)} />}
        {row.chg1h !== null && <TipFigure label="1h" value={formatPct(row.chg1h, { signed: true, decimals: 2 })} />}
        {row.chg7d !== null && <TipFigure label="7d" value={formatPct(row.chg7d, { signed: true, decimals: 2 })} />}
      </TipLine>
    </>
  );
}

function claim(rows: readonly OiMarketRow[], total: number): string {
  const lead = rows[0];
  return lead ? `${marketText(lead.id)} leads this view by open interest, ${formatUsdFigure(lead.oiUsd)}, among ${formatCount(rows.length)} of ${formatCount(total)} markets.` : "No market matches the filters.";
}

/**
 * The full table of every tradable perpetual by open interest: a sort on every column, a search by name, the
 * perimeter, the DEX, the category and the cap filter, 50 rows then "Show all". The changes exist for the markets the
 * hourly table has a history for only (the largest ones): every other market has an empty cell, and the legend says
 * how many have one. There is no bell: the alert on a cap is planned, not available.
 */
export function MarketsPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const [filters, setFilters] = useState<TableFilters>(NO_FILTERS);
  const [capFilter, setCapFilter] = useState<CapFilter>("any");
  const wide = useMinWidth(WIDE_MIN_WIDTH);
  const all = read.data?.markets.data?.rows ?? null;

  const rows = useMemo(() => (all ? filterByCap(filterMarkets(all, filters), capFilter) : []), [all, filters, capFilter]);
  const choices = useMemo(() => (all ? filterChoices(all) : { dexes: [], categories: [] }), [all]);
  const withHistory = useMemo(() => (all ? marketsWithHistory(all) : 0), [all]);
  const columns = useMemo<DataTableColumn<OiMarketRow>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.oiUsd ?? 0));
    const base: DataTableColumn<OiMarketRow>[] = [
      { id: "market", header: "Market", width: "minmax(104px,1.1fr)", sortValue: (m) => marketText(m.id), cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
      { id: "bar", header: "", width: "minmax(56px,2fr)", captureHide: true, cell: (m) => <BarCell segments={[{ value: m.oiUsd ?? 0, tone: m.dex === null ? "native" : "hip3" }]} max={max} /> },
      { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (m) => m.oiUsd, cell: (m) => formatUsdFigure(m.oiUsd) },
      { id: "share", header: "Share", width: "auto", numeric: true, sortValue: (m) => m.share, cell: (m) => formatShareFine(m.share, 1) },
      { id: "volume", header: "24h volume", width: "auto", numeric: true, sortValue: (m) => m.volume24hUsd, cell: (m) => formatUsdFigure(m.volume24hUsd) },
      { id: "turnover", header: "Volume / OI", width: "auto", numeric: true, sortValue: (m) => m.volumeOverOi, cell: (m) => formatRatio(m.volumeOverOi) },
    ];
    if (wide) base.push({ id: "chg1h", header: "OI 1h", absent: "No history kept for this market yet", width: "auto", numeric: true, captureHide: true, sortValue: (m) => m.chg1h, cell: (m) => changeOf(m.chg1h) });
    base.push(
      { id: "chg24h", header: "OI 24h", absent: "No history kept for this market yet", width: "auto", numeric: true, sortValue: (m) => m.chg24h, cell: (m) => changeOf(m.chg24h) },
      { id: "chg7d", header: "OI 7d", absent: "No history kept for this market yet", width: "auto", numeric: true, captureHide: true, sortValue: (m) => m.chg7d, cell: (m) => changeOf(m.chg7d) },
      // A HIP-3 market shows how much of its cap in dollars it uses; a native market only says "At cap" when Hyperliquid lists it there.
      { id: "capUsed", header: "Cap used", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, sortValue: (m) => (m.atCap === true ? 100 : m.capUsedPct), cell: (m) => capUsedCell(m.atCap, m.capUsedPct) },
      { id: "cap", header: "Cap", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "auto", numeric: true, captureHide: true, sortValue: (m) => m.capUsd, cell: (m) => formatUsdFigure(m.capUsd) }
    );
    if (wide) base.push({ id: "category", header: "Category", width: "minmax(84px,.7fr)", captureHide: true, sortValue: (m) => categoryLabel(m.category ?? "other"), cell: (m) => categoryLabel(m.category ?? "other") });
    // The history button only exists where there is a history to open: a market with no row in the hourly table has nothing to show.
    base.push({ id: "history", header: "History", headerHidden: true, width: "28px", captureHide: true, cell: (m) => (hasHistory(m) ? <HistoryButton market={m.id} /> : null) });
    return base;
  }, [rows, wide]);

  const set = (change: Partial<TableFilters>) => setFilters((current) => ({ ...current, ...change }));
  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2 max-[1359px]:justify-start max-[760px]:flex-col max-[760px]:items-stretch">
      <PanelSearch value={filters.query} onChange={(query) => set({ query })} placeholder="Search market" />
      <PanelSegment label="Perimeter" options={SCOPES} value={filters.scope} onChange={(scope: Scope) => set(scope === "native" ? { scope, dex: "" } : { scope })} />
      <PanelSelect
        label="DEX"
        value={filters.dex}
        disabled={filters.scope === "native"}
        onChange={(dex) => set({ dex })}
        options={[{ value: "", label: "All DEXs" }, ...choices.dexes.map((dex) => ({ value: dex.value, label: `${dex.label} · ${dex.markets}` }))]}
      />
      <PanelSelect label="Category" value={filters.category} onChange={(category) => set({ category })} options={[{ value: "", label: "All categories" }, ...choices.categories.map((category) => ({ value: category.value, label: `${category.label} · ${category.markets}` }))]} />
      <PanelSelect label="Cap" value={capFilter} onChange={(value) => setCapFilter(value as CapFilter)} options={CAP_FILTERS} />
    </div>
  );

  return (
    <Panel
      id="perps-oi-markets"
      title="Open interest by market"
      control={control}
      controlWraps
      capture={{ filename: "open-interest-by-market", claim: all ? claim(rows, all.length) : undefined }}
      legend={
        all && (
          <Legend
            items={[
              { label: "Native", tone: "native" },
              { label: "HIP-3", tone: "hip3" },
              { label: "Cap used: HIP-3 markets" },
              { label: `Changes: ${formatCount(withHistory)} of ${formatCount(all.length)} markets that have a history` },
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={560}
      emptyLabel="No market"
      {...state}
    >
      {all && (
        <DataTable phoneColumns={["market", "oi", "share"]}
          caption="Every tradable perpetual market by open interest"
          columns={columns}
          rows={rows}
          rowId={(m) => m.id}
          rowHeight={32}
          defaultSort={{ column: "oi", direction: "desc" }}
          pageSize={PAGE_SIZE}
          emptyLabel="No market matches"
          rowTip={(m) => <MarketTip row={m} />}
        />
      )}
    </Panel>
  );
}
