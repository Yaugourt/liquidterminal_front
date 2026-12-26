"use client";

import { useRef, useState } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { dialogStyle, SocleDialog } from "@/components/socle/SocleDialog";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotPairRow } from "@/services/spot";
import { cn } from "@/lib/utils";
import { filterPairs, filtersSet, NO_PAIR_FILTERS, PAIR_SORTS, quoteTotals, VOLUME_FLOORS, type PairFilters, type PairSort, type SortDir } from "../model";

export interface PairOrder {
  by: PairSort;
  dir: SortDir;
}

export interface PairsToolsProps {
  rows: readonly SpotPairRow[];
  filters: PairFilters;
  onFilters: (patch: Partial<PairFilters>) => void;
  order: PairOrder;
  onOrder: (order: PairOrder) => void;
  phone: boolean;
}

const button = "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11 max-[760px]:px-3";

const SORT_OPTIONS = (Object.keys(PAIR_SORTS) as PairSort[]).map((value) => ({ value, label: PAIR_SORTS[value].label }));

/** The search holds a name, not a sentence. */
const SEARCH_MAX = 40;

/** An on/off filter: a switch and its words. */
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={cn(button, "gap-2")}>
      <span aria-hidden className={cn("relative h-3.5 w-6 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-surface-3")}>
        <span className={cn("absolute top-0.5 h-2.5 w-2.5 rounded-full bg-text-primary transition-[left]", on ? "left-3" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

/**
 * The controls of the list of pairs: the search, the quote token, the least volume, the idle and bridged switches and the
 * order. On a phone they are one row, the search and a button that opens the rest in a sheet.
 */
export function PairsTools({ rows, filters, onFilters, order, onOrder, phone }: PairsToolsProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const chosen = filtersSet(filters);

  const search = (
    <PanelSearch value={filters.q} onChange={(q) => onFilters({ q: q.slice(0, SEARCH_MAX) })} placeholder="Search pairs" className={phone ? "min-w-0 flex-1" : undefined} />
  );

  // A count beside an option is what the other filters would list with it.
  const count = (patch: Partial<PairFilters>) => formatCount(filterPairs(rows, { ...filters, ...patch }).length);
  const quotes = quoteTotals(rows);
  const quoteOptions = [{ value: "", label: `All quotes · ${count({ quote: null })}` }, ...quotes.map(({ token }) => ({ value: String(token.index), label: `${token.name} · ${count({ quote: token.index })}` }))];
  const floorOptions = [{ value: "0", label: "Any volume" }, ...VOLUME_FLOORS.map((floor) => ({ value: String(floor), label: `${formatUsdAxis(floor)} or more` }))];

  const selects = (
    <>
      <PanelSelect label="Quote token" className={phone ? "w-full" : "w-[148px]"} options={quoteOptions} value={filters.quote === null ? "" : String(filters.quote)} onChange={(value) => onFilters({ quote: value === "" ? null : Number(value) })} />
      <PanelSelect label="Least volume, 24h" className={phone ? "w-full" : "w-[132px]"} options={floorOptions} value={String(filters.min)} onChange={(value) => onFilters({ min: Number(value) })} />
    </>
  );
  const toggles = (
    <>
      <Toggle label="Show idle pairs" on={filters.idle} onChange={(idle) => onFilters({ idle })} />
      <Toggle label="Bridged only" on={filters.bridged} onChange={(bridged) => onFilters({ bridged })} />
    </>
  );
  const sorting = (
    <>
      <PanelSegment<PairSort> label="Sort the pairs by" options={SORT_OPTIONS} value={order.by} onChange={(by) => by !== order.by && onOrder({ by, dir: PAIR_SORTS[by].dir })} />
      <button type="button" className={button} onClick={() => onOrder({ by: order.by, dir: order.dir === "asc" ? "desc" : "asc" })} aria-label={`Order: ${PAIR_SORTS[order.by].words[order.dir]}. Reverse it`}>
        {PAIR_SORTS[order.by].words[order.dir]}
      </button>
    </>
  );
  const clear: Partial<PairFilters> = { quote: NO_PAIR_FILTERS.quote, min: NO_PAIR_FILTERS.min, idle: NO_PAIR_FILTERS.idle, bridged: NO_PAIR_FILTERS.bridged };

  if (!phone) {
    return (
      <div data-pairs-tools data-capture-hide className="mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {selects}
          {toggles}
          {(chosen > 0 || filters.q !== "") && (
            <button type="button" className={button} onClick={() => onFilters(NO_PAIR_FILTERS)}>
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px] leading-4 text-text-secondary">
          <span>Sort by</span>
          {sorting}
        </div>
      </div>
    );
  }

  return (
    <div data-pairs-tools data-capture-hide className="mb-3 flex items-center gap-2">
      {search}
      <button ref={trigger} type="button" aria-haspopup="dialog" className={button} onClick={() => setOpen(true)}>
        {chosen > 0 ? `Filters · ${chosen}` : "Filters"}
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Filters and order" description="Filter and order the list of pairs." returnFocusTo={trigger}>
        <div className={cn("flex flex-col gap-3 pb-2", dialogStyle.side)}>
          {selects}
          <div className="flex flex-wrap items-center gap-2">{toggles}</div>
          <span className="text-[12px] leading-4 text-text-secondary">Sort by</span>
          <div className="flex flex-wrap items-center gap-2">{sorting}</div>
        </div>
        <div className={dialogStyle.footer}>
          {chosen > 0 && (
            <button type="button" className={dialogStyle.buttonLine} onClick={() => onFilters(clear)}>
              Clear the filters
            </button>
          )}
          <button type="button" className={dialogStyle.buttonPrimary} onClick={() => setOpen(false)}>
            Show results
          </button>
        </div>
      </SocleDialog>
    </div>
  );
}
