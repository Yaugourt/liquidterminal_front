"use client";

import { useState, type ReactNode } from "react";
import { formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { niceTicks, useMeasuredWidth } from "./useMeasuredWidth";

/** One bar of a stacked histogram: two stacked amounts at a time. */
export interface StackedBucket {
  /** Start of the bar, epoch ms. */
  t: number;
  /** The amount at the bottom of the bar (longs liquidated). */
  below: number;
  /** The amount on top (shorts liquidated). */
  above: number;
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
}

const TOP = 24;
const BOTTOM = 24;

const pad = (n: number) => String(n).padStart(2, "0");
const hour = (ms: number) => `${pad(new Date(ms).getUTCHours())}:${pad(new Date(ms).getUTCMinutes())}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = (ms: number) => `${new Date(ms).getUTCDate()} ${MONTHS[new Date(ms).getUTCMonth()]}`;

/**
 * The stacked histogram of a series in time with two sides (the liquidations
 * of the last 24 hours, longs and shorts): one scale from zero to the tallest
 * bar, which carries its value; grid values sit above their lines; the time
 * axis marks every 6 hours. Drawn at the real pixel size of its box. The tip
 * follows the pointer along the bars. A bar of zero is not drawn; an empty
 * period is empty, never a flat line.
 */
export function StackedBars({ buckets, height = 220, label, tip, tones = { below: "down", above: "up" } }: StackedBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = buckets.length;
  const totals = buckets.map((b) => b.below + b.above);
  const max = Math.max(1, ...totals);
  const tallest = totals.indexOf(max);
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / max);
  const step = count > 0 ? width / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const ticks = niceTicks(0, max, 3).filter((tick) => tick > 0 && y(tick) - TOP > 16);
  const maxX = Math.min(Math.max(tallest * step + step / 2, 28), Math.max(28, width - 28));
  const fill = (tone: "down" | "up") => (tone === "down" ? "fill-down" : "fill-up");

  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (count === 0) return;
    const index = Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left) / step)));
    setAnchor({ key: String(index), index, x: rect.left + index * step + step / 2, y: Math.max(rect.top + y(totals[index]), clientY - 24, rect.top + 4) });
  };

  return (
    <div
      ref={boxRef}
      data-chart="stacked-bars"
      style={{ height }}
      className="relative w-full touch-pan-y"
      onPointerMove={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={0} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {anchor && <rect x={anchor.index * step} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {buckets.map((bucket, index) => {
            const x = index * step + gap / 2;
            const base = y(0);
            const belowTop = bucket.below > 0 ? Math.min(y(bucket.below), base - 1) : base;
            const aboveTop = bucket.above > 0 ? Math.min(y(bucket.below + bucket.above), belowTop - 1) : belowTop;
            return (
              <g key={bucket.t}>
                {bucket.below > 0 && <rect x={x} y={belowTop} width={barWidth} height={base - belowTop} className={`${fill(tones.below)} socle-grow-y`} />}
                {bucket.above > 0 && <rect x={x} y={aboveTop} width={barWidth} height={belowTop - aboveTop} className={`${fill(tones.above)} socle-grow-y`} />}
              </g>
            );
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
          {buckets.map((bucket, index) => {
            const d = new Date(bucket.t);
            if (d.getUTCMinutes() !== 0 || d.getUTCHours() % 6 !== 0) return null;
            const x = index * step;
            return (
              <g key={`x${bucket.t}`}>
                <line x1={x} x2={x} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, 22), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {d.getUTCHours() === 0 ? dayMonth(bucket.t) : hour(bucket.t)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(buckets[anchor.index]) : null}</RowTipCard>
    </div>
  );
}

/** "21 Nov, 09:30 to 10:00 UTC": the span of a bar, for its tip. */
export function bucketSpan(startMs: number, lengthMs: number): string {
  return `${dayMonth(startMs)}, ${hour(startMs)} to ${hour(startMs + lengthMs)} UTC`;
}
