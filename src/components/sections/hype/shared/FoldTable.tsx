"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";

export interface FoldColumn<T> extends DataTableColumn<T> {
  /** Shown in the row on a phone. The other columns fold under it, one tap away. */
  phone?: boolean;
  /** Left out on a phone (a wide bar the `under` line replaces). */
  desktopOnly?: boolean;
}

interface FoldTableProps<T> {
  caption: string;
  columns: readonly FoldColumn<T>[];
  rows: readonly T[];
  rowId: (row: T) => string;
  rowHeight?: 28 | 30 | 32 | 38;
  /** A line drawn under every row on a phone (a bar). */
  under?: (row: T) => ReactNode;
  /** The rows share the height a taller neighbour gives the panel (the kit's `fill`): for a short table that is the direct child of its `Panel`. */
  fill?: boolean;
}

/**
 * The table of the section, Screen and Report: the kit's `DataTable` on a desktop; on a phone the first column and the
 * `phone` ones stay in the row and the others open under it, so nothing scrolls sideways and nothing is lost. To move into
 * the kit (`phoneColumns` / `foldOnly`).
 */
export function FoldTable<T>({ caption, columns, rows, rowId, rowHeight = 32, under, fill }: FoldTableProps<T>) {
  const phone = useIsPhone();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  // Numbers get room to breathe, never less than their text.
  const roomy = columns.map((column) => (column.numeric && column.width === "auto" ? { ...column, width: "minmax(max-content,0.3fr)" } : column));
  if (!phone) return <DataTable caption={caption} columns={roomy} rows={rows} rowId={rowId} rowHeight={rowHeight} captureRows={rows.length} fill={fill} />;

  const shown = columns.filter((column, index) => index === 0 || column.phone);
  const folded = columns.filter((column, index) => index > 0 && !column.phone && !column.desktopOnly);
  const tracks = `minmax(0,1fr) ${shown.slice(1).map(() => "auto").join(" ")}${folded.length > 0 ? " 28px" : ""}`;
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <div role="table" aria-label={caption} data-fold-table style={{ gridTemplateColumns: tracks }} className="grid gap-x-3 text-[14px] leading-[18px]">
      <div role="row" className="contents text-[12px] leading-4 text-text-secondary">
        {shown.map((column) => (
          <span key={column.id} role="columnheader" className={cn("pb-2", column.numeric && "text-right")}>
            {column.header}
          </span>
        ))}
        {folded.length > 0 && <span role="columnheader"><span className="sr-only">Details</span></span>}
      </div>
      {rows.map((row) => {
        const id = rowId(row);
        const isOpen = open.has(id);
        return (
          <div key={id} role="row" className="contents">
            {shown.map((column) => (
              <span key={column.id} role="cell" className={cn("flex min-h-11 min-w-0 items-center border-t border-border-subtle py-1.5", column.numeric && "mono justify-end whitespace-nowrap")}>
                {column.cell(row)}
              </span>
            ))}
            {folded.length > 0 && (
              <span role="cell" className="flex items-center justify-end border-t border-border-subtle">
                <button type="button" aria-expanded={isOpen} aria-label={isOpen ? "Hide the other columns" : "Show the other columns"} onClick={() => toggle(id)} className="focus-ring -mr-2 inline-flex h-11 w-9 items-center justify-center rounded-control text-text-secondary">
                  <ChevronDown aria-hidden size={16} className={cn("transition-transform", isOpen && "rotate-180")} />
                </button>
              </span>
            )}
            {under && <div role="cell" style={{ gridColumn: "1 / -1" }} className="pb-2.5">{under(row)}</div>}
            {isOpen && (
              <dl role="cell" style={{ gridColumn: "1 / -1" }} className="grid gap-y-1 pb-3 text-[13px] leading-5">
                {folded.map((column) => {
                  const cell = column.cell(row);
                  // A column that does not apply to the row (the basis of a total) has no line.
                  if (cell === null) return null;
                  return (
                    <div key={column.id} className="flex items-baseline justify-between gap-4">
                      <dt className="text-text-secondary">{column.header}</dt>
                      <dd className={cn("min-w-0 text-right", column.numeric && "mono")}>{cell}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A cell of two lines, drawn on one in a Capture: the rows of its tables are one line high. */
export const ONE_LINE_IN_CAPTURE = "[[data-capture-frame]_&]:flex [[data-capture-frame]_&]:items-baseline [[data-capture-frame]_&]:gap-2";

/** The name of a row, with a second line when it has one. */
export function RowName({ children, sub, mark }: { children: ReactNode; sub?: ReactNode; mark?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      {mark && <span className="flex h-[18px] items-center">{mark}</span>}
      <span className={cn("min-w-0 max-[760px]:whitespace-normal", ONE_LINE_IN_CAPTURE)}>
        <span className="block leading-[18px]">{children}</span>
        {sub && <span className="flex h-4 items-center text-[12px] leading-4 text-text-secondary">{sub}</span>}
      </span>
    </span>
  );
}
