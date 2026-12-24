"use client";

import { useId, useState, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";

/** One part of a stack of one day: its fill and its value on each day (`null`: no reading). */
export interface DayStack {
  key: string;
  /** The fill class of the part (`fill-series-1`). */
  fill: string;
  /** Opacity of the fill, to tell apart parts that share a colour. */
  opacity?: number;
  values: ReadonlyArray<number | null>;
}

interface BuilderDayBarsProps {
  /** UTC days, `2026-12-07`, oldest first: one slot each. */
  days: readonly string[];
  /** Parts, bottom first. A day where every part is `null` is a day not read. */
  stacks: readonly DayStack[];
  height?: number;
  label: string;
  tip: (index: number) => ReactNode;
  /** A value on the scale ("$100K", "20K"). */
  formatAxis: (value: number) => string;
  /** The tallest bar's value. */
  formatTop: (value: number) => string;
}

const TOP = 24;
const BOTTOM = 24;
const CHAR = 7.4;
const GUTTER_PAD = 10;

/**
 * Daily bars of the Builder codes Trends page: one slot per UTC day, one or more stacked parts, a scale from zero to the
 * tallest bar (which carries its value). A day with no reading is a hatched slot: never a zero bar, never a gap that
 * looks like a day with no activity. The scale labels sit in a gutter beside the plot. Drawn at the real pixel size of
 * its box. Local to the section: the kit's day bars count dollars only and have no stacked parts.
 */
export function BuilderDayBars({ days, stacks, height = 220, label, tip, formatAxis, formatTop }: BuilderDayBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `day-hatch-${useId().replace(/:/g, "")}`;

  const count = days.length;
  const missing = days.map((_, index) => stacks.every((stack) => stack.values[index] == null));
  const totals = days.map((_, index) => stacks.reduce((sum, stack) => sum + (stack.values[index] ?? 0), 0));
  const max = Math.max(1, ...totals);
  const tallest = totals.indexOf(Math.max(...totals));
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / max);
  const ticks = niceTicks(0, max, 3).filter((tick) => tick > 0 && y(tick) - TOP > 16);
  const gutter = ticks.length > 0 ? Math.ceil(Math.max(...ticks.map((tick) => formatAxis(tick).length)) * CHAR) + GUTTER_PAD : 0;
  const step = count > 0 ? Math.max(0, width - gutter) / count : 0;
  const gap = step >= 8 ? 2 : 1;
  const barWidth = Math.max(1, step - gap);
  const every = step > 0 ? Math.max(1, Math.ceil(64 / step)) : 1;
  const maxX = Math.min(Math.max(gutter + tallest * step + step / 2, gutter + 28), Math.max(gutter + 28, width - 28));

  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (count === 0 || step === 0) return;
    const index = Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - gutter) / step)));
    setAnchor({ key: String(index), index, x: rect.left + gutter + index * step + step / 2, y: Math.max(rect.top + y(totals[index]), clientY - 24, rect.top + 4) });
  };

  return (
    <div
      ref={boxRef}
      data-chart="builder-day-bars"
      style={{ height }}
      className="relative w-full touch-pan-y"
      onPointerMove={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => move(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} className="stroke-border-strong" strokeWidth={1} />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {anchor && <rect x={gutter + anchor.index * step} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {days.map((day, index) => {
            const x = gutter + index * step + gap / 2;
            if (missing[index]) return <rect key={day} data-missing-day x={x} y={TOP} width={barWidth} height={plot} fill={`url(#${hatch})`} opacity={0.6} />;
            let top = y(0);
            return (
              <g key={day}>
                {stacks.map((stack) => {
                  const value = stack.values[index];
                  if (value == null || value <= 0) return null;
                  const next = top - Math.max(1, (value / max) * plot);
                  const rect = <rect key={stack.key} x={x} y={next} width={barWidth} height={top - next} fillOpacity={stack.opacity} className={stack.fill} />;
                  top = next;
                  return rect;
                })}
              </g>
            );
          })}
          <line x1={gutter} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {ticks.map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD + 4} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {formatAxis(tick)}
            </text>
          ))}
          <text x={maxX} y={TOP - 8} textAnchor="middle" data-axis-label className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
            {formatTop(max)}
          </text>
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
