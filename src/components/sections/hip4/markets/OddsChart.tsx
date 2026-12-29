"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import type { Hip4OddsPoint } from "@/services/hip4";
import { agreeing, oddsText, strikeText } from "./odds";

const TOP = 14;
const BOTTOM = 24;
/** The scale's labels stand left of the first strike. */
const LEFT = 52;
const RIGHT = 26;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

interface OddsChartProps {
  /** By rising strike. */
  points: readonly Hip4OddsPoint[];
  /** The price at even odds, marked on the axis; null draws none. */
  even: number | null;
  tip: (point: Hip4OddsPoint) => ReactNode;
  label: string;
  height?: number;
}

/**
 * The odds of ending above each strike, strikes at their real distance, always 0 to 100%. The line joins the strikes
 * that agree with one another; one that does not is an open dot the line never goes through. The tip follows the
 * pointer to the nearest strike; the arrow keys, Home and End do the same when the chart has the focus.
 */
export function OddsChart({ points, even, tip, label, height = 240 }: OddsChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const first = points[0]?.strike ?? 0;
  const span = (points[points.length - 1]?.strike ?? 1) - first || 1;
  const x = (strike: number) => LEFT + ((strike - first) / span) * Math.max(0, width - LEFT - RIGHT);
  const y = (odds: number) => TOP + (height - TOP - BOTTOM) * (1 - odds);
  const line = agreeing(points);

  // A strike whose label would touch the one before keeps its dot and loses its label.
  const labelled = new Set<number>();
  let right = -Infinity;
  for (const { strike } of points) {
    const half = (strikeText(strike).length * 7.4) / 2;
    if (x(strike) - half < right + 10) continue;
    labelled.add(strike);
    right = x(strike) + half;
  }

  const place = (index: number | null, rect: DOMRect) => {
    setCursor(index);
    setAnchor(index === null ? null : { key: String(index), x: rect.left + x(points[index].strike), y: rect.top + y(points[index].mid) - 10 });
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const at = event.clientX - rect.left;
    const nearest = points.reduce((best, point, index) => (Math.abs(x(point.strike) - at) < Math.abs(x(points[best].strike) - at) ? index : best), 0);
    if (points.length > 0 && nearest !== cursor) place(nearest, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? -1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: points.length - 1, Escape: null }[event.key];
    if (next === undefined || points.length === 0) return;
    event.preventDefault();
    const index = next === null ? null : Math.min(points.length - 1, Math.max(0, next));
    place(index, event.currentTarget.getBoundingClientRect());
    if (index !== null) setSpoken(`Above ${strikeText(points[index].strike)}: ${oddsText(points[index].mid)}${points[index].inOrder ? "" : ", does not agree with the other strikes"}`);
  };

  return (
    <div
      ref={boxRef}
      data-chart="odds"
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
          {TICKS.map((tick) => (
            <line key={tick} x1={0} x2={width} y1={y(tick)} y2={y(tick)} className={tick === 0.5 ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} strokeDasharray={tick === 0.5 ? "2 3" : undefined} />
          ))}
          {even !== null && <line x1={x(even)} x2={x(even)} y1={y(0.5)} y2={y(0)} className="stroke-series-1" strokeWidth={1} strokeDasharray="2 3" />}
          <path d={line.map((point, index) => `${index === 0 ? "M" : "L"}${x(point.strike).toFixed(1)},${y(point.mid).toFixed(1)}`).join("")} fill="none" strokeWidth={1.5} strokeLinejoin="round" className="stroke-text-primary" />
          {TICKS.slice(1).map((tick) => (
            <text key={tick} x={0} y={y(tick) + 14} className="mono fill-text-secondary stroke-surface text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px]">
              {`${tick * 100}%`}
            </text>
          ))}
          {points.map((point, index) => (
            <circle
              key={point.strike}
              cx={x(point.strike)}
              cy={y(point.mid)}
              r={index === cursor ? 5 : 3.5}
              strokeWidth={1.5}
              className={point.inOrder ? "fill-text-primary stroke-surface" : "fill-surface stroke-text-secondary"}
            />
          ))}
          {points.map(({ strike }) => (
            <g key={strike}>
              <line x1={x(strike)} x2={x(strike)} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
              {labelled.has(strike) && (
                <text x={x(strike)} y={height - 5} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {strikeText(strike)}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{cursor !== null && anchor && points[cursor] ? tip(points[cursor]) : null}</RowTipCard>
    </div>
  );
}
