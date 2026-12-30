"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { valueTicks } from "../../../vaults/shared/chart-frame";
import { usdAxis } from "../../../vaults/shared/format";
import { countText, pctText, signedUsdText, usdText } from "../../shared/labels";
import type { WinRateDot } from "../win-rate";

const TOP = 12;
const FOOT = 24;
const EDGE = 8;
const MARKS = [0, 0.25, 0.5, 0.75, 1];

const describe = (dot: WinRateDot) => `${truncateAddress(dot.address)}${dot.vault ? ", a vault" : ""}: won ${pctText(dot.winRate)} of ${countText(dot.trades)} trades, result ${signedUsdText(dot.result)}${dot.held ? ", past the scale" : ""}`;

/**
 * One dot per address: across, the share of its trades it won, with a line at half; up and down from zero, what it earned or
 * lost. A result past the scale sits on its edge as a ring. The pointer takes the nearest dot, the arrow keys go through
 * them from the lowest win rate to the highest.
 */
export function WinRateDots({ dots, bound, label, height = 300 }: { dots: readonly WinRateDot[]; bound: number; label: string; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");
  const count = dots.length;
  const ticks = valueTicks(-bound, bound, 4);
  const axis = usdAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const x = (winRate: number) => EDGE + winRate * (right - 2 * EDGE);
  const y = (usd: number) => TOP + (base - TOP) * (0.5 - Math.min(1, Math.max(-1, usd / bound)) * 0.46);

  const take = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + x(dots[index].winRate), y: rect.top + y(dots[index].result) - 10 });
  const onPointer = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const away = (dot: WinRateDot) => Math.hypot(x(dot.winRate) - (event.clientX - rect.left), y(dot.result) - (event.clientY - rect.top));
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

  return (
    <div ref={ref} data-chart="win-rate-dots" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-text-tertiary" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          <line x1={x(0.5)} x2={x(0.5)} y1={TOP} y2={base} strokeWidth={1} strokeDasharray="2 3" className="stroke-text-secondary" />
          {dots.map((dot, index) => {
            const on = anchor?.index === index;
            return <circle key={dot.address} data-held={dot.held || undefined} cx={x(dot.winRate)} cy={y(dot.result)} r={on ? 6 : 4} strokeWidth={1.5} fillOpacity={dot.held ? 0 : on ? 1 : 0.75} className={dot.vault ? "fill-series-4 stroke-series-4" : "fill-series-1 stroke-series-1"} />;
          })}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {MARKS.map((mark) => (
            <text key={mark} x={mark === 0 ? 0 : mark === 1 ? right : x(mark)} y={height - 6} textAnchor={mark === 0 ? "start" : mark === 1 ? "end" : "middle"} className="mono fill-text-secondary text-[12px]">{`${mark * 100}%`}</text>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">{spoken}</span>
      <RowTipCard anchor={anchor}>
        {shown && (
          <>
            <TipTitle>{`${truncateAddress(shown.address)}${shown.vault ? ", vault" : ""}`}</TipTitle>
            <TipLine>
              <TipFigure label="Won" value={pctText(shown.winRate)} />
              <TipFigure label="Result" value={signedUsdText(shown.result)} />
            </TipLine>
            <TipLine>{`${countText(shown.trades)} trades, ${usdText(shown.volume)} of volume`}</TipLine>
            {shown.held && <TipLine>Past the scale, held at its edge</TipLine>}
          </>
        )}
      </RowTipCard>
    </div>
  );
}
