"use client";

import { useId, useState, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";

export interface DayLine {
  key: string;
  /** The stroke and fill class of the line (`stroke-series-1`). */
  stroke: string;
  /** The fill class of its dots (`fill-series-1`). */
  dot: string;
  /** A fraction per day, `null` for a day with no reading. */
  values: ReadonlyArray<number | null>;
}

const TOP = 14;
const BOTTOM = 24;
const GUTTER = 44;

/**
 * Lines of shares (0 to 100 %) by UTC day. A run of read days is one line, a day with no reading breaks it (it is never
 * bridged) and is hatched behind, and a read day between two holes is a dot, so the picture never says more than the
 * data does. Drawn at the real pixel size of its box. Local to the section: the kit's line chart draws one series.
 */
export function DayLines({ days, lines, height = 220, label, tip }: { days: readonly string[]; lines: readonly DayLine[]; height?: number; label: string; tip: (index: number) => ReactNode }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `lines-hatch-${useId().replace(/:/g, "")}`;

  const count = days.length;
  const plot = height - TOP - BOTTOM;
  const step = count > 0 ? Math.max(0, width - GUTTER) / count : 0;
  const x = (index: number) => GUTTER + index * step + step / 2;
  const y = (value: number) => TOP + plot * (1 - value);
  const every = step > 0 ? Math.max(1, Math.ceil(64 / step)) : 1;
  const missing = days.map((_, index) => lines.every((line) => line.values[index] == null));

  const move = (clientX: number, rect: DOMRect) => {
    if (count === 0 || step === 0) return;
    const index = Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - GUTTER) / step)));
    setAnchor({ key: String(index), index, x: rect.left + x(index), y: rect.top + TOP });
  };

  const runs = (values: ReadonlyArray<number | null>) => {
    const out: Array<Array<[number, number]>> = [];
    let current: Array<[number, number]> = [];
    values.forEach((value, index) => {
      if (value == null) {
        if (current.length > 0) out.push(current);
        current = [];
      } else current.push([index, value]);
    });
    if (current.length > 0) out.push(current);
    return out;
  };

  return (
    <div
      ref={boxRef}
      data-chart="day-lines"
      style={{ height }}
      className="relative w-full touch-pan-y"
      onPointerMove={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          {[0, 0.5, 1].map((tick) => (
            <g key={tick}>
              <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} />
              <text x={GUTTER - 6} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
                {`${Math.round(tick * 100)}%`}
              </text>
            </g>
          ))}
          {days.map((day, index) => (missing[index] ? <rect key={day} data-missing-day x={GUTTER + index * step} y={TOP} width={Math.max(1, step)} height={plot} fill={`url(#${hatch})`} opacity={0.6} /> : null))}
          {anchor && <line x1={x(anchor.index)} x2={x(anchor.index)} y1={TOP} y2={TOP + plot} className="stroke-border-strong" strokeWidth={1} />}
          {lines.map((line) =>
            runs(line.values).map((run) =>
              run.length === 1 ? (
                <circle key={`${line.key}${run[0][0]}`} cx={x(run[0][0])} cy={y(run[0][1])} r={2.5} className={line.dot} />
              ) : (
                <polyline key={`${line.key}${run[0][0]}`} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={line.stroke} points={run.map(([index, value]) => `${x(index)},${y(value)}`).join(" ")} />
              )
            )
          )}
          {days.map((day, index) =>
            (count - 1 - index) % every !== 0 ? null : (
              <g key={`x${day}`}>
                <line x1={x(index)} x2={x(index)} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x(index), GUTTER + 22), width - 22)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                  {formatUtcDay(day)}
                </text>
              </g>
            )
          )}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
