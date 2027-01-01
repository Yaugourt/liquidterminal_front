"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { INK, type InkId } from "./ink";
import { chartCap, markedSlots } from "./scale";

export interface BarSegmentSpec {
  value: number;
  ink: InkId;
  /** An estimate: hatched, on every chart of the section. */
  estimated?: boolean;
}
export interface BarSlot {
  /** Stable key: the day, the hour. */
  key: string;
  /** What the time axis writes under it. */
  mark: string;
  /** One stack, or two side by side. Ignored when `gap` is set. */
  stacks: readonly (readonly BarSegmentSpec[])[];
  /** Not read: the slot is hatched over its whole height, never a zero. */
  gap?: boolean;
  /** Still in progress at the read: drawn lighter. */
  running?: boolean;
}

interface BarChartProps {
  slots: readonly BarSlot[];
  label: string;
  axisText: (value: number) => string;
  totalText: (value: number) => string;
  tip: (index: number) => ReactNode;
  height?: number;
  /** A fixed top (1 for shares): the scale is never cut. */
  top?: number;
  /** Amounts the bars are compared to: dashed lines over them, always inside the scale. The legend names them: a text on the line would sit on the bars. */
  levels?: readonly { value: number; ink: InkId }[];
}

const FOOT = 22;
const GUTTER = 46;
/** A part under a third of a pixel is not drawn: a sliver would read as a value. */
const MIN_PX = 0.35;

const sum = (stack: readonly BarSegmentSpec[]) => stack.reduce((s, part) => s + part.value, 0);

/**
 * The bars of the HYPE section: stacked, one or two stacks a slot, scale in a gutter at the left. Same marks on every page:
 * hatched for an estimate, a pale hatch over the whole height for a day or an hour not read, lighter while in progress,
 * broken with its true total above when it stands apart from the rest (`chartCap`). Local to the section: the kit's
 * `DayBars` and `StackedBars` have neither hatched parts nor broken bars. The arrow keys move the tip.
 */
