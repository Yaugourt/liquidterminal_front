"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { PegBook } from "@/services/stable";
import { placeMarks, valueTicks } from "./chart-frame";
import { amountAxis, gapText, priceText, usdText } from "./format";

const TOP = 22;
const FOOT = 24;
const BAND = 20;

interface Step {
  bp: number;
  price: number;
  /** Dollars from the best price to this level included. */
  total: number;
}
const cumulate = (levels: PegBook["bids"]): Step[] => {
  let total = 0;
  return levels.map(([price, usd]) => ({ bp: (price - 1) * 10_000, price, total: (total += usd) }));
};

/**
 * The book as dollars piled up from the best price, against one dollar in basis points: bids on the left, asks on the right,
 * the band of 0.2 % behind. Where the 20 levels read stop, the curve goes on dashed: there may be more. The view shows the
 * band and 15 bp around it. The arrow keys go from level to level, by price.
 */
export function DepthChart({ book, height = 280 }: { book: PegBook; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { step: Step; side: "bid" | "ask"; byKeyboard?: boolean }) | null>(null);
  const bids = cumulate(book.bids);
  const asks = cumulate(book.asks);
  const low = -BAND - 15;
  const high = BAND + 15;
  const inView = (step: Step) => step.bp >= low && step.bp <= high;
  // The last level in view, and whether the read stops there (a floor) or goes on beyond the view.
  const most = Math.max(1, book.within20bp.requiredUsd * 1.15, ...[...bids, ...asks].filter(inView).map((step) => step.total));
  const top = most * 1.06;
  const ticks = valueTicks(0, top);
  const axis = amountAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const x = (bp: number) => ((Math.min(high, Math.max(low, bp)) - low) / (high - low)) * right;
  const y = (usd: number) => TOP + (base - TOP) * (1 - usd / top);

  const curve = (steps: Step[], edge: number) => {
    const seen = steps.filter(inView);
    if (seen.length === 0) return null;
    let line = `M${x(seen[0].bp).toFixed(1)},${base}`;
    let total = 0;
    for (const step of seen) {
      line += `L${x(step.bp).toFixed(1)},${y(total).toFixed(1)}L${x(step.bp).toFixed(1)},${y(step.total).toFixed(1)}`;
      total = step.total;
    }
    const last = seen[seen.length - 1];
    const cut = seen.length === steps.length;
    const end = cut ? x(last.bp) : x(edge);
    if (!cut) line += `L${end.toFixed(1)},${y(total).toFixed(1)}`;
    return { line, area: `${line}L${end.toFixed(1)},${base}Z`, rest: cut ? `M${end.toFixed(1)},${y(total).toFixed(1)}L${x(edge).toFixed(1)},${y(total).toFixed(1)}` : null };
  };
  const bid = curve(bids, low);
  const ask = curve(asks, high);

  /** The levels in view, from the lowest price to the highest. */
  const levels = [...bids.filter(inView).map((step) => ({ step, side: "bid" as const })), ...asks.filter(inView).map((step) => ({ step, side: "ask" as const }))].sort((a, b) => a.step.price - b.step.price);
  const keyOf = (level: (typeof levels)[number]) => `${level.side}${level.step.bp}`;

  const move = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (right <= 0 || levels.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const best = levels.reduce((near, one) => (Math.abs(x(one.step.bp) - px) < Math.abs(x(near.step.bp) - px) ? one : near));
    setAnchor({ key: keyOf(best), x: rect.left + x(best.step.bp), y: Math.max(rect.top + 4, event.clientY - 20), ...best });
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    if (levels.length === 0) return;
    // The first arrow lands on the best bid, where the two sides meet.
    const current = anchor ? levels.findIndex((level) => keyOf(level) === anchor.key) : -1;
    const from = current < 0 ? Math.max(0, levels.filter((level) => level.side === "bid").length - 1) : current;
    const by = current < 0 ? 0 : 1;
    const next = event.key === "ArrowLeft" ? from - by : event.key === "ArrowRight" ? from + by : event.key === "Home" ? 0 : event.key === "End" ? levels.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const level = levels[Math.min(levels.length - 1, Math.max(0, next))];
    const rect = event.currentTarget.getBoundingClientRect();
    setAnchor({ key: keyOf(level), x: rect.left + x(level.step.bp), y: rect.top + y(level.step.total) - 8, byKeyboard: true, ...level });
  };
  const words = anchor && (
    <>
      <TipTitle>{`${anchor.side === "bid" ? "Bids" : "Asks"} up to ${priceText(anchor.step.price)}`}</TipTitle>
      <TipLine>
        <TipFigure label="Gap to $1" value={gapText(anchor.step.bp)} />
        <TipFigure label="Piled up" value={usdText(anchor.step.total)} />
      </TipLine>
    </>
  );
  const label = `Order book of ${book.symbol} against USDC: dollars piled up from the best price`;
  return (
    <div ref={ref} data-chart="depth" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={move} onPointerDown={move} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          <rect x={x(-BAND)} y={TOP} width={x(BAND) - x(-BAND)} height={base - TOP} className="fill-surface-2" />
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {bid && (
            <>
              <path d={bid.area} fillOpacity={0.16} className="fill-up" />
              <path d={bid.line} fill="none" strokeWidth={1.5} className="stroke-up" />
              {bid.rest && <path d={bid.rest} fill="none" strokeWidth={1.5} strokeDasharray="3 3" className="stroke-up" />}
            </>
          )}
          {ask && (
            <>
              <path d={ask.area} fillOpacity={0.16} className="fill-down" />
              <path d={ask.line} fill="none" strokeWidth={1.5} className="stroke-down" />
              {ask.rest && <path d={ask.rest} fill="none" strokeWidth={1.5} strokeDasharray="3 3" className="stroke-down" />}
            </>
          )}
          <line x1={x(0)} x2={x(0)} y1={TOP} y2={base} strokeWidth={1} className="stroke-text-secondary" />
          <text x={x(0)} y={TOP - 8} textAnchor="middle" className="mono fill-text-primary text-[12px]">$1</text>
          {book.mid !== null && <line x1={x((book.mid - 1) * 10_000)} x2={x((book.mid - 1) * 10_000)} y1={base - 14} y2={base} strokeWidth={2} className="stroke-text-primary" />}
          {!book.thin && [-BAND, BAND].map((edge) => (
            <g key={edge}>
              <circle cx={x(edge)} cy={y(book.within20bp.requiredUsd)} r={4} strokeWidth={1.5} className="fill-surface stroke-text-primary" />
              <text x={x(edge) + (edge < 0 ? 9 : -9)} y={y(book.within20bp.requiredUsd) + 4} textAnchor={edge < 0 ? "start" : "end"} className="mono fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:5px]">
                {usdText(book.within20bp.requiredUsd)}
              </text>
            </g>
          ))}
          {anchor && <circle cx={x(anchor.step.bp)} cy={y(anchor.step.total)} r={3.5} strokeWidth={1.5} className={`${anchor.side === "bid" ? "fill-up" : "fill-down"} stroke-surface`} />}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {placeMarks([-30, -20, -10, 0, 10, 20, 30].map((bp) => ({ x: x(bp), text: bp === 0 ? "0" : `${bp > 0 ? "+" : ""}${bp}` })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {anchor?.byKeyboard ? words : null}
      </span>
      <RowTipCard anchor={anchor}>{words}</RowTipCard>
    </div>
  );
}
