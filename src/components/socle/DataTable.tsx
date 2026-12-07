"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { AlertBell } from "./AlertBell";
import type { AlertPreset } from "./alerts/registry";
import { SortIcon } from "./panel-icons";
import { RowTipCard, useRowTip } from "./RowTip";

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
   * The cell. An absent value is an EMPTY cell (return null), never 0 and never a dash:
   * the DS reads "no value" and "zero" as two different things.
   */
  cell: (row: T) => ReactNode;
  /** Makes the column sortable: the value to sort on. A `null` sinks to the bottom whatever the direction. */
  sortValue?: (row: T) => number | string | null;
  /** First direction when the column is chosen. Default: numbers high to low, text A to Z. */
  firstDirection?: "asc" | "desc";
  /** Left out of the Capture image, which holds 8 columns at most (the first 8 not hidden are kept). */
  captureHide?: boolean;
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
  className?: string;
}

const cellBase = "flex h-[var(--rh)] min-w-0 items-center whitespace-nowrap border-t border-border-subtle";
/**
 * Under 1101 px the table scrolls inside its panel and its first column stays
 * in view: the cell reaches back over the panel padding so that the rows pass
 * under it without showing through.
 */
const frozenCell =
  "max-[1100px]:sticky max-[1100px]:left-[calc(-1*var(--pin,0px))] max-[1100px]:z-[1] max-[1100px]:-ml-[var(--pin,0px)] max-[1100px]:bg-surface max-[1100px]:pl-[var(--pin,0px)] max-[1100px]:shadow-[1px_0_0_rgb(var(--border-subtle))]";

function compare(a: number | string, b: number | string): number {
  return typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : Number(a) - Number(b);
}

/**
 * The dense table of the data panels: a header row, ruled rows, labels left
 * and numbers right in mono, the first column frozen when the table scrolls
 * inside its panel (narrow widths, never the page). A column with a
 * `sortValue` sorts on its heading; with `pageSize` the table shows that many
 * rows, then "Show all".
 */
export function DataTable<T>({ caption, columns: given, rows, rowId, rowHeight = 32, defaultSort, pageSize, captureRows = 10, rowBell, rowTip, isDimmed, emptyLabel = "No match", className }: DataTableProps<T>) {
  const tip = useRowTip();
  const columns = useMemo<readonly DataTableColumn<T>[]>(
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
              cell: (row) => {
                const preset = rowBell(row);
                return preset ? <AlertBell preset={preset} size="sm" /> : null;
              },
            },
          ]
        : given,
    [given, rowBell]
  );
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort ?? null);
  const [showAll, setShowAll] = useState(false);

  const sorted = useMemo(() => {
    const column = sort ? columns.find((c) => c.id === sort.column) : undefined;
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
  }, [rows, columns, sort]);

  // The columns the Capture image keeps: not hidden, 8 at most.
  const captureKeep = columns.flatMap((c, index) => (c.captureHide ? [] : [index])).slice(0, 8);

  const limited = pageSize !== undefined && !showAll && sorted.length > pageSize;
  const shown = limited ? sorted.slice(0, pageSize) : sorted;

  const choose = (column: DataTableColumn<T>) => {
    if (sort?.column === column.id) {
      setSort({ column: column.id, direction: sort.direction === "asc" ? "desc" : "asc" });
      return;
    }
    const sample = rows.map((row) => column.sortValue?.(row)).find((v) => v != null);
    setSort({ column: column.id, direction: column.firstDirection ?? (typeof sample === "string" ? "asc" : "desc") });
  };

  const tipRow = tip.anchor && rowTip ? shown.find((row) => rowId(row) === tip.anchor?.key) : undefined;

  return (
    <div className={cn("min-w-0", className)} onPointerLeave={rowTip ? tip.hide : undefined}>
      <div className="-mx-[var(--pin,0px)] min-w-0 overflow-x-auto px-[var(--pin,0px)] [scrollbar-width:thin]">
        <div
          role="table"
          aria-label={caption}
          data-capture-rows={captureRows}
          data-capture-keep={captureKeep.join(",")}
          data-capture-tracks={columns.map((c) => c.width).join("|")}
          style={{ gridTemplateColumns: columns.map((c) => c.width).join(" "), width: "100%", minWidth: "min-content", ["--rh" as string]: `${rowHeight}px` } as CSSProperties}
          className="grid items-center gap-x-3 text-sm leading-[18px]"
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
                  className={cn("flex h-7 min-w-0 items-start whitespace-nowrap text-[12px] leading-4 text-text-secondary", column.numeric && "min-w-max justify-end", index === 0 && frozenCell)}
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
                        index === 0 && cn(frozenCell, "max-[1100px]:group-hover/row:bg-surface-2")
                      )}
                    >
                      {column.cell(row)}
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>
      {rowTip && <RowTipCard anchor={tipRow !== undefined ? tip.anchor : null}>{tipRow !== undefined ? rowTip(tipRow) : null}</RowTipCard>}
      {pageSize !== undefined && sorted.length > pageSize && (
        <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">
            Showing {formatCount(shown.length)} of {formatCount(sorted.length)}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((all) => !all)}
            className="focus-ring inline-flex h-6 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-9"
          >
            {showAll ? `Show ${formatCount(pageSize)}` : `Show all ${formatCount(sorted.length)}`}
          </button>
        </p>
      )}
    </div>
  );
}
