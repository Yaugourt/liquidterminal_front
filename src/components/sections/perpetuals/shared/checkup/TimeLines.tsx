"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";

export interface TimePoint {
  at: number;
  value: number;
  /** A period still running: its segment is lighter and its dot is a ring. */
  running?: boolean;
}
export interface TimeLine {
  id: string;
  /** Tailwind classes of one colour: `stroke-series-1`, `fill-series-1`. */
  stroke: string;
  fill: string;
  /** Told apart without its colour. */
  dashed?: boolean;
  points: readonly TimePoint[];
  /** Two readings further apart than this are not joined: the hole stays visible. */
  joinWithin: number;
}

interface TimeLinesProps {
  lines: readonly TimeLine[];
  /** The times the cursor stops at, oldest first. */
  stops: readonly number[];
  axis: (value: number) => string;
  label: string;
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  height?: number;
}

const TOP = 10;
const FOOT = 24;
const DAY = 86_400_000;
const STEPS = [1, 2, 3, 5, 7, 14, 28, 56, 112];
const CHAR = 7.4;

/**
 * Lines of one unit on one time axis, zero always in the scale and drawn stronger, values under it allowed. Each reading is
 * at its own time. The cursor follows the pointer, the arrow keys, Home and End. To move into the kit.
 */
export function TimeLines({ lines, stops, axis, label, tip, describe, height = 240 }: TimeLinesProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");
  const count = stops.length;
  const values = [0, ...lines.flatMap((line) => line.points.map((point) => point.value))];
  const [least, most] = [Math.min(...values), Math.max(...values)];
  const pad = (most - least || 1) * 0.06;
  const low = least < 0 ? least - pad : 0;
  const high = most > 0 || least === 0 ? most + pad : 0;
  const ticks = niceTicks(low, high, 4).filter((tick) => tick >= low - 1e-9 && tick <= high + 1e-9);
  const gutter = Math.max(40, ...ticks.map((tick) => axis(tick).length * CHAR + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const [from, to] = count > 0 ? [stops[0], stops[count - 1]] : [0, 1];
  const x = (at: number) => (to > from ? 4 + ((Math.min(to, Math.max(from, at)) - from) / (to - from)) * (right - 8) : right / 2);
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));

  // The shortest step whose dates stand 66 px apart or more.
  const step = (STEPS.find((days) => (days * DAY * (right - 8)) / (to - from || 1) >= 66) ?? 224) * DAY;
  const marks: number[] = [];
  for (let at = Math.ceil(from / step) * step; at <= to; at += step) marks.push(at);

  const stop = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(stops[index]), y: clientY === undefined ? rect.top + TOP + 20 : Math.max(rect.top + 4, clientY - 20) });
  const onPointer = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    stop(stops.reduce((best, at, index) => (Math.abs(x(at) - px) < Math.abs(x(stops[best]) - px) ? index : best), 0), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? count;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    const index = Math.min(count - 1, Math.max(0, next));
    stop(index, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(index));
  };

  return (
    <div
      ref={ref}
      data-chart="time-lines"
      role="group"
      aria-label={label}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onBlur={() => setAnchor(null)}
      onKeyDown={onKey}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {axis(tick)}
              </text>
            </g>
          ))}
          {anchor && <line x1={x(stops[anchor.index])} x2={x(stops[anchor.index])} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {lines.map((line) => (
            <g key={line.id}>
              {line.points.map((point, i) => {
                const [before, after] = [line.points[i - 1], line.points[i + 1]];
                const joined = before !== undefined && point.at - before.at <= line.joinWithin;
                const lone = !joined && !(after !== undefined && after.at - point.at <= line.joinWithin);
                return (
                  <g key={point.at} opacity={point.running ? 0.55 : 1}>
                    {joined && <line x1={x(before.at)} y1={y(before.value)} x2={x(point.at)} y2={y(point.value)} strokeWidth={line.dashed ? 2 : 1.75} strokeLinecap="round" strokeDasharray={line.dashed ? "0.1 4.5" : undefined} className={line.stroke} />}
                    {point.running && <circle cx={x(point.at)} cy={y(point.value)} r={3} strokeWidth={1.5} className={`${line.stroke} fill-surface`} />}
                    {lone && !point.running && <circle cx={x(point.at)} cy={y(point.value)} r={2} className={line.fill} />}
                  </g>
                );
              })}
            </g>
          ))}
          {marks.map((at) => {
            const text = formatUtcDay(at);
            const half = (text.length * CHAR) / 2;
            return x(at) - half < 0 || x(at) + half > right ? null : (
              <text key={at} x={x(at)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                {text}
              </text>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
