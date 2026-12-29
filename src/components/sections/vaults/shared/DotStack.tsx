"use client";

import { useMemo, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { INK, type InkId } from "./ink";
import { useDotCursor } from "./useDotCursor";

export interface StackDot {
  id: string;
  value: number;
  ink: InkId;
}

interface DotStackProps {
  dots: readonly StackDot[];
  /** The scale runs from minus this to plus this. A dot past it is held in the last column and drawn open. */
  reach: number;
  ticks: readonly number[];
  format: (value: number) => string;
  /** What is measured, written under the scale. */
  name: string;
  /** The line of the middle one, with its words. */
  mark: { value: number; text: string };
  height: number;
  label: string;
  tip: (id: string) => ReactNode;
  describe: (id: string) => string;
}

const TOP = 24;
const FOOT = 42;
const CHAR = 7.3;
const [LEAST, MOST] = [6, 20];

/** Which column a value stands in, counted from zero: every loss is left of the line, every gain right of it. */
const columnOf = (value: number, step: number, half: number, reach: number) => {
  const last = Math.max(1, Math.floor(half / step));
  const at = Math.floor(((Math.min(reach, Math.max(-reach, value)) / reach) * half) / step);
  return Math.min(last - 1, Math.max(-last, at));
};

/** The largest dots whose tallest column fits. */
function stepFor(dots: readonly StackDot[], half: number, room: number, reach: number): number {
  for (let step = MOST; step > LEAST; step -= 1) {
    const columns = new Map<number, number>();
    for (const dot of dots) {
      const at = columnOf(dot.value, step, half, reach);
      columns.set(at, (columns.get(at) ?? 0) + 1);
    }
    if (Math.max(...columns.values()) * step <= room) return step;
  }
  return LEAST;
}

/**
 * One dot per vault, piled up where its figure falls: how a whole group did, with nobody hidden in an average. Losses are left
 * of zero, gains right. Drawn at the real pixel size of its box, 12 px text; the pointer and the arrows read the dots one by one.
 */
export function DotStack({ dots, reach, ticks, format, name, mark, height, label, tip, describe }: DotStackProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const half = width / 2;
  const base = height - FOOT;
  const { step, placed } = useMemo(() => {
    if (half <= 0 || dots.length === 0) return { step: LEAST, placed: [] };
    const size = stepFor(dots, half, base - TOP, reach);
    const piled = new Map<number, number>();
    const out = [...dots]
      .sort((a, b) => a.value - b.value)
      .map((dot) => {
        const column = columnOf(dot.value, size, half, reach);
        const under = piled.get(column) ?? 0;
        piled.set(column, under + 1);
        return { ...dot, cx: half + (column + 0.5) * size, cy: base - (under + 0.5) * size, open: Math.abs(dot.value) > reach };
      });
    return { step: size, placed: out };
  }, [dots, half, base, reach]);
  const radius = step / 2 - 0.75;
  const { now, anchor, spoken, handlers } = useDotCursor(placed, radius, describe);
  const x = (value: number) => half + (Math.min(reach, Math.max(-reach, value)) / reach) * half;
  const wordHalf = (mark.text.length * CHAR) / 2;

  return (
    <div ref={ref} data-chart="vault-dot-stack" style={{ height }} role="group" aria-label={label} tabIndex={0} className="focus-ring relative w-full touch-pan-y rounded-[2px]" {...handlers}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {ticks.map((tick) => {
            const word = format(tick);
            const room = (word.length * CHAR) / 2;
            return (
              <g key={tick}>
                <line x1={x(tick)} x2={x(tick)} y1={TOP} y2={base} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
                <text x={Math.min(Math.max(x(tick), room), width - room)} y={base + 16} textAnchor="middle" className="mono fill-text-secondary">
                  {word}
                </text>
              </g>
            );
          })}
          <line x1={0} x2={width} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          <text x={width} y={height - 6} textAnchor="end" className="fill-text-secondary">
            {name}
          </text>
          {placed.map((dot) => (
            <circle key={dot.id} cx={dot.cx} cy={dot.cy} r={dot.open ? radius - 0.75 : radius} strokeWidth={dot.open ? 1.5 : 0} className={dot.open ? cn("fill-surface", INK[dot.ink].stroke) : INK[dot.ink].fill} />
          ))}
          <line x1={x(mark.value)} x2={x(mark.value)} y1={TOP - 4} y2={base} strokeWidth={1} strokeDasharray="3 3" className="stroke-text-primary" />
          <text x={Math.min(Math.max(x(mark.value), wordHalf), width - wordHalf)} y={12} textAnchor="middle" className="mono fill-text-primary">
            {mark.text}
          </text>
          {now && <circle cx={now.cx} cy={now.cy} r={radius + 2} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{now && anchor ? tip(now.id) : null}</RowTipCard>
    </div>
  );
}
