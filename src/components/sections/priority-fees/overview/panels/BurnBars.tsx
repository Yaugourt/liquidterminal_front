"use client";

import { useId } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";

/** One bar on a time axis: the span it covers and its value. */
export interface TimeBar {
  start: number;
  end: number;
  value: number;
  /** Still running at the read: drawn lighter. */
  partial?: boolean;
  /** What the bar's tooltip says. */
  title: string;
}

const HEIGHT = 200;
const TOP = 22;
const FOOT = 22;
/** A bar under this share of the tallest is not drawn: a sliver would read as a value. */
const MIN_SHARE = 0.01;

/**
 * Bars on a time axis, for the burn of the order priority (local to the section: the kit's `DayBars` reads dollars and
 * draws a hairline for a zero). A bar's width is the span it covers, so a slice the source did not answer shows as its
 * wider neighbour, and a span with no bar at all is hatched (a gap, never a zero). The Y axis has one tick, the tallest
 * value; the median, when given, is a dashed line with its value.
 */
export function BurnBars({ bars, from, to, valueText, median, label, axis }: { bars: readonly TimeBar[]; from: number; to: number; valueText: (v: number) => string; median?: number | null; label: string; axis: (ms: number) => string }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const hatch = useId().replace(/:/g, "");
  const plot = HEIGHT - TOP - FOOT;
  const max = bars.reduce((m, b) => Math.max(m, b.value), 0);
  const span = Math.max(1, to - from);
  const x = (ms: number) => ((ms - from) / span) * width;
  const y = (v: number) => TOP + plot - (max > 0 ? (v / max) * plot : 0);
  const sorted = [...bars].sort((a, b) => a.start - b.start);
  const gaps: Array<[number, number]> = [];
  let cursor = from;
  for (const bar of sorted) {
    if (bar.start - cursor > 60_000) gaps.push([cursor, bar.start]);
    cursor = Math.max(cursor, bar.end);
  }
  if (to - cursor > 60_000 && sorted.length > 0) gaps.push([cursor, to]);
  const ticks = [from, from + span / 2, to];

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          <line x1={0} x2={width} y1={TOP} y2={TOP} className="stroke-border-subtle" strokeWidth={1} />
          {gaps.map(([a, b]) => (
            <rect key={a} x={x(a)} y={TOP} width={Math.max(1, x(b) - x(a))} height={plot} fill={`url(#${hatch})`}>
              <title>Not served by the source</title>
            </rect>
          ))}
          {sorted.map((bar) => {
            if (max <= 0 || bar.value < max * MIN_SHARE) return null;
            const left = x(bar.start);
            const w = Math.max(1, x(bar.end) - left - (x(bar.end) - left > 4 ? 1 : 0));
            return (
              <rect key={bar.start} x={left} y={y(bar.value)} width={w} height={TOP + plot - y(bar.value)} fillOpacity={bar.partial ? 0.5 : undefined} className="fill-text-primary">
                <title>{bar.title}</title>
              </rect>
            );
          })}
          {median != null && median > 0 && max > 0 && (
            <g>
              <line x1={0} x2={width} y1={y(median)} y2={y(median)} className="stroke-series-1" strokeWidth={1} strokeDasharray="4 3" />
              <text x={width} y={y(median) - 5} textAnchor="end" className="mono fill-series-1 text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
                median {valueText(median)}
              </text>
            </g>
          )}
          <line x1={0} x2={width} y1={TOP + plot} y2={TOP + plot} className="stroke-border-strong" strokeWidth={1} />
          {max > 0 && (
            <text x={0} y={TOP - 6} className="mono fill-text-secondary text-[12px]">
              {valueText(max)}
            </text>
          )}
          {ticks.map((tick, i) => (
            <text key={tick} x={x(tick)} y={HEIGHT - 6} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="mono fill-text-secondary text-[12px]">
              {axis(tick)}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}
