"use client";

import { useState, type ReactNode } from "react";
import { formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";

/** One UTC day of a daily series. `value: null` is a day with no reading: a hatched slot, never a zero bar. */
export interface DaySlot {
  /** UTC date, `2026-12-05`. */
  day: string;
  value: number | null;
}

interface DayBarsProps {
  slots: readonly DaySlot[];
  height?: number;
  label: string;
  tip: (slot: DaySlot) => ReactNode;
  /** Name of the empty slots in the tip. */
  emptyLabel?: string;
}

const TOP = 24;
const BOTTOM = 24;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `2026-12-05` as `5 Dec`. */
export function dayLabel(day: string): string {
  const [, month, date] = day.split("-");
  return `${Number(date)} ${MONTHS[Number(month) - 1]}`;
}

/**
 * Vertical bars, one per UTC day, on a scale from zero to the tallest bar,
 * which carries its value. The time axis marks one day in seven. A day with
 * no reading is a hatched slot. Drawn at the real pixel size of its box.
 */
export function DayBars({ slots, height = 200, label, tip }: DayBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = slots.length;
  const values = slots.map((slot) => slot.value ?? 0);
  const max = Math.max(1, ...values);
  const tallest = values.indexOf(max);
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / max);
  const step = count > 0 ? width / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const ticks = niceTicks(0, max, 3).filter((tick) => tick > 0 && y(tick) - TOP > 16);
  const maxX = Math.min(Math.max(tallest * step + step / 2, 28), Math.max(28, width - 28));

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
            const top = Math.min(y(slot.value), y(0) - 1);
            return <rect key={slot.day} x={x} y={top} width={barWidth} height={y(0) - top} className="fill-text-primary socle-grow-y" />;
          })}
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) =>
            Math.abs(maxX - 20) > 70 || y(tick) - (TOP - 8) > 20 ? (
              <text key={tick} x={0} y={y(tick) - 6} className="mono fill-text-secondary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
                {formatUsdAxis(tick)}
              </text>
            ) : null
          )}
          <text x={maxX} y={TOP - 8} textAnchor="middle" className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
            {formatUsdFigure(max)}
          </text>
          {slots.map((slot, index) => {
            // One label a week, counted back from the newest day, so the last day always has one.
            if ((count - 1 - index) % 7 !== 0) return null;
            const x = index * step + step / 2;
            return (
              <g key={`x${slot.day}`}>
                <line x1={x} x2={x} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, 22), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {dayLabel(slot.day)}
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
