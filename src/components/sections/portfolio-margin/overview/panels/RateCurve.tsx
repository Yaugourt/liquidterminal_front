"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { RATE_CURVE, rateAt } from "../daily";

interface RateCurveProps {
  /** `[utilization, yearly rate]` of every reading, and the last one. */
  readings: readonly (readonly [number, number])[];
  now: readonly [number, number];
  height: number;
  label: string;
  tip: (utilization: number) => ReactNode;
}

const TOP = 14;
const FOOT = 42;
const GUTTER = 46;
const MARKS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const RATES = [0, 0.25, 0.5, 0.75, 1];
const CHAR = 7.3;
const percent = (value: number) => `${Math.round(value * 100)}%`;

/**
 * The yearly borrow rate against the share of a reserve that is borrowed: level up to the bend, then straight up. One faint dot
 * per reading, a full one for the last. The pointer and the arrow keys read the curve, one point of utilization at a time.
 */
export function RateCurve({ readings, now, height, label, tip }: RateCurveProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [at, setAt] = useState<(TipAnchor & { u: number }) | null>(null);
  const span = Math.max(0, width - GUTTER - 8);
  const base = height - FOOT;
  const x = (u: number) => GUTTER + u * span;
  const y = (rate: number) => TOP + (base - TOP) * (1 - rate);
  const curve = `M${x(0)},${y(rateAt(0))}L${x(RATE_CURVE.kink)},${y(rateAt(RATE_CURVE.kink))}L${x(1)},${y(rateAt(1))}`;
  const place = (u: number | null, rect: DOMRect) => setAt(u === null ? null : { key: u.toFixed(2), u, x: rect.left + x(u), y: rect.top + y(rateAt(u)) - 8 });
  const point = (event: { clientX: number; currentTarget: HTMLElement }) => {
    if (span === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    place(Math.min(1, Math.max(0, Math.round(((event.clientX - rect.left - GUTTER) / span) * 100) / 100)), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = at?.u ?? now[0];
    const next = { ArrowLeft: from - 0.01, ArrowRight: from + 0.01, Home: 0, End: 1 }[event.key];
    if (event.key === "Escape") return setAt(null);
    if (next === undefined) return;
    event.preventDefault();
    place(Math.min(1, Math.max(0, Math.round(next * 100) / 100)), event.currentTarget.getBoundingClientRect());
  };
  const word = `Now ${(now[0] * 100).toFixed(1)}% borrowed`;
  const half = (word.length * CHAR) / 2;
  return (
    <div ref={ref} data-chart="pm-rate-curve" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={point} onPointerDown={point} onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)} onKeyDown={onKey} onBlur={() => setAt(null)}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {RATES.map((rate) => (
            <g key={rate}>
              <line x1={GUTTER} x2={x(1)} y1={y(rate)} y2={y(rate)} strokeWidth={1} className={rate === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={GUTTER - 8} y={y(rate) + 4} textAnchor="end" className="mono fill-text-secondary">{percent(rate)}</text>
            </g>
          ))}
          {MARKS.map((mark) => (
            <text key={mark} x={mark === 1 ? x(1) + 8 : x(mark)} y={base + 16} textAnchor={mark === 1 ? "end" : "middle"} className="mono fill-text-secondary">{percent(mark)}</text>
          ))}
          <text x={x(1) + 8} y={height - 6} textAnchor="end" className="fill-text-secondary">Share of the reserve that is borrowed</text>
          <line x1={x(RATE_CURVE.kink)} x2={x(RATE_CURVE.kink)} y1={TOP} y2={base} strokeWidth={1} strokeDasharray="3 3" className="stroke-border-strong" />
          <path d={curve} fill="none" strokeWidth={1.75} strokeLinejoin="round" className="stroke-border-strong" />
          {readings.map(([u, rate], i) => (
            <circle key={i} cx={x(u)} cy={y(rate)} r={3} fillOpacity={0.3} className="fill-text-primary" />
          ))}
          <circle cx={x(now[0])} cy={y(now[1])} r={5.5} strokeWidth={1.5} className="fill-text-primary stroke-surface" />
          <text x={Math.min(Math.max(x(now[0]), GUTTER + half), x(1) - half)} y={y(now[1]) - 14} textAnchor="middle" className="mono fill-text-primary">{word}</text>
          {at && <circle cx={x(at.u)} cy={y(rateAt(at.u))} r={4} strokeWidth={1.5} className="fill-text-primary stroke-surface" />}
        </svg>
      )}
      <RowTipCard anchor={at}>{at ? tip(at.u) : null}</RowTipCard>
    </div>
  );
}
