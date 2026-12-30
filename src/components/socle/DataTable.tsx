"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { AlertBell } from "./AlertBell";
import type { AlertPreset } from "./alerts/registry";
import { SortIcon } from "./panel-icons";
import { RowTipCard, useRowTip } from "./RowTip";

/** Rows a table shows on a phone before "Show all". */
const PHONE_PAGE_SIZE = 10;
const PHONE_QUERY = "(max-width: 760px)";

/** True on a phone (760 px and under, as everywhere in the kit). The server render says desktop. */
function useIsPhoneWidth(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false
  );
}

export interface DataTableColumn<T> {
  /** Stable id, also the name of the sort column. */
  id: string;
  /** The heading, 12 px. */
  header: string;
  /** The column's grid track: `"minmax(0,1.4fr)"`, `"84px"`, `"minmax(64px,1fr)"`. */
  width: string;
  /** Numbers: right aligned, mono, never narrower than their text. Headings follow the cells. */
  numeric?: boolean;
  /**
   * The cell. An absent value returns null (or ""), never 0: the DS reads "no value" and
   * "zero" as two different things. The table draws an absent value as a muted dash that
   * says why in its title (`absent`), so a cell is never left blank; a column with no
   * value in any row is folded away.
   */
  cell: (row: T) => ReactNode;
  /** Why a value of this column can be absent, said by the dash's title. Default: "Not read". */
  absent?: string;
  /** An absent value stays a blank cell (a column of buttons where most rows have none). */
  blankWhenAbsent?: boolean;
  /** Makes the column sortable: the value to sort on. A `null` sinks to the bottom whatever the direction. */
  sortValue?: (row: T) => number | string | null;
  /** First direction when the column is chosen. Default: numbers high to low, text A to Z. */
  firstDirection?: "asc" | "desc";
  /** Left out of the Capture image, which holds 8 columns at most (the first 8 not hidden are kept). */
  captureHide?: boolean;
  /**
   * Never a column: a line of the fold only, on a phone of a table with `phoneColumns`. For what a
   * wide screen already says inside another cell (a tag next to a wallet) and a phone moves out of it.
   */
  foldOnly?: boolean;
  /** The heading is read by screen readers only: a column of buttons with no word to put above it. */
  headerHidden?: boolean;
}

export interface DataTableSort {
  column: string;
  direction: "asc" | "desc";
}

interface DataTableProps<T> {
  /** Accessible name of the table. */
  caption: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowId: (row: T) => string;
  /** Row height in px: 32 for a dense ranked table, 28 for a compact one, 38 for a two-line cell (name and a sub-line), 22 in a Capture. */
  rowHeight?: 22 | 24 | 28 | 30 | 32 | 38;
  /** The sort the table opens on. Without it the rows keep the order they are given in. */
  defaultSort?: DataTableSort;
  /** Rows shown before "Show all". Absent: every row. */
  pageSize?: number;
  /** Rows the Capture image keeps, in the order on screen (the current sort). Default 10. */
  captureRows?: number;
  /**
   * The alert bell of each row, as a last column: what the row can be alerted on, or null for a
   * row with no alert (its cell stays empty). A type the backend cannot create draws no bell.
   * The column is left out of the Capture image.
   */
  rowBell?: (row: T) => AlertPreset | null;
  /**
   * The detail of a row, in a small card above it on hover and on keyboard focus: the figures the
   * row has no column for. Not drawn in a Capture, and nothing the screen needs may live only here.
   */
  rowTip?: (row: T) => ReactNode;
  /** A row to draw in the quiet ink (a halted market). */
  isDimmed?: (row: T) => boolean;
  /** Said in place of the rows when there are none. */
  emptyLabel?: string;
  /**
   * The columns always kept (ids, usually three: what the row is, the figure it is sorted by, its
   * result). When the table is wider than its panel, at any width and with any data, the other
   * columns fold into the rows one at a time, the rightmost first, until it fits: a button at the
   * end of a row opens them as label and value lines under it, so no value is cut and nothing
   * scrolls sideways. They come back as soon as the panel has the room. Absent: only the first column
   * is always kept, so a table never runs out of its panel even when nobody named its columns.
   */
  phoneColumns?: readonly string[];
  /**
   * The rows share the height the panel has left beside a taller neighbour, so the two end level with no empty band: from
   * `rowHeight` up, each as tall as the others. For a short table that is the direct child of its `Panel`, in a row that
   * stretches. A Capture image keeps the plain rows, and so does a table with a row opened on its other figures.
   */
  fill?: boolean;
  className?: string;
}

