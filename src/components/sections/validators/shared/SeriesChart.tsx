"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { placeMarks, timeMarks, valueTicks } from "./chart-frame";
import { amountAxis } from "./format";
import { INK, type InkId } from "./ink";

const FOOT = 24;

interface SeriesChartProps {
  /** Start of the first slot, and the length of each (an hour, a day). */
  from: number;
  step: number;
  /** One value a slot, oldest first; null is a slot without a reading: hatched, never bridged, never zero. */
  values: readonly (number | null)[];
  kind: "line" | "bars";
  label: string;
  tip: (index: number) => ReactNode;
  ink?: InkId;
  height?: number;
  /** A slot to mark with its value (the peak). */
  mark?: { index: number; text: string };
  /** A line whose scale starts at zero, in place of one fitted to the values. */
  zero?: boolean;
  /** Writes the marks of the scale, when they are not amounts. */
  axisText?: (value: number) => string;
  /** A slot no reading was ever due in (a past read one day in seven): the line goes over it, it is not a gap. */
  between?: (index: number) => boolean;
}

/**
 * One value a slot on an even time axis, as bars from zero or as a line on a fitted scale, the scale in a gutter at the
 * right. Local to the section: the kit's `DayBars` writes no scale of its own beside 900 days and its `LineChart` does not
 * hatch a gap. Each slot is drawn at every width: nothing is averaged by week on a phone. The arrow keys move the cursor.
 */
export function SeriesChart({ from, step, values, kind, label, tip, ink = "white", height = 260, mark, zero = false, axisText, between }: SeriesChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `gap${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const count = values.length;
  const read = values.filter((value): value is number => value !== null);
  const top = kind === "bars" ? 24 : 12;
  let low = kind === "bars" ? 0 : Math.min(...read);
  let high = Math.max(...read);
  if (read.length === 0) [low, high] = [0, 1];
  if (high === low) high = low + (Math.abs(low) * 0.01 || 1);
  const pad = kind === "bars" ? 0 : (high - low) * 0.06;
  low = kind === "bars" || zero ? 0 : Math.max(0, low - pad);
  high += pad;
  const ticks = valueTicks(low, high);
  const axis = axisText ?? amountAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const slot = count > 0 ? right / count : 0;
  const gap = slot >= 8 ? 2 : slot >= 3 ? 1 : 0;
  const x = (index: number) => (index + 0.5) * slot;
  const y = (value: number) => top + (base - top) * (1 - (value - low) / (high - low));

  // The line breaks at a gap; a reading alone between two gaps is a dot.
  const runs: number[][] = [];
  const gaps: { start: number; size: number }[] = [];
  let open = false;
  values.forEach((value, index) => {
    if (value !== null) {
      if (open) runs[runs.length - 1].push(index);
      else runs.push([index]);
      open = true;
    } else if (!between?.(index)) {
      open = false;
      const last = gaps[gaps.length - 1];
      if (last && last.start + last.size === index) last.size++;
      else gaps.push({ start: index, size: 1 });
    }
  });

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(index), y: clientY === undefined ? rect.top + top : Math.max(rect.top + 4, clientY - 20) });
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
  const cursor = anchor && anchor.index < count ? anchor.index : null;
  const cursorValue = cursor === null ? null : values[cursor];
  const markHalf = mark ? mark.text.length * 3.8 : 0;
  return (
    <div ref={ref} data-chart={`series-${kind}`} role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && read.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} strokeWidth={1} className="stroke-border-strong" />
            </pattern>
          </defs>
          {gaps.map((one) => (
            <g key={one.start}>
              <rect x={one.start * slot} y={top} width={Math.max(1, one.size * slot)} height={base - top} fill={`url(#${hatch})`} opacity={0.6} />
              {one.size * slot >= 64 && (
                <text x={(one.start + one.size / 2) * slot} y={top + (base - top) / 2} textAnchor="middle" className="fill-text-secondary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:5px]">
                  Not read
                </text>
              )}
            </g>
          ))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {cursor !== null && kind === "bars" && <rect x={cursor * slot} y={top} width={Math.max(slot, 1)} height={base - top} fillOpacity={0.08} className="fill-text-primary" />}
          {kind === "bars"
            ? values.map((value, index) => (value !== null && y(low) - y(value) >= 1 ? <rect key={index} x={index * slot + gap / 2} y={y(value)} width={Math.max(0.6, slot - gap)} height={base - y(value)} className={INK[ink].fill} /> : null))
            : runs.map((run) =>
                run.length === 1 ? (
                  <circle key={run[0]} cx={x(run[0])} cy={y(values[run[0]] as number)} r={1.5} className={INK[ink].fill} />
                ) : (
                  <path key={run[0]} d={run.map((index, i) => `${i === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(values[index] as number).toFixed(1)}`).join("")} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={INK[ink].stroke} />
                )
              )}
          {mark && values[mark.index] !== null && values[mark.index] !== undefined && (
            <g>
              {kind === "line" && <circle cx={x(mark.index)} cy={y(values[mark.index] as number)} r={3.5} strokeWidth={1.5} fill="none" className="stroke-text-primary" />}
              <text x={Math.min(Math.max(x(mark.index), markHalf), Math.max(markHalf, right - markHalf))} y={Math.max(12, y(values[mark.index] as number) - 8)} textAnchor="middle" className="mono fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:5px]">
                {mark.text}
              </text>
            </g>
          )}
          {cursor !== null && kind === "line" && (
            <g>
              <line x1={x(cursor)} x2={x(cursor)} y1={top} y2={base} strokeWidth={1} className="stroke-border-strong" />
              {cursorValue !== null && <circle cx={x(cursor)} cy={y(cursorValue)} r={3.5} strokeWidth={1.5} className={`${INK[ink].fill} stroke-surface`} />}
            </g>
          )}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {placeMarks(timeMarks(from, from + (count - 1) * step, right).map((one) => ({ x: ((one.at - from) / step + 0.5) * slot, text: one.text })), 0, right).map((one) => (
            <text key={one.x} x={one.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{one.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{cursor !== null ? tip(cursor) : null}</RowTipCard>
    </div>
  );
}
