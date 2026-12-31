"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { INK, type InkId } from "../shared/ink";

export interface AmountBar {
  id: string;
  label: ReactNode;
  value: number;
  /** The figure written after the bar ("≥$229K"). */
  text: string;
  /** A second figure or word: a share, "met". */
  more: string;
  /** A level the value is read against, drawn as a tick on the bar's scale. */
  mark?: number;
}

/**
 * A few named amounts as bars on one linear scale from zero, each with its figure written: a table to a screen reader. A
 * value that is not zero keeps a hairline, so it does not read as nothing.
 */
export function AmountBars({ rows, caption, heads, ink = "blue" }: { rows: readonly AmountBar[]; caption: string; heads: { label: string; value: string; more: string }; ink?: InkId }) {
  const top = Math.max(0, ...rows.flatMap((row) => [row.value, row.mark ?? 0])) || 1;
  const width = (value: number) => `${((value / top) * 100).toFixed(2)}%`;
  const cell = "flex min-h-8 min-w-0 items-center border-t border-border-subtle py-1";
  // On a phone the bar takes a line of its own under its figures: beside them it would have no room.
  const bar = "max-sm:col-span-full max-sm:min-h-0 max-sm:border-t-0 max-sm:pb-2 max-sm:pt-1";
  return (
    <div role="table" aria-label={caption} data-chart="stable-bars" className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto_auto] gap-x-3 text-[13px] leading-[18px] max-sm:grid-flow-row-dense max-sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div role="row" className="contents text-[12px] leading-4 text-text-secondary">
        <span role="columnheader" className="pb-2">{heads.label}</span>
        <span role="columnheader" className="pb-2 max-sm:sr-only">
          <span className="sr-only">Bar</span>
        </span>
        <span role="columnheader" className="pb-2 text-right">{heads.value}</span>
        <span role="columnheader" className="pb-2 text-right">{heads.more}</span>
      </div>
      {rows.map((row) => (
        <div key={row.id} role="row" className="contents">
          <span role="rowheader" className={cell}>{row.label}</span>
          <span role="cell" className={cn(cell, bar)}>
            <span aria-hidden className="relative block h-2 w-full">
              {row.value > 0 && <i style={{ width: width(row.value) }} className={cn("block h-full min-w-px rounded-[1px]", INK[ink].bg)} />}
              {row.mark !== undefined && <i style={{ left: `min(${width(row.mark)}, calc(100% - 2px))` }} className="absolute -top-1 block h-4 w-0.5 bg-text-primary" />}
            </span>
          </span>
          <span role="cell" className={cn(cell, "mono justify-end whitespace-nowrap")}>{row.text}</span>
          <span role="cell" className={cn(cell, "mono justify-end whitespace-nowrap text-text-secondary")}>{row.more}</span>
        </div>
      ))}
    </div>
  );
}
