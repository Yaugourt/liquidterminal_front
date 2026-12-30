"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import type { DayChange } from "../charts-model";
import { placeMarks, timeMarks, valueTicks } from "../chart-frame";
import { amountAxis, DAY_MS } from "../format";
import { INK, type InkId } from "../ink";

const TOP = 8;
const FOOT = 24;

interface DayChangeBarsProps {
  /** One a UTC day, oldest first, without a hole in the dates. */
  changes: readonly DayChange[];
  label: string;
  tip: (change: DayChange) => ReactNode;
  ink?: InkId;
  height?: number;
}

/**
 * The change of a daily series, one bar a day around zero: a rise stands above it, a fall hangs under it. One neutral ink:
 * money moving in or out of spot balances is no gain and no loss. A day without a change is hatched; the day in progress is
 * lighter. The arrow keys move from one day to the next.
 */
export function DayChangeBars({ changes, label, tip, ink = "white", height = 240 }: DayChangeBarsProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `change${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const count = changes.length;
  const values = changes.flatMap((one) => (one.change === null ? [] : [one.change]));
  const least = Math.min(0, ...values);
  const most = Math.max(0, ...values);
  const span = most - least || 1;
  const low = least < 0 ? least - span * 0.04 : 0;
  const high = most + span * 0.04;
  const ticks = valueTicks(low, high);
  const axis = amountAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const slot = count > 0 ? right / count : 0;
  const gap = slot >= 8 ? 2 : slot >= 3 ? 1 : 0;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));
  const from = changes[0]?.at ?? 0;

  // The days without a change that follow each other are one hatched stretch.
  const gaps: { start: number; size: number }[] = [];
  changes.forEach((one, index) => {
    if (one.change !== null) return;
    if (index > 0 && changes[index - 1].change === null) gaps[gaps.length - 1].size++;
    else gaps.push({ start: index, size: 1 });
  });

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
  const picked = anchor ? changes[anchor.index] : undefined;
  return (
    <div ref={ref} data-chart="stable-day-change" role="group" aria-label={`${label}. Arrow keys move from one day to the next.`} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} strokeWidth={1} className="stroke-border-strong" />
            </pattern>
          </defs>
          {gaps.map((one) => (
            <rect key={one.start} data-gap x={one.start * slot} y={TOP} width={Math.max(1, one.size * slot)} height={base - TOP} fill={`url(#${hatch})`} opacity={0.6} />
          ))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={Math.max(slot, 1)} height={base - TOP} fillOpacity={0.08} className="fill-text-primary" />}
          {changes.map((one, index) => {
            if (one.change === null) return null;
            // A hairline keeps a day without movement visible.
            const top = one.change >= 0 ? Math.min(y(one.change), y(0) - 1) : y(0);
            const bottom = one.change >= 0 ? y(0) : Math.max(y(one.change), y(0) + 1);
            return <rect key={one.at} x={index * slot + gap / 2} y={top} width={Math.max(0.6, slot - gap)} height={bottom - top} fillOpacity={one.running ? 0.45 : undefined} className={INK[ink].fill} />;
          })}
          <line x1={0} x2={right} y1={y(0)} y2={y(0)} strokeWidth={1} className="stroke-text-secondary" />
          {placeMarks(timeMarks(from, from + (count - 1) * DAY_MS, right).map((mark) => ({ x: ((mark.at - from) / DAY_MS + 0.5) * slot, text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{picked ? tip(picked) : null}</RowTipCard>
    </div>
  );
}
