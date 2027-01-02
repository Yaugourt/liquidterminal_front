"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";

/** One line of the chart: its name (the legend says it) and one value per slot, oldest first. */
export interface ChartSeries {
  id: string;
  label: string;
  /** Stroke class of the line: `stroke-series-1`, `stroke-text-primary`. */
  stroke: string;
  values: ReadonlyArray<number | null>;
  /** A dashed line, for a series that is a second reading of the same thing. */
  dashed?: boolean;
}

/** A level the chart marks across its width (a cap, the kink of the rate curve), named in the gutter on the right. */
export interface ChartReference {
  value: number;
  label: string;
}

interface MultiLineChartProps {
  series: readonly ChartSeries[];
  references?: readonly ChartReference[];
  marks: ReadonlyArray<{ index: number; label: string }>;
  formatValue: (value: number) => string;
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  label: string;
  height?: number;
  /** Keeps the right gutter without a level to name, so the days line up with the chart above. */
  keepGutter?: boolean;
}

const TOP = 12;
const BOTTOM = 24;
/** The gutter on the right where the reference lines are named, outside the plot so no line runs under a label. */
const GUTTER = 72;
/** The width of one character of the axis, and the gap between its values and the plot, in px. */
const CHAR = 7.3;
const AXIS_GAP = 8;
/** The least room between two day labels of the time axis, in px. */
const MARK_GAP = 64;

/**
 * Several lines in time on one scale that starts at zero, drawn at the real pixel size of the box: grid lines with their
 * values in a gutter on the left, the reference levels dotted across the plot and named in a gutter on the right, the time axis from the marks
 * given. A hole breaks a line, a lone value is a dot. The tip follows the pointer; the arrow keys, Home and End move a
 * cursor when the chart has the focus. Built here because the kit's `LineChart` draws a single series (to move into the
 * kit once a second page needs it).
 */
export function MultiLineChart({ series, references = [], marks, formatValue, tip, describe, label, height = 240, keepGutter = false }: MultiLineChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const count = Math.max(0, ...series.map((line) => line.values.length));
  const real = [...series.flatMap((line) => line.values.filter((value): value is number => value !== null)), ...references.map((reference) => reference.value)];
  const low = 0;
  const highest = real.length === 0 ? 0 : Math.max(...real);
  // The scale runs to the first round tick at or above the highest value of every line and level drawn, plus room for
  // that tick's label, so no line ever sits above the last written value.
  const rough = niceTicks(0, highest > 0 ? highest : 1, 4);
  const tickStep = rough.length > 1 ? rough[1] - rough[0] : highest || 1;
  const topTick = Math.max(tickStep, Math.ceil(highest / tickStep - 1e-9) * tickStep);
  const high = topTick * 1.05;
  const ticks = niceTicks(low, high, 4);
  // Every chart of the page keeps room for four characters at least, so two charts one above the other share their days.
  const left = Math.ceil(Math.max(4, ...ticks.map((tick) => formatValue(tick).length)) * CHAR) + AXIS_GAP;
  const plotWidth = Math.max(0, width - left - (references.length > 0 || keepGutter ? GUTTER : 0));
  const right = left + plotWidth;
  const plot = height - TOP - BOTTOM;
  const step = count > 1 ? plotWidth / (count - 1) : 0;
  const x = (index: number) => left + (count > 1 ? index * step : plotWidth / 2);
  const y = (value: number) => TOP + plot * (1 - (value - low) / (high - low));

  // A mark closer than this to the one before is dropped, so the day labels never run into each other on a narrow box.
  const shownMarks: Array<{ index: number; label: string }> = [];
  for (const mark of marks) {
    const previous = shownMarks[shownMarks.length - 1];
    if (!previous || x(mark.index) - x(previous.index) >= MARK_GAP) shownMarks.push(mark);
  }

  const paths = series.map((line) => {
    const runs: string[] = [];
    const dots: number[] = [];
    let run: number[] = [];
    const flush = () => {
      if (run.length >= 2) runs.push(run.map((index, i) => `${i === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(line.values[index] as number).toFixed(1)}`).join(""));
      else if (run.length === 1) dots.push(run[0]);
      run = [];
    };
    line.values.forEach((value, index) => (value === null ? flush() : run.push(index)));
    flush();
    return { line, runs, dots };
  });

  // Two reference labels closer than a line of text are stacked so neither covers the other.
  const placed: Array<ChartReference & { at: number }> = [];
  for (const reference of [...references].sort((a, b) => b.value - a.value)) {
    let at = y(reference.value);
    const previous = placed[placed.length - 1];
    if (previous && at - previous.at < 14) at = previous.at + 14;
    placed.push({ ...reference, at });
  }

  const place = (index: number | null, rect: DOMRect, clientY?: number) => {
    setCursor(index);
    if (index === null) return setAnchor(null);
    setAnchor({ key: String(index), x: rect.left + x(index), y: clientY ?? rect.top + TOP - 8 });
  };
  const slotAt = (clientX: number, rect: DOMRect) => (count > 1 && step > 0 ? Math.min(count - 1, Math.max(0, Math.round((clientX - rect.left - left) / step))) : 0);
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = slotAt(event.clientX, rect);
    if (index !== cursor) place(index, rect, Math.max(rect.top + 4, event.clientY - 24));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? count - 1;
    const next = event.key === "ArrowLeft" ? from - 1 : event.key === "ArrowRight" ? from + 1 : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === "Escape" ? null : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const index = next === null ? null : Math.min(count - 1, Math.max(0, next));
    place(index, event.currentTarget.getBoundingClientRect());
    if (index !== null) setSpoken(describe(index));
  };

  return (
    <div
      ref={boxRef}
      data-chart="lines"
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
            <line key={tick} x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {placed.map((reference) => (
            <g key={reference.label}>
              <line x1={left} x2={right} y1={y(reference.value)} y2={y(reference.value)} className="stroke-text-secondary" strokeWidth={1} strokeDasharray="2 3" />
              <text x={right + 8} y={reference.at + 4} className="mono fill-text-secondary text-[12px]">
                {reference.label}
              </text>
            </g>
          ))}
          {paths.map(({ line, runs, dots }) => (
            <g key={line.id}>
              {runs.map((d) => (
                <path key={d} d={d} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={line.dashed ? "4 3" : undefined} className={line.stroke} />
              ))}
              {dots.map((index) => (
                <circle key={index} cx={x(index)} cy={y(line.values[index] as number)} r={2} className={line.stroke.replace("stroke-", "fill-")} />
              ))}
            </g>
          ))}
          {ticks.map((tick) => (
            <text key={`t${tick}`} x={left - AXIS_GAP} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
              {formatValue(tick)}
            </text>
          ))}
          {cursor !== null && <line x1={x(cursor)} x2={x(cursor)} y1={TOP} y2={height - BOTTOM} className="stroke-border-strong" strokeWidth={1} />}
          {shownMarks.map((mark) => (
            <g key={mark.index}>
              <line x1={x(mark.index)} x2={x(mark.index)} y1={height - BOTTOM} y2={height - BOTTOM + 4} className="stroke-border-strong" strokeWidth={1} />
              <text x={Math.min(Math.max(x(mark.index), left + 22), right - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                {mark.label}
              </text>
            </g>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{cursor !== null && anchor ? tip(cursor) : null}</RowTipCard>
    </div>
  );
}
