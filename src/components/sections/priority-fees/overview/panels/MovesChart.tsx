"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { hypeText, MOVE_RECENT, shareText, type BurnAndMoves, type MoveDay } from "../model";

const TOP = 26;
const LEFT = 44;
const RIGHT = 12;
const BOTTOM = 40;
const RADIUS = 4;
/** How far from a dot the pointer still finds it, px. */
const REACH = 18;

interface Dot {
  day: MoveDay;
  x: number;
  y: number;
  recent: boolean;
}

const STEPS = [1, 2, 5];
/** The 1, 2, 5 marks of a log scale, from the one under the values to the one above them. */
export function logTicks(values: readonly number[]): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const all: number[] = [];
  for (let power = Math.floor(Math.log10(low)); power <= Math.ceil(Math.log10(high)); power++) for (const step of STEPS) all.push(Number((step * 10 ** power).toPrecision(1)));
  const first = Math.max(0, all.findLastIndex((tick) => tick <= low));
  const last = all.findIndex((tick) => tick >= high);
  return all.slice(first, (last === -1 ? all.length - 1 : last) + 1);
}
const percent = (fraction: number) => `${Number((fraction * 100).toPrecision(2))}%`;
const amount = (hype: number) => (hype >= 1000 ? `${hype / 1000}K` : String(hype));

/**
 * One dot per full UTC day: how far BTC moved across, the HYPE burned up. Both scales are logarithmic, so equal steps are
 * equal ratios and one wild day does not crush the others. The latest days have their own colour. With the focus on the
 * chart, left and right walk the days from the calmest to the wildest.
 */
export function MovesChart({ moves, height }: { moves: BurnAndMoves; height: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<Dot | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);

  const drawing = useMemo(() => {
    if (width === 0) return null;
    const xs = logTicks(moves.days.map((day) => day.btcRange));
    const ys = logTicks(moves.days.map((day) => day.hype));
    const place = (ticks: readonly number[], value: number) => Math.log(value / ticks[0]) / Math.log(ticks[ticks.length - 1] / ticks[0]);
    const x = (value: number) => LEFT + place(xs, value) * (width - LEFT - RIGHT);
    const y = (value: number) => height - BOTTOM - place(ys, value) * (height - TOP - BOTTOM);
    const dots = moves.days.map((day, index): Dot => ({ day, x: x(day.btcRange), y: y(day.hype), recent: index >= moves.days.length - MOVE_RECENT }));
    return { x, y, xs, ys, dots };
  }, [moves, width, height]);

  const show = (dot: Dot | null, rect: DOMRect) => {
    setActive(dot);
    setAnchor(dot ? { key: dot.day.day, x: rect.left + dot.x, y: rect.top + dot.y - RADIUS } : null);
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    let best: Dot | null = null;
    let bestAt = REACH;
    for (const dot of drawing?.dots ?? []) {
      const at = Math.hypot(dot.x - (event.clientX - rect.left), dot.y - (event.clientY - rect.top));
      if (at < bestAt) [best, bestAt] = [dot, at];
    }
    if (best !== active) show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const order = [...(drawing?.dots ?? [])].sort((a, b) => a.x - b.x);
    const at = active ? order.findIndex((dot) => dot.day.day === active.day.day) : -1;
    const to = { ArrowRight: Math.min(order.length - 1, at + 1), ArrowLeft: Math.max(0, at - 1), Home: 0, End: order.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (order[to]) show(order[to], rect);
  };

  return (
    <div
      ref={boxRef}
      data-chart="burn-and-moves"
      style={{ height }}
      role="group"
      aria-label="HYPE burned each day against the range of BTC that day. Left and right move from the calmest day to the wildest."
      tabIndex={0}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && show(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => show(null, event.currentTarget.getBoundingClientRect())}
    >
      {drawing && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          <text x={0} y={12} className="fill-text-secondary">
            HYPE burned
          </text>
          {drawing.ys.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width - RIGHT} y1={drawing.y(tick)} y2={drawing.y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={LEFT - 8} y={drawing.y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                {amount(tick)}
              </text>
            </g>
          ))}
          {drawing.xs.map((tick) => (
            <text key={tick} x={drawing.x(tick)} y={height - 22} textAnchor={drawing.x(tick) > width - RIGHT - 14 ? "end" : "middle"} className="mono fill-text-secondary">
              {percent(tick)}
            </text>
          ))}
          <text x={width - RIGHT} y={height - 4} textAnchor="end" className="fill-text-secondary">
            Range of BTC in the day
          </text>
          {drawing.dots.map((dot) => (
            <circle key={dot.day.day} cx={dot.x} cy={dot.y} r={RADIUS} strokeWidth={1} className={dot.recent ? "fill-series-1 stroke-surface" : "fill-border-strong stroke-surface"} />
          ))}
          {active && <circle cx={active.x} cy={active.y} r={RADIUS + 2} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {active ? `${formatUtcDay(active.day.day)}: BTC range ${shareText(active.day.btcRange)}, ${hypeText(active.day.hype)} HYPE burned` : ""}
      </span>
      <RowTipCard anchor={anchor}>
        {active && (
          <>
            <TipTitle>{formatUtcDay(active.day.day)}</TipTitle>
            <TipLine>
              <TipFigure label="BTC range" value={shareText(active.day.btcRange)} />
              <TipFigure label="Burned" value={`${hypeText(active.day.hype)} HYPE`} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
