"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";

/** One part of a stack: a DEX (or the group of the others), its colour and its value on each day. */
export interface DexStack {
  key: string;
  /** The fill class of the bar part (`fill-series-1`). */
  fill: string;
  /** One value per day, `null` for a day with no reading (no bar, never a zero). */
  values: ReadonlyArray<number | null>;
}

interface DexStackedBarsProps {
  /** The UTC days, `2026-12-07`, oldest first: one bar each. */
  days: readonly string[];
  /** The parts, bottom first. */
  stacks: readonly DexStack[];
  /** Index of the day still running: its bar is drawn lighter (the figure is not final). */
  runningIndex?: number | null;
  height?: number;
  label: string;
  /** What the tip says about a day. */
  tip: (index: number) => ReactNode;
  /** A value on the scale; dollars by default. */
  formatTick?: (value: number) => string;
  /** The top of the scale, when it is not the tallest bar (1 for stacks of shares): it goes on the scale, and no bar is named the tallest. */
  domainMax?: number;
}

const TOP = 24;
const BOTTOM = 24;
/** The width of one character of a 12 px mono label, and the room kept between a label and the plot. */
const CHAR = 7.4;
const GUTTER_PAD = 10;

/**
 * The stacked daily bars of a series split by DEX (the kit's `StackedBars` has two sides only): one scale from zero to
 * the tallest bar, which carries its value; the day axis marks about one day in `ceil(64 / bar width)`, counted back
 * from the last bar; the tip follows the pointer along the bars. A day with no reading has no bar and says so in its
 * tip; a part of zero is not drawn. With the focus on the chart the arrow keys move the tip from one day to the next. The scale labels sit in a left gutter as wide as the widest one, so a label is
 * beside the plot and never over a bar. Drawn at the real pixel size of its box. The stacks are DEXs, or any other
 * split of a daily total (the volume by category draws shares, with its own formats and a fixed top).
 * To move into the kit.
 */
export function DexStackedBars({ days, stacks, runningIndex = null, height = 220, label, tip, formatTick = formatUsdAxis, domainMax }: DexStackedBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = days.length;
  const totals = days.map((_, index) => stacks.reduce((sum, stack) => sum + (stack.values[index] ?? 0), 0));
  const max = domainMax ?? Math.max(1, ...totals);
  const tallest = totals.indexOf(Math.max(...totals));
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / max);
  const ticks = niceTicks(0, max, 3).filter((tick) => tick > 0 && (domainMax !== undefined || y(tick) - TOP > 16));
  const gutter = ticks.length > 0 ? Math.ceil(Math.max(...ticks.map((tick) => formatTick(tick).length)) * CHAR) + GUTTER_PAD : 0;
  const span = Math.max(0, width - gutter);
  const step = count > 0 ? span / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const every = step > 0 ? Math.max(1, Math.ceil(64 / step)) : 1;
  const maxX = Math.min(Math.max(gutter + tallest * step + step / 2, gutter + 28), Math.max(gutter + 28, width - 28));

  const show = (index: number, clientY: number, rect: DOMRect) =>
    setAnchor({ key: String(index), index, x: rect.left + gutter + index * step + step / 2, y: Math.max(rect.top + y(totals[index]), clientY > 0 ? clientY - 24 : 0, rect.top + 4) });
  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (count === 0) return;
    show(Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - gutter) / step))), clientY, rect);
  };
  /** The first press shows the latest day; then left and right walk the days. */
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const current = anchor?.index ?? count - 1;
    const next = event.key === "ArrowLeft" ? current - (anchor ? 1 : 0) : event.key === "ArrowRight" ? current + (anchor ? 1 : 0) : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (next === null || count === 0) return;
    event.preventDefault();
    show(Math.min(count - 1, Math.max(0, next)), 0, event.currentTarget.getBoundingClientRect());
  };

  return (
    <div
      ref={boxRef}
      data-chart="dex-stacked-bars"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one day to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {anchor && <rect x={gutter + anchor.index * step} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {days.map((day, index) => {
            const x = gutter + index * step + gap / 2;
            let top = y(0);
            return (
              <g key={day}>
                {stacks.map((stack) => {
                  const value = stack.values[index];
                  if (value == null || value <= 0) return null;
                  const next = top - Math.max(1, (value / max) * plot);
                  const rect = <rect key={stack.key} x={x} y={next} width={barWidth} height={top - next} fillOpacity={runningIndex === index ? 0.5 : undefined} className={`${stack.fill} socle-grow-y`} />;
                  top = next;
                  return rect;
                })}
              </g>
            );
          })}
          <line x1={gutter} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD + 4} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {formatTick(tick)}
            </text>
          ))}
          {domainMax === undefined && (
            <text x={maxX} y={TOP - 8} textAnchor="middle" data-axis-label className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
              {formatUsdFigure(max)}
            </text>
          )}
          {days.map((day, index) => {
            if ((count - 1 - index) % every !== 0) return null;
            const x = gutter + index * step + step / 2;
            return (
              <g key={`x${day}`}>
                <line x1={x} x2={x} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(x, gutter + 22), width - 22)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                  {formatUtcDay(day)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
