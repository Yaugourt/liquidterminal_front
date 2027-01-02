"use client";

import { useId, useMemo } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useSlotCursor } from "@/components/socle/charts/useSlotCursor";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";

/** One bar on a time axis: the span it covers and its value. */
export interface TimeBar {
  start: number;
  end: number;
  value: number;
  /** Still running at the read: drawn lighter. */
  partial?: boolean;
  /** The span in words, and what the tip says of it. */
  name: string;
  facts: readonly { label: string; value: string }[];
}

/** What the cursor stops on: a bar, or a span the source did not serve. */
interface Stop {
  start: number;
  end: number;
  bar: TimeBar | null;
}

const TOP = 22;
const FOOT = 22;
/** A value above zero is at least this tall: a day too small for the scale is still a day that burned something. */
const MIN_PX = 1.5;

/**
 * Bars on a time axis, for the burn of the order priority (local to the section: the kit's `DayBars` reads dollars and
 * draws a hairline for a zero). A bar's width is the span it covers, so a slice the source did not answer shows as its
 * wider neighbour, and a span with no bar at all is hatched (a gap, never a zero). The Y axis has one tick, the tallest
 * value; the median, when given, is a dashed line, its value written above the plot so that no bar runs under it. The
 * pointer, a tap and the arrow keys move one tip, which has the figure of each bar.
 */
export function BurnBars({ bars, from, to, valueText, median, label, axis, height }: { bars: readonly TimeBar[]; from: number; to: number; valueText: (v: number) => string; median?: number | null; label: string; axis: (ms: number) => string; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const hatch = useId().replace(/:/g, "");
  const plot = height - TOP - FOOT;
  const base = TOP + plot;
  const max = bars.reduce((m, b) => Math.max(m, b.value), 0);
  const span = Math.max(1, to - from);
  const x = (ms: number) => ((ms - from) / span) * width;
  const y = (v: number) => base - (max > 0 ? (v / max) * plot : 0);
  const stops = useMemo(() => {
    const sorted = [...bars].sort((a, b) => a.start - b.start);
    const out: Stop[] = [];
    let cursor = from;
    for (const bar of sorted) {
      if (bar.start - cursor > 60_000) out.push({ start: cursor, end: bar.start, bar: null });
      out.push({ start: bar.start, end: bar.end, bar });
      cursor = Math.max(cursor, bar.end);
    }
    if (to - cursor > 60_000 && sorted.length > 0) out.push({ start: cursor, end: to, bar: null });
    return out;
  }, [bars, from, to]);
  const ticks = [from, from + span / 2, to];
  const middle = (stop: Stop) => (x(stop.start) + x(stop.end)) / 2;

  const { index, box, tip } = useSlotCursor({
    count: stops.length,
    label,
    slotAt: (px) => {
      const after = stops.findIndex((stop) => x(stop.end) > px);
      return after === -1 ? stops.length - 1 : after;
    },
    placeOf: (i) => ({ x: middle(stops[i]), y: stops[i].bar === null ? TOP : y(stops[i].bar?.value ?? 0) }),
    tip: (i) => {
      const { bar, start, end } = stops[i];
      if (bar === null) {
        const [first, last] = [axis(start), axis(end - 1)];
        return (
          <>
            <TipTitle>{first === last ? first : `${first} to ${last}`}</TipTitle>
            <TipLine>Not served by the source</TipLine>
          </>
        );
      }
      return (
        <>
          <TipTitle>{bar.name}</TipTitle>
          {bar.facts.map((fact) => <TipLine key={fact.label}><TipFigure label={fact.label} value={fact.value} /></TipLine>)}
          {bar.partial && <TipLine>The day is still running</TipLine>}
        </>
      );
    },
  });

  return (
    <div ref={ref} data-chart="pf-burn" {...box} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          <line x1={0} x2={width} y1={TOP} y2={TOP} className="stroke-border-subtle" strokeWidth={1} />
          {index !== null && <rect x={x(stops[index].start)} y={TOP} width={Math.max(1, x(stops[index].end) - x(stops[index].start))} height={plot} fillOpacity={0.1} className="fill-text-primary" />}
          {stops.map(({ start, end, bar }) => {
            if (bar === null) return <rect key={start} data-gap x={x(start)} y={TOP} width={Math.max(1, x(end) - x(start))} height={plot} fill={`url(#${hatch})`} />;
            if (max <= 0 || bar.value <= 0) return null;
            const left = x(start);
            const w = Math.max(1, x(end) - left - (x(end) - left > 4 ? 1 : 0));
            const h = Math.max(MIN_PX, base - y(bar.value));
            return <rect key={start} data-bar x={left} y={base - h} width={w} height={h} fillOpacity={bar.partial ? 0.5 : undefined} className="fill-text-primary" />;
          })}
          {median != null && median > 0 && max > 0 && (
            <g>
              <line x1={0} x2={width} y1={y(median)} y2={y(median)} className="stroke-series-1" strokeWidth={1} strokeDasharray="4 3" />
              <text x={width} y={TOP - 6} textAnchor="end" className="mono fill-series-1 text-[12px]">
                median {valueText(median)}
              </text>
            </g>
          )}
          <line x1={0} x2={width} y1={base} y2={base} className="stroke-border-strong" strokeWidth={1} />
          {max > 0 && (
            <text x={0} y={TOP - 6} className="mono fill-text-secondary text-[12px]">
              {valueText(max)}
            </text>
          )}
          {ticks.map((tick, i) => (
            <text key={tick} x={x(tick)} y={height - 6} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} className="mono fill-text-secondary text-[12px]">
              {axis(tick)}
            </text>
          ))}
        </svg>
      )}
      {tip}
    </div>
  );
}
