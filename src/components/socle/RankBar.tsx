import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BAR_TONE_CLASS, type BarTone } from "./tones";

export interface BarSegment {
  value: number;
  tone: BarTone;
}

/**
 * The bar of a ranking row, 8 px high: one or more segments side by side on
 * the scale `max` (the longest bar of the list is the full width). A hairline
 * minimum keeps a tiny value visible.
 */
export function BarCell({ segments, max, className }: { segments: readonly BarSegment[]; max: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex w-full min-w-0 items-center gap-0.5", className)}>
      {/* A zero has no bar: the smallest drawn width is kept for a value above zero only. */}
      {segments.map((segment, index) => segment.value > 0 && (
        <i
          key={index}
          style={{ width: `${Math.max(0.3, (segment.value / max) * 100).toFixed(2)}%` }}
          className={cn("socle-grow-x block h-2 min-w-px rounded-[1px]", BAR_TONE_CLASS[segment.tone])}
        />
      ))}
    </span>
  );
}

export interface RankRow {
  id: string;
  /** The name cell. */
  label: ReactNode;
  segments: readonly BarSegment[];
  /** The value at the right, already formatted. */
  value: ReactNode;
  /** An optional share after the value ("34%"). */
  share?: ReactNode;
}

interface RankBarProps {
  rows: readonly RankRow[];
  /** Scale of the bars. Default: the longest row. Give one to compare several lists on the same scale. */
  max?: number;
  /** Column headings: label, bar, value, share. An empty string leaves a heading blank. */
  head?: readonly [string, string, string, string?];
  /** Height of a row in px (32 dense, 24 in a Capture). */
  rowHeight?: number;
  caption: string;
}

/**
 * Ranked bars: one value per row, the name at the left, a bar, the value and
 * an optional share at the right. For a ranking that needs more than one
 * value per row use `DataTable` with a bar column.
 */
export function RankBar({ rows, max, head, rowHeight = 32, caption }: RankBarProps) {
  const scale = max ?? Math.max(1, ...rows.map((row) => row.segments.reduce((sum, segment) => sum + segment.value, 0)));
  const withShare = rows.some((row) => row.share != null);
  const cell = "flex min-w-0 items-center border-t border-border-subtle";
  return (
    <div
      role="table"
      aria-label={caption}
      style={{ gridTemplateColumns: withShare ? "minmax(0,auto) minmax(48px,1fr) auto 44px" : "minmax(0,auto) minmax(48px,1fr) auto", ["--rh" as string]: `${rowHeight}px` }}
      className="grid items-center gap-x-3 text-sm leading-[18px] max-[760px]:gap-x-2"
    >
      {head && (
        <div role="row" className="contents">
          {head.slice(0, withShare ? 4 : 3).map((heading, index) => (
            <span key={index} role="columnheader" className={cn("flex h-7 items-start text-[12px] leading-4 text-text-secondary", index >= 2 && "justify-end")}>
              {heading}
            </span>
          ))}
        </div>
      )}
      {rows.map((row) => (
        <div key={row.id} role="row" className="contents group/row">
          <span role="rowheader" className={cn(cell, "h-[var(--rh)] whitespace-nowrap group-hover/row:bg-surface-2")}>
            <span className="min-w-0 truncate">{row.label}</span>
          </span>
          <span role="cell" className={cn(cell, "h-[var(--rh)] group-hover/row:bg-surface-2")}>
            <BarCell segments={row.segments} max={scale} />
          </span>
          <span role="cell" className={cn(cell, "mono h-[var(--rh)] justify-end whitespace-nowrap group-hover/row:bg-surface-2")}>
            {row.value}
          </span>
          {withShare && (
            <span role="cell" className={cn(cell, "mono h-[var(--rh)] justify-end text-[12px] text-text-secondary group-hover/row:bg-surface-2")}>
              {row.share}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
