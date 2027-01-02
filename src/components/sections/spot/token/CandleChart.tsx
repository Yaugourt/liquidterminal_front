"use client";

import { useCallback, useState, type KeyboardEvent } from "react";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotCandle, SpotCandleInterval } from "@/services/spot";
import { priceText } from "../shared/labels";
import { sizeText } from "../shared/figures";

const STEP_MS: Readonly<Record<SpotCandleInterval, number>> = { "1h": 3_600_000, "1d": 86_400_000 };
/** The width of one character of a 12 px mono label, and the room kept between a label and the plot. */
const CHAR = 7.4;
const GUTTER_PAD = 8;
const TOP = 8;
const BOTTOM = 24;
const VOLUME = 36;
const BETWEEN = 8;
/** The least width of one candle, px: under it, periods are summed into one candle. */
const MIN_SLOT = 3;
export const CHART_MIN_HEIGHT = 240;

/** The size of the drawing of a Capture image, whatever the size of the panel it was made from. */
const IMAGE_WIDTH = 900;
const IMAGE_HEIGHT = 220;

/** The size of the box the ref is on, kept up to date; 0 by 0 until measured. */
function useBoxSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [observer] = useState(() => ({ current: null as ResizeObserver | null }));
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!element) return;
      const read = () => setSize({ width: Math.floor(element.clientWidth), height: Math.floor(element.clientHeight) });
      read();
      observer.current = new ResizeObserver(read);
      observer.current.observe(element);
    },
    [observer]
  );
  return [ref, size] as const;
}

/**
 * The candles of `slots` periods from `from`, `per` periods summed into one: open of the first, close of the last, the
 * extremes, the sums. A period without a trade is not a price: an empty bin is null and nothing is drawn for it.
 */
export function binCandles(rows: readonly SpotCandle[], from: number, slots: number, per: number, stepMs: number): Array<SpotCandle | null> {
  const bins: Array<SpotCandle | null> = Array.from({ length: Math.ceil(slots / per) }, () => null);
  for (const candle of rows) {
    if (candle.n === 0) continue;
    const index = Math.floor((candle.t - from) / (per * stepMs));
    if (index < 0 || index >= bins.length) continue;
    const held = bins[index];
    bins[index] = held
      ? { t: held.t, o: held.o, h: Math.max(held.h, candle.h), l: Math.min(held.l, candle.l), c: candle.c, v: held.v + candle.v, n: held.n + candle.n }
      : { ...candle, t: from + index * per * stepMs };
  }
  return bins;
}

/** The decimals that write the ticks of an axis exactly. */
function tickDecimals(ticks: readonly number[]): number {
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : Math.abs(ticks[0] ?? 1);
  for (let decimals = 0; decimals < 10; decimals += 1) {
    if (ticks.every((tick) => Math.abs(Number(tick.toFixed(decimals)) - tick) <= step * 1e-6)) return decimals;
  }
  return 10;
}

interface Frame {
  from: number;
  to: number;
  stepMs: number;
}

