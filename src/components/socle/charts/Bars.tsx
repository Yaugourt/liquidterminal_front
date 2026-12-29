"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";

/** One bar: `value: null` is a slot with no reading, drawn hatched, never as a zero bar. */
export interface Bar {
  key: string;
  value: number | null;
  /** The parts a bar is stacked from, the bottom one first; they add up to `value`. A bar without them has one colour. */
  parts?: ReadonlyArray<{ value: number; className: string }>;
  /** A slot read in part only: the hatching stands behind its bar. */
  partial?: boolean;
}

/** A slot the chart points out with a dashed line and a word above it. */
export interface Mark {
  index: number;
  text: string;
}

interface BarsProps {
  bars: readonly Bar[];
  /** Accessible name of the chart. */
  label: string;
  /** A mark of the scale, written in the gutter at the left. */
  axisText: (value: number) => string;
  /** The word under a slot. */
  slotText: (index: number) => string;
  /** What the tip says about a slot. */
  tip: (index: number) => ReactNode;
  marks?: readonly Mark[];
  /** The least slots between two words of the axis. */
  minEvery?: number;
  /** Count the words of the axis back from the last slot (a series of days) or on from the first (the hours of a day). */
  from: "start" | "end";
  height?: number;
  /** The measure is a count: the scale has no mark between two whole numbers. */
  whole?: boolean;
  /** The figure written over each bar, a zero included: left out when a slot is narrower than the longest of them. */
  valueText?: (value: number) => string;
}

const BOTTOM = 24;
/** The width of one character of a 12 px mono label, and the room kept between a label and the plot. */
const CHAR = 7.4;
const GUTTER_PAD = 8;
/** Room between two words under the axis, px. */
const WORD_GAP = 12;

/**
 * Vertical bars on a scale from zero to a round mark at or above the tallest, its marks in a gutter at the left so none
 * sits on a bar. A slot with no reading is hatched. Drawn at the real pixel size of its box; a tip follows the pointer,
 * and the arrow keys move it from one slot to the next.
 * Any unit, any slot (a day, a month, an hour, a rank); `DayBars` is the lighter piece for dollars by day.
 */
