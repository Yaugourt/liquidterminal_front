"use client";

import type { ReactNode } from "react";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { SCALE_CHAR, SCALE_PAD, scaleGutter } from "./scale-gutter";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";
import { useSlotCursor } from "./useSlotCursor";

/** One bar of a stacked histogram: two stacked amounts at a time. */
export interface StackedBucket {
  /** Start of the bar, epoch ms. */
  t: number;
  /** The amount at the bottom of the bar (longs liquidated). */
  below: number;
  /** The amount on top (shorts liquidated). */
  above: number;
  /** A bar that does not cover a whole period (cut by the window's start, or still running): drawn lighter. */
  partial?: boolean;
}

interface StackedBarsProps {
  buckets: readonly StackedBucket[];
  /** Height of the box in px (the DS holds 176 to 264). */
  height?: number;
  /** Accessible description of the whole chart. */
  label: string;
  /** What the tip says about the bar under the pointer. */
  tip: (bucket: StackedBucket) => ReactNode;
  /** Tone of the bottom and the top parts. */
  tones?: { below: "down" | "up"; above: "down" | "up" };
  /**
   * The mark on the time axis under a bar: the label of a bar that carries one, `null` for the others. Default:
   * every 6 hours on the hour (the day at midnight), which suits a 24 hour window; a shorter or longer window
   * gives its own marks.
   */
  axisLabel?: (startMs: number) => string | null;
}

const TOP = 24;
const BOTTOM = 24;

/** The marks of a 24 hour axis: the time every 6 hours, the day at midnight. */
export function sixHourMarks(startMs: number): string | null {
  const d = new Date(startMs);
  if (d.getUTCMinutes() !== 0 || d.getUTCHours() % 6 !== 0) return null;
  return d.getUTCHours() === 0 ? formatUtcDay(startMs) : formatUtcClock(startMs);
}

/**
 * The stacked histogram of a series in time with two sides (the liquidations
 * of the last 24 hours, longs and shorts): one scale from zero to the tallest
 * bar, which carries its value; the grid values have their own column on the left; the time
 * axis marks every 6 hours unless `axisLabel` says otherwise. Drawn at the real pixel size of its box. The tip
 * follows the pointer along the bars, and the arrow keys. A bar of zero is not drawn; an empty
 * period is empty, never a flat line.
 */
export function StackedBars({ buckets, height = 220, label, tip, tones = { below: "down", above: "up" }, axisLabel = sixHourMarks }: StackedBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();

  const count = buckets.length;
  const totals = buckets.map((b) => b.below + b.above);
  const max = Math.max(1, ...totals);
  const tallest = totals.indexOf(max);
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / max);
  const ticks = niceTicks(0, max, 3).filter((tick) => tick > 0 && y(tick) - TOP > 16);
  const gutter = scaleGutter(ticks.map((tick) => formatUsdAxis(tick)));
  const step = count > 0 ? Math.max(1, width - gutter) / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const maxText = formatUsdFigure(max);
  const maxHalf = (maxText.length * SCALE_CHAR) / 2;
  const maxX = Math.min(Math.max(gutter + tallest * step + step / 2, gutter + maxHalf), Math.max(gutter + maxHalf, width - maxHalf));
  const fill = (tone: "down" | "up") => (tone === "down" ? "fill-down" : "fill-up");

  const cursor = useSlotCursor({
    count,
    label,
    slotAt: (x) => Math.floor((x - gutter) / (step || 1)),
    placeOf: (index) => ({ x: gutter + index * step + step / 2, y: y(totals[index]) }),
    tip: (index) => tip(buckets[index]),
  });

  return (
    <div
      ref={boxRef}
      data-chart="stacked-bars"
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      {...cursor.box}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {cursor.index !== null && <rect x={gutter + cursor.index * step} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {buckets.map((bucket, index) => {
            const x = gutter + index * step + gap / 2;
            const base = y(0);
            const belowTop = bucket.below > 0 ? Math.min(y(bucket.below), base - 1) : base;
            const aboveTop = bucket.above > 0 ? Math.min(y(bucket.below + bucket.above), belowTop - 1) : belowTop;
            return (
              <g key={bucket.t}>
                {bucket.below > 0 && <rect x={x} y={belowTop} width={barWidth} height={base - belowTop} fillOpacity={bucket.partial ? 0.5 : undefined} className={`${fill(tones.below)} socle-grow-y`} />}
                {bucket.above > 0 && <rect x={x} y={aboveTop} width={barWidth} height={belowTop - aboveTop} fillOpacity={bucket.partial ? 0.5 : undefined} className={`${fill(tones.above)} socle-grow-y`} />}
              </g>
            );
          })}
          <line x1={gutter} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) => (
            <text key={tick} x={gutter - SCALE_PAD} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {formatUsdAxis(tick)}
            </text>
          ))}
          <text x={maxX} y={TOP - 8} textAnchor="middle" className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
            {maxText}
          </text>
          {buckets.map((bucket, index) => {
            const mark = axisLabel(bucket.t);
            if (mark === null) return null;
            const x = gutter + index * step;
            return (
              <g key={`x${bucket.t}`}>
                <line x1={x} x2={x} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, gutter + 22), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {mark}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {cursor.tip}
    </div>
  );
}

/** "21 Nov, 09:30 to 10:00 UTC": the span of a bar, for its tip. */
export function bucketSpan(startMs: number, lengthMs: number): string {
  return `${formatUtcDay(startMs)}, ${formatUtcClock(startMs)} to ${formatUtcClock(startMs + lengthMs)} UTC`;
}
