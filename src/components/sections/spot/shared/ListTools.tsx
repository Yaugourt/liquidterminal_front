"use client";

import { useRef, useState, type ReactNode } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { dialogStyle, SocleDialog } from "@/components/socle/SocleDialog";
import { cn } from "@/lib/utils";
import type { SortChoice, SortDir } from "./sort";

const button = "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11 max-[760px]:px-3";

/** The search holds a name, not a sentence. */
const SEARCH_MAX = 40;

/** An on/off filter: a switch, its words and, when given, how many rows it would list. */
export function Toggle({ label, count, on, onChange }: { label: string; count?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={cn(button, "gap-2")}>
      <span aria-hidden className={cn("relative h-3.5 w-6 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-surface-3")}>
        <span className={cn("absolute top-0.5 h-2.5 w-2.5 rounded-full bg-text-primary transition-[left]", on ? "left-3" : "left-0.5")} />
      </span>
      {label}
      {count !== undefined && <span className="mono text-text-tertiary">{count}</span>}
    </button>
  );
}

export interface ListOrder<Sort extends string> {
  by: Sort;
  dir: SortDir;
}

export interface ListToolsProps<Sort extends string, T> {
  phone: boolean;
  query: string;
  onQuery: (query: string) => void;
  /** What is searched: "Search pairs". */
  searchLabel: string;
  /** The drop-downs: given the phone's width inside the sheet. */
  selects: ReactNode;
  toggles: ReactNode;
  /** The ways to order the list, and the one in use. */
  sorts: Readonly<Record<Sort, SortChoice<T>>>;
  order: ListOrder<Sort>;
  onOrder: (order: ListOrder<Sort>) => void;
  /** What the order control sorts: "Sort the pairs by". */
  sortLabel: string;
  /** How many filters are set besides the search. */
  chosen: number;
  /** Puts the filters back; the search too when `withQuery`. */
  onClear: (withQuery: boolean) => void;
  /** Said to screen readers when the sheet of a phone opens. */
  description: string;
}

/**
 * The controls above a long list: the search, the filters and the order. On a phone they are one row, the search and a
 * button that opens the rest in a sheet. To move into the kit.
 */
export function ListTools<Sort extends string, T>({ phone, query, onQuery, searchLabel, selects, toggles, sorts, order, onOrder, sortLabel, chosen, onClear, description }: ListToolsProps<Sort, T>) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const sort = sorts[order.by];
  const options = (Object.keys(sorts) as Sort[]).map((value) => ({ value, label: sorts[value].label }));

  const search = <PanelSearch value={query} onChange={(value) => onQuery(value.slice(0, SEARCH_MAX))} placeholder={searchLabel} className={phone ? "min-w-0 flex-1" : undefined} />;
  const sorting = (
    <>
      {/* In the sheet of a phone, a long row of sorts wraps. */}
      <span className="max-[760px]:[&>[role=group]]:flex-wrap">
        <PanelSegment<Sort> label={sortLabel} options={options} value={order.by} onChange={(by) => by !== order.by && onOrder({ by, dir: sorts[by].dir })} />
      </span>
      <button type="button" className={button} onClick={() => onOrder({ by: order.by, dir: order.dir === "asc" ? "desc" : "asc" })} aria-label={`Order: ${sort.words[order.dir]}. Reverse it`}>
        {sort.words[order.dir]}
      </button>
    </>
  );

  if (!phone) {
    return (
      <div data-list-tools data-capture-hide className="mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {selects}
          {toggles}
          {(chosen > 0 || query !== "") && (
            <button type="button" className={button} onClick={() => onClear(true)}>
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
    <div data-list-tools data-capture-hide className="mb-3 flex items-center gap-2">
      {search}
      <button ref={trigger} type="button" aria-haspopup="dialog" className={button} onClick={() => setOpen(true)}>
        {chosen > 0 ? `Filters · ${chosen}` : "Filters"}
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Filters and order" description={description} returnFocusTo={trigger}>
        <div className={cn("flex flex-col gap-3 pb-2", dialogStyle.side)}>
          {selects}
          <div className="flex flex-wrap items-center gap-2">{toggles}</div>
          <span className="text-[12px] leading-4 text-text-secondary">Sort by</span>
          <div className="flex flex-wrap items-center gap-2">{sorting}</div>
        </div>
        <div className={dialogStyle.footer}>
          {chosen > 0 && (
            <button type="button" className={dialogStyle.buttonLine} onClick={() => onClear(false)}>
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
