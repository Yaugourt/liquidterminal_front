"use client";

import { useRef, useState } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { dialogStyle, SocleDialog } from "@/components/socle/SocleDialog";
import { cn } from "@/lib/utils";
import { HIP4_SEARCH_MAX, type Hip4SettledQuery, type Hip4SettledSize, type Hip4SettledSort, type Hip4SettledTable } from "@/services/hip4";
import { directionText } from "../labels";
import { filtersSet, NO_FILTERS } from "../model";
import { FILTER_NAMES, filterChoices, SIZE_CHOICES, SORT_CHOICES, type FilterName } from "../table";

export interface SettledToolsProps {
  query: Hip4SettledQuery;
  /** A change of filter, order or size: the list goes back to its first page. */
  onQuery: (patch: Partial<Hip4SettledQuery>) => void;
  /** What is typed in the search field; the query follows it after a pause. */
  text: string;
  onText: (text: string) => void;
  onClear: () => void;
  /** The counts of any answer (the names of the options) and of the answer to this query (their counts). */
  names: Hip4SettledTable["counts"] | null;
  counts: Hip4SettledTable["counts"] | null;
  phone: boolean;
}

/** The widths of the selects are fixed: the counts come and go with each read, and the row must not move under them. */
const SELECT_WIDTH: Readonly<Record<FilterName, string>> = { category: "w-[172px]", deployer: "w-[164px]", result: "w-[140px]", detail: "w-[176px]" };

const button = "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11 max-[760px]:px-3";

/**
 * The controls of the list: the search, four filters and the order. On a phone they are one row, the search and a button
 * that opens the rest in a sheet.
 */
export function SettledTools({ query, onQuery, text, onText, onClear, names, counts, phone }: SettledToolsProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const set = filtersSet(query);
  const chosen = filtersSet({ ...query, q: null });

  const search = (
    // The field stops at the route's longest search rather than sending one it would refuse.
    <PanelSearch value={text} onChange={(value) => onText(value.slice(0, HIP4_SEARCH_MAX))} placeholder="Search titles" className={phone ? "min-w-0 flex-1" : undefined} />
  );
  const selects = FILTER_NAMES.map(({ name, label }) => (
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
      <PanelSegment<Hip4SettledSort> label="Sort by" options={SORT_CHOICES} value={query.sort} onChange={(sort) => onQuery({ sort })} />
      <button type="button" className={button} onClick={() => onQuery({ dir: query.dir === "desc" ? "asc" : "desc" })} aria-label={`Order: ${directionText(query.sort, query.dir)}. Reverse it`}>
        {directionText(query.sort, query.dir)}
      </button>
    </>
  );
  const size = <PanelSegment label="Rows per page" options={SIZE_CHOICES} value={`${query.size}` as `${Hip4SettledSize}`} onChange={(value) => onQuery({ size: Number(value) as Hip4SettledSize })} />;
  const clear = set > 0 && (
    <button type="button" className={button} onClick={onClear}>
      Clear
    </button>
  );

  if (!phone) {
    return (
      <div data-settled-tools data-capture-hide className="mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {selects}
          {clear}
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
    <div data-settled-tools data-capture-hide className="mb-3 flex items-center gap-2">
      {search}
      <button ref={trigger} type="button" aria-haspopup="dialog" className={button} onClick={() => setOpen(true)}>
        {chosen > 0 ? `Filters · ${chosen}` : "Filters"}
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Filters and order" description="Filter and order the list of settled markets." returnFocusTo={trigger}>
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

const NO_FILTERS_BUT_SEARCH: Partial<Hip4SettledQuery> = { category: NO_FILTERS.category, deployer: NO_FILTERS.deployer, result: NO_FILTERS.result, detail: NO_FILTERS.detail };