export function BarChart({ slots, label, axisText, totalText, tip, height = 210, top, levels = [] }: BarChartProps) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const count = slots.length;
  const totals = slots.flatMap((slot) => (slot.gap ? [] : slot.stacks.map(sum)));
  const fitted = chartCap(totals);
  const highest = Math.max(0, ...levels.map((level) => level.value)) * 1.12;
  const scale = top !== undefined ? { cap: top, broken: false } : { ...fitted, cap: Math.max(fitted.cap, highest) };
  const inner = Math.max(0, width - GUTTER);
  const step = count > 0 ? inner / count : 0;
  const pad = step >= 8 ? 2 : step >= 3 ? 1 : 0;

  // Totals of the broken bars, on two lines when two would meet.
  const labels: { x: number; text: string; row: number }[] = [];
  slots.forEach((slot, index) => {
    if (slot.gap || !scale.broken) return;
    slot.stacks.forEach((stack, side) => {
      const total = sum(stack);
      if (total <= scale.cap) return;
      const text = totalText(total);
      const half = text.length * 3.7;
      const x = Math.min(Math.max(GUTTER + index * step + ((side + 0.5) * step) / slot.stacks.length, GUTTER + half), width - half);
      const last = labels[labels.length - 1];
      labels.push({ x, text, row: last && x - last.x < 2 * half + 8 && last.row === 0 ? 1 : 0 });
    });
  });
  const TOP = scale.broken ? (labels.some((l) => l.row === 1) ? 34 : 20) : 8;
  const plot = height - TOP - FOOT;
  const base = TOP + plot;
  const y = (value: number) => base - (Math.min(value, scale.cap) / scale.cap) * plot;
  const ticks = niceTicks(0, scale.cap, 4).filter((tick) => tick <= scale.cap + 1e-9);

  // Marks counted back from the newest slot, as many as fit.
  // The last mark is pushed left to stay inside the box when its slot is narrower than its text.
  const textPx = Math.max(0, ...slots.map((slot) => slot.mark.length)) * 7.3;
  const markPx = textPx + 14 + Math.max(0, (textPx - step) / 2);
  const marked = markedSlots(slots.map((slot) => slot.mark), step, markPx);

  const gaps: { from: number; to: number }[] = [];
  slots.forEach((slot, index) => {
    if (!slot.gap) return;
    const last = gaps[gaps.length - 1];
    if (last && last.to === index) last.to = index + 1;
    else gaps.push({ from: index, to: index + 1 });
  });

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
    if (next === undefined) return;
    event.preventDefault();
    point(Math.min(count - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };

  const inks = [...new Set(slots.flatMap((slot) => slot.stacks.flatMap((stack) => stack.filter((part) => part.estimated).map((part) => part.ink))))];
  return (
    <div ref={ref} data-chart="hype-bars" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            {inks.map((ink) => (
              <pattern key={ink} id={`${uid}${ink}`} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={4} height={4} className={INK[ink].fill} fillOpacity={0.25} />
                <line x1={1} x2={1} y1={0} y2={4} strokeWidth={2} className={INK[ink].stroke} />
              </pattern>
            ))}
            <pattern id={`${uid}gap`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1={0} x2={0} y1={0} y2={6} strokeWidth={1.5} className="stroke-border-strong" />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              {tick > 0 && <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} strokeWidth={1} className="stroke-border-subtle" />}
              <text x={GUTTER - 6} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">
                {axisText(tick)}
              </text>
            </g>
          ))}
          {anchor && <rect x={GUTTER + anchor.index * step} y={TOP} width={Math.max(step, 1)} height={plot} fillOpacity={0.07} className="fill-text-primary" />}
          {gaps.map((gap) => (
            <rect key={gap.from} data-gap x={GUTTER + gap.from * step + pad / 2} y={TOP} width={Math.max(1, (gap.to - gap.from) * step - pad)} height={plot} fill={`url(#${uid}gap)`} />
          ))}
          {slots.map((slot, index) =>
            slot.gap
              ? null
              : slot.stacks.map((stack, side) => {
                  const wide = step / slot.stacks.length;
                  const x = GUTTER + index * step + side * wide + (side === 0 ? pad / 2 : 0);
                  const w = Math.max(0.4, wide - (slot.stacks.length > 1 ? pad / 2 + (side === 0 ? 0 : 0.5) : pad));
                  let run = 0;
                  const cut = scale.broken && sum(stack) > scale.cap;
                  return (
                    <g key={`${slot.key}-${side}`} opacity={slot.running ? 0.45 : undefined}>
                      {stack.map((part, i) => {
                        const low = y(run);
                        run += part.value;
                        const high = y(run);
                        if (part.value <= 0 || low - high < MIN_PX) return null;
                        return <rect key={i} x={x} y={high} width={w} height={low - high} fill={part.estimated ? `url(#${uid}${part.ink})` : undefined} className={part.estimated ? undefined : INK[part.ink].fill} />;
                      })}
                      {cut && <path d={`M${x - 1},${TOP + 13}L${x + w + 1},${TOP + 8}`} strokeWidth={3} className="stroke-surface" />}
                    </g>
                  );
                })
          )}
          <line x1={GUTTER} x2={width} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {levels.map((level) => (
            <g key={level.value}>
              <line x1={GUTTER} x2={width} y1={y(level.value)} y2={y(level.value)} strokeWidth={4} className="stroke-surface" />
              <line x1={GUTTER} x2={width} y1={y(level.value)} y2={y(level.value)} strokeWidth={1.5} strokeDasharray="5 3" className={INK[level.ink].stroke} />
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={i} x={l.x} y={TOP - 6 - l.row * 14} textAnchor="middle" className="mono fill-text-primary text-[12px]">
              {l.text}
            </text>
          ))}
          {slots.map((slot, index) => {
            if (!marked.has(index)) return null;
            const half = slot.mark.length * 3.65;
            const x = GUTTER + (index + 0.5) * step;
            // A mark whose middle is too far left of its slot would name another one.
            if (x - half < GUTTER - 14) return null;
            return (
              <text key={slot.key} x={Math.min(x, width - half)} y={height - 5} textAnchor="middle" className="mono fill-text-secondary text-[12px]">
                {slot.mark}
              </text>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor && anchor.index < count ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
