"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { placeMarks, valueTicks } from "../shared/chart-frame";
import { dayText, signedUsdText, usdAxis, usdText } from "../shared/format";
import { hoursOf, logMarks, type ResultDot } from "./daily";

const TOP = 12;
const FOOT = 24;
const EDGE = 10;

const dayOf = (dot: ResultDot) => dayText(Date.parse(dot.day));
const describe = (dot: ResultDot) => `${dayOf(dot)}, ${hoursOf(dot)} hours: HLP ${signedUsdText(dot.resultUsd)}, ${usdText(dot.liquidatedUsd)} liquidated${dot.held ? ", past the scale" : ""}`;

/**
 * One dot per day, between two readings of HLP: across, what was liquidated over those hours (log scale); up and down from zero, what HLP gained or lost over them. A day past
 * the scale sits on its edge as a ring. The pointer takes the nearest dot, the arrow keys go through them from the
 * calmest day to the heaviest.
 */
export function DayDots({ dots, bound, label, height = 260 }: { dots: readonly ResultDot[]; bound: number; label: string; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");
  const count = dots.length;
  const ticks = valueTicks(-bound, bound, 4);
  const axis = usdAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const [least, most] = count > 0 ? [dots[0].liquidatedUsd / 1.15, dots[count - 1].liquidatedUsd * 1.15] : [1, 10];
  const x = (usd: number) => EDGE + (Math.log(usd / least) / Math.log(most / least)) * (right - 2 * EDGE);
  const y = (usd: number) => TOP + (base - TOP) * (0.5 - Math.min(1, Math.max(-1, usd / bound)) * 0.46);

  const take = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + x(dots[index].liquidatedUsd), y: rect.top + y(dots[index].resultUsd) - 10 });
  const onPointer = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const away = (dot: ResultDot) => Math.hypot(x(dot.liquidatedUsd) - (event.clientX - rect.left), y(dot.resultUsd) - (event.clientY - rect.top));
    take(dots.reduce((best, dot, index) => (away(dot) < away(dots[best]) ? index : best), 0), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? -1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    const index = Math.min(count - 1, Math.max(0, next));
    take(index, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(dots[index]));
  };
  const shown = anchor && anchor.index < count ? dots[anchor.index] : null;
  // Between the last of the other days and the first of the heavy ones: every dot is on its own side.
  const firstHeavy = dots.findIndex((dot) => dot.heavy);
  const line = firstHeavy < 1 ? null : (x(dots[firstHeavy - 1].liquidatedUsd) + x(dots[firstHeavy].liquidatedUsd)) / 2;

  return (
    <div ref={ref} data-chart="day-dots" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {line !== null && <line x1={line} x2={line} y1={TOP} y2={base} strokeWidth={1} strokeDasharray="2 3" className="stroke-text-secondary" />}
          {dots.map((dot, index) => {
            const on = anchor?.index === index;
            const ink = dot.heavy ? "stroke-series-4 fill-series-4" : "stroke-series-1 fill-series-1";
            return <circle key={dot.day} cx={x(dot.liquidatedUsd)} cy={y(dot.resultUsd)} r={on ? 6 : 4} strokeWidth={1.5} fillOpacity={dot.held ? 0 : on ? 1 : 0.8} className={ink} />;
          })}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {placeMarks(logMarks(least, most, Math.max(2, Math.floor(right / 70))).map((mark) => ({ x: x(mark), text: formatUsdAxis(mark) })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">{spoken}</span>
      <RowTipCard anchor={anchor}>
        {shown && (
          <>
            <TipTitle>{dayOf(shown)}</TipTitle>
            <TipLine>
              <TipFigure label="HLP" value={signedUsdText(shown.resultUsd)} />
              <TipFigure label="Liquidated" value={usdText(shown.liquidatedUsd)} />
            </TipLine>
            <TipLine>{`${hoursOf(shown)} hours, between two readings`}</TipLine>
            {shown.held && <TipLine>Past the scale, held at its edge</TipLine>}
          </>
        )}
      </RowTipCard>
    </div>
  );
}
