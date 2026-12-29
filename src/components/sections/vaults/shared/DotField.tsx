"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { INK, type InkId } from "./ink";

export interface FieldDot {
  id: string;
  x: number;
  y: number;
  ink: InkId;
}

export interface FieldAxis {
  /** Value at the start of the axis (left, bottom) and at its end (right, top). A dot outside is held at the edge and drawn open. */
  from: number;
  to: number;
  ticks: readonly number[];
  format: (value: number) => string;
  /** What the axis measures, written on it: "Return". */
  name: string;
  /** Where a value sits before it is stretched between the ends, for a scale that is not linear. */
  bend?: (value: number) => number;
}

interface DotFieldProps {
  dots: readonly FieldDot[];
  x: FieldAxis;
  y: FieldAxis;
  /** A straight guide between two points, with its name at its end. */
  guide?: { from: readonly [number, number]; to: readonly [number, number]; name: string };
  /** What each corner means, `|` where a narrow drawing breaks the line. */
  corners?: { topLeft: string; topRight: string; bottomLeft: string; bottomRight: string };
  height: number;
  label: string;
  tip: (id: string) => ReactNode;
  describe: (id: string) => string;
}

const TOP = 26;
const FOOT = 42;
const RADIUS = 4.5;
const REACH = 18;
const CHAR = 7.3;

const placeOn = (axis: FieldAxis) => {
  const bend = axis.bend ?? ((value: number) => value);
  const [low, high] = [bend(axis.from), bend(axis.to)];
  return (value: number) => Math.min(1, Math.max(0, (bend(value) - low) / (high - low)));
};
const outsideOf = (axis: FieldAxis, value: number) => value < Math.min(axis.from, axis.to) || value > Math.max(axis.from, axis.to);

/**
 * One dot per vault on two measures: for "do these two go together?". Drawn at the real pixel size of its box, 12 px text.
 * The line at zero is stronger on each axis that crosses it. The tip follows the nearest dot; with the focus on the chart,
 * the arrows walk the dots from left to right. Local to the section, to move into the kit with a second use.
 */
export function DotField({ dots, x, y, guide, corners, height, label, tip, describe }: DotFieldProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const left = Math.max(...y.ticks.map((tick) => y.format(tick).length)) * CHAR + 10;
  const right = Math.max(left + 40, width - RADIUS - 2);
  const base = height - FOOT;
  const narrow = width < 460;
  // The corner names have their own band above and under the dots, so that no dot sits on a word.
  const band = !corners ? 0 : narrow ? 38 : 23;
  const [toX, toY] = [placeOn(x), placeOn(y)];
  const atX = (value: number) => left + toX(value) * (right - left);
  const atY = (value: number) => base - band - toY(value) * (base - TOP - 2 * band);
  const placed = useMemo(
    () => {
      const [px, py] = [placeOn(x), placeOn(y)];
      return dots.map((dot) => ({ ...dot, cx: left + px(dot.x) * (right - left), cy: base - band - py(dot.y) * (base - TOP - 2 * band), open: outsideOf(x, dot.x) || outsideOf(y, dot.y) })).sort((a, b) => a.cx - b.cx || a.cy - b.cy);
    },
    [dots, x, y, left, right, base, band]
  );
  const now = placed.find((dot) => dot.id === active) ?? null;

  const show = (dot: (typeof placed)[number] | null, rect: DOMRect) => {
    setActive(dot?.id ?? null);
    setAnchor(dot ? { key: dot.id, x: rect.left + dot.cx, y: rect.top + dot.cy - RADIUS } : null);
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const [px, py] = [event.clientX - rect.left, event.clientY - rect.top];
    let best: (typeof placed)[number] | null = null;
    let reach = REACH;
    for (const dot of placed) {
      const far = Math.hypot(dot.cx - px, dot.cy - py);
      if (far < reach) [best, reach] = [dot, far];
    }
    if ((best?.id ?? null) !== active) show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const index = placed.findIndex((dot) => dot.id === active);
    const next = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: placed.length - 1 }[event.key];
    if (next === undefined || placed.length === 0) return;
    event.preventDefault();
    const dot = placed[Math.min(placed.length - 1, Math.max(0, next))];
    show(dot, rect);
    setSpoken(describe(dot.id));
  };

  const corner = (text: string, atRight: boolean, atTop: boolean) => {
    const lines = narrow ? text.split("|") : [text.replace("|", " ")];
    return (
      <text key={text} textAnchor={atRight ? "end" : "start"} className="fill-text-tertiary">
        {lines.map((line, i) => (
          <tspan key={line} x={atRight ? right - 4 : left + 6} y={atTop ? TOP + 14 + i * 15 : base - 8 - (lines.length - 1 - i) * 15}>
            {line}
          </tspan>
        ))}
      </text>
    );
  };

  return (
    <div
      ref={ref}
      data-chart="vault-dots"
      style={{ height }}
      role="group"
      aria-label={label}
      tabIndex={0}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && show(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => show(null, event.currentTarget.getBoundingClientRect())}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {y.ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={right} y1={atY(tick)} y2={atY(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={left - 8} y={atY(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                {y.format(tick)}
              </text>
            </g>
          ))}
          {x.ticks.map((tick) => {
            const half = (x.format(tick).length * CHAR) / 2;
            return (
              <g key={tick}>
                <line x1={atX(tick)} x2={atX(tick)} y1={TOP} y2={base} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
                <text x={Math.min(atX(tick), width - half)} y={base + 16} textAnchor="middle" className="mono fill-text-secondary">
                  {x.format(tick)}
                </text>
              </g>
            );
          })}
          <text x={0} y={12} className="fill-text-secondary">
            {y.name}
          </text>
          <text x={right} y={height - 6} textAnchor="end" className="fill-text-secondary">
            {x.name}
          </text>
          {corners && [corner(corners.topLeft, false, true), corner(corners.topRight, true, true), corner(corners.bottomLeft, false, false), corner(corners.bottomRight, true, false)]}
          {guide && (
            <>
              <line x1={atX(guide.from[0])} y1={atY(guide.from[1])} x2={atX(guide.to[0])} y2={atY(guide.to[1])} strokeWidth={1} strokeDasharray="4 4" className="stroke-text-secondary" />
              <text x={Math.min(atX(guide.to[0]) + 6, right - guide.name.length * 6.4)} y={atY(guide.to[1]) + 14} className="fill-text-secondary">
                {guide.name}
              </text>
            </>
          )}
          {placed.map((dot) => (
            <circle key={dot.id} cx={dot.cx} cy={dot.cy} r={dot.open ? RADIUS - 0.75 : RADIUS} fillOpacity={dot.open ? 1 : 0.85} strokeWidth={dot.open ? 1.5 : 1} className={dot.open ? cn("fill-surface", INK[dot.ink].stroke) : cn(INK[dot.ink].fill, "stroke-surface")} />
          ))}
          {now && <circle cx={now.cx} cy={now.cy} r={RADIUS + 2.5} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{active && anchor ? tip(active) : null}</RowTipCard>
    </div>
  );
}

/** The key of a dot in a legend: round, as it is drawn. */
export function DotMark({ ink, open = false, children }: { ink?: InkId; open?: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", open ? "border-[1.5px] border-text-secondary" : ink && INK[ink].bg)} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
