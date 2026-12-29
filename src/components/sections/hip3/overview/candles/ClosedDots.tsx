"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OffHoursDay } from "@/services/hip3/off-hours";
import { isClosedDay } from "./model";

const TOP = 10;
const FOOT = 24;
const GUTTER = 44;
const DAY_MS = 86_400_000;
const STEPS = [1, 2, 3, 7, 14, 28];
const KIND_TEXT: Record<OffHoursDay["kind"], string> = { trading: "NYSE open that day", early: "NYSE closed early, at 13:00", weekend: "Weekend", holiday: "NYSE holiday" };

const shareOf = (day: OffHoursDay) => day.closedUsd / day.volumeUsd;
const shareText = (value: number) => formatPct(value, { decimals: 0, fallback: "" });
const describe = (day: OffHoursDay) => `${formatUtcDay(day.day)}: ${shareText(shareOf(day))} of ${formatUsdFigure(day.volumeUsd)} traded while New York was closed. ${KIND_TEXT[day.kind]}`;

/**
 * One dot per New York date: the part of its volume traded while New York was closed. A day the exchange is shut is a ring,
 * at 100% by definition; a date with no reading has no dot. `usual` draws a dotted line at the figure of the trading days.
 */
export function ClosedDots({ days, usual, height = 240 }: { days: readonly OffHoursDay[]; usual: number | null; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");
  const count = days.length;
  const times = days.map((day) => Date.parse(day.day));
  const [from, to] = count > 0 ? [times[0], times[count - 1]] : [0, 1];
  const right = width - GUTTER;
  const base = height - FOOT;
  const x = (at: number) => (to > from ? 6 + ((at - from) / (to - from)) * (right - 12) : right / 2);
  const y = (share: number) => TOP + (base - TOP) * (1 - Math.min(1, Math.max(0, share)));
  const slot = to > from ? (DAY_MS * (right - 12)) / (to - from) : right;
  const radius = Math.min(4, Math.max(2, slot * 0.36));
  const step = (STEPS.find((entry) => (entry * DAY_MS * (right - 12)) / (to - from || 1) >= 66) ?? 56) * DAY_MS;
  // The dates are counted back from the newest one, so the last day is named.
  const marks: number[] = [];
  for (let at = to; at >= from; at -= step) marks.push(at);

  const take = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + x(times[index]), y: rect.top + y(shareOf(days[index])) - 10 });
  const onPointer = (event: { clientX: number; currentTarget: HTMLElement }) => {
    if (count === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    take(times.reduce((best, at, index) => (Math.abs(x(at) - px) < Math.abs(x(times[best]) - px) ? index : best), 0), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? count;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    const index = Math.min(count - 1, Math.max(0, next));
    take(index, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(days[index]));
  };
  const shown = anchor && anchor.index < count ? days[anchor.index] : null;

  return (
    <div
      ref={ref}
      data-chart="closed-dots"
      role="group"
      aria-label={`Share of the volume traded while New York was closed, by day, ${formatCount(count)} days`}
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onBlur={() => setAnchor(null)}
      onKeyDown={onKey}
    >
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {shareText(tick)}
              </text>
            </g>
          ))}
          {usual !== null && <line x1={0} x2={right} y1={y(usual)} y2={y(usual)} strokeWidth={1.5} strokeDasharray="3 4" className="stroke-text-secondary" />}
          {anchor && <line x1={x(times[anchor.index])} x2={x(times[anchor.index])} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          {days.map((day, index) => {
            const on = anchor?.index === index;
            const shut = isClosedDay(day);
            return <circle key={day.day} cx={x(times[index])} cy={y(shareOf(day))} r={on ? radius + 1.5 : radius} strokeWidth={1.5} className={shut ? "fill-surface stroke-text-tertiary" : "fill-series-1 stroke-series-1"} />;
          })}
          {marks.map((at) => {
            const text = formatUtcDay(at);
            const half = text.length * 3.7;
            return (
              <text key={at} x={Math.min(x(at), right - half)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                {text}
              </text>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>
        {shown && (
          <>
            <TipTitle>{`${formatUtcDay(shown.day)}, New York date`}</TipTitle>
            <TipLine>{KIND_TEXT[shown.kind]}</TipLine>
            <TipLine>
              <TipFigure label="While closed" value={shareText(shareOf(shown))} />
              <TipFigure label="of" value={formatUsdFigure(shown.volumeUsd)} />
            </TipLine>
            <TipLine>{`${formatCount(shown.markets)} markets traded`}</TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
