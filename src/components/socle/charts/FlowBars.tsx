"use client";

import type { ReactNode } from "react";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { RowTipCard, useRowTip } from "../RowTip";

/** One row of the diverging bars: what was sold and what was bought on one market. */
export interface FlowRow {
  id: string;
  /** What was sold, in dollars (drawn to the left of the axis). */
  sold: number;
  /** What was bought (to the right). */
  bought: number;
}

interface FlowBarsProps {
  rows: readonly FlowRow[];
  caption: string;
  /** The market cell of a row. */
  name: (row: FlowRow) => ReactNode;
  /** The detail of a row, in a card on hover and focus. */
  tip?: (row: FlowRow) => ReactNode;
  /** Height of a row in px (28 on screen, 22 in a Capture). */
  rowHeight?: number;
  /** Height the whole drawing may take: the rows share it, between `rowHeight` and 44 px each. */
  height?: number;
}

/**
 * Diverging bars, one row per market: sold to the left of the axis, bought to
 * the right, on one scale (the longest bar of either side is the full half),
 * and the net at the end. Sold and bought use the DS direction colours, the
 * net is signed and coloured by its direction.
 */
export function FlowBars({ rows, caption, name, tip, rowHeight: least = 28, height }: FlowBarsProps) {
  // 24 px of column names above the rows.
  const rowHeight = height === undefined || rows.length === 0 ? least : Math.min(44, Math.max(least, Math.floor((height - 24) / rows.length)));
  const rowTip = useRowTip();
  const max = Math.max(1, ...rows.flatMap((row) => [row.sold, row.bought]));
  const active = tip && rowTip.anchor ? rows.find((row) => row.id === rowTip.anchor?.key) : undefined;
  const cell = "flex min-w-0 items-center border-t border-border-subtle h-[var(--rh)]";
  const head = "flex h-6 items-start text-[12px] leading-4 text-text-secondary";
  const show = tip ? (id: string, x: number, y: number) => rowTip.show(id, x, y) : undefined;

  return (
    <div className="min-w-0" onPointerLeave={tip ? rowTip.hide : undefined}>
      <div
        role="table"
        aria-label={caption}
        data-flow-bars
        style={{ ["--rh" as string]: `${rowHeight}px` }}
        className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)_minmax(0,1fr)_76px] items-center gap-x-3 text-[13px] leading-[18px] max-[760px]:grid-cols-[minmax(0,auto)_minmax(0,1fr)_minmax(0,1fr)_68px] max-[760px]:gap-x-2"
      >
        <div role="row" className="contents">
          <span role="columnheader" className={head}>Market</span>
          <span role="columnheader" className={cn(head, "justify-end")}>Sold</span>
          <span role="columnheader" className={head}>Bought</span>
          <span role="columnheader" className={cn(head, "justify-end")}>Net</span>
        </div>
        {rows.map((row) => {
          const net = row.bought - row.sold;
          const hover = (event: { clientX: number; currentTarget: HTMLElement }) => show?.(row.id, event.clientX, event.currentTarget.getBoundingClientRect().top);
          const focus = (event: { currentTarget: HTMLElement }) => {
            const box = event.currentTarget.getBoundingClientRect();
            show?.(row.id, box.left + box.width / 2, box.top);
          };
          const handlers = tip ? { onPointerMove: hover, onFocus: focus, onBlur: rowTip.hide } : {};
          return (
            <div key={row.id} role="row" className="contents group/row">
              <span role="rowheader" {...handlers} className={cn(cell, "whitespace-nowrap group-hover/row:bg-surface-2")}>
                {name(row)}
              </span>
              <span role="cell" {...handlers} className={cn(cell, "justify-end group-hover/row:bg-surface-2")}>
                {row.sold > 0 && <i aria-hidden style={{ width: `${Math.max(0.3, (row.sold / max) * 100).toFixed(1)}%` }} className="socle-grow-x socle-grow-x--right block h-2 min-w-px rounded-[1px] bg-down" />}
              </span>
              <span role="cell" {...handlers} className={cn(cell, "border-l border-l-border-strong group-hover/row:bg-surface-2")}>
                {row.bought > 0 && <i aria-hidden style={{ width: `${Math.max(0.3, (row.bought / max) * 100).toFixed(1)}%` }} className="socle-grow-x block h-2 min-w-px rounded-[1px] bg-up" />}
              </span>
              <span role="cell" {...handlers} className={cn(cell, "mono justify-end whitespace-nowrap group-hover/row:bg-surface-2", net >= 0 ? "text-up" : "text-down")}>
                {formatUsdFigure(net, { signed: true })}
              </span>
            </div>
          );
        })}
      </div>
      {tip && <RowTipCard anchor={active ? rowTip.anchor : null}>{active ? tip(active) : null}</RowTipCard>}
    </div>
  );
}
