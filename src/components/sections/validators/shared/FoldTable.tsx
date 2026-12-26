"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { formatCount } from "@/lib/formatters/numberFormatting";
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
  /** Rows shown before "Show all". Absent: every row. */
  pageSize?: number;
}

/**
 * The table of the section, Screen and Report: the kit's `DataTable` on a desktop; on a phone the first column and the
 * `phone` ones stay in the row and the others open under it, so nothing scrolls sideways and nothing is lost. To move into
 * the kit (`phoneColumns` / `foldOnly`). On a desktop too narrow for its columns, the last ones go to a line under the row.
 */
export function FoldTable<T>({ pageSize, rows, ...props }: FoldTableProps<T>) {
  const [all, setAll] = useState(false);
  if (pageSize === undefined || rows.length <= pageSize) return <Rows rows={rows} {...props} />;
  return (
    <>
      <Rows rows={all ? rows : rows.slice(0, pageSize)} {...props} />
      <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
        <span aria-live="polite">{`Showing ${formatCount(all ? rows.length : pageSize)} of ${formatCount(rows.length)}`}</span>
        <button type="button" onClick={() => setAll((value) => !value)} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11">
          {all ? `Show ${formatCount(pageSize)}` : `Show all ${formatCount(rows.length)}`}
        </button>
      </p>
    </>
  );
}

function Rows<T>({ caption, columns, rows, rowId, rowHeight = 32, under }: Omit<FoldTableProps<T>, "pageSize">) {
  const phone = useIsPhone();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  if (!phone) return <Wide caption={caption} columns={columns} rows={rows} rowId={rowId} rowHeight={rowHeight} />;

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
        const line = under?.(row);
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
            {line && <div role="cell" style={{ gridColumn: "1 / -1" }} className="pb-2.5">{line}</div>}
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

/** The kit's table while its columns fit. When they do not, the last ones move, one by one, to a line under the row: nothing scrolls sideways, nothing is hidden. */
function Wide<T>({ caption, columns, rows, rowId, rowHeight }: Pick<FoldTableProps<T>, "caption" | "columns" | "rows" | "rowId" | "rowHeight">) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ width: 0, moved: 0 });
  // The columns that may move: neither the name nor the ones a phone keeps.
  const movable = columns.filter((column, index) => index > 0 && !column.phone);
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const table = node.querySelector<HTMLElement>("[role=table]");
    const width = node.clientWidth;
    // The width the tracks ask for, not `scrollWidth`: the tap area of a button may reach past the last column.
    const last = table?.querySelector<HTMLElement>("[role=columnheader]:last-child");
    const asked = table && last ? last.getBoundingClientRect().right - table.getBoundingClientRect().left : 0;
    if (fit.moved < movable.length && asked > width + 1) setFit({ width, moved: fit.moved + 1 });
    const observer = new ResizeObserver(() => {
      if (node.clientWidth !== width) setFit({ width: node.clientWidth, moved: 0 });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fit, movable.length, rows, columns]);

  const under = fit.moved > 0 ? movable.slice(-fit.moved) : [];
  const shown = columns.filter((column) => !under.includes(column));
  // A column is never narrower than its text, and numbers get room to breathe.
  const tracks = shown.map((column) => (column.width === "minmax(0,1fr)" ? "minmax(max-content,1fr)" : column.width === "auto" ? (column.numeric ? "minmax(max-content,0.3fr)" : "max-content") : column.width));
  // The wide column may be one of those that moved: the first one takes the room it leaves.
  if (!tracks.some((track) => track.endsWith("1fr)"))) tracks[0] = "minmax(max-content,1fr)";
  if (under.length === 0) {
    return (
      <div ref={box}>
        <DataTable caption={caption} columns={shown.map((column, index) => ({ ...column, width: tracks[index] }))} rows={rows} rowId={rowId} rowHeight={rowHeight} captureRows={rows.length} />
      </div>
    );
  }
  return (
    <div ref={box}>
      <div role="table" aria-label={caption} style={{ gridTemplateColumns: tracks.join(" ") }} className="grid gap-x-3 text-sm leading-[18px]">
        <div role="row" className="contents text-[12px] leading-4 text-text-secondary">
          {shown.map((column) => (
            <span key={column.id} role="columnheader" className={cn("whitespace-nowrap pb-2", column.numeric && "text-right")}>
              {column.header}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div key={rowId(row)} role="row" className="contents">
            {shown.map((column) => (
              <span key={column.id} role="cell" className={cn("flex items-center whitespace-nowrap border-t border-border-subtle pb-0.5 pt-2", column.numeric && "mono justify-end")}>
                {column.cell(row)}
              </span>
            ))}
            {/* No width of its own, or the line would widen the columns above it. */}
            <dl role="cell" style={{ gridColumn: "1 / -1" }} className="flex w-0 min-w-full flex-wrap gap-x-4 gap-y-0.5 pb-2 text-[12px] leading-4">
              {under.map((column) => {
                const cell = column.cell(row);
                if (cell === null) return null;
                return (
                  <div key={column.id} className="flex items-center gap-1.5">
                    <dt className="whitespace-nowrap text-text-secondary">{column.header}</dt>
                    <dd className={cn(column.numeric && "mono")}>{cell}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The name of a row, with a second line when it has one. */
export function RowName({ children, sub, mark }: { children: ReactNode; sub?: ReactNode; mark?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      {mark && <span className="flex h-[18px] items-center">{mark}</span>}
      <span className="min-w-0 max-[760px]:whitespace-normal">
        <span className="block leading-[18px]">{children}</span>
        {sub && <span className="flex min-h-4 items-center text-[12px] leading-4 text-text-secondary">{sub}</span>}
      </span>
    </span>
  );
}
