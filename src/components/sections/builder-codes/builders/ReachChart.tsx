"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { pctText } from "../../hip3/shared/labels";
import { builderLabel } from "../shared/BuilderCell";
import { fullCountText, usdText } from "../shared/labels";
import type { BuilderReach, PlacedBuilder } from "./model";

const TOP = 24;
const LEFT = 52;
const RIGHT = 12;
const BOTTOM = 40;
const MIN_RADIUS = 3;
const MAX_RADIUS = 14;
/** How far from a dot the pointer still finds it, px. */
const REACH = 18;
const CHAR = 7.3;

interface Dot {
  row: PlacedBuilder;
  x: number;
  y: number;
  r: number;
}
interface Label {
  text: string;
  x: number;
  y: number;
  end: boolean;
}

const log = Math.log10;
const UNITS = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]] as const;
/** A power of ten as short as it can be: `100M`, `10K`. */
const short = (value: number) => {
  const unit = UNITS.find(([size]) => value >= size);
  return unit ? `${Math.round(value / unit[0])}${unit[1]}` : String(Math.round(value));
};
/** Under this width a line is named by its amount alone and one tick in two of a long scale is written. */
const NARROW = 420;
const decades = (low: number, high: number) => Array.from({ length: high - low + 1 }, (_, i) => 10 ** (low + i));
/** The powers of ten around the values, so both ends of the scale are ticks. */
const span = (values: readonly number[]): [number, number] => {
  const low = Math.floor(log(Math.min(...values)));
  const high = Math.ceil(log(Math.max(...values)));
  return [low, high > low ? high : low + 1];
};

/** Names the builders the reader looks for (the largest by fees, then by volume per user) where the name covers no dot and no other name. */
function nameDots(dots: readonly Dot[], width: number, count: number): Label[] {
  const byFees = [...dots].sort((a, b) => b.row.builderFees - a.row.builderFees);
  const byRate = [...dots].sort((a, b) => b.row.perUser - a.row.perUser);
  const wanted = [...new Set([byRate[0], ...byFees.slice(0, count), ...byRate.slice(1, count)])];
  const labels: Label[] = [];
  const boxes: Array<{ x1: number; x2: number; y: number }> = [];
  for (const dot of wanted) {
    if (labels.length >= count) break;
    const text = builderLabel(dot.row);
    const w = text.length * CHAR;
    const free = [
      { x: dot.x + dot.r + 5, end: false },
      { x: dot.x - dot.r - 5, end: true },
    ].find(({ x, end }) => {
      const x1 = end ? x - w : x;
      const x2 = end ? x : x + w;
      if (x1 < LEFT + 2 || x2 > width - 2) return false;
      if (boxes.some((box) => Math.abs(box.y - dot.y) < 15 && x1 < box.x2 + 4 && x2 > box.x1 - 4)) return false;
      return dots.every((other) => other === dot || other.x + other.r < x1 || other.x - other.r > x2 || Math.abs(other.y - dot.y) > other.r + 7);
    });
    if (!free) continue;
    labels.push({ text, x: free.x, y: dot.y + 4, end: free.end });
    boxes.push({ x1: free.end ? free.x - w : free.x, x2: free.end ? free.x : free.x + w, y: dot.y });
  }
  return labels;
}

/**
 * One dot per builder: its users across, its volume up, the area its builder fees. Both scales are logarithmic, since the
 * builders run from one user to tens of thousands; on them, every builder with the same volume per user sits on one
 * slanted line, and three of those lines are drawn and named. Drawn at the real pixel size of its box, 12 px text. With the
 * focus on the chart, left and right walk the builders by users.
 */
