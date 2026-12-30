"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { placeMarks, timeMarks, valueTicks } from "./chart-frame";
import { usdAxis } from "./format";
import { INK, type InkId } from "./ink";

const TOP = 10;
const FOOT = 24;

interface TimeChartProps {
  /** `[time, dollars]`, oldest first. The points are drawn at their time: they are not evenly spaced. */
  points: readonly (readonly [number, number])[];
  label: string;
  tip: (index: number) => ReactNode;
  ink?: InkId;
  height?: number;
  /** Keeps zero inside the scale (a gain, a fall); without it the scale is fitted to the values. */
  zero?: boolean;
  /** A second line on the same scale and at the same times, dotted so that it is told apart without its colour. The pale area is then the space between the two. */
  other?: { values: readonly number[]; ink: InkId };
}

/**
 * One series of dollars at its own times, or two that share them, as a line over a pale area, the scale in a gutter at the right. Local to the
 * section: the kit's `LineChart` wants an even axis. The arrow keys move the cursor.
 */
export function TimeChart({ points, label, tip, ink = "white", height = 240, zero = false, other }: TimeChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const count = points.length;
  const values = [...points.map((point) => point[1]), ...(other?.values ?? [])];
  let low = Math.min(...values, ...(zero ? [0] : []));
  let high = Math.max(...values, ...(zero ? [0] : []));
  if (count === 0) [low, high] = [0, 1];
  if (high === low) high = low + (Math.abs(low) * 0.01 || 1);
  const pad = (high - low) * 0.06;
  const floor = zero && low === 0 ? 0 : low - pad;
  const top = zero && high === 0 ? 0 : high + pad;
  const ticks = valueTicks(floor, top);
  const axis = usdAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const from = count > 0 ? points[0][0] : 0;
  const to = count > 0 ? points[count - 1][0] : 1;
  const x = (at: number) => (to > from ? ((at - from) / (to - from)) * right : 0);
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - floor) / (top - floor));
  const spots = (value: (index: number) => number) => points.map((point, i) => `${x(point[0]).toFixed(1)},${y(value(i)).toFixed(1)}`);
  const line = `M${spots((i) => points[i][1]).join("L")}`;
  const second = other && spots((i) => other.values[i]);
  const ground = y(Math.min(Math.max(0, floor), top));
  const area = second ? `${line}L${[...second].reverse().join("L")}Z` : `${line}L${x(to).toFixed(1)},${ground.toFixed(1)}L0,${ground.toFixed(1)}Z`;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(points[index][0]), y: clientY === undefined ? rect.top + TOP + 20 : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    let best = 0;
    for (let i = 1; i < count; i++) if (Math.abs(x(points[i][0]) - px) < Math.abs(x(points[best][0]) - px)) best = i;
    point(best, rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? count - 1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    point(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const cursor = anchor && anchor.index < count ? points[anchor.index] : null;
  return (
    <div ref={ref} data-chart="vault-time" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 1 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          <path d={area} fillOpacity={0.12} className={INK[ink].fill} />
          <path d={line} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={INK[ink].stroke} />
          {other && second && <path d={`M${second.join("L")}`} fill="none" strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 4.5" className={INK[other.ink].stroke} />}
          {/* The dots are the points of Hyperliquid, while they stay apart. */}
          {right / count >= 5 && points.map((point) => <circle key={point[0]} cx={x(point[0])} cy={y(point[1])} r={1.5} className={INK[ink].fill} />)}
          {cursor && (
            <g>
              <line x1={x(cursor[0])} x2={x(cursor[0])} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />
              <circle cx={x(cursor[0])} cy={y(cursor[1])} r={3.5} strokeWidth={1.5} className={`${INK[ink].fill} stroke-surface`} />
              {other && anchor && <circle cx={x(cursor[0])} cy={y(other.values[anchor.index])} r={3.5} strokeWidth={1.5} className={`${INK[other.ink].fill} stroke-surface`} />}
            </g>
          )}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {placeMarks(timeMarks(from, to, right).map((mark) => ({ x: x(mark.at), text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{cursor && anchor ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