export function Bars({ bars, label, axisText, slotText, tip, marks = [], minEvery = 1, from, height = 200, whole = false, valueText }: BarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  // Two charts can share a page: each names its own pattern (letters and digits only, for `url(#…)`).
  const hatchId = `bars-hatch-${useId().replace(/\W/g, "")}`;
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = bars.length;
  const max = Math.max(0, ...bars.map((bar) => bar.value ?? 0));
  const ticks = niceTicks(0, max || 1, 3).filter((tick) => !whole || Number.isInteger(tick));
  // The last mark is at or above the tallest bar, so the scale is read up to it.
  if (ticks[ticks.length - 1] < max) ticks.push(Number((ticks[ticks.length - 1] + (ticks[1] - ticks[0])).toFixed(10)));
  const top = marks.length > 0 ? 24 : valueText ? 20 : 10;
  const ceiling = ticks[ticks.length - 1] || 1;
  const plot = height - top - BOTTOM;
  const y = (value: number) => top + plot * (1 - value / ceiling);
  const gutter = Math.ceil(Math.max(...ticks.map((tick) => axisText(tick).length)) * CHAR) + GUTTER_PAD;
  const span = Math.max(1, width - gutter);
  const step = count > 0 ? span / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const middle = (index: number) => gutter + index * step + step / 2;

  const wordWidth = count > 0 ? Math.max(...bars.map((_, index) => slotText(index).length)) * CHAR : 0;
  const every = step > 0 ? Math.max(minEvery, Math.ceil((wordWidth + WORD_GAP) / step)) : 1;
  // One figure per slot, or none: a figure written over its neighbour says nothing.
  const figureText = valueText && bars.every((bar) => bar.value === null || valueText(bar.value).length * CHAR + 2 <= step) ? valueText : null;
  const wordAt = (index: number) => (from === "end" ? (count - 1 - index) % every === 0 : index % every === 0);

  // The words of the marks, the latest first: one that would be written over another is left out, its line stays.
  const written: Array<{ mark: Mark; x: number; half: number }> = [];
  for (const mark of [...marks].sort((a, b) => b.index - a.index)) {
    const half = (mark.text.length * CHAR) / 2;
    const x = Math.min(Math.max(middle(mark.index), gutter + half), Math.max(gutter + half, width - half));
    if (written.every((other) => Math.abs(other.x - x) >= other.half + half + 6)) written.push({ mark, x, half });
  }

  const show = (index: number, clientY: number, rect: DOMRect) => {
    const value = bars[index]?.value ?? 0;
    setAnchor({ key: String(index), index, x: rect.left + middle(index), y: Math.max(rect.top + y(value), clientY > 0 ? clientY - 24 : 0, rect.top + 4) });
  };
  const indexAt = (clientX: number, rect: DOMRect) => Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - gutter) / (step || 1))));
  const point = (clientX: number, clientY: number, rect: DOMRect) => count > 0 && show(indexAt(clientX, rect), clientY, rect);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const current = anchor?.index ?? count - 1;
    const next = event.key === "ArrowLeft" ? current - (anchor ? 1 : 0) : event.key === "ArrowRight" ? current + (anchor ? 1 : 0) : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (next === null || count === 0) return;
    event.preventDefault();
    show(Math.min(count - 1, Math.max(0, next)), 0, event.currentTarget.getBoundingClientRect());
  };

  return (
    <div
      ref={boxRef}
      data-chart="bars"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one bar to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <pattern id={hatchId} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} />
          ))}
          {anchor && <rect x={gutter + anchor.index * step} y={top} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {bars.map((bar, index) => {
            const x = gutter + index * step + gap / 2;
            const hatch = <rect x={x} y={top} width={barWidth} height={plot} fill={`url(#${hatchId})`} opacity={0.6} />;
            if (bar.value === null) return <g key={bar.key} data-bar="none">{hatch}</g>;
            let below = 0;
            return (
              <g key={bar.key}>
                {bar.partial && <g data-partial>{hatch}</g>}
                {(bar.parts ?? [{ value: bar.value, className: "fill-series-1" }]).map((part) => {
                  // A hairline keeps a small day visible; a zero draws nothing.
                  if (part.value <= 0) return null;
                  const bottom = y(below);
                  below += part.value;
                  const partTop = Math.min(y(below), bottom - 1);
                  return <rect key={part.className} data-bar="value" x={x} y={partTop} width={barWidth} height={bottom - partTop} className={`socle-grow-y ${part.className}`} />;
                })}
              </g>
            );
          })}
          {marks.map((mark) => (
            <line key={mark.index} data-mark x1={middle(mark.index)} x2={middle(mark.index)} y1={top - 6} y2={y(0)} strokeWidth={1} strokeDasharray="3 3" className="stroke-text-primary" />
          ))}
          {written.map(({ mark, x }) => (
            <text key={mark.index} data-mark-label x={x} y={top - 10} textAnchor="middle" className="mono fill-text-primary text-[12px]">
              {mark.text}
            </text>
          ))}
          {figureText &&
            bars.map(
              (bar, index) =>
                bar.value !== null && (
                  <text key={`v${bar.key}`} data-bar-figure x={middle(index)} y={y(bar.value) - 5} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                    {figureText(bar.value)}
                  </text>
                )
            )}
          {ticks.map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {axisText(tick)}
            </text>
          ))}
          {bars.map((bar, index) => {
            if (!wordAt(index)) return null;
            const x = middle(index);
            const half = (slotText(index).length * CHAR) / 2;
            return (
              <g key={`x${bar.key}`}>
                <line x1={x} x2={x} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, gutter + half), Math.max(gutter + half, width - half))} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                  {slotText(index)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
