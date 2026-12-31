"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { SCALE_PAD, scaleGutter } from "./scale-gutter";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";

export interface LineChartProps {
  /** One value per slot of an even axis (an hour, a day), oldest first. A `null` is a gap: the line breaks there, it is never bridged or filled in. */
  values: ReadonlyArray<number | null>;
  /** The marks of the time axis: the slot each starts at and its text. */
  marks: ReadonlyArray<{ index: number; label: string }>;
  /** A value as the vertical scale writes it ("+11%"). */
  formatValue: (value: number) => string;
  /** What the tip says about a slot (also for a slot with no value: say so). */
  tip: (index: number) => ReactNode;
  /** What a screen reader hears when the keyboard cursor reaches a slot. */
  describe: (index: number) => string;
  /** Accessible name of the chart. */
  label: string;
  /** Height of the box in px. */
  height?: number;
  /**
   * `zero` (default): zero is always inside the scale, the side of a funding rate is the first thing the line says.
   * `fit`: the scale is the window's own lowest and highest value, for a level that never crosses zero (open
   * interest): a line that moves a few percent would otherwise be flat. The caller says it is fitted (its legend).
   */
  scale?: "zero" | "fit";
  /** Slots the chart points out with a dashed line over the plot (a step of the series), and a word above it when given. */
  events?: ReadonlyArray<{ index: number; label?: string }>;
  /** The least width of the column kept on the left for the marks of the scale. It is always as wide as the longest of them; charts that must line up give the same. */
  gutter?: number;
}

const TOP = 12;
const BOTTOM = 24;

/**
 * A line of one series in time, drawn at the real pixel size of its box (so its 12 px text stays 12 px): grid
 * lines with their values in a column on the left, a dotted line at zero when the series crosses it, and the time axis from
 * the marks the caller gives. A run of consecutive values is one line; a hole breaks it and a single value
 * between two holes is a dot, so the picture never says more than the data does. Fewer than one value draws
 * only the axis. The tip follows the pointer along the slots; the arrow keys, Home and End move a cursor when
 * the chart has the focus.
 */
