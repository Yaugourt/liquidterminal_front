"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { INK, type InkId } from "./ink";
import { rangeMarks } from "./scale";

/** One reading, in the units of the two axes. */
export interface ChartDot {
  id: string;
  x: number;
  y: number;
  ink: InkId;
}
export interface DotAxis {
  from: number;
  to: number;
  ticks: readonly { at: number; text: string }[];
  /** Equal steps are equal ratios. Needs values above zero. */
  log?: boolean;
  /** What it measures, written at its end. */
  name?: string;
}
/** A straight mark in the units of the axes: the median of a column, a zero, a dashed reference with its name, or the span a dot sits in (`range`, a wide pale bar). */
export interface DotRule {
  id: string;
  from: readonly [x: number, y: number];
  to: readonly [x: number, y: number];
  look: "median" | "zero" | "reference" | "range";
  text?: string;
  /** The name goes under the line instead of over it. */
  under?: boolean;
}
const RULE: Record<DotRule["look"], { className: string; width: number; dash?: string }> = {
  median: { className: "stroke-text-primary", width: 2.5 },
  zero: { className: "stroke-border-strong", width: 1 },
  reference: { className: "stroke-text-secondary", width: 1, dash: "4 3" },
  range: { className: "stroke-border-strong", width: 7 },
};

const GUTTER = 50;
const RIGHT = 12;
/** How far from a dot the pointer still finds it, px. */
const REACH = 24;
/** Over this many dots they overlap: each lets the others show through. */
const MANY = 200;
/** Width of a character of the axis marks, px. */
const CHAR = 7.3;

/** Past an end of the scale: drawn open on the edge. The caller counts those dots in its legend. */
export const isHeld = (axis: Pick<DotAxis, "from" | "to">, value: number) => value < axis.from || value > axis.to;

function placeOn(axis: DotAxis, value: number): number {
  const v = Math.min(axis.to, Math.max(axis.from, value));
  return axis.log ? Math.log(v / axis.from) / Math.log(axis.to / axis.from) : (v - axis.from) / (axis.to - axis.from);
}

/** One mark in how many keeps `px` between two of them. */
function thin(spots: readonly number[], px: number): number {
  const gaps = spots.slice(1).map((spot, i) => Math.abs(spot - spots[i]));
  return gaps.length === 0 ? 1 : Math.max(1, Math.ceil(px / Math.max(1, Math.min(...gaps))));
}

/** Readings joined in order, under the dots: a curve that is read at a few places only. */
export interface DotLine {
  id: string;
  ink: InkId;
  points: readonly (readonly [x: number, y: number])[];
}

interface DotChartProps {
  dots: readonly ChartDot[];
  lines?: readonly DotLine[];
  x: DotAxis;
  y: DotAxis;
  rules?: readonly DotRule[];
  /** What the pointer and the arrow keys stop on: the dots, unless a column of them speaks as one. */
  columns?: readonly { id: string; x: number }[];
  /** Index in `columns` when there are some, in `dots` otherwise. */
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  label: string;
  height?: number;
  radius?: number;
}

/**
 * Many readings as dots on two scales, with straight marks over them. Used by the HYPE section and Priority fees. The
 * arrow keys walk from left to right. Keep `dots`, `lines`, the axes and `rules` stable between renders: the drawing is kept while
 * the pointer moves.
 */
