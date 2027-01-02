"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { FlowWindow } from "@/services/validators";
import { placeMarks, timeMarks, valueTicks } from "../shared/chart-frame";
import { amountAxis, DAY_MS, dayText, HOUR_MS, hypeText, momentText } from "../shared/format";
import { INK } from "../shared/ink";

const TOP = 8;
const FOOT = 24;

/**
 * Bars on both sides of zero, one slot an hour or a day: delegated above, undelegated under. What was moved between
 * validators is hatched at the end of both, on the same scale: it left one and joined another. Local to the section.
 */
export function FlowBars({ of, height = 240, moved: withMoved = true }: { of: Pick<FlowWindow, "buckets" | "step">; height?: number; /** False where the moves are already counted in the two sides: the tip then has no line for them. */ moved?: boolean }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `moved${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const bars = of.buckets;
  const step = of.step === "hour" ? HOUR_MS : DAY_MS;
  const up = Math.max(0, ...bars.map((bar) => bar.delegatedHype + bar.movedHype));
  const down = Math.max(0, ...bars.map((bar) => bar.undelegatedHype + bar.movedHype));
  const span = up + down || 1;
  const [low, high] = [-down - span * 0.03, up + span * 0.03];
  const ticks = valueTicks(low, high);
  const axis = amountAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const slot = bars.length > 0 ? right / bars.length : 0;
  const pad = slot >= 8 ? 2 : slot >= 3 ? 1 : 0;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));
  const from = bars[0]?.at ?? 0;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + (index + 0.5) * slot, y: clientY === undefined ? rect.top + TOP : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (slot <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(bars.length - 1, Math.max(0, Math.floor((event.clientX - rect.left) / slot))), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? bars.length - 1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: bars.length - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || bars.length === 0) return;
    event.preventDefault();
    point(Math.min(bars.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const label = `HYPE delegated above zero and undelegated under it, ${of.step === "hour" ? "hour by hour" : "day by day"}`;
  const bar = anchor && bars[anchor.index];
  return (
    <div ref={ref} data-chart="validators-flow" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && bars.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            <pattern id={hatch} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={4} strokeWidth={3} className="stroke-series-5" />
            </pattern>
          </defs>
          {bars.map((one, index) => (one.partial ? <rect key={one.at} x={index * slot} y={TOP} width={slot} height={base - TOP} fillOpacity={0.05} className="fill-text-primary" /> : null))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={Math.max(slot, 1)} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {bars.map((one, index) => {
            const x = index * slot + pad / 2;
            const w = Math.max(0.6, slot - pad);
            const part = (low: number, high: number, fill: { className?: string; fill?: string }) => (y(low) - y(high) >= 1 ? <rect x={x} y={y(high)} width={w} height={y(low) - y(high)} {...fill} /> : null);
            const [inHype, outHype, moved] = [one.delegatedHype, one.undelegatedHype, one.movedHype];
            return (
              <g key={one.at}>
                {part(0, inHype, { className: INK.blue.fill })}
                {part(inHype, inHype + moved, { fill: `url(#${hatch})` })}
                {part(-outHype, 0, { className: INK.violet.fill })}
                {part(-outHype - moved, -outHype, { fill: `url(#${hatch})` })}
              </g>
            );
          })}
          {placeMarks(timeMarks(from, from + (bars.length - 1) * step, right).map((mark) => ({ x: ((mark.at - from) / step + 0.5) * slot, text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {bar && (
          <>
            <TipTitle>{`${of.step === "hour" ? `${momentText(bar.at)} UTC` : dayText(bar.at)}${bar.partial ? ", in part" : ""}`}</TipTitle>
            <TipLine>
              <TipFigure label="Delegated" value={hypeText(bar.delegatedHype)} />
              <TipFigure label="Undelegated" value={hypeText(bar.undelegatedHype)} />
              {withMoved && <TipFigure label="Moved" value={hypeText(bar.movedHype)} />}
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
