"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { HATCH, INK, type InkId } from "./ink";
import { RowFill } from "./RowFill";

export interface RowPart {
  value: number;
  ink: InkId;
  estimated?: boolean;
}
export interface ChartRow {
  id: string;
  label: ReactNode;
  /** A second, quieter line under the label. */
  sub?: ReactNode;
  /** One bar, or two one under the other to compare two measures. Each is a run of parts drawn one after the other. */
  bars: readonly (readonly RowPart[])[];
  /** Where the bars start on the scale: a step taken from a whole. */
  from?: number;
  /** One figure a bar, in the same order. */
  values: readonly string[];
  strong?: boolean;
}

interface RowsChartProps {
  rows: readonly ChartRow[];
  /** The end of the scale: the whole when the bars are shares of it, else the longest bar. */
  max?: number;
  label: string;
  tip: (index: number) => ReactNode;
  /** The least height of a row, px, and the same on a phone, where the label sits over its bar. */
  rowHeight?: number;
  phoneRowHeight?: number;
}

/** A bar never gets thicker than this, px: past it a tall row gives air, not weight. */
const THICK = 30;

const end = (row: ChartRow) => (row.from ?? 0) + Math.max(...row.bars.map((bar) => bar.reduce((sum, part) => sum + part.value, 0)));

/**
 * Named amounts as horizontal bars on one scale from zero, each with its figure written: the chart of a short list whose
 * names are words. The rows share the height the page gives (`RowFill`), so the bars get thicker, up to `THICK`.
 * On a phone the name goes over its bar. The up and down keys move the tip.
 */
export function RowsChart({ rows, max, label, tip, rowHeight = 34, phoneRowHeight = 50 }: RowsChartProps) {
  const phone = useIsPhone();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const top = max ?? Math.max(...rows.map(end), 0);
  const width = (value: number) => `${top > 0 ? Math.min(100, (value / top) * 100) : 0}%`;
  // On a phone the name, its second line and the bars are one over the other: never less than what they take, with air around.
  const stacked = Math.max(0, ...rows.map((row) => 18 + (row.sub ? 16 : 0) + 4 + row.bars.length * 10 + 16));
  const least = phone ? Math.max(phoneRowHeight, stacked) : rowHeight;
  const show = (index: number, box: DOMRect, x?: number) => setAnchor({ key: String(index), index, x: x ?? box.left + box.width / 2, y: box.top });
  const onKey = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const from = anchor?.index ?? -1;
    const next = { ArrowDown: from + 1, ArrowUp: from - 1, Home: 0, End: rows.length - 1 }[event.key];
    if (next === undefined || rows.length === 0) return;
    event.preventDefault();
    const index = Math.min(rows.length - 1, Math.max(0, next));
    const row = event.currentTarget.children[index];
    if (row) show(index, row.getBoundingClientRect());
  };

  return (
    <RowFill height={rows.length * least}>
      {(height) => (
        <>
          <ul
            aria-label={label}
            tabIndex={0}
            onKeyDown={onKey}
            onBlur={() => setAnchor(null)}
            onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
            style={{ height, gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))` }}
            className={cn("focus-ring grid rounded-[2px] text-[13px] leading-[18px]", !phone && "grid-cols-[fit-content(38%)_minmax(0,1fr)_max-content] gap-x-4")}
          >
            {rows.map((row, index) => (
              <li
                key={row.id}
                onPointerMove={(event) => show(index, event.currentTarget.getBoundingClientRect(), event.clientX)}
                onPointerDown={(event) => show(index, event.currentTarget.getBoundingClientRect(), event.clientX)}
                className={cn(
                  "grid min-h-0 items-center border-t border-border-subtle first:border-t-0",
                  anchor?.index === index && "bg-surface-2",
                  phone ? "grid-cols-[minmax(0,1fr)_max-content] content-center gap-x-3 gap-y-1" : "col-span-full grid-cols-subgrid"
                )}
              >
                <span className={cn("min-w-0", row.strong && "font-semibold")}>
                  {/* A Capture has rows of one line: the second one goes beside the first. */}
                  <span className="block [[data-capture-frame]_&]:inline">{row.label}</span>
                  {row.sub && <span className="block text-[12px] font-normal leading-4 text-text-secondary [[data-capture-frame]_&]:ml-2 [[data-capture-frame]_&]:inline">{row.sub}</span>}
                </span>
                <span aria-hidden className={cn("grid h-full gap-0.5", phone && "order-last col-span-full h-auto")} style={phone ? undefined : { paddingBlock: Math.max(5, (height / rows.length) * 0.22, (height / rows.length - row.bars.length * THICK) / 2) }}>
                  {row.bars.map((bar, at) => (
                    <span key={at} className={cn("flex min-h-[5px]", phone && "h-2")}>
                      {row.from !== undefined && row.from > 0 && <i style={{ width: width(row.from) }} />}
                      {bar.map((part, i) =>
                        part.value > 0 && part.value / (top || 1) >= 0.0008 ? (
                          <i key={i} style={{ width: width(part.value), ...(part.estimated && { backgroundImage: HATCH }) }} className={cn("min-w-px shrink-0", part.estimated ? INK[part.ink].text : INK[part.ink].bg)} />
                        ) : null
                      )}
                    </span>
                  ))}
                </span>
                <span className={cn("mono grid text-right", row.values.length > 1 && !phone && "h-full content-center", row.strong && "font-semibold", phone && row.values.length > 1 && "flex gap-3")}>
                  {row.values.map((value, at) => (
                    <span key={at} className={at > 0 ? "text-text-secondary" : undefined}>{value}</span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <RowTipCard anchor={anchor}>{anchor && anchor.index < rows.length ? tip(anchor.index) : null}</RowTipCard>
        </>
      )}
    </RowFill>
  );
}
