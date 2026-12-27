"use client";

import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { SocleDialog, dialogStyle } from "@/components/socle/SocleDialog";
import { formatCount, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { cn } from "@/lib/utils";
import type { LiquidityBandBp, PerpsLiquidity } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { useMinWidth } from "../../shared/useMinWidth";
import { NoData } from "../../shared/checkup/NoData";
import { costCell, DepthBar, depthCell, imbalanceCell, spreadCell, StaleTag } from "../cells";
import {
  BAND_OPTIONS,
  bandOf,
  bpText,
  bookWords,
  costOf,
  COST_SIZES,
  costSize,
  depthReading,
  depthText,
  inPerimeter,
  marketsOf,
  matchesQuery,
  noCostAnywhere,
  PERIMETERS,
  PHONE_CARDS,
  pricedMarkets,
  SORT_OPTIONS,
  sortCards,
  type CostSize,
  type LiquidityMarket,
  type Perimeter,
  type SortKey,
} from "../model";
import { PhoneFold, useIsPhone } from "../../shared/checkup/PhoneFold";
import { useLiquidityPanel, type LiquidityRead } from "../useLiquidityPanel";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 50;
/** The bar and the Book columns need room: under this width they leave the table. */
const ROOMY_MIN_WIDTH = 1280;

/** What the visitor chose on the table: the filters and the band. Owned by the page's section so a phone fold keeps them. */
export interface MarketFilters {
  query: string;
  perimeter: Perimeter;
  band: LiquidityBandBp;
  sort: SortKey;
  size: CostSize;
}

export const DEFAULT_FILTERS: MarketFilters = { query: "", perimeter: "all", band: 50, sort: "depth", size: "usd100k" };

const pick = (answer: PerpsLiquidity) => answer.rows;
const isEmpty = (data: { rows: readonly unknown[] }) => data.rows.length === 0;

/** The tip of a row: the mid, the three bands with each side's range, the order cost and when the books were read. */
function MarketTip({ market }: { market: LiquidityMarket }) {
  const { row } = market;
  return (
    <>
      <TipTitle>{marketText(market.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Mid" value={row.midPx === null ? "none" : formatMarketPrice(row.midPx)} />
        <TipFigure label="Read" value={formatReadTime(row.readAt, "stamp")} />
        <TipFigure label="Books" value={formatCount(row.calls)} />
      </TipLine>
      {([10, 50, 100] as const).map((bp) => {
        const band = bandOf(market, bp);
        const side = (usd: number | null, upper: number | null) => (usd === null ? "none" : upper !== null && upper > usd * 1.005 ? `${formatUsdFigure(usd)} to ${formatUsdFigure(upper)}` : formatUsdFigure(usd));
        return (
          <TipLine key={bp}>
            <TipFigure label={`${bp} bp bid`} value={side(band.bid.usd, band.bid.upperUsd)} />
            <TipFigure label="ask" value={side(band.ask.usd, band.ask.upperUsd)} />
            <TipFigure label="" value={bookWords(band)} />
          </TipLine>
        );
      })}
      {market.cost?.costBps && (
        <TipLine>
          {COST_SIZES.map((size) => (
            <TipFigure key={size.value} label={`Cost ${size.label}`} value={`${bpText(costOf(market, size.value))} bp`} />
          ))}
        </TipLine>
      )}
    </>
  );
}

/** A market as a card on a phone: its name, and three figures. A depth given as a range takes a line of its own: it is wider than a third of the card. */
function MarketCard({ market, band, size }: { market: LiquidityMarket; band: LiquidityBandBp; size: CostSize }) {
  const ranged = depthReading(bandOf(market, band))?.wide === true;
  const figure = (label: string, value: ReactNode, className?: string) => (
    <div className={cn("min-w-0", className)}>
      <span className="block text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className="mono block whitespace-nowrap text-[15px] font-medium leading-6">{value}</b>
    </div>
  );
  return (
    <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
      <div className="flex items-center">
        <MarketName id={market.id} href={marketHref(market.id)} />
        {market.row.stale && <StaleTag />}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-x-3">
        {figure("Spread · bp", spreadCell(market))}
        {figure(`Depth ${band} bp`, depthCell(market, band), ranged ? "order-last col-span-3 mt-1" : undefined)}
        {figure(`Cost ${costSize(size).label} · bp`, costCell(market, size))}
      </div>
    </li>
  );
}

/** The filters as a sheet on a phone: one row of search and a button that opens it. */
function FiltersSheet({ filters, onChange, open, onOpenChange, returnFocusTo }: { filters: MarketFilters; onChange: (change: Partial<MarketFilters>) => void; open: boolean; onOpenChange: (open: boolean) => void; returnFocusTo: RefObject<HTMLElement | null> }) {
  const field = (label: string, control: ReactNode) => (
    <div className={dialogStyle.field}>
      <span className={dialogStyle.fieldLabel}>{label}</span>
      {control}
    </div>
  );
  return (
    <SocleDialog open={open} onOpenChange={onOpenChange} title="Filters" description="Choose which markets the list shows and how it is ordered." returnFocusTo={returnFocusTo}>
      <div className={`${dialogStyle.side} grid gap-4 pb-4`}>
        {field("Markets", <PanelSegment label="Markets" options={PERIMETERS} value={filters.perimeter} onChange={(perimeter: Perimeter) => onChange({ perimeter })} />)}
        {field("Depth within", <PanelSegment label="Depth band" options={BAND_OPTIONS} value={String(filters.band)} onChange={(value) => onChange({ band: Number(value) as LiquidityBandBp })} />)}
        {field("Order by", <PanelSegment label="Order by" options={SORT_OPTIONS} value={filters.sort} onChange={(sort: SortKey) => onChange({ sort })} />)}
        {field("Order size for the cost", <PanelSegment label="Order size" options={COST_SIZES.map((entry) => ({ value: entry.value, label: entry.label }))} value={filters.size} onChange={(size: CostSize) => onChange({ size })} />)}
      </div>
      <div className={dialogStyle.footer}>
        <button type="button" className={dialogStyle.buttonPrimary} onClick={() => onOpenChange(false)}>
          Show markets
        </button>
      </div>
    </SocleDialog>
  );
}

/** The phone's list: at most ten cards of three figures, then "See all", which opens the whole list in a sheet. */
function PhoneList({ markets, filters, onFilters }: { markets: readonly LiquidityMarket[]; filters: MarketFilters; onFilters: (change: Partial<MarketFilters>) => void }) {
  const [sheet, setSheet] = useState(false);
  const [all, setAll] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const allButton = useRef<HTMLButtonElement>(null);
  const sorted = useMemo(() => sortCards(markets, filters.sort, filters.band, filters.size), [markets, filters.sort, filters.band, filters.size]);
  const cards = (list: readonly LiquidityMarket[]) => (
    <ul>
      {list.map((market) => (
        <MarketCard key={market.id} market={market} band={filters.band} size={filters.size} />
      ))}
    </ul>
  );
  return (
    <div className="-mx-4">
      <div className="flex gap-2 px-4 pb-3">
        <PanelSearch value={filters.query} onChange={(query) => onFilters({ query })} placeholder="Search market" className="min-w-0 flex-1" />
        <button ref={filterButton} type="button" aria-haspopup="dialog" onClick={() => setSheet(true)} className="focus-ring inline-flex h-11 shrink-0 items-center rounded-control border border-border-subtle bg-surface-2 px-3 text-[13px] font-medium">
          Filters
        </button>
      </div>
      {sorted.length === 0 ? <p className="px-4 py-6 text-center text-text-secondary">No market matches</p> : cards(sorted.slice(0, PHONE_CARDS))}
      {sorted.length > PHONE_CARDS && (
        <div className="flex items-center gap-3 border-t border-border-subtle px-4 pt-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">{`Showing ${formatCount(PHONE_CARDS)} of ${formatCount(sorted.length)}`}</span>
          <button ref={allButton} type="button" aria-haspopup="dialog" onClick={() => setAll(true)} className="focus-ring ml-auto inline-flex h-11 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-primary">
            {`See all ${formatCount(sorted.length)}`}
          </button>
        </div>
      )}
      <FiltersSheet filters={filters} onChange={onFilters} open={sheet} onOpenChange={setSheet} returnFocusTo={filterButton} />
      <SocleDialog open={all} onOpenChange={setAll} title="Liquidity by market" description="Every market of the list with its spread, depth and order cost." returnFocusTo={allButton}>
        <div className="pb-4">{cards(sorted)}</div>
      </SocleDialog>
    </div>
  );
}

/**
 * The table of every market with a book read: spread, depth within one band (10, 50 or 100 bp, both sides, as a lower
 * bound or a range where a book is aggregated), imbalance, the order cost of $10K, $100K and $1M (a dash with its
 * reason where it is not read; the three columns fold away when no market of the list has one) and the kind of book
 * the depth was read from. A tip gives the three bands, side by side. On a phone it is at most ten cards and a sheet.
 */
function MarketsTable({ read, filters, onFilters }: { read: LiquidityRead; filters: MarketFilters; onFilters: (change: Partial<MarketFilters>) => void }) {
  const state = useLiquidityPanel(read, pick, { isEmpty });
  const phone = useIsPhone();
  const roomy = useMinWidth(ROOMY_MIN_WIDTH);
  const answer = read.data;
  const rows = answer?.rows.data ?? null;
  const all = useMemo(() => (rows ? marketsOf(rows, answer?.cost.data ?? null) : null), [rows, answer]);
  const listed = useMemo(() => (all ? all.filter((market) => inPerimeter(market, filters.perimeter) && matchesQuery(market, filters.query)) : []), [all, filters.perimeter, filters.query]);
  const { band } = filters;
  const noCost = noCostAnywhere(listed);
  const columns = useMemo<DataTableColumn<LiquidityMarket>[]>(() => {
    const max = Math.max(1, ...listed.map((market) => bandOf(market, band).totalUsd ?? 0));
    const base: DataTableColumn<LiquidityMarket>[] = [
      { id: "market", header: "Market", width: "minmax(116px,1.2fr)", sortValue: (m) => marketText(m.id), cell: (m) => (<><MarketName id={m.id} href={marketHref(m.id)} />{m.row.stale && <StaleTag />}</>) },
    ];
    if (roomy) base.push({ id: "bar", header: "", width: "minmax(48px,1.4fr)", captureHide: true, cell: (m) => <DepthBar value={bandOf(m, band).totalUsd} max={max} tone={m.dex === null ? "native" : "hip3"} /> });
    base.push(
      { id: "spread", header: "Spread · bp", width: "auto", numeric: true, firstDirection: "asc", sortValue: (m) => m.row.spreadBp, cell: spreadCell },
      { id: "depth", header: `Depth ${band} bp`, width: "minmax(132px,auto)", numeric: true, sortValue: (m) => bandOf(m, band).totalUsd, cell: (m) => depthCell(m, band) },
      { id: "imbalance", header: "Imbalance", width: "auto", numeric: true, sortValue: (m) => bandOf(m, band).imbalance, cell: (m) => imbalanceCell(m, band) }
    );
    if (!noCost) {
      for (const size of COST_SIZES) base.push({ id: size.value, header: `Cost ${size.label}`, width: "auto", numeric: true, firstDirection: "asc", sortValue: (m) => costOf(m, size.value), cell: (m) => costCell(m, size.value) });
    }
    if (roomy) base.push({ id: "book", header: "Book", width: "auto", numeric: true, captureHide: true, cell: (m) => (m.row.bands[band].bid.book === null ? <NoData reason="No book read reaches this band" /> : depthReading(m.row.bands[band])?.exact ? "Exact" : "Buckets") });
    return base;
  }, [listed, band, roomy, noCost]);

  const priced = all ? pricedMarkets(all).length : 0;
  const sortedFirst = useMemo(() => sortCards(listed, "depth", band, filters.size)[0], [listed, band, filters.size]);
  const claim = all && sortedFirst && bandOf(sortedFirst, band).totalUsd !== null ? `${marketText(sortedFirst.id)} is the deepest of ${formatCount(listed.length)} markets within ${band} bp, with ${depthText(depthReading(bandOf(sortedFirst, band))!)} resting on both sides.` : undefined;
  const staleCount = all?.filter((market) => market.row.stale).length ?? 0;

  const control = phone ? undefined : (
    <div className="flex flex-wrap items-center justify-end gap-2 max-[1359px]:justify-start">
      <PanelSearch value={filters.query} onChange={(query) => onFilters({ query })} placeholder="Search market" />
      <PanelSegment label="Markets" options={PERIMETERS} value={filters.perimeter} onChange={(perimeter: Perimeter) => onFilters({ perimeter })} />
      <PanelSegment label="Depth band" options={BAND_OPTIONS} value={String(band)} onChange={(value) => onFilters({ band: Number(value) as LiquidityBandBp })} />
    </div>
  );

  return (
    <Panel
      id="perps-lq-markets"
      title="Liquidity by market"
      suffix={all ? `${formatCount(listed.length)} of ${formatCount(all.length)} markets` : undefined}
      control={control}
      controlWraps
      capture={phone ? false : { filename: "liquidity-by-market", claim }}
      legend={
        all && (
          <>
            {roomy && <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />}
            <Legend items={[{ label: "Depth is both sides; ≥ at least, a range where the books leave a wide gap" }, { label: noCost ? "Order cost is not read for these markets" : `Cost is the mean of a buy and a sell, read for ${formatCount(priced)} markets` }]} />
            {staleCount > 0 && <Legend items={[{ label: `${formatCount(staleCount)} markets are stale: their read is older than expected` }]} />}
          </>
        )
      }
      skeletonSize={10}
      reserveHeight={phone ? 240 : 560}
      emptyLabel="No market has a read yet"
      {...state}
    >
      {all &&
        (phone ? (
          <PhoneList markets={listed} filters={filters} onFilters={onFilters} />
        ) : (
          <DataTable
            caption="Every market with a book read, by spread, depth and order cost"
            columns={columns}
            rows={listed}
            rowId={(m) => m.id}
            rowHeight={32}
            defaultSort={{ column: "depth", direction: "desc" }}
            pageSize={PAGE_SIZE}
            captureRows={10}
            emptyLabel="No market matches"
            isDimmed={(m) => m.row.stale}
            rowTip={(m) => <MarketTip market={m} />}
          />
        ))}
    </Panel>
  );
}

/** The table panel, folded on its header on a phone. */
export function MarketsSection({ read, filters, onFilters }: { read: LiquidityRead; filters: MarketFilters; onFilters: (change: Partial<MarketFilters>) => void }) {
  const rows = read.data?.rows.data ?? null;
  const summary = rows ? `${formatCount(rows.withRead)} markets, spread, depth and order cost` : "Spread, depth and order cost of every market";
  return (
    <PhoneFold title="Liquidity by market" summary={summary}>
      <MarketsTable read={read} filters={filters} onFilters={onFilters} />
    </PhoneFold>
  );
}
