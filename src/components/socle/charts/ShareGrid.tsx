"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ShareGridProps {
  rows: readonly { id: string; label: string }[];
  columns: readonly { id: string; label: string }[];
  /** A fraction; null is a cell with nothing to share, written by `missing`. */
  share: (row: number, column: number) => number | null;
  text: (share: number) => string;
  missing: ReactNode;
  /** The head of the first column. */
  head: string;
  caption: string;
  height?: number;
}

const HEAD = 24;

/**
 * A share per row and column, written in its cell and tinted by its distance from the half: green over it, red under it,
 * nothing at it. The figures are printed, so the tint is a help and never the only way to read a cell.
 */
export function ShareGrid({ rows, columns, share, text, missing, head, caption, height = 220 }: ShareGridProps) {
  const tall = Math.min(56, Math.max(32, Math.floor((height - HEAD) / Math.max(1, rows.length))));
  const headCell = "flex h-6 items-start text-[12px] leading-4 text-text-secondary";
  return (
    <div role="table" aria-label={caption} className="grid gap-x-1 text-[13px] leading-[18px]" style={{ gridTemplateColumns: `minmax(92px,auto) repeat(${columns.length}, minmax(0,1fr))` }}>
      <div role="row" className="contents">
        <span role="columnheader" className={headCell}>{head}</span>
        {columns.map((column) => (
          <span key={column.id} role="columnheader" className={cn(headCell, "justify-center")}>{column.label}</span>
        ))}
      </div>
      {rows.map((row, r) => (
        <div key={row.id} role="row" className="contents">
          <span role="rowheader" style={{ height: tall }} className="flex items-center whitespace-nowrap pr-2">{row.label}</span>
          {columns.map((column, c) => {
            const value = share(r, c);
            // The strongest tint is kept under 45%: the figure over it stays readable in white.
            const strength = value === null ? 0 : Math.min(0.45, Math.abs(value - 0.5) * 1.5);
            return (
              <span key={column.id} role="cell" style={{ height: tall }} className="relative flex items-center justify-center pb-1">
                <i aria-hidden style={{ opacity: strength }} className={cn("absolute inset-x-0 bottom-1 top-0 rounded-[2px]", (value ?? 0) >= 0.5 ? "bg-up" : "bg-down")} />
                <i aria-hidden className="absolute inset-x-0 bottom-1 top-0 rounded-[2px] ring-1 ring-inset ring-border-subtle" />
                <span className="mono relative">{value === null ? missing : text(value)}</span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
