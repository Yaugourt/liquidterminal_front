"use client";

import { useRef, useState } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { dialogStyle, SocleDialog } from "@/components/socle/SocleDialog";
import { cn } from "@/lib/utils";
import { HIP4_MARKET_SORT_DIR, HIP4_SEARCH_MAX, type Hip4MarketSize, type Hip4MarketSort, type Hip4MarketsQuery, type Hip4MarketsTable } from "@/services/hip4";
import { directionText } from "../labels";
import { filtersSet, NO_FILTERS } from "../model";
import { FILTER_NAMES, filterChoices, SIZE_CHOICES, SORT_CHOICES, type FilterName } from "../table";

export interface MarketsToolsProps {
  query: Hip4MarketsQuery;
  /** A change of filter, order or size: the list goes back to its first page. */
  onQuery: (patch: Partial<Hip4MarketsQuery>) => void;
  /** What is typed in the search field; the query follows it after a pause. */
  text: string;
  onText: (text: string) => void;
  onClear: () => void;
  /** The counts of any answer (the names of the options) and of the answer to this query (their counts). */
  names: Hip4MarketsTable["counts"] | null;
  counts: Hip4MarketsTable["counts"] | null;
  /** True when a market awaits its result: with none, a filter on the state has nothing to say. */
  anyAwaiting: boolean;
  phone: boolean;
}

/** The widths of the selects are fixed: the counts come and go with each read, and the row must not move under them. */
const SELECT_WIDTH: Readonly<Record<FilterName, string>> = { category: "w-[172px]", deployer: "w-[164px]", status: "w-[208px]" };

const button = "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11 max-[760px]:px-3";

const NO_FILTERS_BUT_SEARCH: Partial<Hip4MarketsQuery> = { category: NO_FILTERS.category, deployer: NO_FILTERS.deployer, status: NO_FILTERS.status };

/**
 * The controls of the list: the search, three filters and the order. On a phone they are one row, the search and a
 * button that opens the rest in a sheet.
 */
export function MarketsTools({ query, onQuery, text, onText, onClear, names, counts, anyAwaiting, phone }: MarketsToolsProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const set = filtersSet(query);
  const chosen = filtersSet({ ...query, q: null });

  const search = (
    // The field stops at the route's longest search rather than sending one it would refuse.
    <PanelSearch value={text} onChange={(value) => onText(value.slice(0, HIP4_SEARCH_MAX))} placeholder="Search titles" className={phone ? "min-w-0 flex-1" : undefined} />
  );
  const selects = FILTER_NAMES.filter(({ name }) => name !== "status" || anyAwaiting || query.status !== null).map(({ name, label }) => (
    <PanelSelect
      key={name}
      label={label}
      className={phone ? "w-full" : SELECT_WIDTH[name]}
      options={filterChoices(name, names, counts, query[name])}
      value={query[name] ?? ""}
      onChange={(value) => onQuery({ [name]: value === "" ? null : value })}
    />
  ));
  const order = (
    <>
      {/* Another measure starts in its own direction: the most contracts, the soonest close, A to Z. */}
      <PanelSegment<Hip4MarketSort> label="Sort by" options={SORT_CHOICES} value={query.sort} onChange={(sort) => sort !== query.sort && onQuery({ sort, dir: HIP4_MARKET_SORT_DIR[sort] })} />
      <button type="button" className={button} onClick={() => onQuery({ dir: query.dir === "desc" ? "asc" : "desc" })} aria-label={`Order: ${directionText(query.sort, query.dir)}. Reverse it`}>
        {directionText(query.sort, query.dir)}
      </button>
    </>
  );
  const size = <PanelSegment label="Rows per page" options={SIZE_CHOICES} value={`${query.size}` as `${Hip4MarketSize}`} onChange={(value) => onQuery({ size: Number(value) as Hip4MarketSize })} />;

  if (!phone) {
    return (
      <div data-markets-tools data-capture-hide className="mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {selects}
          {set > 0 && (
            <button type="button" className={button} onClick={onClear}>
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px] leading-4 text-text-secondary">
          <span>Sort by</span>
          {order}
          <span className="ml-auto">Rows</span>
          {size}
        </div>
      </div>
    );
  }

  return (
    <div data-markets-tools data-capture-hide className="mb-3 flex items-center gap-2">
      {search}
      <button ref={trigger} type="button" aria-haspopup="dialog" className={button} onClick={() => setOpen(true)}>
        {chosen > 0 ? `Filters · ${chosen}` : "Filters"}
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Filters and order" description="Filter and order the list of markets." returnFocusTo={trigger}>
        <div className={cn("flex flex-col gap-3 pb-2", dialogStyle.side)}>
          {selects}
          <span className="text-[12px] leading-4 text-text-secondary">Sort by</span>
          <div className="flex flex-wrap items-center gap-2">{order}</div>
          <span className="text-[12px] leading-4 text-text-secondary">Rows per page</span>
          <div>{size}</div>
        </div>
        <div className={dialogStyle.footer}>
          {chosen > 0 && (
            <button type="button" className={dialogStyle.buttonLine} onClick={() => onQuery(NO_FILTERS_BUT_SEARCH)}>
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
