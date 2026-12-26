"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { cn } from "@/lib/utils";

export type DotTone = "up" | "down" | "accent" | "quiet";

const TONE_FILL: Record<DotTone, string> = { up: "fill-up", down: "fill-down", accent: "fill-series-1", quiet: "fill-series-5" };
const TONE_KEY: Record<DotTone, string> = { up: "bg-up", down: "bg-down", accent: "bg-series-1", quiet: "bg-series-5" };

export interface DotPoint {
  id: string;
  value: number;
  tone: DotTone;
  /** Radius in px, for a dot whose area is a second measure. Default 4. */
  radius?: number;
}

export interface DotLane {
  id: string;
  /** First column of the lane, 12 px: "Thursday", "BTC". Empty for a lane that continues the one above. */
  label: string;
  /** Quiet word after the label: "13 days", "Long 17". */
  sub?: string;
  points: readonly DotPoint[];
  /** The summary the tick marks (a median, an average weighted by value). `null` draws no tick; past the scale it is an arrow at the edge. */
  mark: number | null;
  /** The figure at the right of the lane. */
  value: string;
  valueTone?: "up" | "down";
  /** Draws a separator above the lane (the start of a group). */
  starts?: boolean;
}

interface DotRowsProps {
  lanes: readonly DotLane[];
  /** The scale. A point outside is drawn as an open dot on the edge: the caller counts them in its legend. */
  domain: readonly [number, number];
  formatTick: (value: number) => string;
  /** A value the reader compares to (zero): a stronger line. */
  reference?: number;
  /** Width of the label and of the value columns in px. */
  labelWidth: number;
  valueWidth: number;
  valueHead: string;
  laneHeight?: number;
  tip: (lane: DotLane, point: DotPoint) => ReactNode;
  describe: (lane: DotLane, point: DotPoint) => string;
  label: string;
}

const TOP = 20;
const BOTTOM = 24;
const REACH = 16;

interface Placed {
  lane: number;
  point: DotPoint;
  x: number;
  y: number;
  r: number;
  outside: boolean;
}

/** Offsets tried in turn for a dot that would cover another: the lane's middle, then a step up, a step down, and so on. */
function place(lanes: readonly DotLane[], domain: readonly [number, number], left: number, right: number, laneHeight: number): Placed[] {
  const [low, high] = domain;
  const out: Placed[] = [];
  lanes.forEach((lane, index) => {
    const middle = TOP + index * laneHeight + laneHeight / 2;
    const placed: Placed[] = [];
    // The largest first, so a small dot is moved around a large one and drawn over it.
    for (const point of [...lane.points].sort((a, b) => (b.radius ?? 4) - (a.radius ?? 4) || a.value - b.value)) {
      const r = Math.min(point.radius ?? 4, laneHeight / 2 - 1);
      const held = Math.min(high, Math.max(low, point.value));
      const x = left + ((held - low) / (high - low)) * (right - left);
      const room = laneHeight / 2 - 1 - r;
      let y = middle;
      for (let step = 0; step * 2 <= room; step += 1) {
        const free = [middle - step * 2, middle + step * 2].find((at) => placed.every((other) => (other.x - x) ** 2 + (other.y - at) ** 2 >= (other.r + r) ** 2));
        if (free !== undefined) {
          y = free;
          break;
        }
      }
      placed.push({ lane: index, point, x, y, r, outside: held !== point.value });
    }
    out.push(...placed);
  });
  return out;
}

/**
 * Every observation of a few groups as a dot on one scale, a lane per group, with a tick at the group's summary: the form
 * for "is this a habit or one exception?", which an average alone hides. Dots that would cover each other are moved
 * up and down inside the lane (the height says nothing). Drawn at the real pixel size of its box, 12 px text. The tip
 * follows the nearest dot; with the focus on the chart, left and right walk the dots of a lane by value and up and down
 * change lane. To move into the kit if a second section draws groups this way.
 */
