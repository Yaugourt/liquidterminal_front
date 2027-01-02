"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { placeMarks, timeMarks, valueTicks } from "./chart-frame";
import { DAY_MS, usdAxis } from "./format";
import { INK } from "./ink";

export interface TwoWayBar {
  at: number;
  /** Dollars drawn above the axis. */
  up: number;
  /** Dollars drawn under it (a positive number). */
  down: number;
}

const TOP = 8;
const FOOT = 24;

/**
 * Bars on both sides of zero, one slot an hour or a day, on one scale: money in above, money out under. Local to the
 * section: the kit's `DayBars` draws one side. A bar under one pixel is not drawn; its slot still has its tip.
 */
export function TwoWayBars({ bars, step, label, tip, height = 220 }: { bars: readonly TwoWayBar[]; step: "hour" | "day"; label: string; tip: (index: number) => ReactNode; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const count = bars.length;
  const up = Math.max(0, ...bars.map((bar) => bar.up));
  const down = Math.max(0, ...bars.map((bar) => bar.down));
  const span = up + down || 1;
  const [low, high] = [down > 0 ? -down - span * 0.03 : 0, up > 0 ? up + span * 0.03 : down > 0 ? 0 : 1];
  const ticks = valueTicks(low, high);
  const axis = usdAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const slot = count > 0 ? right / count : 0;
  const pad = slot >= 8 ? 2 : slot >= 3 ? 1 : 0;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));
  const slotMs = step === "hour" ? DAY_MS / 24 : DAY_MS;
  const from = count > 0 ? bars[0].at : 0;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + (index + 0.5) * slot, y: clientY === undefined ? rect.top + TOP : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || slot <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(count - 1, Math.max(0, Math.floor((event.clientX - rect.left) / slot))), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? count - 1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    point(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  return (
    <div ref={ref} data-chart="vault-two-way" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={Math.max(slot, 1)} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {bars.map((bar, index) => {
            const x = index * slot + pad / 2;
            const w = Math.max(0.6, slot - pad);
            const upPx = y(0) - y(bar.up);
            const downPx = y(-bar.down) - y(0);
            return (
              <g key={bar.at}>
                {upPx >= 1 && <rect x={x} y={y(bar.up)} width={w} height={upPx} className={INK.blue.fill} />}
                {downPx >= 1 && <rect x={x} y={y(0)} width={w} height={downPx} className={INK.indigo.fill} />}
              </g>
            );
          })}
          {placeMarks(timeMarks(from, from + (count - 1) * slotMs, right, undefined, slotMs).map((mark) => ({ x: ((mark.at - from) / slotMs + 0.5) * slot, text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