export function ReachChart({ reach, height, names }: { reach: BuilderReach; height: number; names: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<Dot | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);

  const drawing = useMemo(() => {
    if (width === 0) return null;
    const [x0, x1] = span(reach.rows.map((row) => row.users));
    const [y0, y1] = span(reach.rows.map((row) => row.volume));
    const x = (users: number) => LEFT + ((log(users) - x0) / (x1 - x0)) * (width - LEFT - RIGHT);
    const y = (volume: number) => height - BOTTOM - ((log(volume) - y0) / (y1 - y0)) * (height - TOP - BOTTOM);
    const most = Math.max(1, ...reach.rows.map((row) => row.builderFees));
    // The largest first, so a small dot is drawn over a large one and stays in reach.
    const dots = reach.rows.map((row): Dot => ({ row, x: x(row.users), y: y(row.volume), r: Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt(row.builderFees / most)) })).sort((a, b) => b.r - a.r);
    // A line of equal volume per user, cut to the frame; its name sits where it leaves the frame, above the top or under its right end, low enough for the slope to clear the words.
    const rates = [1e4, 1e6, 1e8].flatMap((rate) => {
      const from = Math.max(x0, y0 - log(rate));
      const to = Math.min(x1, y1 - log(rate));
      return to - from < 0.4 ? [] : [{ rate, x1: x(10 ** from), y1: y(rate * 10 ** from), x2: x(10 ** to), y2: y(rate * 10 ** to), top: to < x1 }];
    });
    return { x, y, dots, rates, xs: decades(x0, x1), ys: decades(y0, y1), labels: nameDots(dots, width, names) };
  }, [reach, width, height, names]);

  const show = (dot: Dot | null, rect: DOMRect) => {
    setActive(dot);
    setAnchor(dot ? { key: dot.row.address, x: rect.left + dot.x, y: rect.top + dot.y - dot.r } : null);
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    let best: Dot | null = null;
    let bestAt = REACH;
    for (const dot of drawing?.dots ?? []) {
      const at = Math.max(0, Math.hypot(dot.x - (event.clientX - rect.left), dot.y - (event.clientY - rect.top)) - dot.r);
      if (at < bestAt || (at === bestAt && best !== null && dot.r < best.r)) [best, bestAt] = [dot, at];
    }
    if (best !== active) show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const order = [...(drawing?.dots ?? [])].sort((a, b) => a.row.users - b.row.users || a.row.volume - b.row.volume);
    const at = active ? order.findIndex((dot) => dot.row.address === active.row.address) : -1;
    const to = { ArrowRight: Math.min(order.length - 1, at + 1), ArrowLeft: Math.max(0, at - 1), Home: 0, End: order.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (order[to]) show(order[to], rect);
  };

  return (
    <div
      ref={boxRef}
      data-chart="builder-reach"
      style={{ height }}
      role="group"
      aria-label="Builders by users and volume. Left and right move from one builder to the next."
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
          {drawing.ys.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width - RIGHT} y1={drawing.y(tick)} y2={drawing.y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={LEFT - 8} y={drawing.y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                {`$${short(tick)}`}
              </text>
            </g>
          ))}
          {drawing.xs.filter((_, index) => width >= NARROW || drawing.xs.length < 6 || index % 2 === 1).map((tick) => (
            <text key={tick} x={drawing.x(tick)} y={height - 22} textAnchor={drawing.x(tick) > width - RIGHT - 16 ? "end" : "middle"} className="mono fill-text-secondary">
              {short(tick)}
            </text>
          ))}
          <text x={width - RIGHT} y={height - 4} textAnchor="end" className="fill-text-secondary">
            Users of the builder
          </text>
          {drawing.rates.map((line) => (
            <g key={line.rate}>
              <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} strokeWidth={1} strokeDasharray="3 4" className="stroke-border-strong" />
              <text x={line.top ? line.x2 : width - RIGHT} y={line.top ? TOP - 8 : line.y2 + 16 + ((line.y1 - line.y2) / (line.x2 - line.x1)) * (width >= NARROW ? 72 : 32)} textAnchor={line.top && line.x2 < width - 60 ? "middle" : "end"} className="fill-text-secondary">
                {`$${short(line.rate)}${width >= NARROW ? " a user" : ""}`}
              </text>
            </g>
          ))}
          {drawing.dots.map((dot) => (
            <circle key={dot.row.address} cx={dot.x} cy={dot.y} r={dot.r} strokeWidth={1} fillOpacity={0.8} className="fill-series-1 stroke-surface" />
          ))}
          {drawing.labels.map((label) => (
            <text key={label.text} x={label.x} y={label.y} textAnchor={label.end ? "end" : "start"} strokeWidth={4} className="fill-text-primary stroke-surface [paint-order:stroke] [stroke-linejoin:round]">
              {label.text}
            </text>
          ))}
          {active && <circle cx={active.x} cy={active.y} r={active.r + 2} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {active ? `${builderLabel(active.row)}: ${fullCountText(active.row.users)} ${active.row.users === 1 ? "user" : "users"}, ${usdText(active.row.volume)} of volume, ${usdText(active.row.perUser)} a user` : ""}
      </span>
      <RowTipCard anchor={anchor}>
        {active && (
          <>
            <TipTitle>{builderLabel(active.row)}</TipTitle>
            <TipLine>
              <TipFigure label="Users" value={fullCountText(active.row.users)} />
              <TipFigure label="Volume" value={usdText(active.row.volume)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Volume per user" value={usdText(active.row.perUser)} />
              <TipFigure label="Fees of volume" value={pctText(active.row.builderFees / active.row.volume)} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
