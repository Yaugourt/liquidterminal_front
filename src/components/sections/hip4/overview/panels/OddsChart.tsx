"use client";

import type { ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { useCursor } from "../../../perpetuals/shared/useCursor";
import { HOUR_MS } from "../odds-model";

/** Six lines told apart by a colour, the last two also by dashes. */
export const LINE_INKS = [
  { stroke: "stroke-series-1", fill: "fill-series-1", swatch: "border-series-1", dashed: false },
  { stroke: "stroke-series-4", fill: "fill-series-4", swatch: "border-series-4", dashed: false },
  { stroke: "stroke-series-3", fill: "fill-series-3", swatch: "border-series-3", dashed: false },
  { stroke: "stroke-text-primary", fill: "fill-text-primary", swatch: "border-text-primary", dashed: false },
  { stroke: "stroke-series-2", fill: "fill-series-2", swatch: "border-series-2", dashed: true },
  { stroke: "stroke-series-5", fill: "fill-series-5", swatch: "border-series-5", dashed: true },
] as const;

export interface OddsChartLine {
  id: number;
  name: string;
  /** One value per hour from `from`, null where the hour has no reading: never joined over. */
  values: ReadonlyArray<number | null>;
}

interface OddsChartProps {
  lines: readonly OddsChartLine[];
  from: number;
  label: string;
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  height: number;
}

const TOP = 10;
const FOOT = 24;
const LEFT = 38;
const NAME_STEP = 15;
const CHAR = 6.7;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

const cut = (text: string, chars: number) => (text.length <= chars ? text : `${text.slice(0, Math.max(1, chars - 1)).trimEnd()}…`);

/** The names at the right, each as near the end of its line as the others leave room for. */
function namePlaces(targets: readonly number[], top: number, bottom: number): number[] {
  const order = targets.map((_, i) => i).sort((a, b) => targets[a] - targets[b]);
  const places = [...targets];
  let floor = top;
  for (const i of order) {
    places[i] = Math.max(floor, targets[i]);
    floor = places[i] + NAME_STEP;
  }
  let ceil = bottom;
  for (const i of [...order].reverse()) {
    places[i] = Math.min(ceil, places[i]);
    ceil = places[i] - NAME_STEP;
  }
  return places;
}

/** Odds from 0 to 100% by UTC hour, one line per outcome, its name at the end of the line. */
export function OddsChart({ lines, from, label, tip, describe, height }: OddsChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const count = lines[0]?.values.length ?? 0;
  const nameWidth = width < 560 ? Math.round(width * 0.3) : Math.min(210, Math.round(width * 0.22));
  const right = Math.max(LEFT, width - nameWidth);
  const base = height - FOOT;
  const x = (index: number) => LEFT + (count > 1 ? index / (count - 1) : 0.5) * (right - LEFT);
  const y = (value: number) => TOP + (base - TOP) * (1 - value);
  const cursor = useCursor({ count, x, nearest: (px) => Math.round(((px - LEFT) / (right - LEFT || 1)) * (count - 1)), top: TOP, describe });

  // Hours of the day over one day, days of the month over more: as many as stand 56 px apart.
  const daily = count > 49;
  let step = daily ? 24 : 3;
  while (count > 1 && step < count && (step / (count - 1)) * (right - LEFT) < 56) step *= 2;
  const marks = Array.from({ length: count }, (_, i) => i).filter((i) => ((from + i * HOUR_MS) / HOUR_MS) % step === (daily ? (Math.ceil(from / HOUR_MS / 24) * 24) % step : 0));

  const ends = lines.map((line) => {
    let last = line.values.length - 1;
    while (last >= 0 && line.values[last] === null) last--;
    return { last, y: y(line.values[last] ?? 0) };
  });
  const places = namePlaces(ends.map((end) => end.y), TOP + 4, base - 2);
  const chars = Math.floor((nameWidth - 14) / CHAR);

  return (
    <div ref={ref} data-chart="odds" role="group" aria-label={label} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" {...cursor.handlers}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {TICKS.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {tick * 100}%
              </text>
            </g>
          ))}
          {cursor.index !== null && <line x1={x(cursor.index)} x2={x(cursor.index)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {lines.map((line, n) => {
            const ink = LINE_INKS[n % LINE_INKS.length];
            let path = "";
            const lone: number[] = [];
            line.values.forEach((value, i) => {
              if (value === null) return;
              const joined = i > 0 && line.values[i - 1] !== null;
              path += `${joined ? "L" : "M"}${x(i).toFixed(1)} ${y(value).toFixed(1)}`;
              if (!joined && (i + 1 >= line.values.length || line.values[i + 1] === null)) lone.push(i);
            });
            const end = ends[n];
            return (
              <g key={line.id} data-line>
                <path d={path} fill="none" strokeWidth={1.75} strokeLinejoin="round" strokeDasharray={ink.dashed ? "5 3" : undefined} className={ink.stroke} />
                {lone.map((i) => (
                  <circle key={i} cx={x(i)} cy={y(line.values[i] ?? 0)} r={2} className={ink.fill} />
                ))}
                {cursor.index !== null && line.values[cursor.index] !== null && <circle cx={x(cursor.index)} cy={y(line.values[cursor.index] ?? 0)} r={3} className={ink.fill} />}
                {end.last >= 0 && (
                  <>
                    <line x1={x(end.last)} y1={end.y} x2={right + 6} y2={places[n]} strokeWidth={1} className={`${ink.stroke} opacity-60`} />
                    <text data-end-name x={right + 9} y={places[n] + 4} className={`${ink.fill} text-[12px] font-medium`}>
                      {cut(line.name, chars)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
          {marks.map((i) => {
            const at = from + i * HOUR_MS;
            const text = daily ? formatUtcDay(at) : formatUtcClock(at);
            return (
              <text key={i} x={Math.max(x(i), LEFT + 12)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                {text}
              </text>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {cursor.spoken}
      </span>
      <RowTipCard anchor={cursor.anchor}>{cursor.index === null ? null : tip(cursor.index)}</RowTipCard>
    </div>
  );
}