/** The rows of a table that fills its panel. The cells give up their own height, except in a Capture image. */
const FILL =
  "flex-1 !items-stretch [grid-auto-rows:minmax(var(--rh),1fr)] [grid-template-rows:auto] [&_[role=cell]]:h-auto [[data-capture-frame]_&]:[grid-auto-rows:var(--rh)]";
const cellBase = "flex h-[var(--rh)] min-w-0 items-center whitespace-nowrap border-t border-border-subtle";
/**
 * Under 1101 px, when the table is still wider than its panel, it scrolls inside
 * it and its first column stays in view: the cell reaches back over the panel
 * padding so that the rows pass under it without showing through.
 */
const frozenCell =
  "max-[1100px]:sticky max-[1100px]:left-[calc(-1*var(--pin,0px))] max-[1100px]:z-[1] max-[1100px]:-ml-[var(--pin,0px)] max-[1100px]:bg-surface max-[1100px]:pl-[var(--pin,0px)] max-[1100px]:shadow-[1px_0_0_rgb(var(--border-subtle))]";

function compare(a: number | string, b: number | string): number {
  return typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : Number(a) - Number(b);
}

/**
 * The tracks where the table scrolls inside its panel: a share of the leftover width (`fr`) becomes `auto`. There the
 * table is as wide as its content, and a share would inflate a column (a bar column swallowed the phone's width).
 */
const narrowTracks = (tracks: string) => tracks.replace(/\d*\.?\d+fr/g, "auto");

/** An absent value: what a cell returns when the source gave nothing. */
const isAbsent = (value: ReactNode) => value === null || value === undefined || value === false || value === "";

/** The cell as drawn: its value, or a muted dash that says why the value is absent. */
function cellContent<T>(column: DataTableColumn<T>, row: T): ReactNode {
  const value = column.cell(row);
  if (!isAbsent(value) || column.blankWhenAbsent) return value;
  const why = column.absent ?? "Not read";
  return (
    <span className="text-text-tertiary" title={why} aria-label={why}>
      &ndash;
    </span>
  );
}

/**
 * The dense table of the data panels: a header row, ruled rows, labels left
 * and numbers right in mono, the first column frozen when the table scrolls
 * inside its panel (narrow widths, never the page). A column with a
 * `sortValue` sorts on its heading; with `pageSize` the table shows that many
 * rows, then "Show all". On a phone a table shows 10 rows at most before "Show all", page size or not.
 */
