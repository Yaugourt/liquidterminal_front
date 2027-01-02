"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { FLOOR_HYPE, hypeFigure } from "./labels";
import type { ChartSlot } from "./model";

interface AuctionChartProps {
  /** The slots in time order: the past ones, then the one in progress. */
  slots: readonly ChartSlot[];
  label: string;
  /** What the tip says about a slot. */
  tip: (slot: ChartSlot) => ReactNode;
  height?: number;
}

const TOP = 10;
const BOTTOM = 26;
/** The width of one character of a 12 px mono label, and the room kept between a label and the plot. */
const CHAR = 7.4;
const GUTTER_PAD = 10;
const MIN_LABEL_GAP = 64;
/** The steps a price gridline may take; the first that gives four lines or fewer above the floor is used. */
const TICK_STEPS = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
/**
 * The price gridlines: the floor first (the line every slot falls to), then round steps up to the first one at or above
 * the highest start price, so the highest line of the plot always has a price beside it.
 */
const priceTicks = (top: number): number[] => {
  const step = TICK_STEPS.find((candidate) => Math.ceil((top - FLOOR_HYPE) / candidate) <= 4) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const ticks: number[] = [FLOOR_HYPE];
  while (ticks[ticks.length - 1] < top) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
};

/**
 * The deploy auctions on one time axis: each slot is a line that falls from its start price. A slot that found a taker
 * is a solid line ending in a dot at the price it cleared at (the moment is worked out from the price), a slot with no
 * taker is a dotted line to the floor with no dot, a slot that starts at the floor is flat (it does not fall), and the
 * slot in progress is the cyan line up to the price at the read. Every label sits in a gutter (the prices at the left,
 * the days under the plot): none is ever drawn over a line or a dot. The tip follows the pointer by slot; the arrow keys
 * walk the slots. Drawn at the real pixel size of its box.
 * To move into the kit.
 */
export function AuctionChart({ slots, label, tip, height = 208 }: AuctionChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const first = slots[0]?.startsAt ?? 0;
  const last = slots[slots.length - 1]?.endsAt ?? 1;
  const ticks = priceTicks(Math.max(FLOOR_HYPE + 1, ...slots.map((slot) => slot.startPrice)));
  // The scale runs from just under the floor to the highest gridline, which is at or above every start price.
  const top = ticks[ticks.length - 1];
  const low = FLOOR_HYPE - (top - FLOOR_HYPE) * 0.06;
  const high = top + (top - FLOOR_HYPE) * 0.02;
  const plot = height - TOP - BOTTOM;
  const y = (price: number) => TOP + plot * (1 - (price - low) / (high - low));
  const gutter = Math.ceil(Math.max(...ticks.map((tick) => hypeFigure(tick).length)) * CHAR) + GUTTER_PAD;
  const span = Math.max(1, width - gutter);
  const x = (time: number) => gutter + ((time - first) / (last - first)) * span;
  const slotWidth = slots.length > 0 ? span / slots.length : 0;
  const every = slotWidth > 0 ? Math.max(1, Math.ceil(MIN_LABEL_GAP / slotWidth)) : 1;

  const show = (index: number, clientY: number, rect: DOMRect) => {
    const slot = slots[index];
    if (!slot) return;
    const center = rect.left + x((slot.startsAt + slot.endsAt) / 2);
    setAnchor({ key: slot.key, index, x: center, y: Math.max(rect.top + y(slot.startPrice), clientY > 0 ? clientY - 24 : rect.top + y(slot.startPrice), rect.top + 4) });
  };
  const indexAt = (clientX: number, rect: DOMRect) => Math.min(slots.length - 1, Math.max(0, Math.floor(((clientX - rect.left - gutter) / span) * slots.length)));
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = anchor === null ? slots.length - 1 : Math.min(slots.length - 1, Math.max(0, anchor.index + (event.key === "ArrowRight" ? 1 : -1)));
    show(next, 0, event.currentTarget.getBoundingClientRect());
  };

  return (
    <div
      ref={boxRef}
      data-chart="auction-chart"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one auction to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => show(indexAt(event.clientX, event.currentTarget.getBoundingClientRect()), event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => show(indexAt(event.clientX, event.currentTarget.getBoundingClientRect()), event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && slots.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className={tick === FLOOR_HYPE ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} />
          ))}
          <rect data-plot x={gutter} y={TOP} width={Math.max(0, width - gutter)} height={plot} fill="none" pointerEvents="none" />
          {anchor && <rect x={x(slots[anchor.index].startsAt)} y={TOP} width={Math.max(1, x(slots[anchor.index].endsAt) - x(slots[anchor.index].startsAt))} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {slots.map((slot) => {
            const x0 = x(slot.startsAt);
            const x1 = x(slot.endsAt);
            const y0 = y(slot.startPrice);
            if (slot.status === "expired") return <line key={slot.key} data-slot="expired" x1={x0} y1={y0} x2={x1} y2={y(FLOOR_HYPE)} strokeWidth={1.5} strokeDasharray="3 3" className="stroke-text-tertiary" />;
            if (slot.flat) return <line key={slot.key} data-slot="flat" x1={x0} y1={y0} x2={x1} y2={y0} strokeWidth={1.5} className="stroke-text-primary" />;
            const px = x(slot.startsAt + (slot.fallS ?? 0) * 1000);
            const py = y(slot.price ?? slot.startPrice);
            const open = slot.status === "open";
            return (
              <g key={slot.key} data-slot={slot.status}>
                <line x1={x0} y1={y0} x2={px} y2={py} strokeWidth={1.5} className={open ? "stroke-brand" : "stroke-text-primary"} />
                {open && <line x1={px} y1={py} x2={x1} y2={y(FLOOR_HYPE)} strokeWidth={1.5} strokeDasharray="3 3" className="stroke-text-tertiary" />}
                <circle data-dot cx={px} cy={py} r={3.5} className={open ? "fill-brand" : "fill-text-primary"} />
              </g>
            );
          })}
          {ticks.map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD + 4} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {hypeFigure(tick)}
            </text>
          ))}
          {slots.map((slot, index) => {
            if ((slots.length - 1 - index) % every !== 0) return null;
            const px = x(slot.startsAt);
            return (
              <g key={`x${slot.key}`}>
                <line x1={px} x2={px} y1={TOP + plot} y2={TOP + plot + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(px, gutter + 16), width - 16)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                  {formatUtcDay(slot.startsAt)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(slots[anchor.index]) : null}</RowTipCard>
    </div>
  );
}
