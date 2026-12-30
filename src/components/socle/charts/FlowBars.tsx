"use client";

import type { ReactNode } from "react";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { RowTipCard, useRowTip } from "../RowTip";

/** One row of the diverging bars: what was sold and what was bought on one market, or any two measures in one unit (see `words`). */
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
  /** The heads of the four columns, when the two sides are not sales and purchases ("Bids" / "Asks", "Events" / "Dollars"). */
  words?: { name: string; left: string; right: string; end: string };
  /** The colours of the two sides as background classes: the direction colours unless given. Two measures that are not two directions take series colours. */
  tones?: { left: string; right: string };
  /** The figure at the end of a row: the signed net in dollars unless given. */
  end?: (row: FlowRow) => ReactNode;
  /**
   * A side as text, for a screen reader (the bars themselves say nothing to it): dollars unless given. Give it with `end`
   * when the two sides are not in dollars; without it such a row reads its name and its last figure only.
   */
  figure?: (value: number) => string;
  /** Height of a row in px (28 on screen, 22 in a Capture). */
  rowHeight?: number;
  /** Height the whole drawing may take: the rows share it, between `rowHeight` and 44 px each. */
  height?: number;
}

const WORDS = { name: "Market", left: "Sold", right: "Bought", end: "Net" };
const TONES = { left: "bg-down", right: "bg-up" };

/**
 * Diverging bars, one row per market: sold to the left of the axis, bought to
 * the right, on one scale (the longest bar of either side is the full half),
 * and the net at the end. Sold and bought use the DS direction colours, the
 * net is signed and coloured by its direction. With `words`, `tones` and `end`,
 * the same mirror compares any two measures of a row that share one unit.
 */
export function FlowBars({ rows, caption, name, tip, words = WORDS, tones = TONES, end, figure = end ? undefined : formatUsdFigure, rowHeight: least = 28, height }: FlowBarsProps) {
  // 24 px of column names above the rows.
  const rowHeight = height === undefined || rows.length === 0 ? least : Math.min(44, Math.max(least, Math.floor((height - 24) / rows.length)));
  const rowTip = useRowTip();
  const max = Math.max(...rows.flatMap((row) => [row.sold, row.bought]), 0) || 1;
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
          <span role="columnheader" className={head}>{words.name}</span>
          <span role="columnheader" className={cn(head, "justify-end")}>{words.left}</span>
          <span role="columnheader" className={head}>{words.right}</span>
          <span role="columnheader" className={cn(head, "justify-end")}>{words.end}</span>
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
                {figure && <span className="sr-only">{figure(row.sold)}</span>}
                {row.sold > 0 && <i aria-hidden style={{ width: `${Math.max(0.3, (row.sold / max) * 100).toFixed(1)}%` }} className={cn("socle-grow-x socle-grow-x--right block h-2 min-w-px rounded-[1px]", tones.left)} />}
              </span>
              <span role="cell" {...handlers} className={cn(cell, "border-l border-l-border-strong group-hover/row:bg-surface-2")}>
                {figure && <span className="sr-only">{figure(row.bought)}</span>}
                {row.bought > 0 && <i aria-hidden style={{ width: `${Math.max(0.3, (row.bought / max) * 100).toFixed(1)}%` }} className={cn("socle-grow-x block h-2 min-w-px rounded-[1px]", tones.right)} />}
              </span>
              <span role="cell" {...handlers} className={cn(cell, "mono justify-end whitespace-nowrap group-hover/row:bg-surface-2", end ? "text-text-primary" : net >= 0 ? "text-up" : "text-down")}>
                {end ? end(row) : formatUsdFigure(net, { signed: true })}
              </span>
            </div>
          );
        })}
      </div>
      {tip && <RowTipCard anchor={active ? rowTip.anchor : null}>{active ? tip(active) : null}</RowTipCard>}
    </div>
  );
}
