"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { DepthBand } from "@/services/stable";
import type { DepthRow } from "../charts-model";
import { depthText, usdText } from "../format";
import { HATCH } from "../ink";

/** Width of the hatched end of a floor, px: the bar stops where the reading stops, not where the book does. */
const TAIL = 12;

function Side({ band, max, required, side, bar }: { band: DepthBand; max: number; required: number; side: "bid" | "ask"; bar: number }) {
  const left = side === "bid";
  const share = (value: number) => `${((value / max) * 100).toFixed(2)}%`;
  return (
    // The two halves meet at the axis: no gap of the grid between them. The figures say the same to a screen reader.
    <span aria-hidden className={cn("relative flex h-[var(--rh)] items-center border-t border-border-subtle", left ? "-mr-2 justify-end" : "border-l border-l-border-strong")}>
      <span aria-hidden style={left ? { right: share(required) } : { left: share(required) }} className="absolute inset-y-0 border-l border-dashed border-text-secondary" />
      <i aria-hidden data-bar style={{ width: share(band.usd), height: bar }} className={cn("relative block min-w-px", left ? "bg-series-1" : "bg-series-4")}>
        {band.floor && <i style={{ width: TAIL, backgroundImage: HATCH, ...(left ? { right: "100%" } : { left: "100%" }) }} className={cn("absolute inset-y-0", left ? "text-series-1" : "text-series-4")} />}
      </i>
    </span>
  );
}

/**
 * The dollars waiting within 0.2% of the middle of each book: buyers to the left of the axis, sellers to the right, every
 * bar on one scale from zero. The dashed line is what the documentation asks of a quote asset on each side. A floor ("≥")
 * ends hatched. A table to a screen reader, with every figure written.
 */
export function DepthSidesBars({ rows, rowHeight = 30 }: { rows: readonly DepthRow[]; rowHeight?: number }) {
  // Room past the longest bar for the hatched end of a floor.
  const max = Math.max(...rows.flatMap((row) => [row.bid.usd, row.ask.usd, row.requiredUsd]), 1) * 1.08;
  const required = rows[0]?.requiredUsd ?? 0;
  const bar = Math.round(Math.min(20, Math.max(8, rowHeight / 3)));
  const head = "flex items-end pb-1 text-[12px] leading-4 text-text-secondary";
  const value = "mono flex h-[var(--rh)] items-center whitespace-nowrap border-t border-border-subtle text-[13px]";
  return (
    <div role="table" aria-label={`Dollars within 0.2% of one dollar on each side of each book, against the ${usdText(required)} asked`} data-chart="stable-depth-sides" style={{ "--rh": `${rowHeight}px` } as CSSProperties} className="grid w-full min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-2 text-[13px] leading-[18px]">
      <div role="row" className="contents">
        <span role="columnheader" className={head}>Pair</span>
        <span role="columnheader" className={cn(head, "justify-end")}>Bids</span>
        <span aria-hidden />
        <span aria-hidden />
        <span role="columnheader" className={cn(head, "justify-end")}>Asks</span>
      </div>
      {rows.map((row) => (
        <div key={row.id} role="row" className="contents">
          <span role="rowheader" className="flex h-[var(--rh)] items-center whitespace-nowrap border-t border-border-subtle">{row.symbol}</span>
          <span role="cell" className={cn(value, "justify-end")}>{depthText(row.bid)}</span>
          <Side band={row.bid} max={max} required={row.requiredUsd} side="bid" bar={bar} />
          <Side band={row.ask} max={max} required={row.requiredUsd} side="ask" bar={bar} />
          <span role="cell" className={cn(value, "justify-end")}>{depthText(row.ask)}</span>
        </div>
      ))}
    </div>
  );
}
