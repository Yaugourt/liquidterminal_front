"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { formatCount, formatMarketPrice } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";
import { categoryLabel, marketText } from "../../shared/labels";
import { MarketTip } from "../../shared/MarketTip";
import { marketColumns } from "../../shared/market-columns";
import { useMinWidth } from "../../shared/useMinWidth";
import { filterChoices, filterMarkets, NO_FILTERS, type Scope, type TableFilters } from "../model";
import { oldestOf, useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 50;
/** The Category column needs room: under this width it leaves the table (the Category filter stays). */
const CATEGORY_COLUMN_MIN_WIDTH = 1280;

const SCOPES = [
  { value: "all", label: "All" },
  { value: "native", label: "Native" },
  { value: "hip3", label: "HIP-3" },
] as const;

function claim(rows: readonly MarketRow[], total: number): string {
  const lead = rows[0];
  return lead ? `${marketText(lead.id)} leads this view by 24-hour volume, among ${formatCount(rows.length)} of ${formatCount(total)} markets.` : "No market matches the filters.";
}

/** The alert on the price of a market: the bell is drawn for the markets the backend can alert on (native ones today), nothing for the others. */
function priceAlert(row: MarketRow) {
  return {
    type: "price_cross" as const,
    params: { coin: row.id, level: row.markPx },
    label: `Alert on the price of ${marketText(row.id)}`,
    reference: row.markPx === null ? undefined : { label: "Mark price now", value: formatMarketPrice(row.markPx) },
  };
}

/**
 * The full table of every tradable perpetual: the heart of the tab. A sort on every column, a search by
 * name, the perimeter (All, Native, HIP-3, one DEX) and the category filter in the head, 50 rows then
 * "Show all", and the figures that have no column in the tip of a row.
 */
export function AllMarketsPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => oldestOf(data.readAt, data.capsReadAt, data.categoriesReadAt) });
  const [filters, setFilters] = useState<TableFilters>(NO_FILTERS);
  const wide = useMinWidth(CATEGORY_COLUMN_MIN_WIDTH);
  const data = read.data;
  const capsRead = data?.capsReadAt != null;
  const categoriesRead = data?.categoriesReadAt != null;

  const rows = useMemo(() => (data ? filterMarkets(data.rows, filters) : []), [data, filters]);
  const choices = useMemo(() => (data ? filterChoices(data.rows) : { dexes: [], categories: [] }), [data]);
  const columns = useMemo<DataTableColumn<MarketRow>[]>(() => {
    const base = marketColumns({ measure: "volume", rows, cap: capsRead, showAtCap: true }).map((column) =>
      // The Capture holds 8 columns: the bar gives way to the maximum leverage, which says more.
      column.id === "bar" ? { ...column, captureHide: true } : column.id === "leverage" ? { ...column, captureHide: false } : column
    );
    if (!categoriesRead || !wide) return base;
    return [
      ...base,
      { id: "category", header: "Category", width: "minmax(84px,.7fr)", sortValue: (m) => categoryLabel(m.category ?? "other"), cell: (m) => categoryLabel(m.category ?? "other") },
    ];
  }, [rows, capsRead, categoriesRead, wide]);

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
      <PanelSelect
        label="Category"
        value={filters.category}
        disabled={!categoriesRead}
        onChange={(category) => set({ category })}
        options={[{ value: "", label: "All categories" }, ...(categoriesRead ? choices.categories.map((category) => ({ value: category.value, label: `${category.label} · ${category.markets}` })) : [])]}
      />
    </div>
  );

  return (
    <Panel
      id="perps-markets-all"
      title="All perpetuals"
      suffix="24h"
      control={control}
      controlWraps
      capture={{ filename: "all-perpetuals", claim: data ? claim(rows, data.rows.length) : undefined }}
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, ...(capsRead ? [{ label: "Cap used: HIP-3 markets" }] : [])]} />}
      skeletonSize={10}
      reserveHeight={560}
      emptyLabel="No market"
      {...state}
    >
      {data && (
        <DataTable phoneColumns={["market", "first", "change"]}
          caption="Every tradable perpetual market"
          columns={columns}
          rows={rows}
          rowId={(m) => m.id}
          rowHeight={32}
          defaultSort={{ column: "first", direction: "desc" }}
          pageSize={PAGE_SIZE}
          emptyLabel="No market matches"
          rowTip={(m) => <MarketTip row={m} tab="markets" />}
          rowBell={priceAlert}
        />
      )}
    </Panel>
  );
}
