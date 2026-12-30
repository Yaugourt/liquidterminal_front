"use client";

import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import type { DotAxis } from "../../../hype/shared/DotChart";
import { INK, type InkId } from "../../../hype/shared/ink";

/** The section's inks, and the two direction colours for the two sides of a book. */
const CURVE_INK = { ...INK, up: { stroke: "stroke-up", fill: "fill-up", text: "text-up" }, down: { stroke: "stroke-down", fill: "fill-down", text: "text-down" } } as const;

export interface Curve {
  id: string;
  ink: InkId | "up" | "down";
  /** Written at the end of the curve, so its colour is not the only sign. Curves that end close together share the column. */
  name: string;
  /** From left to right. A null breaks the line. */
  points: readonly { x: number; y: number | null }[];
  /** A dot on each point: few readings, joined to be followed. */
  dots?: boolean;
}

interface CurveChartProps {
  curves: readonly Curve[];
  x: DotAxis;
  y: DotAxis;
  /** Where the pointer and the arrow keys stop, in the units of `x`, from left to right. */
  stops: readonly number[];
  tip: (index: number) => ReactNode;
  describe: (index: number) => string;
  label: string;
  /** Each value holds until the next point: the line goes flat, then straight up. */
  step?: boolean;
  height?: number;
}

const TOP = 26;
const CHAR = 7.3;
const LINE = 16;

const placeOn = (axis: DotAxis, value: number) => {
  const held = Math.min(axis.to, Math.max(axis.from, value));
  return axis.log ? Math.log(held / axis.from) / Math.log(axis.to / axis.from) : (held - axis.from) / (axis.to - axis.from || 1);
};

/**
 * One to four curves over a measured axis that is not a run of days: a rank, a distance, a time read at uneven steps. Both
 * axes are given by the caller (`log` for equal ratios). The names stand at the right of the plot, moved apart when two
 * curves end together.
 */
export function CurveChart({ curves, x, y, stops, tip, describe, label, step, height = 260 }: CurveChartProps) {
  const [box, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);

  const gutter = Math.ceil(Math.max(...y.ticks.map((tick) => tick.text.length), 0) * CHAR) + 10;
  const named = curves.some((curve) => curve.name !== "");
  const right = width - (named ? Math.ceil(Math.max(...curves.map((curve) => curve.name.length)) * 6.8) + 14 : 12);
  const base = height - (x.name ? 42 : 24);

  const drawing = useMemo(() => {
    if (width === 0) return null;
    const px = (value: number) => gutter + placeOn(x, value) * (right - gutter);
    const py = (value: number) => base - placeOn(y, value) * (base - TOP);
    const path = (points: Curve["points"]) => {
      let out = "";
      let open = false;
      for (const point of points) {
        if (point.y === null) {
          open = false;
          continue;
        }
        const [at, up] = [px(point.x).toFixed(1), py(point.y).toFixed(1)];
        out += !open ? `M${at},${up}` : step ? `H${at}V${up}` : `L${at},${up}`;
        open = true;
      }
      return out;
    };
    // The names, from the top down, each at least one line under the one before.
    const ends = curves
      .flatMap((curve) => {
        const last = [...curve.points].reverse().find((point) => point.y !== null);
        return last && last.y !== null ? [{ curve, y: py(last.y) + 4 }] : [];
      })
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i += 1) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + LINE);
    const over = ends.length > 0 ? ends[ends.length - 1].y - (base + 4) : 0;
    if (over > 0) for (let i = ends.length - 1, limit = base + 4; i >= 0; i -= 1, limit -= LINE) ends[i].y = Math.min(ends[i].y, limit);
    const wordRoom = Math.max(...x.ticks.map((tick) => tick.text.length), 0) * CHAR + 10;
    let lastWord = Number.NEGATIVE_INFINITY;

    return (
      <>
        {y.name && (
          <text x={0} y={12} className="fill-text-secondary">
            {y.name}
          </text>
        )}
        {x.name && (
          <text x={right} y={height - 4} textAnchor="end" className="fill-text-secondary">
            {x.name}
          </text>
        )}
        {y.ticks.map((tick) => (
          <g key={tick.at}>
            <line x1={gutter} x2={right} y1={py(tick.at)} y2={py(tick.at)} strokeWidth={1} className={tick.at === y.from ? "stroke-border-strong" : "stroke-border-subtle"} />
            <text x={gutter - 8} y={py(tick.at) + 4} textAnchor="end" className="mono fill-text-secondary">
              {tick.text}
            </text>
          </g>
        ))}
        {x.ticks.map((tick) => {
          const at = px(tick.at);
          if (at - lastWord < wordRoom) return null;
          lastWord = at;
          return (
            <text key={tick.at} x={at} y={base + 17} textAnchor="middle" className="mono fill-text-secondary">
              {tick.text}
            </text>
          );
        })}
        {curves.map((curve) => (
          <g key={curve.id}>
            <path data-curve={curve.id} d={path(curve.points)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={CURVE_INK[curve.ink].stroke} />
            {curve.dots && curve.points.map((point) => point.y !== null && <circle key={point.x} cx={px(point.x)} cy={py(point.y)} r={3.5} className={CURVE_INK[curve.ink].fill} />)}
          </g>
        ))}
        {ends.map(({ curve, y: at }) => curve.name && (
          <text key={curve.id} x={right + 10} y={at} className={CURVE_INK[curve.ink].text} fill="currentColor">
            {curve.name}
          </text>
        ))}
      </>
    );
  }, [curves, x, y, step, width, height, gutter, right, base]);

  const spot = (index: number) => gutter + placeOn(x, stops[index]) * (right - gutter);
  const show = (index: number | null, rect: DOMRect) => {
    setActive(index);
    setAnchor(index === null ? null : { key: String(index), x: rect.left + spot(index), y: rect.top + TOP });
  };
  const near = (clientX: number, rect: DOMRect) => {
    if (stops.length === 0) return;
    let best = 0;
    for (let i = 1; i < stops.length; i += 1) if (Math.abs(spot(i) - (clientX - rect.left)) < Math.abs(spot(best) - (clientX - rect.left))) best = i;
    if (best !== active) show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const at = active ?? -1;
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: stops.length - 1 }[event.key];
    if (next === undefined || stops.length === 0) return;
    event.preventDefault();
    show(Math.min(stops.length - 1, Math.max(0, next)), rect);
  };
  const shown = active !== null && active < stops.length ? active : null;

  return (
    <div
      ref={box}
      data-chart="curves"
      role="group"
      aria-label={label}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => near(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => near(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && show(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => show(null, event.currentTarget.getBoundingClientRect())}
    >
      {drawing && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          {shown !== null && <line x1={spot(shown)} x2={spot(shown)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {drawing}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {shown === null ? "" : describe(shown)}
      </span>
      <RowTipCard anchor={shown === null ? null : anchor}>{shown === null ? null : tip(shown)}</RowTipCard>
    </div>
  );
}