export function DataTable<T>({ caption, columns: given, rows, rowId, rowHeight = 32, defaultSort, pageSize, captureRows = 10, rowBell, rowTip, isDimmed, emptyLabel = "No match", phoneColumns, fill = false, className }: DataTableProps<T>) {
  const tip = useRowTip();
  const withBell = useMemo<readonly DataTableColumn<T>[]>(
    () =>
      rowBell
        ? [
            ...given,
            {
              id: "alert",
              header: "Alerts",
              headerHidden: true,
              width: "32px",
              captureHide: true,
              blankWhenAbsent: true,
              cell: (row) => {
                const preset = rowBell(row);
                return preset ? <AlertBell preset={preset} size="sm" /> : null;
              },
            },
          ]
        : given,
    [given, rowBell]
  );
  // A column no row has a value for says nothing: it is folded away instead of drawn as a column of dashes.
  const allColumns = useMemo<readonly DataTableColumn<T>[]>(
    () => (rows.length === 0 ? withBell : withBell.filter((column) => column.blankWhenAbsent || rows.some((row) => !isAbsent(column.cell(row))))),
    [withBell, rows]
  );
  // The columns that may fold, in the order they fold (the rightmost first), and how many are folded now.
  const keptKey = (phoneColumns ?? withBell.slice(0, 1).map((column) => column.id)).join("|");
  const foldable = useMemo(() => {
    const kept = keptKey.split("|");
    return allColumns.filter((column) => !column.foldOnly && !kept.includes(column.id)).reverse();
  }, [allColumns, keptKey]);
  const [foldCount, setFoldCount] = useState(0);
  const folds = Math.min(foldCount, foldable.length);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // The folded columns in table order, with the fold-only ones, and a last column with the button that opens them.
  const folded = useMemo(
    () => (folds === 0 ? [] : allColumns.filter((column) => column.foldOnly || foldable.slice(0, folds).includes(column))),
    [allColumns, foldable, folds]
  );
  // A bar or a mark with no header only draws a figure the row already gives in words: it is not repeated in the fold.
  const foldLines = folded.filter((column) => column.header !== "");
  const columns = useMemo<readonly DataTableColumn<T>[]>(() => {
    const drawn = allColumns.filter((column) => !column.foldOnly);
    if (folded.length === 0) return drawn;
    const kept = drawn.filter((column) => !folded.includes(column));
    const more: DataTableColumn<T> = {
      id: "__more",
      header: "More",
      headerHidden: true,
      width: "36px",
      captureHide: true,
      blankWhenAbsent: true,
      cell: (row) => {
        const id = rowId(row);
        const expanded = open.has(id);
        return (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? "Fold the other figures" : "Show the other figures"}
            onClick={() => toggle(id)}
            className="focus-ring -mr-2 inline-flex h-9 w-9 items-center justify-center rounded-control text-text-secondary hover:text-text-primary"
          >
            <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" className={cn("transition-transform duration-[120ms]", expanded && "rotate-180")}>
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        );
      },
    };
    return [...kept, more];
  }, [allColumns, folded, open, rowId]);
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort ?? null);
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // True only while the table is wider than its panel (every column it may fold is folded): the first column is
  // frozen then, and only then, so a table that fits keeps its rows inside the panel padding.
  const [scrolls, setScrolls] = useState(false);
  const measureMore = () => {
    const box = scroller.current;
    if (!box) return;
    setMore(box.scrollLeft + box.clientWidth < box.scrollWidth - 1);
    setScrolls(box.scrollWidth > box.clientWidth + 1);
  };
  // The width the table needed at each fold count that overflowed: a column comes back only once the panel has it.
  const needed = useRef<number[]>([]);
  const fit = useRef(() => {});
  fit.current = () => {
    const box = scroller.current;
    if (!box || foldable.length === 0) return;
    if (box.scrollWidth > box.clientWidth + 1) {
      if (folds < foldable.length) {
        needed.current[folds] = box.scrollWidth;
        setFoldCount(folds + 1);
      }
    } else if (folds > 0 && box.clientWidth >= (needed.current[folds - 1] ?? Infinity)) {
      setFoldCount(folds - 1);
    }
  };
  useLayoutEffect(() => fit.current());
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    measureMore();
    const observer = new ResizeObserver(() => {
      fit.current();
      measureMore();
    });
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);
  const [showAll, setShowAll] = useState(false);

  const sorted = useMemo(() => {
    const column = sort ? allColumns.find((c) => c.id === sort.column) : undefined;
    if (!sort || !column?.sortValue) return rows;
    const value = column.sortValue;
    const sign = sort.direction === "asc" ? 1 : -1;
    // Index decorated so equal values keep the order they came in, and an empty value sinks in both directions.
    return rows
      .map((row, index) => ({ row, index, key: value(row) }))
      .sort((a, b) => {
        if (a.key == null || b.key == null) return a.key == null && b.key == null ? a.index - b.index : a.key == null ? 1 : -1;
        return compare(a.key, b.key) * sign || a.index - b.index;
      })
      .map((entry) => entry.row);
  }, [rows, allColumns, sort]);

  // The columns the Capture image keeps: not hidden, 8 at most.
  const captureKeep = columns.flatMap((c, index) => (c.captureHide ? [] : [index])).slice(0, 8);

  const phone = useIsPhoneWidth();
  const page = phone ? Math.min(pageSize ?? PHONE_PAGE_SIZE, PHONE_PAGE_SIZE) : pageSize;
  const limited = page !== undefined && !showAll && sorted.length > page;
  const shown = limited ? sorted.slice(0, page) : sorted;

  const choose = (column: DataTableColumn<T>) => {
    if (sort?.column === column.id) {
      setSort({ column: column.id, direction: sort.direction === "asc" ? "desc" : "asc" });
      return;
    }
    const sample = rows.map((row) => column.sortValue?.(row)).find((v) => v != null);
    setSort({ column: column.id, direction: column.firstDirection ?? (typeof sample === "string" ? "asc" : "desc") });
  };

  const tracks = columns.map((c) => c.width).join(" ");

  const tipRow = tip.anchor && rowTip ? shown.find((row) => rowId(row) === tip.anchor?.key) : undefined;

  const fills = fill && shown.length > 0 && !(folded.length > 0 && open.size > 0);
  const grows = fills && "flex flex-1 flex-col";

  return (
    <div className={cn("min-w-0", grows, className)} onPointerLeave={rowTip ? tip.hide : undefined}>
      <div className={cn("relative -mx-[var(--pin,0px)] min-w-0", grows)}>
        <div ref={scroller} onScroll={measureMore} className={cn("min-w-0 overflow-x-auto px-[var(--pin,0px)] [scrollbar-width:thin]", grows)}>
          <div
            role="table"
            aria-label={caption}
            data-capture-rows={captureRows}
            data-capture-keep={captureKeep.join(",")}
            data-capture-tracks={columns.map((c) => c.width).join("|")}
              style={{ ["--tracks" as string]: tracks, ["--tracks-narrow" as string]: narrowTracks(tracks), width: "100%", minWidth: "min-content", ["--rh" as string]: `${rowHeight}px` } as CSSProperties}
              // Where the table scrolls inside its panel (under 1101 px) every track keeps its whole content: a column is
              // never squeezed under its text, which made neighbouring cells draw over each other on a phone.
              className={cn(
                "grid items-center gap-x-3 text-sm leading-[18px] [grid-template-columns:var(--tracks)] max-[1100px]:!min-w-max max-[1100px]:[grid-template-columns:var(--tracks-narrow)]",
                fills && FILL
              )}
          >
            <div role="row" className="contents">
              {columns.map((column, index) => {
                const active = sort?.column === column.id;
                const direction = active ? (sort.direction === "asc" ? "ascending" : "descending") : "none";
                return (
                  <div
                    key={column.id}
                    role="columnheader"
                    aria-sort={column.sortValue ? direction : undefined}
                    className={cn("flex h-7 min-w-0 items-start whitespace-nowrap text-[12px] leading-4 text-text-secondary", column.numeric && "min-w-max justify-end", index === 0 && scrolls && frozenCell)}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => choose(column)}
                        title={`Sort by ${column.header}`}
                        className={cn("focus-ring inline-flex h-4 items-center gap-[5px] rounded-[2px] hover:text-text-primary", active && "text-text-primary")}
                      >
                        {column.header}
                        <span data-capture-hide className="inline-flex">
                          <SortIcon direction={direction} />
                        </span>
                      </button>
                    ) : column.headerHidden ? (
                      <span className="sr-only">{column.header}</span>
                    ) : (
                      column.header
                    )}
                  </div>
                );
              })}
            </div>
            {shown.length === 0 ? (
              <div role="row" className="contents">
                <div role="cell" style={{ gridColumn: "1 / -1" }} className="flex h-24 items-center justify-center border-t border-border-subtle text-text-secondary">
                  {emptyLabel}
                </div>
              </div>
            ) : (
              shown.map((row) => {
                const dimmed = isDimmed?.(row) ?? false;
                return (
                  <div key={rowId(row)} role="row" className="contents group/row">
                    {columns.map((column, index) => (
                      <div
                        key={column.id}
                        role="cell"
                        onPointerMove={rowTip ? (event) => tip.show(rowId(row), event.clientX, event.currentTarget.getBoundingClientRect().top) : undefined}
                        onFocus={
                          rowTip
                            ? (event) => {
                                const box = event.currentTarget.getBoundingClientRect();
                                tip.show(rowId(row), box.left + box.width / 2, box.top);
                              }
                            : undefined
                        }
                        onBlur={rowTip ? tip.hide : undefined}
                        className={cn(
                          cellBase,
                          "group-hover/row:bg-surface-2",
                          column.numeric && "mono min-w-max justify-end",
                          dimmed && "text-text-tertiary",
                          index === 0 && scrolls && cn(frozenCell, "max-[1100px]:group-hover/row:bg-surface-2")
                        )}
                      >
                          {cellContent(column, row)}
                      </div>
                    ))}
                    {folded.length > 0 && open.has(rowId(row)) && (
                      <div role="cell" style={{ gridColumn: "1 / -1" }} className="pb-3 pt-1">
                        <dl className="grid max-w-[420px] grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px] leading-5">
                          {foldLines.map((column) => (
                            <div key={column.id} className="contents">
                              <dt className="text-text-secondary">{column.header}</dt>
                              <dd className={cn("m-0 flex min-w-0 flex-wrap items-center justify-end text-right", column.numeric && "mono")}>{cellContent(column, row)}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
        {/* A table wider than its panel says so: a fade on the right edge while columns are left to scroll to. */}
        {more && <div data-capture-hide aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface to-transparent" />}
      </div>
      {rowTip && <RowTipCard anchor={tipRow !== undefined ? tip.anchor : null}>{tipRow !== undefined ? rowTip(tipRow) : null}</RowTipCard>}
      {page !== undefined && sorted.length > page && (
        <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">
            Showing {formatCount(shown.length)} of {formatCount(sorted.length)}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((all) => !all)}
            className="focus-ring inline-flex h-6 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-9"
          >
            {showAll ? `Show ${formatCount(page)}` : `Show all ${formatCount(sorted.length)}`}
          </button>
        </p>
      )}
    </div>
  );
}