export function DotChart({ dots, lines, x, y, rules, columns, tip, describe, label, height = 260, radius = 3.5 }: DotChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const top = y.name ? 28 : 12;
  const base = height - (x.name ? 42 : 22);
  const right = width - RIGHT;

  const { spots, order } = useMemo(() => {
    const at = columns
      ? columns.map((column) => ({ x: GUTTER + placeOn(x, column.x) * (right - GUTTER), y: top + 20 }))
      : dots.map((dot) => ({ x: GUTTER + placeOn(x, dot.x) * (right - GUTTER), y: base - placeOn(y, dot.y) * (base - top) }));
    return { spots: at, order: at.map((_, index) => index).sort((a, b) => at[a].x - at[b].x || at[a].y - at[b].y) };
  }, [columns, dots, x, y, top, base, right]);

  const drawing = useMemo(() => {
    if (width === 0) return null;
    const px = (value: number) => GUTTER + placeOn(x, value) * (right - GUTTER);
    const py = (value: number) => base - placeOn(y, value) * (base - top);
    const everyX = thin(x.ticks.map((tick) => px(tick.at)), Math.max(...x.ticks.map((tick) => tick.text.length), 0) * CHAR + 8);
    const everyY = thin(y.ticks.map((tick) => py(tick.at)), 20);
    const range = rangeMarks((rules ?? []).filter((rule) => rule.look === "range").map((rule) => px(rule.from[0])), RULE.range.width, radius);
    return (
      <>
        {y.name && <text x={0} y={12} className="fill-text-secondary">{y.name}</text>}
        {x.name && <text x={right} y={height - 4} textAnchor="end" className="fill-text-secondary">{x.name}</text>}
        {y.ticks.map((tick, i) => i % everyY === 0 && (
          <g key={tick.at}>
            <line x1={GUTTER} x2={right} y1={py(tick.at)} y2={py(tick.at)} strokeWidth={1} className="stroke-border-subtle" />
            <text x={GUTTER - 6} y={py(tick.at) + 4} textAnchor="end" className="mono fill-text-secondary">{tick.text}</text>
          </g>
        ))}
        {x.ticks.map((tick, i) => i % everyX === 0 && (
          <text key={tick.at} x={px(tick.at)} y={base + 17} textAnchor={px(tick.at) + (tick.text.length * CHAR) / 2 > width ? "end" : "middle"} className="mono fill-text-secondary">{tick.text}</text>
        ))}
        <line x1={GUTTER} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
        {rules?.filter((rule) => rule.look !== "median").map((rule) => <line key={rule.id} x1={px(rule.from[0])} y1={py(rule.from[1])} x2={px(rule.to[0])} y2={py(rule.to[1])} strokeWidth={rule.look === "range" ? range.width : RULE[rule.look].width} strokeDasharray={RULE[rule.look].dash} className={RULE[rule.look].className} />)}
        {lines?.map((line) => <path key={line.id} d={`M${line.points.map(([a, b]) => `${px(a).toFixed(1)},${py(b).toFixed(1)}`).join("L")}`} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={INK[line.ink].stroke} />)}
        {dots.map((dot) => {
          const held = isHeld(x, dot.x) || isHeld(y, dot.y);
          return <circle key={dot.id} data-held={held || undefined} cx={px(dot.x)} cy={py(dot.y)} r={range.radius} fillOpacity={held || dots.length <= MANY ? 1 : 0.75} strokeWidth={held ? 1.5 : 0} className={held ? cn("fill-surface", INK[dot.ink].stroke) : INK[dot.ink].fill} />;
        })}
        {rules?.filter((rule) => rule.look === "median").map((rule) => (
          <g key={rule.id}>
            <line x1={px(rule.from[0])} y1={py(rule.from[1])} x2={px(rule.to[0])} y2={py(rule.to[1])} strokeWidth={RULE.median.width + 3} className="stroke-surface" />
            <line x1={px(rule.from[0])} y1={py(rule.from[1])} x2={px(rule.to[0])} y2={py(rule.to[1])} strokeWidth={RULE.median.width} className={RULE.median.className} />
          </g>
        ))}
        {rules?.map((rule) => rule.text && <text key={rule.id} x={px(rule.to[0])} y={py(rule.to[1]) + (rule.under ? 16 : -7)} textAnchor="end" className="fill-text-primary stroke-surface [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4px]">{rule.text}</text>)}
      </>
    );
  }, [dots, lines, x, y, rules, width, height, right, top, base, radius]);

  const show = (index: number | null, rect: DOMRect) => {
    setActive(index);
    setAnchor(index === null ? null : { key: String(index), x: rect.left + spots[index].x, y: rect.top + spots[index].y - radius });
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const [x0, y0] = [event.clientX - rect.left, event.clientY - rect.top];
    let best: number | null = null;
    let near = columns ? Number.POSITIVE_INFINITY : REACH;
    spots.forEach((spot, index) => {
      const far = columns ? Math.abs(spot.x - x0) : Math.hypot(spot.x - x0, spot.y - y0);
      if (far < near) [best, near] = [index, far];
    });
    if (best !== active) show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const from = active === null ? -1 : order.indexOf(active);
    const to = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: order.length - 1 }[event.key];
    if (to === undefined || order.length === 0) return;
    event.preventDefault();
    show(order[Math.min(order.length - 1, Math.max(0, to))], rect);
  };
  // A switch of range can leave a dot that is no longer there under the pointer.
  const shown = active !== null && active < spots.length ? active : null;

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && show(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => show(null, event.currentTarget.getBoundingClientRect())}
    >
      {drawing && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          {shown !== null && columns && <line x1={spots[shown].x} x2={spots[shown].x} y1={top} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {drawing}
          {shown !== null && !columns && <circle cx={spots[shown].x} cy={spots[shown].y} r={radius + 2} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">{shown === null ? "" : describe(shown)}</span>
      <RowTipCard anchor={shown === null ? null : anchor}>{shown === null ? null : tip(shown)}</RowTipCard>
    </div>
  );
}