/** The geometry of one drawing of the candles, `width` by `height`. */
function plotOf(rows: readonly SpotCandle[], { from, to, stepMs }: Frame, width: number, height: number) {
  const traded = rows.filter((candle) => candle.n > 0 && candle.t >= from && candle.t <= to);
  const slots = Math.max(1, Math.floor((to - from) / stepMs) + 1);
  const low = traded.length > 0 ? Math.min(...traded.map((candle) => candle.l)) : 0;
  const high = traded.length > 0 ? Math.max(...traded.map((candle) => candle.h)) : 1;
  const pad = high > low ? (high - low) * 0.06 : Math.abs(high) * 0.02 || 1;
  const floor = Math.max(0, low - pad);
  const ceiling = high + pad;
  const ticks = niceTicks(floor, ceiling, 4).filter((tick) => tick >= floor && tick <= ceiling);
  const decimals = tickDecimals(ticks);
  const axisText = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const gutter = Math.ceil(Math.max(5, ...ticks.map((tick) => axisText(tick).length)) * CHAR) + GUTTER_PAD;
  const span = Math.max(1, width - gutter);
  const per = Math.max(1, Math.ceil((MIN_SLOT * slots) / span));
  const bins = binCandles(traded, from, slots, per, stepMs);
  const count = bins.length;
  const step = span / count;
  const body = Math.max(1, Math.min(14, Math.floor(step * 0.7)));
  const plot = Math.max(1, height - TOP - BOTTOM - VOLUME - BETWEEN);
  const y = (value: number) => TOP + plot * (1 - (value - floor) / (ceiling - floor || 1));
  const base = height - BOTTOM;
  const most = Math.max(0, ...bins.map((candle) => candle?.v ?? 0));
  const middle = (index: number) => gutter + index * step + step / 2;
  const word = (index: number) => formatUtcDay(from + index * per * stepMs);
  const perDay = 86_400_000 / (per * stepMs);
  const every = Math.max(1, Math.ceil(64 / step), Math.round(perDay));
  const wordAt = (index: number) => (count - 1 - index) % every === 0 && middle(index) - 24 >= gutter && middle(index) + 8 <= width;
  const last = traded.length > 0 ? traded[traded.length - 1].c : null;

  return { bins, per, count, step, body, gutter, ticks, axisText, y, base, most, middle, word, wordAt, width, height, last };
}

/** The drawing itself; `lit` is the index of the candle being read. */
function Plot({ plot, lit, label, className }: { plot: ReturnType<typeof plotOf>; lit: number | null; label: string; className: string }) {
  const { bins, step, body, gutter, ticks, axisText, y, base, most, middle, word, wordAt, width, height, last } = plot;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className={className}>
      {ticks.map((tick) => (
        <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
      ))}
      <line x1={gutter} x2={width} y1={base} y2={base} className="stroke-border-strong" strokeWidth={1} />
      {lit !== null && <rect x={gutter + lit * step} y={TOP} width={step} height={base - TOP} className="fill-text-primary" fillOpacity={0.08} />}
      {last !== null && <line data-last-close x1={gutter} x2={width} y1={y(last)} y2={y(last)} className="stroke-text-tertiary" strokeWidth={1} strokeDasharray="3 3" />}
      {bins.map((candle, index) => {
        if (!candle) return null;
        const up = candle.c >= candle.o;
        const x = middle(index);
        const top = y(Math.max(candle.o, candle.c));
        // A period at one price is still seen.
        const tall = Math.max(2, y(Math.min(candle.o, candle.c)) - top);
        const volume = most > 0 && candle.v > 0 ? Math.max(1, (candle.v / most) * VOLUME) : 0;
        return (
          <g key={candle.t} data-candle={up ? "up" : "down"}>
            <line x1={x} x2={x} y1={y(candle.h)} y2={y(candle.l)} className={up ? "stroke-up" : "stroke-down"} strokeWidth={1} />
            <rect x={x - body / 2} y={top} width={body} height={tall} className={up ? "fill-up" : "fill-down"} />
            {volume > 0 && <rect data-volume x={x - body / 2} y={base - volume} width={body} height={volume} className="fill-text-tertiary" fillOpacity={0.45} />}
          </g>
        );
      })}
      {ticks.map((tick) => (
        <text key={tick} x={gutter - GUTTER_PAD} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
          {axisText(tick)}
        </text>
      ))}
      {bins.map((_, index) =>
        wordAt(index) ? (
          <text key={index} x={Math.min(middle(index), width - (word(index).length * CHAR) / 2)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
            {word(index)}
          </text>
        ) : null
      )}
    </svg>
  );
}

