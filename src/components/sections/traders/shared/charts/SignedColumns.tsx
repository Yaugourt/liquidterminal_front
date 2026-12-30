"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";

export type ColumnTone = "up" | "down" | "accent" | "quiet";
const FILL: Record<ColumnTone, string> = { up: "fill-up", down: "fill-down", accent: "fill-series-1", quiet: "fill-series-5" };

export interface SignedColumn {
  key: string;
  /** Null is a slot with no reading: hatched, never a bar of zero. */
  value: number | null;
  tone: ColumnTone;
}

interface SignedColumnsProps {
  columns: readonly SignedColumn[];
  label: string;
  axisText: (value: number) => string;
  /** The word under a slot; an empty one is not written. */
  slotText: (index: number) => string;
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  /** Count the words back from the last slot (days) or on from the first (ranks, classes). */
  from: "start" | "end";
  /** The figure written past the end of each bar, when every slot has the room for it. */
  valueText?: (value: number) => string;
  height?: number;
}

/** Width of a character of a 12 px mono label. */
const CHAR = 7.4;
const FOOT = 24;
/** Widest a bar gets, px: ten rows on a full page stay bars. */
const WIDEST = 64;

/**
 * Vertical bars from one zero, up for a value above it and down for one under it, on a scale fitted to round marks. For
 * a signed measure in any unit: the kit's `Bars` start at zero and only rise, its `DayBars` write dollars. A slot with no
 * reading is hatched. The tip follows the pointer, the arrow keys move it from slot to slot.
 */
export function SignedColumns({ columns, label, axisText, slotText, tip, describe, from, valueText, height = 220 }: SignedColumnsProps) {
  const [box, width] = useMeasuredWidth<HTMLDivElement>();
  const hatch = `signed-hatch-${useId().replace(/\W/g, "")}`;
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = columns.length;
  const values = columns.flatMap((column) => (column.value === null ? [] : [column.value]));
  const [least, most] = [Math.min(0, ...values), Math.max(0, ...values)];
  const ticks = niceTicks(least, most === least ? least + 1 : most, 4);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  if (ticks.length === 0) ticks.push(0);
  if (ticks[0] > least) ticks.unshift(Number((ticks[0] - step).toFixed(10)));
  if (ticks[ticks.length - 1] < most) ticks.push(Number((ticks[ticks.length - 1] + step).toFixed(10)));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];

  const gutter = Math.ceil(Math.max(...ticks.map((tick) => axisText(tick).length)) * CHAR) + 8;
  const slot = count > 0 ? Math.max(1, width - gutter) / count : 1;
  const written = valueText !== undefined && columns.every((column) => column.value === null || valueText(column.value).length * CHAR + 4 <= slot);
  const top = written ? 20 : 10;
  const bottom = height - FOOT - (written && least < 0 ? 14 : 0);
  const y = (value: number) => bottom - ((value - low) / (high - low || 1)) * (bottom - top);
  const bar = Math.min(WIDEST, Math.max(1, slot - (slot >= 8 ? 2 : slot >= 3 ? 1 : 0)));
  const middle = (index: number) => gutter + index * slot + slot / 2;
  const longest = Math.max(0, ...columns.map((_, index) => slotText(index).length)) * CHAR;
  const every = Math.max(1, Math.ceil((longest + 18) / slot));
  const wordAt = (index: number) => (from === "end" ? count - 1 - index : index) % every === 0;

  const show = (index: number, rect: DOMRect) => setAnchor({ key: columns[index].key, index, x: rect.left + middle(index), y: rect.top + Math.min(y(columns[index].value ?? 0), y(0)) });
  const point = (clientX: number, rect: DOMRect) => {
    if (count > 0) show(Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - gutter) / slot))), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const at = anchor?.index ?? (from === "end" ? count : -1);
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined || count === 0) return;
    event.preventDefault();
    show(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const shown = anchor !== null && anchor.index < count ? anchor.index : null;

  return (
    <div
      ref={box}
      data-chart="signed-columns"
      role="group"
      aria-label={`${label}. Arrow keys move from one bar to the next.`}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => point(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => point(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={gutter - 8} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                {axisText(tick)}
              </text>
            </g>
          ))}
          {shown !== null && <rect x={gutter + shown * slot} y={top} width={slot} height={bottom - top} className="fill-text-primary" fillOpacity={0.06} />}
          {columns.map((column, index) => {
            const x = middle(index) - bar / 2;
            if (column.value === null) return <rect key={column.key} data-column="none" x={x} y={top} width={bar} height={bottom - top} fill={`url(#${hatch})`} opacity={0.6} />;
            if (column.value === 0) return null;
            const end = y(column.value);
            const size = Math.max(1, Math.abs(end - y(0)));
            return (
              <g key={column.key}>
                <rect data-column="value" x={x} y={column.value > 0 ? y(0) - size : y(0)} width={bar} height={size} className={FILL[column.tone]} />
                {written && (
                  <text x={middle(index)} y={column.value > 0 ? y(0) - size - 5 : y(0) + size + 14} textAnchor="middle" className="mono fill-text-secondary">
                    {valueText(column.value)}
                  </text>
                )}
              </g>
            );
          })}
          {columns.map((column, index) => {
            const text = slotText(index);
            if (!wordAt(index) || text === "") return null;
            const half = (text.length * CHAR) / 2;
            return (
              <text key={column.key} x={Math.min(Math.max(middle(index), gutter + half), Math.max(gutter + half, width - half))} y={height - 6} textAnchor="middle" className="mono fill-text-secondary">
                {text}
              </text>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {shown === null ? "" : describe(shown)}
      </span>
      <RowTipCard anchor={shown === null ? null : anchor}>{shown === null ? null : tip(shown)}</RowTipCard>
    </div>
  );
}
