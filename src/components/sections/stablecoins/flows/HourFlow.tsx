"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { FlowHour } from "@/services/stable";
import { placeMarks, timeMarks, valueTicks } from "../shared/chart-frame";
import { amountAxis, clockText, countText, dayText, HOUR_MS, plural, signedUsdText, usdText } from "../shared/format";
import { INK } from "../shared/ink";

const TOP = 8;
const FOOT = 24;
/** One slot: an hour, or a longer stretch. `credits` and `sends` are null when they are not counted for it. */
export type FlowSlot = Omit<FlowHour, "credits" | "sends"> & { credits: number | null; sends: number | null };

const LABELS = {
  usd: "USDC in above zero and out under it, hour by hour, with the net of each hour",
  count: "Number of credits above zero and of sends under it, hour by hour",
};

/** The legend entry of the net: a dot, as it is drawn. */
export function NetKey({ of = "hour" }: { of?: "hour" | "day" }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-full bg-text-primary" />
      {`Net of the ${of}`}
    </span>
  );
}

/**
 * Both ways of the HyperEVM route on one scale, one slot a UTC hour from a shared zero: what was credited above (the linked
 * contract on top of the other accounts), what was sent out under, and a dot at the net. With `measure="count"` it draws the
 * transfers instead: credits above, sends under, no net (two counts of transfers have none). A bar under one pixel is not
 * drawn; its slot still has its tip. A null slot was not read: it is hatched, never a zero. Local to the section: the kit's `DayBars` draws one side.
 */
export function HourFlow({ rows, height = 280, measure = "usd", from: start, step = HOUR_MS, label, stretch }: {
  rows: readonly (FlowSlot | null)[];
  height?: number;
  measure?: "usd" | "count";
  /** Start of the first slot, needed when that one may be null; and the length of a slot. */
  from?: number;
  step?: number;
  label?: string;
  /** What the tip calls a slot; an hour with its clock by default. */
  stretch?: (at: number, row: FlowSlot | null) => string;
}) {
  const counts = measure === "count";
  const LABEL = label ?? LABELS[measure];
  const hatch = `gap${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const count = rows.length;
  const up = Math.max(0, ...rows.map((row) => (row === null ? 0 : counts ? (row.credits ?? 0) : row.usd)));
  const down = Math.max(0, ...rows.map((row) => (row === null ? 0 : counts ? (row.sends ?? 0) : row.outUsd)));
  const span = up + down || 1;
  const [low, high] = [-down - span * 0.03, up + span * 0.03];
  const ticks = valueTicks(low, high);
  const axis = amountAxis(ticks, counts ? "" : "$");
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const slot = count > 0 ? right / count : 0;
  const pad = slot >= 24 ? 6 : slot >= 8 ? 3 : 1;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - low) / (high - low));
  const from = start ?? rows[0]?.at ?? 0;

  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + (index + 0.5) * slot, y: clientY === undefined ? rect.top + TOP : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (slot <= 0) return;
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
  const row = anchor ? (rows[anchor.index] ?? null) : null;
  const titleOf = stretch ?? ((time: number) => `${dayText(time)} ${clockText(time)} UTC, 1 hour`);
  return (
    <div ref={ref} data-chart="stable-hour-flow" role="group" aria-label={LABEL} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && count > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={LABEL} className="block">
          {rows.includes(null) && (
            <defs>
              <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1={0} y1={0} x2={0} y2={6} strokeWidth={1} className="stroke-border-strong" />
              </pattern>
            </defs>
          )}
          {rows.map((one, index) => (one === null ? <rect key={index} x={index * slot} y={TOP} width={Math.max(1, slot)} height={base - TOP} fill={`url(#${hatch})`} opacity={0.6} /> : null))}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={Math.max(slot, 1)} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {rows.map((one, index) => {
            if (one === null) return null;
            const bar = (bottom: number, top: number, fill: string) => (y(bottom) - y(top) >= 1 ? <rect x={index * slot + pad / 2} y={y(top)} width={Math.max(1, slot - pad)} height={y(bottom) - y(top)} className={fill} /> : null);
            const others = one.usd - one.linkedUsd;
            return (
              <g key={one.at}>
                {counts ? bar(0, one.credits ?? 0, INK.blue.fill) : bar(0, others, INK.blue.fill)}
                {!counts && bar(others, one.usd, INK.amber.fill)}
                {bar(-(counts ? (one.sends ?? 0) : one.outUsd), 0, INK.violet.fill)}
              </g>
            );
          })}
          {!counts && rows.map((one, index) => (one === null ? null : (
            <circle key={one.at} cx={(index + 0.5) * slot} cy={y(one.netUsd)} r={slot >= 20 ? 3.5 : slot >= 5 ? 2.5 : 1.5} strokeWidth={slot >= 5 ? 1.5 : 0} className={`${INK.white.fill} stroke-surface`} />
          )))}
          {placeMarks(timeMarks(from, from + (count - 1) * step, right).map((mark) => ({ x: ((mark.at - from) / step + 0.5) * slot, text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {anchor && row === null && (
          <>
            <TipTitle>{titleOf(from + anchor.index * step, null)}</TipTitle>
            <TipLine>Not read</TipLine>
          </>
        )}
        {row && (
          <>
            <TipTitle>{titleOf(row.at, row)}</TipTitle>
            {counts ? (
              <TipLine>
                <TipFigure label="Credits in" value={countText(row.credits)} />
                <TipFigure label="Sends out" value={countText(row.sends)} />
              </TipLine>
            ) : (
              <>
                <TipLine>
                  <TipFigure label="Net" value={signedUsdText(row.netUsd)} />
                  <TipFigure label={row.credits === null ? "In" : `In, ${plural(row.credits, "credit")}`} value={usdText(row.usd)} />
                  <TipFigure label={row.sends === null ? "Out" : `Out, ${plural(row.sends, "send")}`} value={usdText(row.outUsd)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="In, to the linked contract" value={usdText(row.linkedUsd)} />
                </TipLine>
              </>
            )}
          </>
        )}
      </RowTipCard>
    </div>
  );
}
