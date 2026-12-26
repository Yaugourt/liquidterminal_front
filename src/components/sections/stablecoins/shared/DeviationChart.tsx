"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { Deviation, DeviationWindow } from "@/services/stable";
import { placeMarks, timeMarks, valueTicks } from "./chart-frame";
import { DAY_MS, gapText, HOUR_MS, pointText, usdText } from "./format";

const TOP = 14;
const FOOT = 24;
/** The band the documentation sets for a quote asset, in basis points. */
const BAND = 20;

type Slot = { at: number; gapBp: number | null; usd: number; trades: number; counted: boolean };

/** Every bucket of the window, in order: counted, traded but not counted, or without a trade. */
function slotsOf(deviation: Deviation, figures: DeviationWindow): Slot[] {
  const step = deviation.series.step === "hour" ? HOUR_MS : DAY_MS;
  const byTime = new Map(deviation.series.points.map((point) => [point[0], point]));
  const { trades, usd } = deviation.countedFrom;
  return Array.from({ length: Math.max(0, Math.round((figures.to - figures.from) / step)) }, (_, i) => {
    const at = figures.from + i * step;
    const point = byTime.get(at);
    return point && point[3] > 0 ? { at, gapBp: point[1], usd: point[2], trades: point[3], counted: point[3] >= trades && point[2] >= usd } : { at, gapBp: null, usd: 0, trades: 0, counted: false };
  });
}

/**
 * The closes against one dollar, in basis points, on the band of 0.2 %. A bucket that does not count breaks the line and is
 * hatched: it is never read as "at one dollar".
 */
export function DeviationChart({ deviation, readAt, height = 260 }: { deviation: Deviation; readAt: number | null; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `dev${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { range, step } = deviation.series;
  const figures = deviation.windows[range];
  const slots = useMemo(() => (figures ? slotsOf(deviation, figures) : []), [deviation, figures]);
  if (!figures) return null;

  const counted = slots.flatMap((slot) => (slot.counted && slot.gapBp !== null ? [slot.gapBp] : []));
  const high = Math.max(BAND + 6, ...counted.map((bp) => bp + 4));
  const low = Math.min(-BAND - 6, ...counted.map((bp) => bp - 4));
  const ticks = valueTicks(low, high, 5).filter((tick) => Math.abs(tick) !== BAND);
  const gutter = 52;
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const slotPx = slots.length > 0 ? right / slots.length : 0;
  const x = (index: number) => (index + 0.5) * slotPx;
  const y = (bp: number) => TOP + (base - TOP) * (1 - (bp - low) / (high - low));

  const runs: number[][] = [];
  const gaps: { start: number; size: number }[] = [];
  slots.forEach((slot, index) => {
    if (slot.counted) {
      if (index > 0 && slots[index - 1].counted) runs[runs.length - 1].push(index);
      else runs.push([index]);
    } else if (index > 0 && !slots[index - 1].counted) gaps[gaps.length - 1].size++;
    else gaps.push({ start: index, size: 1 });
  });
  const peak = figures.largestCounted ? slots.findIndex((slot) => slot.at === figures.largestCounted?.at) : -1;
  const label = `Gap of ${deviation.symbol} to one dollar, in basis points`;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(index), y: clientY === undefined ? rect.top + TOP : Math.max(rect.top + 4, clientY - 20) });
  const move = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (slotPx <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(slots.length - 1, Math.max(0, Math.floor((event.clientX - rect.left) / slotPx))), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = slots.length - 1;
    const now = anchor?.index ?? last;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: last }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || last < 0) return;
    event.preventDefault();
    point(Math.min(last, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const current = anchor && anchor.index < slots.length ? slots[anchor.index] : null;
  const peakText = figures.largestCounted ? gapText(figures.largestCounted.gapBp) : "";
  const half = peakText.length * 3.8;
  return (
    <div ref={ref} data-chart="deviation" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={move} onPointerDown={move} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && slots.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} strokeWidth={1} className="stroke-border-strong" />
            </pattern>
          </defs>
          <rect x={0} y={y(BAND)} width={right} height={y(-BAND) - y(BAND)} className="fill-surface-2" />
          {gaps.map((gap) => (
            <rect key={gap.start} x={gap.start * slotPx} y={TOP} width={Math.max(0.6, gap.size * slotPx)} height={base - TOP} fill={`url(#${hatch})`} opacity={0.55} />
          ))}
          {[BAND, -BAND].map((edge) => (
            <g key={edge}>
              <line x1={0} x2={right} y1={y(edge)} y2={y(edge)} strokeWidth={1} strokeDasharray="3 3" className="stroke-text-tertiary" />
              <text x={width} y={y(edge) + 4} textAnchor="end" className="mono fill-text-primary text-[12px]">{edge > 0 ? "+0.2%" : "-0.2%"}</text>
            </g>
          ))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              {[BAND, -BAND].every((edge) => Math.abs(y(edge) - y(tick)) > 14) && <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{tick === 0 ? "$1" : `${tick > 0 ? "+" : ""}${tick} bp`}</text>}
            </g>
          ))}
          {runs.map((run) =>
            run.length === 1 ? (
              <circle key={run[0]} cx={x(run[0])} cy={y(slots[run[0]].gapBp as number)} r={1.75} className="fill-text-primary" />
            ) : (
              <path key={run[0]} d={run.map((index, i) => `${i === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(slots[index].gapBp as number).toFixed(1)}`).join("")} fill="none" strokeWidth={1.5} strokeLinejoin="round" className="stroke-text-primary" />
            )
          )}
          {peak >= 0 && slots[peak].gapBp !== null && (
            <g>
              <circle cx={x(peak)} cy={y(slots[peak].gapBp as number)} r={4} fill="none" strokeWidth={1.5} className="stroke-text-primary" />
              <text x={Math.min(Math.max(x(peak), half), Math.max(half, right - half))} y={y(slots[peak].gapBp as number) + ((slots[peak].gapBp as number) < 0 ? 18 : -9)} textAnchor="middle" className="mono fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:5px]">
                {peakText}
              </text>
            </g>
          )}
          {anchor && <line x1={x(anchor.index)} x2={x(anchor.index)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {placeMarks(timeMarks(figures.from, figures.to, right).map((mark) => ({ x: ((mark.at - figures.from) / (figures.to - figures.from)) * right, text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {current && (
          <>
            <TipTitle>{step === "hour" ? `${pointText(current.at, readAt)}, 1 hour` : pointText(current.at, readAt).replace(/ \d\d:\d\d UTC$/, "")}</TipTitle>
            {current.gapBp === null ? <TipLine>No trade</TipLine> : <TipFigure label="Close" value={gapText(current.gapBp)} />}
            {current.gapBp !== null && <TipLine>{`${usdText(current.usd)} in ${current.trades === 1 ? "1 trade" : `${current.trades.toLocaleString("en-US")} trades`}${current.counted ? "" : ": not counted"}`}</TipLine>}
          </>
        )}
      </RowTipCard>
    </div>
  );
}