export function LineChart({ values, marks, formatValue, tip, describe, label, height = 220, scale = "zero", events = [], gutter: least = 0 }: LineChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const count = values.length;
  const real = values.filter((value): value is number => value !== null);
  let low = Math.min(...(scale === "zero" ? [0] : []), ...real);
  let high = Math.max(...(scale === "zero" ? [0] : []), ...real);
  if (real.length === 0) [low, high] = [0, 1];
  else if (high === low) high = low + (scale === "zero" ? 1 : Math.abs(low) * 0.01 || 1);
  const pad = (high - low) * 0.06;
  low -= pad;
  high += pad;
  // A word over a dashed line needs its own row above the plot.
  const top = events.some((event) => event.label) ? TOP + 16 : TOP;
  const plot = height - top - BOTTOM;
  const y = (value: number) => top + plot * (1 - (value - low) / (high - low));
  // A tick whose label reads the same as the one before says nothing (a flat line on a fitted scale gave "44.6%"
  // three times): only the first of such a run is drawn.
  const ticks = niceTicks(low, high, 4)
    .filter((tick) => y(tick) - top > 14 && y(tick) < height - BOTTOM - 2)
    .filter((tick, index, all) => index === 0 || formatValue(tick) !== formatValue(all[index - 1]));
  const gutter = Math.max(least, scaleGutter(ticks.map(formatValue)));
  const step = count > 1 ? Math.max(0, width - gutter) / (count - 1) : 0;
  const x = (index: number) => (count > 1 ? gutter + index * step : (gutter + width) / 2);
  // Every mark keeps its tick, but a label that would touch the one before is left out (seven days on a phone): a
  // label of the 12 px mono face takes about 7.4 px a character, plus 10 px of air.
  const labelled = new Set<number>();
  let lastRight = -Infinity;
  for (const mark of marks) {
    const half = (mark.label.length * 7.4) / 2;
    const at = Math.min(Math.max(x(mark.index), gutter + 22), width - 22);
    if (at - half >= lastRight + 10) {
      labelled.add(mark.index);
      lastRight = at + half;
    }
  }

  // The words of the events, the latest first: one that would be written over another is left out, its line stays.
  const words: Array<{ index: number; label: string; x: number; half: number }> = [];
  for (const event of [...events].sort((a, b) => b.index - a.index)) {
    if (!event.label) continue;
    const half = (event.label.length * 7.4) / 2;
    const at = Math.min(Math.max(x(event.index), gutter + half), Math.max(gutter + half, width - half));
    if (words.every((other) => Math.abs(other.x - at) >= other.half + half + 6)) words.push({ index: event.index, label: event.label, x: at, half });
  }

  // One path per run of consecutive values; a lone value is a dot.
  const runs: string[] = [];
  const dots: number[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 2) runs.push(run.map((index, i) => `${i === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(values[index] as number).toFixed(1)}`).join(""));
    else if (run.length === 1) dots.push(run[0]);
    run = [];
  };
  values.forEach((value, index) => (value === null ? flush() : run.push(index)));
  flush();

  const place = (index: number | null, rect: DOMRect, clientY?: number) => {
    setCursor(index);
    if (index === null) return setAnchor(null);
    const value = values[index];
    setAnchor({ key: String(index), x: rect.left + x(index), y: clientY ?? rect.top + (value === null ? top : Math.max(top, y(value))) - 8 });
  };

  const slotAt = (clientX: number, rect: DOMRect) => (count > 1 && step > 0 ? Math.min(count - 1, Math.max(0, Math.round((clientX - rect.left - gutter) / step))) : 0);

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = slotAt(event.clientX, rect);
    if (index !== cursor) place(index, rect, Math.max(rect.top + 4, event.clientY - 24));
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? count - 1;
    const next = event.key === "ArrowLeft" ? from - 1 : event.key === "ArrowRight" ? from + 1 : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === "Escape" ? null : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const index = next === null ? null : Math.min(count - 1, Math.max(0, next));
    place(index, event.currentTarget.getBoundingClientRect());
    if (index !== null) setSpoken(describe(index));
  };

  return (
    <div
      ref={boxRef}
      data-chart="line"
      style={{ height }}
      role="group"
      aria-label={label}
      tabIndex={0}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && place(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => place(null, event.currentTarget.getBoundingClientRect())}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {low < 0 && high > 0 && <line x1={gutter} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} strokeDasharray="2 3" />}
          {events.map((event) => (
            <line key={`e${event.index}`} data-mark x1={x(event.index)} x2={x(event.index)} y1={top - 4} y2={height - BOTTOM} strokeWidth={1} strokeDasharray="3 3" className="stroke-text-secondary" />
          ))}
          {words.map((word) => (
            <text key={`w${word.index}`} data-mark-label x={word.x} y={top - 8} textAnchor="middle" className="mono fill-text-primary text-[12px]">
              {word.label}
            </text>
          ))}
          {runs.map((d) => (
            <path key={d} d={d} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-text-primary" />
          ))}
          {dots.map((index) => (
            <circle key={index} cx={x(index)} cy={y(values[index] as number)} r={2} className="fill-text-primary" />
          ))}
          {ticks.map((tick) => (
            <text key={`t${tick}`} x={gutter - SCALE_PAD} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {formatValue(tick)}
            </text>
          ))}
          {cursor !== null && (
            <g>
              <line x1={x(cursor)} x2={x(cursor)} y1={top} y2={height - BOTTOM} className="stroke-border-strong" strokeWidth={1} />
              {values[cursor] !== null && <circle cx={x(cursor)} cy={y(values[cursor] as number)} r={3.5} className="fill-text-primary stroke-surface" strokeWidth={1.5} />}
            </g>
          )}
          {marks.map((mark) => (
            <g key={mark.index}>
              <line x1={x(mark.index)} x2={x(mark.index)} y1={height - BOTTOM} y2={height - BOTTOM + 4} className="stroke-border-strong" strokeWidth={1} />
              {labelled.has(mark.index) && (
                <text x={Math.min(Math.max(x(mark.index), gutter + 22), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {mark.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{cursor !== null && anchor ? tip(cursor) : null}</RowTipCard>
    </div>
  );
}