export function DotRows({ lanes, domain, formatTick, reference, labelWidth, valueWidth, valueHead, laneHeight = 32, tip, describe, label }: DotRowsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<Placed | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");

  const [low, high] = domain;
  const left = labelWidth + 20;
  const right = Math.max(left + 40, width - valueWidth - 12);
  const height = TOP + lanes.length * laneHeight + BOTTOM;
  const placed = useMemo(() => (width > 0 ? place(lanes, [low, high], left, right, laneHeight) : []), [lanes, low, high, left, right, laneHeight, width]);
  const x = (value: number) => left + ((Math.min(high, Math.max(low, value)) - low) / (high - low)) * (right - left);
  const ticks = niceTicks(low, high, Math.min(6, Math.max(2, Math.floor((right - left) / 64))));

  const show = (dot: Placed | null, rect: DOMRect) => {
    setActive(dot);
    setAnchor(dot ? { key: `${dot.lane}:${dot.point.id}`, x: rect.left + dot.x, y: rect.top + dot.y - dot.r } : null);
  };

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    let best: Placed | null = null;
    let bestAt = REACH;
    for (const dot of placed) {
      const at = Math.max(0, Math.hypot(dot.x - px, dot.y - py) - dot.r);
      // On a tie (the pointer inside two dots) the smaller one, drawn on top, wins.
      if (at < bestAt || (at === bestAt && best !== null && dot.r < best.r)) [best, bestAt] = [dot, at];
    }
    if (best !== active) show(best, rect);
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return show(null, event.currentTarget.getBoundingClientRect());
    const row = (lane: number) => placed.filter((dot) => dot.lane === lane).sort((a, b) => a.point.value - b.point.value);
    const lane = active?.lane ?? 0;
    const dots = row(lane);
    const at = active ? dots.findIndex((dot) => dot.point.id === active.point.id) : -1;
    let next: Placed | undefined;
    if (event.key === "ArrowRight") next = dots[Math.min(dots.length - 1, at + 1)];
    else if (event.key === "ArrowLeft") next = dots[Math.max(0, at - 1)];
    else if (event.key === "Home") next = dots[0];
    else if (event.key === "End") next = dots[dots.length - 1];
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const step = event.key === "ArrowDown" ? 1 : -1;
      for (let to = lane + step; to >= 0 && to < lanes.length && !next; to += step) next = row(to)[0];
    } else return;
    event.preventDefault();
    if (!next) return;
    show(next, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(lanes[next.lane], next.point));
  };

  return (
    <div
      ref={boxRef}
      data-chart="dot-rows"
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
          <text x={width} y={12} textAnchor="end" className="fill-text-secondary">
            {valueHead}
          </text>
          {ticks.map((tick) => (
            <line key={tick} x1={x(tick)} x2={x(tick)} y1={TOP} y2={height - BOTTOM} className={tick === reference ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} />
          ))}
          {lanes.map((lane, index) => {
            const y = TOP + index * laneHeight;
            return (
              <g key={lane.id}>
                {lane.starts !== false && <line x1={0} x2={width} y1={y} y2={y} className="stroke-border-subtle" strokeWidth={1} />}
                <text x={0} y={y + laneHeight / 2 + 4} className="fill-text-primary">
                  {lane.label}
                </text>
                {lane.sub && (
                  <text x={labelWidth} y={y + laneHeight / 2 + 4} textAnchor="end" className="fill-text-secondary">
                    {lane.sub}
                  </text>
                )}
                <text x={width} y={y + laneHeight / 2 + 4} textAnchor="end" className={cn("mono", lane.valueTone === "up" ? "fill-up" : lane.valueTone === "down" ? "fill-down" : "fill-text-primary")}>
                  {lane.value}
                </text>
              </g>
            );
          })}
          {placed.map((dot) => (
            <circle
              key={`${dot.lane}:${dot.point.id}`}
              cx={dot.x}
              cy={dot.y}
              r={dot.outside ? Math.max(2, dot.r - 0.75) : dot.r}
              className={cn(dot.outside ? "fill-surface" : TONE_FILL[dot.point.tone], dot.outside ? (dot.point.tone === "up" ? "stroke-up" : dot.point.tone === "down" ? "stroke-down" : "stroke-text-secondary") : "stroke-surface")}
              fillOpacity={dot.outside ? 1 : 0.85}
              strokeWidth={dot.outside ? 1.5 : 1}
            />
          ))}
          {/* The summary is drawn over the dots, thin so it hides none; past the scale it is an arrow at the edge. */}
          {lanes.map((lane, index) =>
            lane.mark === null ? null : lane.mark < low || lane.mark > high ? (
              <path key={lane.id} d={`M${x(lane.mark) + (lane.mark < low ? -14 : 14)},${TOP + (index + 0.5) * laneHeight}l${lane.mark < low ? 7 : -7},-5v10z`} className="fill-text-primary" />
            ) : (
              <line key={lane.id} x1={x(lane.mark)} x2={x(lane.mark)} y1={TOP + index * laneHeight + 2} y2={TOP + (index + 1) * laneHeight - 2} className="stroke-text-primary" strokeWidth={2} />
            )
          )}
          {active && <circle cx={active.x} cy={active.y} r={active.r + 2} fill="none" className="stroke-text-primary" strokeWidth={1.5} />}
          {ticks.map((tick) => {
            const text = formatTick(tick);
            const half = text.length * 3.7;
            return (
              <text key={tick} x={Math.min(Math.max(x(tick), half), width - half)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary">
                {text}
              </text>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>{active && anchor ? tip(lanes[active.lane], active.point) : null}</RowTipCard>
    </div>
  );
}

/** The key of a dot in a legend: round, as it is drawn. */
export function DotKey({ tone, open = false, children }: { tone: DotTone; open?: boolean; children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", open ? "border-[1.5px] border-text-secondary" : TONE_KEY[tone])} />
      {children}
    </span>
  );
}

/** The key of the summary tick. */
export function TickKey({ children }: { children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <i aria-hidden className="inline-block h-3 w-[3px] shrink-0 rounded-[1px] bg-text-primary" />
      {children}
    </span>
  );
}

/** The key of a summary past the scale. */
export function ArrowKey({ children }: { children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <svg aria-hidden width={7} height={10} className="shrink-0">
        <path d="M0,5l7,-5v10z" className="fill-text-primary" />
      </svg>
      {children}
    </span>
  );
}
