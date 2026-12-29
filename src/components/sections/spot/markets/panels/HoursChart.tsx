"use client";

import type { ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard } from "@/components/socle/RowTip";
import type { SpotBookHour } from "@/services/spot/book-hours";
import { useCursor } from "../../../perpetuals/shared/useCursor";
import { hourText } from "../hours-model";

interface HoursChartProps {
  /** The 24 UTC hours, in order. An hour without figures is left empty. */
  hours: readonly SpotBookHour[];
  /** Hours ringed on the curve: those the panel names, none when it names none. */
  ringed: readonly number[];
  label: string;
  tip: (hour: number) => ReactNode;
  describe: (hour: number) => string;
  height: number;
}

const TOP = 10;
const FOOT = 24;
const CHAR = 7.4;

/**
 * A cost by hour of the day: for each hour a bar from the first to the last quartile of the days and a dot at their median,
 * the medians of two hours that follow each other joined. The scale starts at zero.
 */
export function HoursChart({ hours, ringed, label, tip, describe, height }: HoursChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const most = Math.max(0, ...hours.flatMap((row) => (row.q3 === null ? [] : [row.q3])), ...hours.flatMap((row) => (row.bp === null ? [] : [row.bp]))) || 1;
  const high = most * 1.08;
  const ticks = niceTicks(0, high, 4).filter((tick) => tick <= high);
  const axis = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 3 });
  const gutter = Math.max(28, ...ticks.map((tick) => axis(tick).length * CHAR + 10));
  const right = Math.max(0, width - gutter);
  const slot = right / 24;
  const base = height - FOOT;
  const x = (hour: number) => (hour + 0.5) * slot;
  const y = (value: number) => TOP + (base - TOP) * (1 - value / high);
  // One hour in three where the labels have the room, one in six elsewhere.
  const step = slot * 3 >= 46 ? 3 : 6;
  const cursor = useCursor({ count: 24, x, nearest: (px) => Math.floor(px / (slot || 1)), top: TOP, describe });
  const bar = Math.max(3, Math.min(10, slot * 0.4));

  return (
    <div ref={ref} data-chart="hours" role="group" aria-label={label} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" {...cursor.handlers}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {axis(tick)}
              </text>
            </g>
          ))}
          {cursor.index !== null && <line x1={x(cursor.index)} x2={x(cursor.index)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {hours.map((row) =>
            row.q1 === null || row.q3 === null ? null : <line key={row.hour} data-range x1={x(row.hour)} x2={x(row.hour)} y1={y(row.q1)} y2={y(row.q3)} strokeWidth={bar} className="stroke-series-1/30" />
          )}
          {hours.map((row, i) => {
            const before = hours[i - 1];
            return row.bp === null || !before || before.bp === null ? null : <line key={row.hour} x1={x(before.hour)} y1={y(before.bp)} x2={x(row.hour)} y2={y(row.bp)} strokeWidth={1.75} strokeLinecap="round" className="stroke-series-1" />;
          })}
          {hours.map((row) =>
            row.bp === null ? null : (
              <g key={row.hour}>
                <circle data-point cx={x(row.hour)} cy={y(row.bp)} r={2.5} className="fill-series-1" />
                {ringed.includes(row.hour) && <circle data-ring cx={x(row.hour)} cy={y(row.bp)} r={6} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
              </g>
            )
          )}
          {Array.from({ length: 24 / step }, (_, i) => i * step).map((hour) => (
            <text key={hour} x={Math.max(x(hour), 19)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
              {hourText(hour)}
            </text>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {cursor.spoken}
      </span>
      <RowTipCard anchor={cursor.anchor}>{cursor.index === null ? null : tip(cursor.index)}</RowTipCard>
    </div>
  );
}
