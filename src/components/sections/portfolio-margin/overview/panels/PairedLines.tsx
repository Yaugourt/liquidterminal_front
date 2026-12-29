"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";

/** One half of the drawing: a series with its own scale, which runs from its lowest to its highest value. */
export interface PairedLine {
  id: string;
  label: string;
  /** `series-1`, `text-primary`: the colour of the line. */
  stroke: string;
  values: ReadonlyArray<number | null>;
  formatValue: (value: number) => string;
}

interface PairedLinesProps {
  /** Drawn one above the other on the same slots, first on top. */
  lines: readonly [PairedLine, PairedLine];
  /** Stretches of slots shaded across both halves. */
  bands: ReadonlyArray<{ from: number; to: number }>;
  marks: ReadonlyArray<{ index: number; label: string }>;
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  label: string;
  height?: number;
}

/** Room above a half for its name, and under the lower one for the days. */
const HEAD = 24;
const BOTTOM = 24;
const GAP = 12;
const CHAR = 7.3;
const AXIS_GAP = 8;
const MARK_GAP = 64;

/** The scale of a half: its own values with a little room, and the round marks inside it. */
function scaleOf(values: ReadonlyArray<number | null>) {
  const real = values.filter((value): value is number => value !== null);
  if (real.length === 0) return { low: 0, high: 1, ticks: [] as number[] };
  const [least, most] = [Math.min(...real), Math.max(...real)];
  const pad = (most - least) * 0.06 || Math.abs(most) * 0.01 || 1;
  const [low, high] = [least - pad, most + pad];
  return { low, high, ticks: niceTicks(low, high, 3).filter((tick) => tick >= low && tick <= high) };
}

/**
 * Two series of different units on the same days, one above the other: never two scales on one plot, where the crossing
 * of the lines would depend on the scales alone. One cursor and one tip serve both. A hole breaks a line, a lone value is
 * a dot. The arrow keys, Home and End move the cursor when the chart has the focus.
 */
export function PairedLines({ lines, bands, marks, tip, describe, label, height = 320 }: PairedLinesProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const count = Math.max(...lines.map((line) => line.values.length));
  const plot = (height - BOTTOM - GAP) / 2 - HEAD;
  const halves = lines.map((line, i) => {
    const top = HEAD + i * (HEAD + plot + GAP);
    const { low, high, ticks } = scaleOf(line.values);
    return { line, top, ticks, y: (value: number) => top + plot * (1 - (value - low) / (high - low)) };
  });
  const left = Math.ceil(Math.max(3, ...halves.flatMap(({ line, ticks }) => ticks.map((tick) => line.formatValue(tick).length))) * CHAR) + AXIS_GAP;
  const plotWidth = Math.max(0, width - left - 4);
  const step = count > 1 ? plotWidth / (count - 1) : 0;
  const x = (index: number) => left + (count > 1 ? index * step : plotWidth / 2);

  const shownMarks: Array<{ index: number; label: string }> = [];
  for (const mark of marks) {
    const previous = shownMarks[shownMarks.length - 1];
    if (!previous || x(mark.index) - x(previous.index) >= MARK_GAP) shownMarks.push(mark);
  }

  const drawn = halves.map(({ line, y }) => {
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
    return { runs, dots };
  });

  const place = (index: number | null, rect: DOMRect, clientY?: number) => {
    setCursor(index);
    setAnchor(index === null ? null : { key: String(index), x: rect.left + x(index), y: clientY ?? rect.top + 4 });
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (count === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const index = step > 0 ? Math.min(count - 1, Math.max(0, Math.round((event.clientX - rect.left - left) / step))) : 0;
    if (index !== cursor) place(index, rect, Math.max(rect.top + 4, event.clientY - 24));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? count - 1;
    const next = event.key === "ArrowLeft" ? from - 1 : event.key === "ArrowRight" ? from + 1 : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === "Escape" ? null : undefined;
    if (next === undefined || count === 0) return;
    event.preventDefault();
    const index = next === null ? null : Math.min(count - 1, Math.max(0, next));
    place(index, event.currentTarget.getBoundingClientRect());
    if (index !== null) setSpoken(describe(index));
  };

  return (
    <div
      ref={boxRef}
      data-chart="paired-lines"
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
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {halves.map(({ line, top, ticks, y }, i) => (
            <g key={line.id}>
              {bands.map((band) => (
                <rect key={band.from} x={x(band.from)} y={top} width={Math.max(2, x(band.to) - x(band.from))} height={plot} className="fill-down" fillOpacity={0.18} />
              ))}
              <text x={0} y={top - 10} className="fill-text-secondary">
                {line.label}
              </text>
              {ticks.map((tick) => (
                <g key={tick}>
                  <line x1={left} x2={left + plotWidth} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
                  <text x={left - AXIS_GAP} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                    {line.formatValue(tick)}
                  </text>
                </g>
              ))}
              {drawn[i].runs.map((d) => (
                <path key={d} d={d} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className={line.stroke} />
              ))}
              {drawn[i].dots.map((index) => (
                <circle key={index} cx={x(index)} cy={y(line.values[index] as number)} r={2} className={line.stroke.replace("stroke-", "fill-")} />
              ))}
              {cursor !== null && (
                <>
                  <line x1={x(cursor)} x2={x(cursor)} y1={top} y2={top + plot} className="stroke-border-strong" strokeWidth={1} />
                  {line.values[cursor] != null && <circle cx={x(cursor)} cy={y(line.values[cursor])} r={3} className={line.stroke.replace("stroke-", "fill-")} />}
                </>
              )}
            </g>
          ))}
          {shownMarks.map((mark) => (
            <g key={mark.index}>
              <line x1={x(mark.index)} x2={x(mark.index)} y1={height - BOTTOM} y2={height - BOTTOM + 4} className="stroke-border-strong" strokeWidth={1} />
              <text x={Math.min(Math.max(x(mark.index), left + 22), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary">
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
