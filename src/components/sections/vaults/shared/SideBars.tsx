"use client";

import type { ReactNode } from "react";
import { ChartFill } from "@/components/socle/PanelView";
import { RowTipCard, useRowTip } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { INK, type InkId } from "./ink";

/** Rows share the height given to the drawing, between these two, px. The names of the columns take `HEAD`. */
const LEAST = 28;
const MOST = 56;
const HEAD = 24;
const rowHeightOf = (height: number, rows: number, least: number) => (rows === 0 ? least : Math.min(MOST, Math.max(least, Math.floor((height - HEAD) / rows))));
const thickness = (rowHeight: number) => Math.min(16, Math.max(8, Math.round(rowHeight * 0.34)));

const HEAD_CELL = "flex h-6 items-start text-[12px] leading-4 text-text-secondary";
const CELL = "flex h-[var(--rh)] min-w-0 items-center border-t border-border-subtle group-hover/row:bg-surface-2";
/** The two lines of a row on a phone: its name, then its bar. */
const NAME_LINE = "flex h-6 min-w-0 items-end whitespace-nowrap border-t border-border-subtle [&_a]:!whitespace-nowrap";
const BAR_LINE = "flex h-7 min-w-0 items-center";

/** The same lines of a `MirrorBars` in the shared image, which is the desktop layout whatever the screen it is made on: one line a row. */
const IMAGE_GRID = "[[data-capture-frame]_&]:grid-cols-[minmax(0,auto)_auto_minmax(0,1fr)_minmax(0,1fr)_auto]";
const IMAGE_NAME = "[[data-capture-frame]_&]:col-auto [[data-capture-frame]_&]:h-[var(--rh)] [[data-capture-frame]_&]:items-center [[data-capture-frame]_&]:pr-1";
const IMAGE_BAR = "[[data-capture-frame]_&]:h-[var(--rh)] [[data-capture-frame]_&]:border-t [[data-capture-frame]_&]:border-t-border-subtle";

/** The room of the bars of this file: never less than their rows need. On a phone every row takes two lines and the drawing its own height. */
export function BarsFill({ rows, height, children }: { rows: number; height: number; children: (height: number) => ReactNode }) {
  return useIsPhone() ? <>{children(0)}</> : <ChartFill height={Math.max(height, HEAD + rows * LEAST)}>{children}</ChartFill>;
}

/** Shown in the shared image only. */
export const IMAGE_ONLY = "hidden [[data-capture-frame]_&]:inline-flex";

/**
 * How many rows of a `MirrorBars` are drawn, for its legend: `count` on the page. The shared image drops the last rows when
 * the panel is too tall for it, after the page was copied: there the browser counts the rows that are left.
 */
export function DrawnRows({ count }: { count: number }) {
  return (
    <>
      <span data-capture-hide>{formatCount(count)}</span>
      <span aria-hidden className={cn(IMAGE_ONLY, "after:content-[counter(drawn-rows)]")} />
    </>
  );
}

/** The hover card of a row, for the bars of this file. */
function useTip<R extends { id: string }>(rows: readonly R[], tip: ((row: R) => ReactNode) | undefined) {
  const { anchor, show, hide } = useRowTip();
  const active = tip && anchor ? rows.find((row) => row.id === anchor.key) : undefined;
  return {
    hide: tip ? hide : undefined,
    on: (row: R) => (tip ? { onPointerMove: (event: { clientX: number; currentTarget: HTMLElement }) => show(row.id, event.clientX, event.currentTarget.getBoundingClientRect().top) } : {}),
    card: tip ? <RowTipCard anchor={active ? anchor : null}>{active ? tip(active) : null}</RowTipCard> : null,
  };
}

export interface ZeroRow {
  id: string;
  name: ReactNode;
  /** Null when it is not read: no bar, and `text` says so. */
  value: number | null;
  text: ReactNode;
  ink: InkId;
}

