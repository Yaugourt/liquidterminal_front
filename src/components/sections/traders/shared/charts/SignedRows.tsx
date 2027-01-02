"use client";

import type { CSSProperties, ReactNode } from "react";
import { RowTipCard, useRowTip } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";

export interface SignedRow {
  id: string;
  label: ReactNode;
  /** One bar, or two measured on the same scale, the first above. `className` is a background class. */
  bars: readonly { value: number; className: string }[];
  /** The figure at the end of the row. */
  value: ReactNode;
  /** A second, quieter figure after it: its share of the whole. */
  share?: ReactNode;
}

interface SignedRowsProps {
  rows: readonly SignedRow[];
  /** The heads of the columns: name, bars, value, and the share when the rows have one. */
  head: readonly [string, string, string, string?];
  caption: string;
  tip?: (row: SignedRow) => ReactNode;
  /** Width of the last column, px. */
  valueWidth?: number;
  rowHeight?: number;
  /** Height the drawing may take: the rows share it, up to `tallest` each. */
  height?: number;
  tallest?: number;
}

const HEAD = 24;
/** What the rows may take together in a shared image, px. */
const CAPTURE_ROWS_HEIGHT = 225;
/** In the image the rows take their capture height: the frame holds them all, and the kit then cuts none. */
const IN_CAPTURE = "[[data-capture-frame]_&]:![--row:var(--capture-row)] [[data-capture-frame]_&]:leading-[14px]";

/**
 * Bars from one zero in the middle, to the left under it and to the right above it, a row per name and one scale for
 * all: who gained and who lost, and how much against the others. The zero moves to the left edge when nothing is under it.
 * A shared image keeps every row (`data-capture-rows`), closer together: a scale cut in its middle would say another thing.
 */
export function SignedRows({ rows, head, caption, tip, valueWidth = 84, rowHeight = 32, height, tallest = 48 }: SignedRowsProps) {
  const rowTip = useRowTip();
  const tall = height === undefined || rows.length === 0 ? rowHeight : Math.min(tallest, Math.max(rowHeight, Math.floor((height - HEAD) / rows.length)));
  const values = rows.flatMap((row) => row.bars.map((bar) => bar.value));
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const active = tip && rowTip.anchor ? rows.find((row) => row.id === rowTip.anchor?.key) : undefined;
  const withShare = rows.some((row) => row.share != null);
  const cell = "flex h-[var(--row)] min-w-0 items-center border-t border-border-subtle";
  const headCell = "flex h-6 items-start text-[12px] leading-4 text-text-secondary";

  return (
    <div className="min-w-0" onPointerLeave={tip ? rowTip.hide : undefined}>
      <div
        role="table"
        aria-label={caption}
        data-capture-rows={rows.length}
        className={cn("grid items-center text-[13px] leading-[18px]", IN_CAPTURE)}
        style={
          {
            gridTemplateColumns: `minmax(0,auto) minmax(80px,1fr) ${valueWidth}px${withShare ? " 52px" : ""}`,
            "--row": `${tall}px`,
            "--capture-row": `${Math.min(tall, Math.floor(CAPTURE_ROWS_HEIGHT / Math.max(1, rows.length)))}px`,
          } as CSSProperties
        }
      >
        <div role="row" className="contents">
          <span role="columnheader" className={headCell}>{head[0]}</span>
          <span role="columnheader" className={cn(headCell, "px-3")}>{head[1]}</span>
          <span role="columnheader" className={cn(headCell, "justify-end text-right")}>{head[2]}</span>
          {withShare && <span role="columnheader" className={cn(headCell, "justify-end text-right")}>{head[3]}</span>}
        </div>
        {rows.map((row) => {
          const point = (event: { clientX: number; currentTarget: HTMLElement }) => rowTip.show(row.id, event.clientX, event.currentTarget.getBoundingClientRect().top);
          const handlers = tip ? { onPointerMove: point, onPointerDown: point } : {};
          return (
            <div key={row.id} role="row" className="group/row contents">
              <span role="rowheader" {...handlers} className={cn(cell, "whitespace-nowrap group-hover/row:bg-surface-2")}>{row.label}</span>
              <span role="cell" {...handlers} className={cn(cell, "px-3 group-hover/row:bg-surface-2")}>
                <span className="relative flex h-full w-full flex-col justify-center gap-1">
                  <i aria-hidden className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${zero}%` }} />
                  {row.bars.map((bar, index) => {
                    const size = (Math.abs(bar.value) / span) * 100;
                    return (
                      <span key={index} aria-hidden className="relative block h-2 w-full">
                        {bar.value !== 0 && <i className={cn("absolute inset-y-0 min-w-px rounded-[1px]", bar.className)} style={bar.value > 0 ? { left: `${zero}%`, width: `${size}%` } : { right: `${100 - zero}%`, width: `${size}%` }} />}
                      </span>
                    );
                  })}
                </span>
              </span>
              <span role="cell" {...handlers} className={cn(cell, "mono justify-end whitespace-nowrap group-hover/row:bg-surface-2")}>{row.value}</span>
              {withShare && <span role="cell" {...handlers} className={cn(cell, "mono justify-end whitespace-nowrap text-[12px] text-text-secondary group-hover/row:bg-surface-2")}>{row.share}</span>}
            </div>
          );
        })}
      </div>
      {tip && <RowTipCard anchor={active ? rowTip.anchor : null}>{active ? tip(active) : null}</RowTipCard>}
    </div>
  );
}
