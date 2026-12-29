"use client";

import { useState, type ReactNode } from "react";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { LABEL_HALF, weeksBetweenLabels } from "./day-axis";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";

/** One UTC day of a daily series. `value: null` is a day with no reading: a hatched slot, never a zero bar. */
export interface DaySlot {
  /** UTC date, `2026-12-05`. */
  day: string;
  value: number | null;
  /** The day is still running: its bar is drawn lighter (a result that is not final). */
  partial?: boolean;
}

interface DayBarsProps {
  slots: readonly DaySlot[];
  height?: number;
  label: string;
  tip: (slot: DaySlot) => ReactNode;
  /** Name of the empty slots in the tip. */
  emptyLabel?: string;
  /**
   * The values are results: negative ones hang below a zero line, a gain is drawn in the up colour and a loss in the
   * down colour (the colours of a result, never of a side), and every day carries a label when it fits.
   */
  signed?: boolean;
}

const TOP = 24;
const BOTTOM = 24;
/**
 * Vertical bars, one per UTC day, on a scale from zero to the tallest bar,
 * which carries its value. The time axis marks one day in seven, or one every
 * two weeks or more when the box is too narrow for a label a week. A day with
 * no reading is a hatched slot. With `signed` the scale runs from the lowest
 * loss to the highest gain around a zero line, the bar of the largest size
 * (either way) carries its value, and the time axis marks every day that fits.
 * Drawn at the real pixel size of its box.
 */
export function DayBars({ slots, height = 200, label, tip, signed = false }: DayBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = slots.length;
  const values = slots.map((slot) => slot.value ?? 0);
  const max = Math.max(1, ...values);
  const lowest = signed ? Math.min(0, ...values) : 0;
  // The bar that carries its value: the tallest, or with a signed scale the one furthest from zero.
  const tallest = signed ? values.reduce((best, value, index) => (Math.abs(value) > Math.abs(values[best]) ? index : best), 0) : values.indexOf(max);
  const plot = height - TOP - BOTTOM;
  // A signed scale leaves 20 px under the lowest bar, so the figure written under a deep loss does not meet the day labels.
  const min = signed && lowest < 0 ? lowest - ((max - lowest) * 20) / (plot - 20) : lowest;
  const y = (value: number) => TOP + plot * (1 - (value - min) / (max - min));
  const step = count > 0 ? width / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const ticks = niceTicks(min, max, 3).filter((tick) => tick !== 0 && y(tick) - TOP > 16 && height - BOTTOM - y(tick) > 8);
  const maxX = Math.min(Math.max(tallest * step + step / 2, 28), Math.max(28, width - 28));
  const below = signed && values[tallest] < 0;
  // One label a week (more weeks when they would touch), counted back from the newest day, so the last day always has one; a signed chart marks every day that fits.
  const weekly = 7 * weeksBetweenLabels(step);
  const every = signed ? (step >= 54 ? 1 : step >= 27 ? 2 : weekly) : weekly;

  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (count === 0) return;
    const index = Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left) / step)));
    setAnchor({ key: String(index), index, x: rect.left + index * step + step / 2, y: Math.max(rect.top + y(values[index]), clientY - 24, rect.top + 4) });
  };

  return (
    <div
      ref={boxRef}
      data-chart="day-bars"
      style={{ height }}
      className="relative w-full touch-pan-y"
      onPointerMove={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <pattern id="day-bars-hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <line key={tick} x1={0} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {anchor && <rect x={anchor.index * step} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {slots.map((slot, index) => {
            const x = index * step + gap / 2;
            if (slot.value === null) return <rect key={slot.day} x={x} y={TOP} width={barWidth} height={plot} fill="url(#day-bars-hatch)" opacity={0.6} />;
            // A gain stands on the zero line, a loss hangs from it; a hairline keeps a zero day visible.
            const top = slot.value >= 0 ? Math.min(y(slot.value), y(0) - 1) : y(0);
            const bottom = slot.value >= 0 ? y(0) : Math.max(y(slot.value), y(0) + 1);
            const fill = signed ? (slot.value < 0 ? "fill-down" : "fill-up") : "fill-text-primary";
            return <rect key={slot.day} x={x} y={top} width={barWidth} height={bottom - top} fillOpacity={slot.partial ? 0.5 : undefined} className={`${fill} ${slot.value < 0 ? "socle-grow-y socle-grow-y--down" : "socle-grow-y"}`} />;
          })}
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) =>
            Math.abs(maxX - 20) > 70 || y(tick) - (TOP - 8) > 20 ? (
              <text key={tick} x={0} y={y(tick) - 6} className="mono fill-text-secondary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
                {formatUsdAxis(tick)}
              </text>
            ) : null
          )}
          <text x={maxX} y={below ? y(values[tallest]) + 16 : signed ? Math.max(12, y(values[tallest]) - 6) : TOP - 8} textAnchor="middle" className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
            {formatUsdFigure(signed ? values[tallest] : max)}
          </text>
          {slots.map((slot, index) => {
            if ((count - 1 - index) % every !== 0) return null;
            const x = index * step + step / 2;
            // The marks sit on the foot of the plot, which is the zero line unless losses hang below it.
            const foot = y(min);
            return (
              <g key={`x${slot.day}`}>
                <line x1={x} x2={x} y1={foot} y2={foot + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, LABEL_HALF), width - LABEL_HALF)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {formatUtcDay(slot.day)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(slots[anchor.index]) : null}</RowTipCard>
    </div>
  );
}