/** One signed figure a row, as a bar from a zero all the rows share: a gain to the right, a loss to the left. On a phone the name takes a line of its own, so it is read whole. */
export function ZeroBars({ rows, height, caption, head, tip }: { rows: readonly ZeroRow[]; height: number; caption: string; head: { name: string; value: string }; tip?: (row: ZeroRow) => ReactNode }) {
  const phone = useIsPhone();
  const { hide, on, card } = useTip(rows, tip);
  const rowHeight = rowHeightOf(height, rows.length, LEAST);
  const values = rows.map((row) => row.value ?? 0);
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const line = phone ? BAR_LINE : CELL;
  return (
    <div className="min-w-0" onPointerLeave={hide}>
      <div role="table" aria-label={caption} data-chart="vault-zero-bars" style={{ ["--rh" as string]: `${rowHeight}px`, ["--bar" as string]: `${thickness(rowHeight)}px` }} className={cn("grid gap-x-3 text-[13px] leading-[18px]", phone ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto]")}>
        <div role="row" className="contents">
          <span role="columnheader" className={HEAD_CELL}>{head.name}</span>
          {!phone && <span aria-hidden />}
          <span role="columnheader" className={cn(HEAD_CELL, "justify-end")}>{head.value}</span>
        </div>
        {rows.map((row) => {
          const size = (Math.abs(row.value ?? 0) / span) * 100;
          return (
            <div key={row.id} role="row" className="group/row contents">
              <span role="rowheader" {...on(row)} style={phone ? { gridColumn: "1 / -1" } : undefined} className={phone ? NAME_LINE : CELL}>{row.name}</span>
              <span role="cell" aria-hidden {...on(row)} className={cn(line, "relative")}>
                <i style={{ left: `${zero.toFixed(2)}%` }} className="absolute inset-y-0 w-px bg-border-strong" />
                {row.value !== null && row.value !== 0 && <i style={{ left: `${(row.value < 0 ? zero - size : zero).toFixed(2)}%`, width: `${size.toFixed(2)}%` }} className={cn("absolute top-1/2 h-[var(--bar)] min-w-px -translate-y-1/2 rounded-[1px]", INK[row.ink].bg)} />}
              </span>
              <span role="cell" {...on(row)} className={cn(line, "mono justify-end whitespace-nowrap")}>{row.text}</span>
            </div>
          );
        })}
      </div>
      {card}
    </div>
  );
}

export interface MirrorRow {
  id: string;
  name: ReactNode;
  left: { value: number; text: string };
  right: { value: number; text: string };
}

/**
 * Two measures of the same rows back to back, each on ITS OWN scale (a number of vaults, dollars): the shapes compare, the
 * lengths of the two sides do not, unless `shared` gives them one scale (two amounts of dollars). On a phone the name takes a line of its own, so the bars keep their room.
 */
export function MirrorBars({ rows, height, caption, head, inks = { left: "grey", right: "blue" }, shared = false }: { rows: readonly MirrorRow[]; height: number; caption: string; head: { name: string; left: string; right: string }; inks?: { left: InkId; right: InkId }; shared?: boolean }) {
  const phone = useIsPhone();
  const rowHeight = rowHeightOf(height, rows.length, LEAST);
  const own = { left: Math.max(0, ...rows.map((row) => row.left.value)) || 1, right: Math.max(0, ...rows.map((row) => row.right.value)) || 1 };
  const both = Math.max(own.left, own.right);
  const most = shared ? { left: both, right: both } : own;
  const bar = (row: MirrorRow, side: "left" | "right") => {
    const { value } = row[side];
    return value > 0 ? <i aria-hidden style={{ width: `${Math.max(0.4, (value / most[side]) * 100).toFixed(1)}%` }} className={cn("block h-[var(--bar)] min-w-px rounded-[1px]", INK[inks[side]].bg)} /> : null;
  };
  const line = phone ? cn(BAR_LINE, IMAGE_BAR) : CELL;
  return (
    <div role="table" aria-label={caption} data-chart="vault-mirror-bars" style={{ ["--rh" as string]: `${rowHeight}px`, ["--bar" as string]: `${thickness(rowHeight)}px` }} className={cn("grid min-w-0 gap-x-2 text-[13px] leading-[18px]", phone ? cn("grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]", IMAGE_GRID) : "grid-cols-[minmax(0,auto)_auto_minmax(0,1fr)_minmax(0,1fr)_auto]")}>
      <div role="row" className="contents">
        <span role="columnheader" className={cn(HEAD_CELL, phone && "sr-only [[data-capture-frame]_&]:not-sr-only")}>{head.name}</span>
        <span role="columnheader" style={{ gridColumn: "span 2" }} className={cn(HEAD_CELL, "justify-end")}>{head.left}</span>
        <span role="columnheader" style={{ gridColumn: "span 2" }} className={HEAD_CELL}>{head.right}</span>
      </div>
      {rows.map((row) => (
        <div key={row.id} role="row" className="group/row contents">
          <span role="rowheader" className={cn("[counter-increment:drawn-rows]", phone ? cn("col-span-full", NAME_LINE, IMAGE_NAME) : cn(CELL, "whitespace-nowrap pr-1"))}>{row.name}</span>
          <span role="cell" className={cn(line, "mono justify-end whitespace-nowrap")}>{row.left.text}</span>
          <span aria-hidden className={cn(line, "justify-end")}>{bar(row, "left")}</span>
          <span aria-hidden className={cn(line, "-ml-2 border-l border-l-border-strong")}>{bar(row, "right")}</span>
          <span role="cell" className={cn(line, "mono justify-end whitespace-nowrap")}>{row.right.text}</span>
        </div>
      ))}
    </div>
  );
}
