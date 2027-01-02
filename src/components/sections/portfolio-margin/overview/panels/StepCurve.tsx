"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";

interface StepCurveProps {
  /** Where the curve rises and by how much, in the order of `at` (0 to `max`). It stays level between two steps. */
  steps: ReadonlyArray<{ at: number; by: number }>;
  /** The end of the horizontal axis; it starts at 0. */
  max: number;
  /** The marks of the horizontal axis. */
  marks: readonly number[];
  formatAt: (at: number) => string;
  formatValue: (value: number) => string;
  /** The smallest move of the pointer, and the move of an arrow key, on the horizontal axis. */
  grain: number;
  keyStep: number;
  tip: (at: number) => ReactNode;
  describe: (at: number) => string;
  label: string;
  height?: number;
}

const TOP = 12;
const BOTTOM = 24;
/** The width of one character of the axis, and the gap between its values and the plot, in px. */
const CHAR = 7.3;
const AXIS_GAP = 8;

/**
 * A total that rises by steps along an axis that is not time (the debt past its line as a price falls): the line goes
 * level, then straight up where a step is, so nothing between two steps is made up. Drawn at the real pixel size of its
 * box, the scale from zero. The tip follows the pointer; the arrow keys, Home and End move a cursor when the chart has
 * the focus.
 */
export function StepCurve({ steps, max, marks, formatAt, formatValue, grain, keyStep, tip, describe, label, height = 240 }: StepCurveProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const total = steps.reduce((sum, step) => sum + step.by, 0);
  // The scale runs to the first round mark at or above the end of the curve.
  const rough = niceTicks(0, total > 0 ? total : 1, 4);
  const tickStep = rough.length > 1 ? rough[1] - rough[0] : total || 1;
  const high = Math.max(tickStep, Math.ceil(total / tickStep - 1e-9) * tickStep);
  // A curve that never leaves zero has no scale to write but its zero.
  const ticks = total > 0 ? niceTicks(0, high, 4) : [0];
  const left = Math.ceil(Math.max(...ticks.map((tick) => formatValue(tick).length)) * CHAR) + AXIS_GAP;
  const plotWidth = Math.max(0, width - left);
  const x = (at: number) => left + (at / max) * plotWidth;
  const y = (value: number) => TOP + (height - TOP - BOTTOM) * (1 - value / high);

  let level = 0;
  let line = `M${left},${y(0).toFixed(1)}`;
  for (const step of steps) {
    line += `H${x(step.at).toFixed(1)}`;
    level += step.by;
    line += `V${y(level).toFixed(1)}`;
  }
  line += `H${x(max).toFixed(1)}`;
  const valueAt = (at: number) => steps.reduce((sum, step) => (step.at <= at + 1e-9 ? sum + step.by : sum), 0);

  const snap = (at: number) => Math.min(max, Math.max(0, Math.round(at / grain) * grain));
  const place = (at: number | null, rect: DOMRect, clientY?: number) => {
    setCursor(at);
    setAnchor(at === null ? null : { key: at.toFixed(4), x: rect.left + x(at), y: clientY ?? rect.top + TOP - 8 });
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (plotWidth === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const at = snap(((event.clientX - rect.left - left) / plotWidth) * max);
    if (at !== cursor) place(at, rect, Math.max(rect.top + 4, event.clientY - 24));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? 0;
    const next = event.key === "ArrowLeft" ? from - keyStep : event.key === "ArrowRight" ? (cursor === null ? 0 : from + keyStep) : event.key === "Home" ? 0 : event.key === "End" ? max : event.key === "Escape" ? null : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const at = next === null ? null : snap(next);
    place(at, event.currentTarget.getBoundingClientRect());
    if (at !== null) setSpoken(describe(at));
  };

  return (
    <div
      ref={boxRef}
      data-chart="steps"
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
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
              <text x={left - AXIS_GAP} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {formatValue(tick)}
              </text>
            </g>
          ))}
          <path d={`${line}V${y(0).toFixed(1)}Z`} className="fill-series-1" fillOpacity={0.14} />
          <path d={line} fill="none" strokeWidth={1.75} strokeLinejoin="miter" className="stroke-series-1" />
          {cursor !== null && (
            <>
              <line x1={x(cursor)} x2={x(cursor)} y1={TOP} y2={height - BOTTOM} className="stroke-border-strong" strokeWidth={1} />
              <circle cx={x(cursor)} cy={y(valueAt(cursor))} r={3.5} className="fill-series-1 stroke-surface" strokeWidth={1.5} />
            </>
          )}
          {marks.map((mark) => {
            const text = formatAt(mark);
            const half = (text.length * CHAR) / 2;
            return (
              <g key={mark}>
                <line x1={x(mark)} x2={x(mark)} y1={height - BOTTOM} y2={height - BOTTOM + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(x(mark), width - half)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {text}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{cursor !== null && anchor ? tip(cursor) : null}</RowTipCard>
    </div>
  );
}
