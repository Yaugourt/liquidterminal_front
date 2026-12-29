"use client";

import { useState, type ReactNode } from "react";
import type { DaySlot } from "@/components/socle/charts/DayBars";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";

const TOP = 8;
const BOTTOM = 24;
const GUTTER = 56;
const WORD = 60;

/** The change of an amount day by day, in any unit: more above zero, less under it. A day without a figure is a short grey dash on the zero line. */
export function ChangeBars({ slots, height, axis, label, tip }: { slots: readonly DaySlot[]; height: number; axis: (value: number) => string; label: string; tip: (index: number) => ReactNode }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const values = slots.map((slot) => slot.value ?? 0);
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const pad = (high - low || 1) * 0.05;
  const [from, to] = [low < 0 ? low - pad : 0, high > 0 ? high + pad : low < 0 ? 0 : 1];
  const y = (value: number) => TOP + (height - TOP - BOTTOM) * (1 - (value - from) / (to - from));
  const ticks = niceTicks(from, to, 3);
  const step = slots.length > 0 ? Math.max(0, width - GUTTER) / slots.length : 0;
  const bar = Math.max(1, step - (step >= 8 ? 2 : 1));
  const every = step > 0 ? Math.max(1, Math.ceil(WORD / step)) : 1;
  const middle = (index: number) => GUTTER + (index + 0.5) * step;
  const show = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + middle(index), y: rect.top + Math.max(4, y(Math.max(0, values[index])) - 8) });
  const point = (event: { clientX: number; currentTarget: HTMLElement }) => {
    if (step === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    show(Math.min(slots.length - 1, Math.max(0, Math.floor((event.clientX - rect.left - GUTTER) / step))), rect);
  };
  return (
    <div
      ref={ref}
      data-chart="pm-change-bars"
      role="group"
      aria-label={`${label}. Arrow keys move from one day to the next.`}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onBlur={() => setAnchor(null)}
      onKeyDown={(event) => {
        const now = anchor?.index ?? slots.length;
        const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: slots.length - 1 }[event.key];
        if (event.key === "Escape") return setAnchor(null);
        if (next === undefined || slots.length === 0) return;
        event.preventDefault();
        show(Math.min(slots.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
      }}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {anchor && <rect x={GUTTER + anchor.index * step} y={TOP} width={step} height={height - TOP - BOTTOM} className="fill-surface-2" />}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={GUTTER - 8} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">{axis(tick)}</text>
            </g>
          ))}
          {slots.map((slot, index) => {
            const x = GUTTER + index * step + (step - bar) / 2;
            if (slot.value === null) return <rect key={slot.day} x={x} y={y(0) - 1.5} width={bar} height={3} className="fill-border-strong" />;
            const top = Math.min(y(slot.value), y(0));
            return <rect key={slot.day} x={x} y={top} width={bar} height={Math.max(1, Math.abs(y(slot.value) - y(0)))} fillOpacity={slot.partial ? 0.5 : 1} className={slot.value < 0 ? "fill-series-2" : "fill-series-1"} />;
          })}
          {slots.map((slot, index) =>
            (slots.length - 1 - index) % every === 0 && middle(index) - WORD / 2 >= GUTTER - 24 ? (
              <text key={slot.day} x={Math.min(middle(index), width - 22)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary">{formatUtcDay(slot.day)}</text>
            ) : null
          )}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
