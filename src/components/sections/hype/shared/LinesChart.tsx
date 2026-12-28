"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { dayText, monthYearText } from "./format";
import { INK, type InkId } from "./ink";

export interface LineSeries {
  id: string;
  ink: InkId;
  /** One value a day; null breaks the line. */
  values: readonly (number | null)[];
}

const GUTTER = 50;
const TOP = 12;
const FOOT = 22;

function pathOf(values: readonly (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  let pen = "M";
  let out = "";
  values.forEach((value, i) => {
    if (value === null) {
      pen = "M";
      return;
    }
    out += `${pen}${x(i).toFixed(1)},${y(value).toFixed(1)}`;
    pen = "L";
  });
  return out;
}

/**
 * One to four daily lines on one scale fitted to them, with an optional level (dashed, named). Local to the section: the
 * kit's `LineChart` draws one series. The arrow keys move the cursor.
 */
export function LinesChart({ days, series, level, label, axisText, tip, height = 250 }: { days: readonly string[]; series: readonly LineSeries[]; level?: { value: number; text: string }; label: string; axisText: (value: number) => string; tip: (index: number) => ReactNode; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const count = days.length;
  const all = series.flatMap((line) => line.values.filter((value): value is number => value !== null));
  let low = Math.min(...all, ...(level ? [level.value] : []));
  let high = Math.max(...all, ...(level ? [level.value] : []));
  if (all.length === 0) [low, high] = [0, 1];
  const pad = (high - low || 1) * 0.06;
  low -= pad;
  high += pad;
  const right = width - 8;
  const step = count > 1 ? (right - GUTTER) / (count - 1) : 0;
  const base = height - FOOT;
  const x = (index: number) => GUTTER + index * step;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));
  const long = count > 370;
  const textOf = (day: string) => (long ? monthYearText(day) : dayText(day));
  // The last mark ends at the edge, so the one before needs a mark and a half of room.
  const markPx = long ? 96 : 76;
  const every = step > 0 ? Math.max(1, Math.ceil(markPx / step)) : 1;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(index), y: clientY === undefined ? rect.top + TOP + 20 : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (step === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(count - 1, Math.max(0, Math.round((event.clientX - rect.left - GUTTER) / step))), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = anchor?.index ?? count - 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined) return;
    event.preventDefault();
    point(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  return (
    <div ref={ref} role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 1 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          {niceTicks(low, high, 4).filter((tick) => tick >= low && tick <= high).map((tick) => (
            <g key={tick}>
              <line x1={GUTTER} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={GUTTER - 6} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axisText(tick)}</text>
            </g>
          ))}
          {level && (
            <g>
              <line x1={GUTTER} x2={right} y1={y(level.value)} y2={y(level.value)} strokeWidth={1} strokeDasharray="4 3" className="stroke-text-secondary" />
              <text x={right} y={y(level.value) + 16} textAnchor="end" className="fill-text-primary text-[12px]">{level.text}</text>
            </g>
          )}
          {anchor && <line x1={x(anchor.index)} x2={x(anchor.index)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {series.map((line) => <path key={line.id} d={pathOf(line.values, x, y)} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={INK[line.ink].stroke} />)}
          {anchor && series.map((line) => {
            const value = line.values[anchor.index];
            return value == null ? null : <circle key={line.id} cx={x(anchor.index)} cy={y(value)} r={3} className={cn(INK[line.ink].fill)} />;
          })}
          <line x1={GUTTER} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {days.map((day, index) => {
            if ((count - 1 - index) % every !== 0 || x(index) - 33 < GUTTER - 16) return null;
            const last = index === count - 1;
            return <text key={day} x={last ? right : x(index)} y={height - 5} textAnchor={last ? "end" : "middle"} className="mono fill-text-secondary text-[12px]">{textOf(day)}</text>;
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
