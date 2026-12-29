"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { NewMarket } from "@/services/hip3/new-market-volume";
import { AGES, median, volumeAt, type Age } from "./model";

const TOP = 10;
const FOOT = 24;
const GUTTER = 50;

interface Dot {
  market: NewMarket;
  age: Age;
  column: number;
  usd: number;
  /** A fixed place across the column, from the market's name: it does not move between two reads. */
  shift: number;
}

const shiftOf = (id: string): number => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 1009;
  return hash / 1009 - 0.5;
};

const againstFirst = (dot: Dot) => (dot.age === 1 || dot.market.d1 === null || dot.market.d1 <= 0 ? null : formatPct(dot.usd / dot.market.d1, { decimals: 0, fallback: "" }));
const describe = (dot: Dot) => {
  const against = againstFirst(dot);
  return `${dot.market.id}, listed ${formatUtcDay(dot.market.listed)}: ${formatUsdFigure(dot.usd)} on day ${dot.age}${against ? `, ${against} of its day 1` : ""}`;
};

/**
 * One dot per market in each column: its volume on day 1, 7, 30 and 90 after listing, on a log scale, with a line at the
 * middle of each column. Pointing at a market joins its days. A volume under the bottom of the scale is a ring on it.
 */
export function AgeDots({ markets, height = 280 }: { markets: readonly NewMarket[]; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");

  const dots = useMemo(
    () => AGES.flatMap((age, column) => markets.flatMap((market): Dot[] => {
      const usd = volumeAt(market, age);
      return usd === null ? [] : [{ market, age, column, usd, shift: shiftOf(market.id) }];
    })),
    [markets]
  );
  // Powers of ten around the middle 98% of the volumes, so a market that hardly trades does not squeeze the others.
  const sorted = dots.map((dot) => dot.usd).filter((usd) => usd > 0).sort((a, b) => a - b);
  const low = sorted.length > 0 ? Math.floor(Math.log10(sorted[Math.floor((sorted.length - 1) * 0.02)])) : 0;
  const high = sorted.length > 0 ? Math.max(low + 1, Math.ceil(Math.log10(sorted[sorted.length - 1]))) : 1;
  const right = width - GUTTER;
  const base = height - FOOT;
  const column = right / AGES.length;
  const x = (dot: Dot) => column * (dot.column + 0.5) + dot.shift * column * 0.7;
  const under = (usd: number) => usd < 10 ** low;
  const y = (usd: number) => (under(usd) ? base - 4 : TOP + (base - TOP - 10) * (1 - (Math.log10(usd) - low) / (high - low)));
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((_, i, all) => all.length <= 6 || i % 2 === 0);

  const take = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + x(dots[index]), y: rect.top + y(dots[index].usd) - 10 });
  const onPointer = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (dots.length === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const away = (dot: Dot) => Math.hypot(x(dot) - (event.clientX - rect.left), y(dot.usd) - (event.clientY - rect.top));
    take(dots.reduce((best, dot, index) => (away(dot) < away(dots[best]) ? index : best), 0), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? -1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: dots.length - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || dots.length === 0) return;
    event.preventDefault();
    const index = Math.min(dots.length - 1, Math.max(0, next));
    take(index, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(dots[index]));
  };
  const shown = anchor && anchor.index < dots.length ? dots[anchor.index] : null;
  const path = shown ? dots.filter((dot) => dot.market.id === shown.market.id) : [];

  return (
    <div
      ref={ref}
      data-chart="age-dots"
      role="group"
      aria-label="Volume of each market 1, 7, 30 and 90 days after listing"
      tabIndex={0}
      style={{ height }}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onBlur={() => setAnchor(null)}
      onKeyDown={onKey}
    >
      {width > 0 && dots.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(10 ** tick)} y2={y(10 ** tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={width} y={y(10 ** tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {formatUsdAxis(10 ** tick)}
              </text>
            </g>
          ))}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {dots.map((dot) => (
            <circle key={`${dot.market.id}-${dot.age}`} cx={x(dot)} cy={y(dot.usd)} r={2.5} strokeWidth={1.25} fillOpacity={under(dot.usd) ? 0 : shown ? 0.25 : 0.6} strokeOpacity={shown && !under(dot.usd) ? 0.25 : 0.8} className="fill-series-1 stroke-series-1" />
          ))}
          {AGES.map((age, i) => {
            const middle = median(dots.filter((dot) => dot.age === age).map((dot) => dot.usd));
            return (
              <g key={age}>
                {middle !== null && <line x1={column * (i + 0.08)} x2={column * (i + 0.92)} y1={y(middle)} y2={y(middle)} strokeWidth={2} className="stroke-text-primary" />}
                <text x={column * (i + 0.5)} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                  {`Day ${age}`}
                </text>
              </g>
            );
          })}
          {path.length > 1 && <polyline points={path.map((dot) => `${x(dot)},${y(dot.usd)}`).join(" ")} fill="none" strokeWidth={1.5} className="stroke-series-4" />}
          {path.map((dot) => (
            <circle key={dot.age} cx={x(dot)} cy={y(dot.usd)} r={4} className="fill-series-4" />
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>
        {shown && (
          <>
            <TipTitle>{shown.market.id}</TipTitle>
            <TipLine>{`Listed ${formatUtcDay(shown.market.listed)}`}</TipLine>
            <TipLine>
              <TipFigure label={`Day ${shown.age}`} value={formatUsdFigure(shown.usd)} />
              {againstFirst(shown) && <TipFigure label="of its day 1" value={againstFirst(shown)} />}
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
