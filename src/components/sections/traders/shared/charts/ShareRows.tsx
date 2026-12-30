"use client";

import type { ReactNode } from "react";
import { RowTipCard, useRowTip } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";

export interface ShareRow {
  id: string;
  label: ReactNode;
  /** The parts of the whole, from left to right, as fractions that add up to 1. `className` is a background class. */
  parts: readonly { share: number; className: string }[];
  /** The figures at both ends of the bar. */
  left: string;
  right: string;
}

interface ShareRowsProps {
  rows: readonly ShareRow[];
  head: readonly [string, string, string];
  caption: string;
  tip?: (row: ShareRow) => ReactNode;
  /** A dashed mark at the half: the reader sees who is on which side of it. */
  half?: boolean;
  /** Height the drawing takes: the rows share it. */
  height?: number;
}

const HEAD = 24;

/** Bars of 100% on one scale, a row per name, with the first and the last part written: how a whole splits, compared from row to row. */
export function ShareRows({ rows, head, caption, tip, half, height = 220 }: ShareRowsProps) {
  const rowTip = useRowTip();
  const tall = Math.min(84, Math.max(36, Math.floor((height - HEAD) / Math.max(1, rows.length))));
  const active = tip && rowTip.anchor ? rows.find((row) => row.id === rowTip.anchor?.key) : undefined;
  const headCell = "flex h-6 items-start text-[12px] leading-4 text-text-secondary";

  return (
    <div className="min-w-0" onPointerLeave={tip ? rowTip.hide : undefined}>
      <div role="table" aria-label={caption} className="grid grid-cols-[minmax(0,auto)_auto_minmax(80px,1fr)_auto] items-center gap-x-3 text-[13px] leading-[18px]">
        <div role="row" className="contents">
          <span role="columnheader" className={headCell}>{head[0]}</span>
          <span role="columnheader" className={cn(headCell, "justify-end")}>{head[1]}</span>
          <span aria-hidden className={headCell} />
          <span role="columnheader" className={cn(headCell, "justify-end")}>{head[2]}</span>
        </div>
        {rows.map((row) => {
          const point = (event: { clientX: number; currentTarget: HTMLElement }) => rowTip.show(row.id, event.clientX, event.currentTarget.getBoundingClientRect().top);
          const handlers = tip ? { onPointerMove: point, onPointerDown: point } : {};
          return (
            <div key={row.id} role="row" className="contents">
              <span role="rowheader" style={{ height: tall }} className="flex items-center whitespace-nowrap">{row.label}</span>
              <span role="cell" className="mono text-right">{row.left}</span>
              <span role="cell" {...handlers} style={{ height: tall }} className="relative flex items-center">
                <span aria-hidden className="flex h-5 w-full gap-px overflow-hidden rounded-[2px]">
                  {row.parts.map((part, index) => part.share > 0 && <i key={index} className={cn("block h-full", part.className)} style={{ width: `${part.share * 100}%` }} />)}
                </span>
                {half && <i aria-hidden className="absolute inset-y-0 left-1/2 border-l border-dashed border-text-primary" />}
              </span>
              <span role="cell" className="mono text-right">{row.right}</span>
            </div>
          );
        })}
      </div>
      {tip && <RowTipCard anchor={active ? rowTip.anchor : null}>{active ? tip(active) : null}</RowTipCard>}
    </div>
  );
}