export interface CandleChartProps {
  /** Candles, oldest first. */
  rows: readonly SpotCandle[];
  interval: SpotCandleInterval;
  /** The window the candles cover, ending at `to`. */
  windowMs: number;
  to: number;
  label: string;
  /** The unit of the volume, the base token. */
  unit: string;
}

/**
 * Candles of a pair over a window, their volume as grey bars under them, the last close as a dashed line. The prices
 * stand in their own gutter at the left, so no label sits on a candle. Arrow keys and the pointer read one candle.
 * To move into the kit: the HIP-4 market page draws the same chart on contracts.
 */
export function CandleChart({ rows, interval, windowMs, to, label, unit }: CandleChartProps) {
  const [boxRef, { width, height }] = useBoxSize();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const stepMs = STEP_MS[interval];
  const frame = { from: (Math.floor((to - windowMs) / stepMs) + 1) * stepMs, to, stepMs };

  const live = plotOf(rows, frame, width, height);
  const { bins, per, count, step, gutter, middle, y } = live;

  const indexAt = (clientX: number, rect: DOMRect) => Math.min(count - 1, Math.max(0, Math.floor((clientX - rect.left - gutter) / (step || 1))));
  const show = (index: number, rect: DOMRect) => {
    const candle = bins[index];
    setAnchor({ key: String(index), index, x: rect.left + middle(index), y: Math.max(rect.top + (candle ? y(candle.h) : TOP), rect.top + 4) });
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const filled = bins.flatMap((candle, index) => (candle ? [index] : []));
    if (filled.length === 0) return;
    const at = anchor ? filled.findIndex((index) => index >= anchor.index) : filled.length - 1;
    const next = event.key === "ArrowLeft" ? (anchor ? at - 1 : at) : event.key === "ArrowRight" ? (anchor ? at + 1 : at) : event.key === "Home" ? 0 : event.key === "End" ? filled.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    show(filled[Math.min(filled.length - 1, Math.max(0, next))], event.currentTarget.getBoundingClientRect());
  };

  const active = anchor && anchor.index < count ? bins[anchor.index] : null;
  const timeText = (at: number) => (interval === "1h" || per === 1 ? `${formatUtcDay(at)}${interval === "1h" ? ` ${formatUtcClock(at)} UTC` : ""}` : `${formatUtcDay(at)}, ${per} days`);

  return (
    <div
      ref={boxRef}
      data-chart="candles"
      data-periods={per}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one candle to the next.`}
      className="focus-ring relative w-full flex-1 touch-pan-y rounded-[2px] [[data-capture-frame]_&]:!min-h-0 [[data-capture-frame]_&]:!flex-none"
      style={{ minHeight: CHART_MIN_HEIGHT }}
      onPointerMove={(event) => show(indexAt(event.clientX, event.currentTarget.getBoundingClientRect()), event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => show(indexAt(event.clientX, event.currentTarget.getBoundingClientRect()), event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && height > 0 && <Plot plot={live} lit={active && anchor ? anchor.index : null} label={label} className="absolute inset-0 block [[data-capture-frame]_&]:hidden" />}
      {/* The image has one size: the drawing on screen follows the panel, too tall or too wide for it. */}
      <Plot plot={plotOf(rows, frame, IMAGE_WIDTH, IMAGE_HEIGHT)} lit={null} label={label} className="hidden [[data-capture-frame]_&]:block" />
      <RowTipCard anchor={active ? anchor : null}>
        {active && (
          <>
            <TipTitle>{timeText(active.t)}</TipTitle>
            <TipLine>
              <TipFigure label="Open" value={priceText(active.o)} />
              <TipFigure label="Close" value={priceText(active.c)} />
            </TipLine>
            <TipLine>
              <TipFigure label="High" value={priceText(active.h)} />
              <TipFigure label="Low" value={priceText(active.l)} />
            </TipLine>
            <TipLine>
              <TipFigure label={`Volume, ${unit}`} value={sizeText(active.v)} />
              <TipFigure label="Trades" value={formatCount(active.n)} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
