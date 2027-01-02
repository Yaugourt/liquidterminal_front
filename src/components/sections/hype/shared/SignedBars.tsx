"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";

export interface SignedBar {
  key: string;
  /** What the axis writes under it. */
  mark: string;
  /** Null: not known, the slot stays empty. */
  value: number | null;
  /** Still in progress at the read: drawn lighter. */
  running?: boolean;
}

interface SignedBarsProps {
  bars: readonly SignedBar[];
  label: string;
  axisText: (value: number) => string;
  /** Written at the end of each bar when every slot is wide enough. */
  valueText?: (value: number) => string;
  tip: (index: number) => ReactNode;
  height?: number;
}

const GUTTER = 50;
const TOP = 18;
const FOOT = 24;
const CHAR = 7.4;

/** Changes as bars on both sides of zero, green up and red down. The section's `BarChart` stacks amounts from zero and has no other side. The arrow keys move the tip. */
export function SignedBars({ bars, label, axisText, valueText, tip, height = 230 }: SignedBarsProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const count = bars.length;
  const values = bars.flatMap((bar) => (bar.value === null ? [] : [bar.value]));
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = high - low || 1;
  const step = count > 0 ? Math.max(0, width - GUTTER) / count : 0;
  const pad = step >= 14 ? 4 : step >= 6 ? 2 : 1;
  const texts = valueText ? bars.map((bar) => (bar.value === null ? "" : valueText(bar.value))) : [];
  const written = texts.length > 0 && Math.max(...texts.map((text) => text.length)) * CHAR + 4 <= step;
  // A figure under the lowest bar needs its own line above the axis.
  const base = height - FOOT - (written && low < 0 ? 16 : 0);
  const y = (value: number) => TOP + ((high - value) / span) * (base - TOP);
  // The last mark is pushed left to stay inside the box when its slot is narrower than its text.
  const markPx = Math.max(0, ...bars.map((bar) => bar.mark.length)) * CHAR;
  const every = step > 0 ? Math.max(1, Math.ceil((markPx + 14 + Math.max(0, (markPx - step) / 2)) / step)) : 1;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + GUTTER + (index + 0.5) * step, y: clientY === undefined ? rect.top + TOP : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (count === 0 || step === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(count - 1, Math.max(0, Math.floor((event.clientX - rect.left - GUTTER) / step))), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = anchor?.index ?? count - 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: count - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || count === 0) return;
    event.preventDefault();
    point(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };

  return (
    <div ref={ref} data-chart="hype-signed-bars" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block text-[12px]">
          {niceTicks(low, high, 5).filter((tick) => tick >= low && tick <= high).map((tick) => (
            <g key={tick}>
              <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={GUTTER - 6} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">{axisText(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={GUTTER + anchor.index * step} y={TOP} width={step} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {bars.map((bar, index) => {
            if (bar.value === null) return null;
            const [from, to] = [y(Math.max(0, bar.value)), y(Math.min(0, bar.value))];
            return (
              <g key={bar.key}>
                <rect x={GUTTER + index * step + pad / 2} y={from} width={Math.max(1, step - pad)} height={Math.max(1, to - from)} opacity={bar.running ? 0.5 : undefined} className={cn(bar.value < 0 ? "fill-down" : "fill-up")} />
                {written && <text x={GUTTER + (index + 0.5) * step} y={bar.value < 0 ? to + 13 : from - 5} textAnchor="middle" className="mono fill-text-primary">{texts[index]}</text>}
              </g>
            );
          })}
          <line x1={GUTTER} x2={width} y1={y(0)} y2={y(0)} strokeWidth={1} className="stroke-border-strong" />
          {bars.map((bar, index) => {
            if ((count - 1 - index) % every !== 0) return null;
            const half = (bar.mark.length * CHAR) / 2;
            const x = GUTTER + (index + 0.5) * step;
            return x - half < GUTTER - 14 ? null : <text key={bar.key} x={Math.min(x, width - half)} y={height - 5} textAnchor="middle" className="mono fill-text-secondary">{bar.mark}</text>;
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
