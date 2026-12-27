"use client";

import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotSale } from "@/services/spot";
import { hypeAmount } from "../../shared/labels";

interface PaidChartProps {
  /** The sales drawn, the latest first. */
  sales: readonly SpotSale[];
  from: number;
  to: number;
  /** The floor of the HYPE auction; null draws a log scale (the USDC sales spread over four powers of ten), where a sale at 0 has no place. */
  floor: number | null;
  label: string;
  tip: (sale: SpotSale) => ReactNode;
  height: number;
}

const TOP = 22;
const BOTTOM = 24;
const CHAR = 7.3;
const GUTTER_PAD = 10;
const MIN_LABEL_GAP = 68;
const DAY_MS = 86_400_000;

const compact = (value: number): string => (value >= 1e6 ? `${value / 1e6}M` : value >= 1000 ? `${value / 1000}K` : String(value));
const monthStart = (at: number): number => {
  const day = new Date(at);
  return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1);
};

/** The marks of the time axis: months over a long span, else days, `MIN_LABEL_GAP` px apart at least. */
function timeMarks(from: number, to: number, width: number): Array<{ at: number; text: string }> {
  const span = to - from;
  if (span > 150 * DAY_MS) {
    const months: number[] = [];
    for (let month = monthStart(from); month <= to; month = monthStart(month + 32 * DAY_MS)) if (month >= from) months.push(month);
    const every = Math.max(1, Math.ceil(MIN_LABEL_GAP / (width / (span / (30.4 * DAY_MS)))));
    return months.filter((_, i) => i % every === 0).map((at) => ({ at, text: `${formatUtcDay(at).split(" ")[1]} ${String(new Date(at).getUTCFullYear()).slice(2)}` }));
  }
  const step = [1, 2, 3, 7, 14, 30].find((days) => ((days * DAY_MS) / span) * width >= MIN_LABEL_GAP) ?? 30;
  const marks: Array<{ at: number; text: string }> = [];
  for (let at = Math.ceil(from / (step * DAY_MS)) * step * DAY_MS; at <= to; at += step * DAY_MS) marks.push({ at, text: formatUtcDay(at) });
  return marks;
}

/**
 * The price each sale paid, over time: a dot per sale, a ring for one off the rule of the slots. The prices are written
 * left of the plot and the highest one above its dot. The tip follows the pointer to the nearest sale; the arrow keys
 * walk the sales from one to the next.
 * To move into the kit.
 */
export function PaidChart({ sales, from, to, floor, label, tip, height }: PaidChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const log = floor === null;
  // In time order, so the arrows walk the plot from left to right.
  const points = useMemo(() => sales.filter((sale) => !log || sale.paid > 0).reverse(), [sales, log]);

  const max = Math.max(floor ?? 100, ...points.map((sale) => sale.paid));
  const scale = (value: number) => (log ? Math.log10(value) : value);
  const low = log ? Math.floor(Math.log10(Math.min(100, ...points.map((sale) => sale.paid)))) : floor * 0.9;
  const high = log ? Math.log10(max) + 0.2 : Math.max(max, floor * 1.5) * 1.04;
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - (scale(value) - low) / (high - low));
  const ticks = log
    ? Array.from({ length: 10 }, (_, i) => 10 ** i).filter((tick) => scale(tick) >= low && scale(tick) <= high)
    : [floor, ...niceTicks(floor, high, 4).filter((tick) => tick <= high && y(floor) - y(tick) > 18)];
  const tickText = (value: number) => (log ? compact(value) : formatCount(value));
  const gutter = Math.ceil(Math.max(1, ...ticks.map((tick) => tickText(tick).length)) * CHAR) + GUTTER_PAD;
  const span = Math.max(1, width - gutter - 5);
  const x = (at: number) => gutter + ((at - from) / Math.max(1, to - from)) * span;
  const radius = points.length > 150 ? 2.4 : 3;
  const highest = points.reduce<SpotSale | null>((best, sale) => (best === null || sale.paid > best.paid ? sale : best), null);
  const highestText = highest ? hypeAmount(highest.paid) : "";
  const half = (highestText.length * CHAR) / 2;

  const show = (index: number, rect: DOMRect) => {
    const sale = points[index];
    if (!sale) return;
    setAnchor({ key: `${sale.at}`, index, x: rect.left + x(sale.at), y: Math.max(rect.top + y(sale.paid) - 8, rect.top + 4) });
  };
  const point = (clientX: number, clientY: number, rect: DOMRect) => {
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    // The nearest sale, the distance across counting more than the distance up.
    let best = -1;
    let distance = Infinity;
    points.forEach((sale, i) => {
      const d = (x(sale.at) - px) ** 2 + ((y(sale.paid) - py) / 3) ** 2;
      if (d < distance) [best, distance] = [i, d];
    });
    show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const end = points.length - 1;
    const current = anchor?.index ?? end;
    const to = event.key === "ArrowLeft" ? current - (anchor ? 1 : 0) : event.key === "ArrowRight" ? current + (anchor ? 1 : 0) : event.key === "Home" ? 0 : event.key === "End" ? end : null;
    if (to === null) return;
    event.preventDefault();
    show(Math.min(end, Math.max(0, to)), event.currentTarget.getBoundingClientRect());
  };
  const current = anchor ? points[anchor.index] : undefined;

  return (
    <div
      ref={boxRef}
      data-chart="spot-paid"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one sale to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && points.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className={tick === floor ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} strokeDasharray={tick === floor ? "3 3" : undefined} />
          ))}
          <rect data-plot x={gutter} y={TOP} width={Math.max(0, width - gutter)} height={plot} fill="none" pointerEvents="none" />
          {current && <line x1={x(current.at)} x2={x(current.at)} y1={TOP} y2={TOP + plot} className="stroke-text-tertiary" strokeWidth={1} />}
          {points.map((sale) =>
            sale.slot?.offRule ? (
              <circle key={sale.at} data-dot="off" cx={x(sale.at)} cy={y(sale.paid)} r={radius + 1} strokeWidth={1.3} className="fill-surface stroke-text-primary" />
            ) : (
              <circle key={sale.at} data-dot cx={x(sale.at)} cy={y(sale.paid)} r={radius} className="fill-text-primary" fillOpacity={0.85} />
            )
          )}
          {current && <circle cx={x(current.at)} cy={y(current.paid)} r={4} className="fill-brand" />}
          <line x1={gutter} x2={width} y1={TOP + plot} y2={TOP + plot} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD + 4} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {tickText(tick)}
            </text>
          ))}
          {highest && (
            <text data-axis-label x={Math.min(Math.max(x(highest.at), gutter + half), width - half)} y={y(highest.paid) - 9} textAnchor="middle" className="mono fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4px]">
              {highestText}
            </text>
          )}
          {timeMarks(from, to, span).map((mark) => (
            <g key={mark.at}>
              <line x1={x(mark.at)} x2={x(mark.at)} y1={TOP + plot} y2={TOP + plot + 4} className="stroke-border-strong" strokeWidth={1} />
              <text x={Math.min(Math.max(x(mark.at), gutter + 22), width - 22)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                {mark.text}
              </text>
            </g>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{current ? tip(current) : null}</RowTipCard>
    </div>
  );
}
